-- The Logbook: a logged-in player's finished dives, newest first, 20 at a time.
-- For the next 20, send the time of the last one you have.
create or replace function public.my_dives(p_before timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := game.me();
begin
  if not exists (select 1 from game.members where user_id = me) then
    raise exception 'Log in to see your dives.' using errcode = '42501';
  end if;
  return (select jsonb_build_object('total', count(*), 'best', coalesce(max(score), 0), 'dives',
      (select coalesce(jsonb_agg(to_jsonb(page) order by page.finished_at desc), '[]') from (
        select d.id, k.name as pack, d.score, d.finished_at
        from game.dives d left join game.packs k on k.slug = d.pack
        where d.user_id = me and d.finished_at is not null and (p_before is null or d.finished_at < p_before)
        order by d.finished_at desc limit 20) page))
    from game.dives where user_id = me and finished_at is not null);
end $$;

revoke all on function public.my_dives(timestamptz) from public, anon;
grant execute on function public.my_dives(timestamptz) to authenticated;
