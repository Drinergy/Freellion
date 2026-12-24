-- Lets a player delete their own account. Their name, dives and typed answers go with it.
create function public.delete_account() returns void language sql security definer set search_path = ''
as $$ delete from auth.users where id = auth.uid() $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
