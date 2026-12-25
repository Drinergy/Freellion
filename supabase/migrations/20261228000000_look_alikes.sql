-- The set of Look-alike Prompts this one belongs to, such as 'song' for songs by an artist. Most have none.
alter table game.prompts add column if not exists look_alike text;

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

-- Loads one line of supabase/seed.sql. Safe to run again: reviewed answers are kept.
create or replace function game.load_prompt(j jsonb) returns void language plpgsql set search_path = ''
as $$
declare taught jsonb;
begin
  insert into game.prompts (id, pack, body, look_alike) values (j->>'id', j->>'pack', j->>'text', j->>'like')
  on conflict (id) do update set pack = excluded.pack, body = excluded.body, look_alike = excluded.look_alike, live = true;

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

-- One wrong letter needs 6 letters: "Paris" is not a typo of "Paros".
create or replace function game.match(p_prompt text, p_norm text) returns setof bigint
language plpgsql stable set search_path = ''
as $$
-- "Hotel" does not count as length: "Cebu Hotel" is not a typo of "Nobu Hotel".
declare v_len int := char_length(regexp_replace(p_norm, '^hotel|hotels?$', '', 'g')) - char_length(p_norm);
begin
  return query select s.answer_id from game.spellings s where s.prompt_id = p_prompt and s.norm = p_norm;
  if found then return; end if;
  return query
    with near as (
      select s.answer_id, s.norm,
             case when least(char_length(s.norm), char_length(p_norm)) + v_len >= 9 then 2
                  when least(char_length(s.norm), char_length(p_norm)) + v_len >= 6 then 1 else 0 end as allowed
      from game.spellings s join game.answers a on a.id = s.answer_id
      where s.prompt_id = p_prompt
        and char_length(s.norm) between char_length(p_norm) - 2 and char_length(p_norm) + 2
        -- "Toy Story 5" is not a typo of "Toy Story 4"
        and regexp_replace(s.norm, '\D', '', 'g') = regexp_replace(p_norm, '\D', '', 'g')
        -- "Rocky III" is not a typo of "Rocky II", nor "Rocky II" of "Rocky". The label tells a number from the end of "Phoenix".
        and case when a.label ~ '\m[IVX]+$' then substring(s.norm from '[ivx]*$') = substring(p_norm from '[ivx]*$')
                 else p_norm !~ ('^' || s.norm || '(ii|iii|iv|vi|(?<!v)v|(?<!x)x)$') end
        -- "Black Panther II" can be another spelling of "Wakanda Forever", so two different numbers never match.
        and not (substring(s.norm from '[ivx]*$') <> substring(p_norm from '[ivx]*$')
                 and substring(s.norm from '[ivx]*$') ~ '^(ii|iii|iv|vi|vii|viii|ix)$'
                 and substring(p_norm from '[ivx]*$') ~ '^(ii|iii|iv|v|vi|vii|viii|ix)$')
    ), measured as (
      select answer_id, allowed, game.typos(norm, p_norm, allowed) as d from near where allowed > 0
    ), ok as (
      select * from measured where d <= allowed
    )
    select distinct answer_id from ok where d = (select min(d) from ok);
end $$;
