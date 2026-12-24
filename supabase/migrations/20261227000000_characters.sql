-- Who each player plays as, guests too. No row means the squid.
create table game.characters (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null
);
alter table game.characters enable row level security;

-- How deep a character lives, in metres. The same list as src/creatures.ts.
create function game.lives_at(p_name text) returns int language sql immutable set search_path = ''
as $$
  select depth from (values ('the squid', 0), ('a sea turtle', 100), ('a seahorse', 300), ('an octopus', 450), ('a manta ray', 650),
    ('a blue whale', 850), ('a moon jelly', 1150), ('a nautilus', 1450), ('an anglerfish', 1900), ('a gulper eel', 2400),
    ('a dumbo octopus', 3100), ('an oarfish', 4000), ('the Freellion', 5500)) c (name, depth) where name = p_name
$$;

-- The deepest a player has been, in metres, in any dive, finished or not.
create function game.deepest(p_user uuid) returns int language sql stable set search_path = ''
as $$ select coalesce(max(score), 0) * 10 from game.dives where user_id = p_user $$;

create function public.set_character(p_name text) returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := game.me();
begin
  if game.lives_at(p_name) is null or game.lives_at(p_name) > game.deepest(me) then
    raise exception 'You have not met that one yet.';
  end if;
  insert into game.characters values (me, p_name) on conflict (user_id) do update set name = excluded.name;
end $$;

create or replace function public.my_profile() returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'guest', not exists (select 1 from auth.users where id = auth.uid() and not is_anonymous),
    'name', (select name from game.members where user_id = auth.uid()),
    'deepest', game.deepest(auth.uid()),
    'character', coalesce((select name from game.characters where user_id = auth.uid()), 'the squid'),
    'packs', (select jsonb_agg(jsonb_build_object('slug', k.slug, 'name', k.name, 'prompts',
               (select count(*) from game.prompts p where p.pack = k.slug and p.live)) order by k.sort) from game.packs k))
$$;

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
      from game.dives d where d.user_id = m.user_id and d.finished_at is not null) b on true);
end $$;

revoke all on function game.lives_at(text), game.deepest(uuid) from public;
revoke all on function public.set_character(text) from public, anon;
grant execute on function public.set_character(text) to authenticated;
