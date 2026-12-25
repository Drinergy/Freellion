-- Has this player already had the Prompts of this dive? Every copy of a Challenge has the same ones, however many links it went through.
create or replace function game.played(p_user uuid, p_dive uuid) returns boolean language sql stable set search_path = ''
as $$
  select exists (select 1 from game.dives d join game.steps s on s.dive_id = d.id
    where d.user_id = p_user and s.prompt_id in (select prompt_id from game.steps where dive_id = p_dive)
    group by d.id having count(*) = 7)
$$;
revoke all on function game.played(uuid, uuid) from public;

-- Taking a Challenge needs a login now, because the player who sent it sees who took it.
-- Nobody can take one with questions they have played, or a second try would top the leaderboard.
-- The rest of this function is unchanged.
create or replace function public.start_dive(p_pack text default null, p_challenge uuid default null) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare me uuid := game.me(); new_id uuid; picked text[]; next_id text; last_set text;
begin
  -- Far more than anyone can play, but it stops a script from filling the database. The lock makes calls sent together count one by one.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from game.dives where user_id = me and started_at > now() - interval '1 hour') >= 60 then
    raise exception 'That is a lot of dives. Try again in an hour.';
  end if;
  if p_challenge is not null then
    if not exists (select 1 from game.members where user_id = me) then
      raise exception 'Log in to take a challenge.' using errcode = '42501';
    end if;
    if not exists (select 1 from game.dives join game.members using (user_id) where id = p_challenge and finished_at is not null) then
      raise exception 'That challenge no longer exists.';
    end if;
    if exists (select 1 from game.dives where id = p_challenge and user_id = me) then
      raise exception 'This is your own dive. Send the link to a friend.';
    end if;
    if game.played(me, p_challenge) then raise exception 'You already played these seven questions.'; end if;
    begin
      insert into game.dives (user_id, pack, challenge_of)
      select me, pack, id from game.dives where id = p_challenge returning id into new_id;
    exception when unique_violation then
      raise exception 'You already took this challenge.';
    end;
    insert into game.steps (dive_id, pos, prompt_id)
    select new_id, pos, prompt_id from game.steps where dive_id = p_challenge;
    return new_id;
  end if;

  if p_pack is not null and not exists (select 1 from game.packs where slug = p_pack) then
    raise exception 'That pack does not exist.';
  end if;
  insert into game.dives (user_id, pack) values (me, p_pack) returning id into new_id;
  -- Least-seen first, but at most 4 of one set while there are others, because 5 of 7 would have to touch.
  -- Among the equally seen, each set is spread evenly from 0 to 1, so the 7 lowest hold a fair share of each.
  select coalesce(array_agg(id), '{}') into picked from (
    select id from (
      select *, row_number() over (partition by look_alike order by seen, spread) as nth
      from (
        select id, look_alike, seen,
               (row_number() over (partition by seen, look_alike order by random()) - random()) / count(*) over (partition by seen, look_alike) as spread
        from (
          select p.id, p.look_alike, coalesce(mine.seen, 0) as seen
          from game.prompts p
          left join (select s.prompt_id, count(*) as seen from game.steps s join game.dives d on d.id = s.dive_id
                     where d.user_id = me and s.served_at is not null group by s.prompt_id) mine on mine.prompt_id = p.id
          where p.live and (p_pack is null or p.pack = p_pack)) counted) spaced) ranked
    order by look_alike is not null and nth > 4, seen, spread
    limit 7) first_7;

  -- Random order, but never the same set twice in a row while there is another choice.
  -- A set that fills more than half of what is left has to go now, or two of it would touch later.
  for i in 1..cardinality(picked) loop
    select id, look_alike into next_id, last_set from (
      select p.id, p.look_alike,
             p.look_alike is not null and count(*) over (partition by p.look_alike) * 2 > count(*) over () as urgent
      from game.prompts p where p.id = any(picked)) remaining
    order by coalesce(look_alike = last_set, false), urgent desc, random()
    limit 1;
    insert into game.steps (dive_id, pos, prompt_id) values (new_id, i, next_id);
    picked := array_remove(picked, next_id);
  end loop;
  return new_id;
