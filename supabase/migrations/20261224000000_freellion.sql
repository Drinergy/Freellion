-- Freellion. Tables live in the private `game` schema, which Supabase does not expose.
-- Players reach them only through the functions in `public` at the bottom of this file.

create schema game;
revoke all on schema game from public;

-- People who logged in and picked a name. Guests can dive but have no row here.
-- shortcut: everyone shares one leaderboard, add groups if friends ever need separate boards
create table game.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  joined_at timestamptz not null default now()
);
create unique index one_player_per_name on game.members (lower(name));

create table game.packs (slug text primary key, name text not null, sort int not null);

create table game.prompts (
  id text primary key,
  pack text not null references game.packs (slug),
  body text not null
);

create table game.answers (
  id bigint generated always as identity primary key,
  prompt_id text not null references game.prompts (id) on delete cascade,
  label text not null,
  tier smallint not null check (tier between 0 and 4),
  source text not null default 'data' check (source in ('data', 'review')),
  unique (prompt_id, label)
);

-- Every spelling that counts, including the label itself, in normalised form.
create table game.spellings (
  prompt_id text not null references game.prompts (id) on delete cascade,
  norm text not null,
  answer_id bigint not null references game.answers (id) on delete cascade,
  source text not null default 'data' check (source in ('data', 'review')),
  primary key (prompt_id, norm)
);
create index on game.spellings (answer_id);

create table game.dives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  pack text references game.packs (slug),
  challenge_of uuid references game.dives (id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score int not null default 0
);
create unique index one_try_per_challenge on game.dives (challenge_of, user_id);
create index on game.dives (user_id);

create table game.steps (
  dive_id uuid not null references game.dives (id) on delete cascade,
  pos smallint not null check (pos between 1 and 7),
  prompt_id text not null references game.prompts (id) on delete cascade,
  served_at timestamptz,
  done_at timestamptz,
  answer_id bigint references game.answers (id) on delete set null,
  answer_label text,
  tier smallint,
  points smallint not null default 0,
  primary key (dive_id, pos)
);
create index on game.steps (prompt_id);

create table game.rejected (
  id bigint generated always as identity primary key,
  dive_id uuid not null,
  pos smallint not null,
  body text not null,
  norm text not null,
  status text not null default 'rejected' check (status in ('rejected', 'pending', 'approved', 'denied')),
  foreign key (dive_id, pos) references game.steps (dive_id, pos) on delete cascade,
  unique (dive_id, pos, norm)
);

-- No policies on purpose: with row security on and no policy, direct access is refused.
alter table game.members enable row level security;
alter table game.packs enable row level security;
alter table game.prompts enable row level security;
alter table game.answers enable row level security;
alter table game.spellings enable row level security;
alter table game.dives enable row level security;
alter table game.steps enable row level security;
alter table game.rejected enable row level security;

-- ---------------------------------------------------------------- rules

create function game.points(t int) returns int language sql immutable set search_path = ''
as $$ select (array[10, 25, 50, 80, 100])[t + 1] $$;

-- "The Pad Thaï!" and "padthai" are the same answer.
-- "C#" is "C Sharp", and the signs in "Nidoran♀" and "Nidoran♂" count as letters.
-- Drops accents, a leading article and punctuation. Plain SQL because not every Postgres has the unaccent extension.
create function game.norm(raw text) returns text language sql immutable set search_path = ''
as $$
  select regexp_replace(
    regexp_replace(
      replace(replace(replace(replace(replace(translate(regexp_replace(regexp_replace(lower(normalize(raw, NFKD)), '[\u0300-\u036f]', '', 'g'), '\y([a-g])#', '\1sharp', 'g'), 'øłđðħıŋʉ♀♂', 'olddhinufm'),
        'þ', 'th'), 'ß', 'ss'), 'æ', 'ae'), 'œ', 'oe'), '&', ' and '),
      '^\s*(the|a|an|ang)\s+', ''),
    '[^a-z0-9]', '', 'g')
$$;

-- The current player, guest or not.
create function game.me() returns uuid language plpgsql stable set search_path = ''
as $$
declare who uuid := auth.uid();
begin
  if who is null then
    raise exception 'Start a dive first.' using errcode = '42501';
  end if;
  return who;
end $$;

