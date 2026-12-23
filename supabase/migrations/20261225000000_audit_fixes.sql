-- Migrations that were pushed are never edited: add a new file, so games already running get the change too.

create or replace function public.set_name(p_name text) returns void
language plpgsql security definer set search_path = ''
as $$
declare clean text;
begin
  if not exists (select 1 from auth.users where id = auth.uid() and not is_anonymous) then
    raise exception 'Log in to join the leaderboard.' using errcode = '42501';
  end if;
  -- Invisible characters, odd spaces and full-width letters must not make a second "Karl".
  clean := trim(regexp_replace(regexp_replace(normalize(p_name, NFKC),
    '[\u0001-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff]', '', 'g'), '\s+', ' ', 'g'));
  if clean is null or char_length(clean) not between 1 and 24 then raise exception 'Use a name of up to 24 characters.'; end if;
  begin
    insert into game.members (user_id, name) values (auth.uid(), clean)
    on conflict (user_id) do update set name = excluded.name;
  exception when unique_violation then
    raise exception 'That name is taken. Pick another one.';
  end;
end $$;

-- supabase/seed.sql first marks every Prompt as retired, then load_prompt brings back the ones it still has.
-- Retired Prompts stay for the dives that used them, but no new dive picks them.
alter table game.prompts add column live boolean not null default true;

create or replace function public.my_profile() returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'guest', not exists (select 1 from auth.users where id = auth.uid() and not is_anonymous),
    'name', (select name from game.members where user_id = auth.uid()),
    'packs', (select jsonb_agg(jsonb_build_object('slug', k.slug, 'name', k.name, 'prompts',
               (select count(*) from game.prompts p where p.pack = k.slug and p.live)) order by k.sort) from game.packs k))
$$;

create or replace function public.start_dive(p_pack text default null, p_challenge uuid default null) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare me uuid := game.me(); new_id uuid;
begin
  -- Far more than anyone can play, but it stops a script from filling the database. The lock makes calls sent together count one by one.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from game.dives where user_id = me and started_at > now() - interval '1 hour') >= 60 then
    raise exception 'That is a lot of dives. Try again in an hour.';
  end if;
  if p_challenge is not null then
    if not exists (select 1 from game.dives join game.members using (user_id) where id = p_challenge and finished_at is not null) then
      raise exception 'That challenge no longer exists.';
    end if;
    if exists (select 1 from game.dives where id = p_challenge and user_id = me) then
      raise exception 'This is your own dive. Send the link to a friend.';
    end if;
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
  -- Least-seen first, so nothing repeats until everything has been seen.
  insert into game.steps (dive_id, pos, prompt_id)
  select new_id, row_number() over (order by random()), id from (
    select p.id from game.prompts p
    where p.live and (p_pack is null or p.pack = p_pack)
    order by (select count(*) from game.steps s join game.dives d on d.id = s.dive_id
              where d.user_id = me and s.prompt_id = p.id and s.served_at is not null), random()
    limit 7) picked;
  return new_id;
end $$;

-- One wrong letter needs 6 letters: "Paris" is not a typo of "Paros".
create or replace function game.match(p_prompt text, p_norm text) returns setof bigint
language plpgsql stable set search_path = ''
as $$
begin
  return query select s.answer_id from game.spellings s where s.prompt_id = p_prompt and s.norm = p_norm;
  if found then return; end if;
  return query
    with near as (
      select s.answer_id, s.norm,
             case when least(char_length(s.norm), char_length(p_norm)) >= 9 then 2
                  when least(char_length(s.norm), char_length(p_norm)) >= 6 then 1 else 0 end as allowed
      from game.spellings s
      where s.prompt_id = p_prompt
        and char_length(s.norm) between char_length(p_norm) - 2 and char_length(p_norm) + 2
        -- "Toy Story 5" is not a typo of "Toy Story 4"
        and regexp_replace(s.norm, '\D', '', 'g') = regexp_replace(p_norm, '\D', '', 'g')
    ), measured as (
      select answer_id, allowed, game.typos(norm, p_norm, allowed) as d from near where allowed > 0
    ), ok as (
      select * from measured where d <= allowed
    )
    select distinct answer_id from ok where d = (select min(d) from ok);
end $$;

-- Loads one line of supabase/seed.sql. Safe to run again: reviewed answers are kept.
create or replace function game.load_prompt(j jsonb) returns void language plpgsql set search_path = ''
as $$
declare taught jsonb;
begin
  insert into game.prompts (id, pack, body) values (j->>'id', j->>'pack', j->>'text')
  on conflict (id) do update set pack = excluded.pack, body = excluded.body, live = true;

  -- Spellings taught in Review, with the name their answer had. The data may rename that answer.
  select jsonb_agg(jsonb_build_object('norm', s.norm, 'was', game.norm(a.label))) into taught
  from game.spellings s join game.answers a on a.id = s.answer_id
  where s.prompt_id = j->>'id' and s.source = 'review';

  delete from game.answers a
  where a.prompt_id = j->>'id' and a.source = 'data'
    and not exists (select 1 from jsonb_array_elements(j->'answers') x where x->>'label' = a.label);

  insert into game.answers (prompt_id, label, tier)
  select j->>'id', x->>'label', (x->>'tier')::smallint from jsonb_array_elements(j->'answers') x
  on conflict (prompt_id, label) do update set tier = excluded.tier where game.answers.source = 'data';

  delete from game.spellings where prompt_id = j->>'id' and source = 'data';

  -- A label beats an alias, then the more famous answer wins.
  insert into game.spellings (prompt_id, norm, answer_id)
  select distinct on (w.norm) j->>'id', w.norm, a.id
  from jsonb_array_elements(j->'answers') with ordinality x(v, ord)
  join game.answers a on a.prompt_id = j->>'id' and a.label = x.v->>'label'
  cross join lateral (
    select game.norm(x.v->>'label') as norm, 0 as alias
    union all select game.norm(t), 1 from jsonb_array_elements_text(x.v->'aliases') t
  ) w
  where w.norm <> ''
  order by w.norm, w.alias, x.ord
  on conflict do nothing;

  -- They follow the answer to its new name, as long as the old name is still a spelling of it.
  insert into game.spellings (prompt_id, norm, answer_id, source)
  select j->>'id', t->>'norm', s.answer_id, 'review'
  from jsonb_array_elements(taught) t join game.spellings s on s.prompt_id = j->>'id' and s.norm = t->>'was'
  on conflict do nothing;
end $$;

-- Closes the Prompt. If an answer was accepted but its reply got lost on the way, this sends it again.
drop function public.end_prompt(uuid, int);
create function public.end_prompt(p_dive uuid, p_pos int) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare s game.steps;
begin
  perform 1 from game.dives where id = p_dive and user_id = game.me() for update;
  if not found then raise exception 'That dive is not yours.' using errcode = '42501'; end if;
  if exists (select 1 from game.steps where dive_id = p_dive and pos = p_pos and served_at is not null) then
    perform game.close_step(p_dive, p_pos);
  end if;
  select * into s from game.steps where dive_id = p_dive and pos = p_pos;
  if s.tier is null then return null; end if;
  return jsonb_build_object('status', 'accepted', 'label', s.answer_label, 'tier', s.tier, 'points', s.points,
    'score', (select score from game.dives where id = p_dive));
end $$;
revoke all on function public.end_prompt(uuid, int) from public, anon, authenticated;
grant execute on function public.end_prompt(uuid, int) to authenticated;
