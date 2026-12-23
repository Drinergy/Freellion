-- Closes two ways to copy a name: an invisible character before an accent, and the blank Braille and tag characters.
create or replace function public.set_name(p_name text) returns void
language plpgsql security definer set search_path = ''
as $$
declare clean text;
begin
  if not exists (select 1 from auth.users where id = auth.uid() and not is_anonymous) then
    raise exception 'Log in to join the leaderboard.' using errcode = '42501';
  end if;
  -- Invisible characters, odd spaces and full-width letters must not make a second "Karl".
  -- Normalised again after they are gone, because one can sit between a letter and its accent.
  clean := trim(regexp_replace(normalize(regexp_replace(normalize(p_name, NFKC),
    '[\u0001-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\u2800\U000e0000-\U000e0fff]', '', 'g'), NFKC), '\s+', ' ', 'g'));
  if clean is null or char_length(clean) not between 1 and 24 then raise exception 'Use a name of up to 24 characters.'; end if;
  begin
    insert into game.members (user_id, name) values (auth.uid(), clean)
    on conflict (user_id) do update set name = excluded.name;
  exception when unique_violation then
    raise exception 'That name is taken. Pick another one.';
  end;
end $$;