-- How many letters to add, drop or swap to turn a into b. Stops counting past max_d and returns more than it.
-- Plain SQL because not every Postgres has the fuzzystrmatch extension.
create function game.typos(a text, b text, max_d int) returns int language plpgsql immutable set search_path = ''
as $$
declare i int := 1;
begin
  while i <= char_length(a) and substr(a, i, 1) = substr(b, i, 1) loop i := i + 1; end loop;
  a := substr(a, i); b := substr(b, i);
  if a = '' or b = '' then return char_length(a) + char_length(b); end if;
  if max_d = 0 then return 1; end if;
  return 1 + least(
    game.typos(substr(a, 2), substr(b, 2), max_d - 1),
    game.typos(substr(a, 2), b, max_d - 1),
    game.typos(a, substr(b, 2), max_d - 1));
end $$;

-- Finds the answers a guess could mean: an exact spelling, else the closest within the typo limit.
create function game.match(p_prompt text, p_norm text) returns setof bigint
language plpgsql stable set search_path = ''
as $$
begin
  return query select s.answer_id from game.spellings s where s.prompt_id = p_prompt and s.norm = p_norm;
  if found then return; end if;
  return query
    with near as (
      select s.answer_id, s.norm,
             case when least(char_length(s.norm), char_length(p_norm)) >= 9 then 2
                  when least(char_length(s.norm), char_length(p_norm)) >= 5 then 1 else 0 end as allowed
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

-- Drift: an answer the Group gives often drops one Tier. Guests do not count.
create function game.tier_now(p_answer bigint) returns int language sql stable set search_path = ''
as $$
  select case when p.plays >= 20 and p.uses >= p.plays * 0.15 then greatest(a.tier - 1, 0) else a.tier end
  from game.answers a,
  lateral (select count(*) as plays, count(*) filter (where s.answer_id = a.id) as uses
           from game.steps s join game.dives d on d.id = s.dive_id join game.members m on m.user_id = d.user_id
           where s.prompt_id = a.prompt_id and s.done_at is not null) p
  where a.id = p_answer
$$;

create function game.close_step(p_dive uuid, p_pos int) returns void language plpgsql set search_path = ''
as $$
begin
  update game.steps set done_at = now() where dive_id = p_dive and pos = p_pos and done_at is null;
  update game.dives d
  set score = (select sum(points) from game.steps where dive_id = p_dive),
      finished_at = case when not exists (select 1 from game.steps where dive_id = p_dive and done_at is null)
                    then coalesce(d.finished_at, now()) end
  where d.id = p_dive;
end $$;

-- Loads one line of supabase/seed.sql. Safe to run again: reviewed answers are kept.
create function game.load_prompt(j jsonb) returns void language plpgsql set search_path = ''
as $$
begin
  insert into game.prompts values (j->>'id', j->>'pack', j->>'text')
  on conflict (id) do update set pack = excluded.pack, body = excluded.body;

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
end $$;

-- ---------------------------------------------------------------- what players can call

create function public.my_profile() returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'guest', not exists (select 1 from auth.users where id = auth.uid() and not is_anonymous),
    'name', (select name from game.members where user_id = auth.uid()),
    'packs', (select jsonb_agg(jsonb_build_object('slug', k.slug, 'name', k.name, 'prompts',
               (select count(*) from game.prompts p where p.pack = k.slug)) order by k.sort) from game.packs k))
$$;

-- Joins the leaderboard. Only for people who logged in.
create function public.set_name(p_name text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id = auth.uid() and not is_anonymous) then
    raise exception 'Log in to join the leaderboard.' using errcode = '42501';
  end if;
  if p_name is null or char_length(trim(p_name)) not between 1 and 24 then raise exception 'Use a name of up to 24 characters.'; end if;
  begin
    insert into game.members (user_id, name) values (auth.uid(), trim(p_name))
    on conflict (user_id) do update set name = excluded.name;
  exception when unique_violation then
    raise exception 'That name is taken. Pick another one.';
  end;
end $$;

create function public.start_dive(p_pack text default null, p_challenge uuid default null) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare me uuid := game.me(); new_id uuid;
begin
  -- Far more than anyone can play, but it stops a script from filling the database.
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
    where p_pack is null or p.pack = p_pack
    order by (select count(*) from game.steps s join game.dives d on d.id = s.dive_id
              where d.user_id = me and s.prompt_id = p.id and s.served_at is not null), random()
    limit 7) picked;
  return new_id;
end $$;