end $$;

create or replace function public.challenge_info(p_dive uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := auth.uid(); -- empty for a visitor who has not played yet
begin
  return (select jsonb_build_object('name', m.name, 'score', d.score, 'mine', d.user_id is not distinct from me,
            'pack', (select name from game.packs where slug = d.pack),
            'taken', game.played(me, d.id))
          from game.dives d join game.members m using (user_id)
          where d.id = p_dive and d.finished_at is not null);
end $$;

-- A finished Challenge counts as new until its sender opens the list. The ones from before today start as seen.
alter table game.members add column if not exists challenges_seen_at timestamptz not null default now();

create or replace function public.my_profile() returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'guest', not exists (select 1 from auth.users where id = auth.uid() and not is_anonymous),
    'name', (select name from game.members where user_id = auth.uid()),
    'deepest', game.deepest(auth.uid()),
    'character', coalesce((select name from game.characters where user_id = auth.uid()), 'the squid'),
    'new_challenges', (select count(*) from game.members me join game.dives sent using (user_id)
               join game.dives took on took.challenge_of = sent.id join game.members friend on friend.user_id = took.user_id
               where me.user_id = auth.uid() and took.finished_at > me.challenges_seen_at),
    'packs', (select jsonb_agg(jsonb_build_object('slug', k.slug, 'name', k.name, 'prompts',
               (select count(*) from game.prompts p where p.pack = k.slug and p.live)) order by k.sort) from game.packs k))
$$;

-- The finished Challenges of a logged-in player, newest first, 6 at a time: the ones friends took from them (p_sent), or the ones they took.
-- For the next 6, send the time of the last one you have. It never gives the ID of a friend's dive, which works as a Challenge link.
-- Guests who took one before a login was needed are left out.
create or replace function public.my_challenges(p_sent boolean, p_before timestamptz default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := game.me(); seen timestamptz; list jsonb;
begin
  select challenges_seen_at into seen from game.members where user_id = me;
  if not found then raise exception 'Log in to see your challenges.' using errcode = '42501'; end if;
  with duels as (
    select took.finished_at, k.name as pack, m.name, coalesce(c.name, 'the squid') as character,
           case when p_sent then sent.score else took.score end as mine,
           case when p_sent then took.score else sent.score end as theirs
    from game.dives took
    join game.dives sent on sent.id = took.challenge_of
    join game.members m on m.user_id = case when p_sent then took.user_id else sent.user_id end
    left join game.characters c on c.user_id = m.user_id
    left join game.packs k on k.slug = took.pack
    where took.finished_at is not null and ((p_sent and sent.user_id = me) or (not p_sent and took.user_id = me)))
  select jsonb_build_object('seen', seen, 'total', count(*), 'won', count(*) filter (where mine > theirs), 'lost', count(*) filter (where mine < theirs), 'dives',
      (select coalesce(jsonb_agg(to_jsonb(page) order by page.finished_at desc), '[]') from (
        select * from duels where p_before is null or finished_at < p_before order by finished_at desc limit 6) page))
    into list from duels;
  if p_sent and p_before is null then update game.members set challenges_seen_at = now() where user_id = me; end if;
  return list;
end $$;

-- Every different Freellion a logged-in player has given in a finished dive, newest first. The same answer to the same Prompt counts once.
-- shortcut: all in one reply, page it when players have thousands.
create or replace function public.my_freellions() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := game.me();
begin
  if not exists (select 1 from game.members where user_id = me) then
    raise exception 'Log in to see your Freellions.' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('pack', pack, 'text', body, 'label', answer_label) order by found_at desc, body), '[]') from (
    select p.pack, p.body, s.answer_label, min(d.finished_at) as found_at
    from game.dives d join game.steps s on s.dive_id = d.id join game.prompts p on p.id = s.prompt_id
    where d.user_id = me and d.finished_at is not null and s.tier = 4
    group by p.id, s.answer_label) found);
end $$;

revoke all on function public.my_challenges(boolean, timestamptz), public.my_freellions() from public, anon;
grant execute on function public.my_challenges(boolean, timestamptz), public.my_freellions() to authenticated;
