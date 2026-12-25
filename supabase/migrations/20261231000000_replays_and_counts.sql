-- A Challenge can be taken again when the player has had its Prompts before, for example when a friend sends their own ones back.
-- They know good answers by then, so that Dive stays off the leaderboard.
alter table game.dives add column if not exists replay boolean not null default false;

-- Unchanged, except that it marks a replay instead of refusing it.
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
    begin
      insert into game.dives (user_id, pack, challenge_of, replay)
      select me, pack, id, game.played(me, id) from game.dives where id = p_challenge returning id into new_id;
    exception when unique_violation then
      raise exception 'You already took this challenge.';
    end;
    -- A dive with these Prompts that is still open is a replay too, or it could be finished after learning the answers in this one.
    update game.dives d set replay = true where user_id = me and finished_at is null and 7 = (
      select count(*) from game.steps where dive_id = d.id and prompt_id in (select prompt_id from game.steps where dive_id = p_challenge));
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
            'taken', exists (select 1 from game.dives x where x.challenge_of = d.id and x.user_id = me),
            'replay', game.played(me, d.id))
          from game.dives d join game.members m using (user_id)
          where d.id = p_dive and d.finished_at is not null);
end $$;

-- Only Infinite dives count: packs are not equally hard, and a player could pick their easiest one.
create or replace function public.leaderboard() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := game.me();
begin
  if not exists (select 1 from game.members where user_id = me) then
    raise exception 'Log in to see the leaderboard.' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('name', m.name, 'me', m.user_id = me, 'character', coalesce(c.name, 'the squid'),
            'week', b.week, 'all', b.best, 'dives', b.dives) order by m.name), '[]')
    from game.members m
    left join game.characters c using (user_id)
    left join lateral (
      select max(score) as best, count(*) as dives,
             -- weeks start on Monday, Manila time
             max(score) filter (where finished_at >= date_trunc('week', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila') as week
      from game.dives d where d.user_id = m.user_id and d.finished_at is not null and d.pack is null and not d.replay) b on true);
end $$;

-- Freellions found is only a count for each pack: the same answer to the same Prompt counts once, in finished Dives.
-- It never sends the answers or the Prompts.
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
    'packs', (select jsonb_agg(jsonb_build_object('slug', k.slug, 'name', k.name, 'found', coalesce(f.found, 0), 'prompts',
               (select count(*) from game.prompts p where p.pack = k.slug and p.live)) order by k.sort)
             from game.packs k left join (
               select p.pack, count(distinct (s.prompt_id, s.answer_label)) as found
               from game.dives d join game.steps s on s.dive_id = d.id join game.prompts p on p.id = s.prompt_id
               where d.user_id = auth.uid() and d.finished_at is not null and s.tier = 4
               group by p.pack) f on f.pack = k.slug))
$$;

drop function if exists public.my_freellions();