-- Shows the current Prompt and starts its clock. Calling it again does not restart the clock.
create function public.next_prompt(p_dive uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := game.me(); s game.steps; left_s numeric;
begin
  perform 1 from game.dives where id = p_dive and user_id = me for update;
  if not found then raise exception 'That dive is not yours.' using errcode = '42501'; end if;
  loop
    select * into s from game.steps where dive_id = p_dive and done_at is null order by pos limit 1;
    if not found then return null; end if;
    if s.served_at is null then
      update game.steps set served_at = now() where dive_id = p_dive and pos = s.pos;
      s.served_at := now();
    end if;
    left_s := 25 - extract(epoch from now() - s.served_at);
    exit when left_s > 0;
    perform game.close_step(p_dive, s.pos);
  end loop;
  return jsonb_build_object('pos', s.pos, 'seconds', left_s,
    'text', (select body from game.prompts where id = s.prompt_id),
    'pack', (select k.name from game.prompts p join game.packs k on k.slug = p.pack where p.id = s.prompt_id),
    'score', (select score from game.dives where id = p_dive));
end $$;

create function public.submit_answer(p_dive uuid, p_pos int, p_text text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare me uuid := game.me(); s game.steps; n text; hits bigint[]; t int; lbl text;
begin
  perform 1 from game.dives where id = p_dive and user_id = me for update;
  if not found then raise exception 'That dive is not yours.' using errcode = '42501'; end if;
  select * into s from game.steps where dive_id = p_dive and pos = p_pos;
  -- 2 seconds of grace covers a slow connection
  if s.served_at is null or s.done_at is not null or now() > s.served_at + interval '27 seconds' then
    return jsonb_build_object('status', 'late');
  end if;
  n := game.norm(left(p_text, 80));
  if n = '' then return jsonb_build_object('status', 'unknown'); end if;

  hits := array(select game.match(s.prompt_id, n));
  if cardinality(hits) > 1 then return jsonb_build_object('status', 'unclear'); end if;
  if cardinality(hits) = 0 then
    if (select count(*) from game.rejected where dive_id = p_dive and pos = p_pos) < 20 then
      insert into game.rejected (dive_id, pos, body, norm) values (p_dive, p_pos, trim(left(p_text, 80)), n)
      on conflict do nothing;
    end if;
    return jsonb_build_object('status', 'unknown');
  end if;

  t := game.tier_now(hits[1]);
  select label into lbl from game.answers where id = hits[1];
  update game.steps set answer_id = hits[1], answer_label = lbl, tier = t, points = game.points(t)
  where dive_id = p_dive and pos = p_pos;
  perform game.close_step(p_dive, p_pos);
  return jsonb_build_object('status', 'accepted', 'label', lbl, 'tier', t, 'points', game.points(t),
    'score', (select score from game.dives where id = p_dive));
end $$;

-- The clock ran out, or the player gave up on this Prompt.
create function public.end_prompt(p_dive uuid, p_pos int) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from game.dives where id = p_dive and user_id = game.me() for update;
  if not found then raise exception 'That dive is not yours.' using errcode = '42501'; end if;
  if exists (select 1 from game.steps where dive_id = p_dive and pos = p_pos and served_at is not null) then
    perform game.close_step(p_dive, p_pos);
  end if;
end $$;

create function public.dive_result(p_dive uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare d game.dives;
begin
  select * into d from game.dives where id = p_dive and user_id = game.me() and finished_at is not null;
  if not found then raise exception 'That dive is not finished.'; end if;
  return jsonb_build_object('score', d.score, 'pack', d.pack,
    'rival', (select jsonb_build_object('name', m.name, 'score', r.score)
              from game.dives r join game.members m using (user_id) where r.id = d.challenge_of),
    'steps', (select jsonb_agg(jsonb_build_object('pos', s.pos, 'text', p.body, 'label', s.answer_label,
                'tier', s.tier, 'points', s.points,
                'rejected', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'status', r.status) order by r.id), '[]')
                             from game.rejected r where r.dive_id = d.id and r.pos = s.pos)) order by s.pos)
              from game.steps s join game.prompts p on p.id = s.prompt_id where s.dive_id = d.id));
end $$;

create function public.send_for_review(p_rejected bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update game.rejected r set status = 'pending'
  from game.dives d
  where r.id = p_rejected and d.id = r.dive_id and d.user_id = game.me()
    and d.finished_at is not null and r.status = 'rejected';
end $$;

create function public.challenge_info(p_dive uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := auth.uid(); -- empty for a visitor who has not played yet
begin
  return (select jsonb_build_object('name', m.name, 'score', d.score, 'mine', d.user_id is not distinct from me,
            'pack', (select name from game.packs where slug = d.pack),
            'taken', exists (select 1 from game.dives x where x.challenge_of = d.id and x.user_id = me))
          from game.dives d join game.members m using (user_id)
          where d.id = p_dive and d.finished_at is not null);
end $$;

create function public.leaderboard() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := game.me();
begin
  if not exists (select 1 from game.members where user_id = me) then
    raise exception 'Log in to see the leaderboard.' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('name', m.name, 'me', m.user_id = me,
            'week', b.week, 'all', b.best, 'dives', b.dives) order by m.name), '[]')
    from game.members m
    left join lateral (
      select max(score) as best, count(*) as dives,
             -- weeks start on Monday, Manila time
             max(score) filter (where finished_at >= date_trunc('week', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila') as week
      from game.dives d where d.user_id = m.user_id and d.finished_at is not null) b on true);
end $$;

-- ---------------------------------------------------------------- Review, run by the owner's script

create function public.review_list() returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(q), '[]') from (
    select min(r.id) as id, s.prompt_id as prompt, p.body as question, min(r.body) as typed, count(*) as times
    from game.rejected r join game.steps s using (dive_id, pos) join game.prompts p on p.id = s.prompt_id
    where r.status = 'pending' group by s.prompt_id, p.body, r.norm order by 1) q
$$;

-- Settles a Pending Answer everywhere it was sent. A null label denies it.
create function public.review_settle(p_id bigint, p_label text default null, p_tier int default null) returns int
language plpgsql security definer set search_path = ''
as $$
declare pr text; nm text; aid bigint; t int; lbl text; r record; done int := 0;
begin
  select s.prompt_id, x.norm into pr, nm from game.rejected x join game.steps s using (dive_id, pos)
  where x.id = p_id and x.status = 'pending';
  if not found then raise exception 'No pending answer has id %.', p_id; end if;

  if p_label is not null then
    -- An answer we already have only gains a spelling, and keeps its Tier.
    select sp.answer_id into aid from game.spellings sp where sp.prompt_id = pr and sp.norm = game.norm(p_label);
    if aid is null then
      if p_tier is null or p_tier not between 0 and 4 then raise exception 'A new answer needs a tier from 0 to 4.'; end if;
      insert into game.answers (prompt_id, label, tier, source) values (pr, trim(p_label), p_tier, 'review') returning id into aid;
      insert into game.spellings values (pr, game.norm(p_label), aid, 'review');
    end if;
    insert into game.spellings values (pr, nm, aid, 'review') on conflict do nothing;
    select label, game.tier_now(id) into lbl, t from game.answers where id = aid;
  end if;

  for r in select x.id, x.dive_id, x.pos from game.rejected x join game.steps s using (dive_id, pos)
           where s.prompt_id = pr and x.norm = nm and x.status = 'pending' loop
    update game.rejected set status = case when aid is null then 'denied' else 'approved' end where id = r.id;
    if aid is not null then
      -- The player keeps whichever answer was worth more.
      update game.steps set answer_id = aid, answer_label = lbl, tier = t, points = game.points(t)
      where dive_id = r.dive_id and pos = r.pos and points < game.points(t);
      perform game.close_step(r.dive_id, r.pos);
    end if;
    done := done + 1;
  end loop;
  return done;
end $$;

-- ---------------------------------------------------------------- permissions

revoke all on all functions in schema game from public;
revoke all on function
  public.my_profile(), public.set_name(text), public.start_dive(text, uuid),
  public.next_prompt(uuid), public.submit_answer(uuid, int, text), public.end_prompt(uuid, int), public.dive_result(uuid),
  public.send_for_review(bigint), public.challenge_info(uuid), public.leaderboard(),
  public.review_list(), public.review_settle(bigint, text, int)
from public, anon, authenticated;
grant execute on function
  public.my_profile(), public.set_name(text), public.start_dive(text, uuid),
  public.next_prompt(uuid), public.submit_answer(uuid, int, text), public.end_prompt(uuid, int), public.dive_result(uuid),
  public.send_for_review(bigint), public.challenge_info(uuid), public.leaderboard()
to authenticated;
-- Visitors see the packs and who challenged them before they start playing.
grant execute on function public.my_profile(), public.challenge_info(uuid) to anon;
grant execute on function public.review_list(), public.review_settle(bigint, text, int) to service_role;

insert into game.packs values ('food', 'Food', 1), ('geography', 'Geography', 2), ('movies', 'Movies', 3);
