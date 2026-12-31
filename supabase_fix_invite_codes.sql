-- Minimal, data-preserving fix for the invite-code function.
-- Run in the Supabase SQL Editor for project cfntqffrwsjzbfbrbluv.

create or replace function public.create_wishlist_invite()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  wid uuid;
  new_code text;
begin
  select wishlist_id into wid
  from public.wishlist_members
  where user_id = auth.uid()
  order by created_at desc
  limit 1;

  if wid is null then
    raise exception 'No wishlist found for this account';
  end if;

  new_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  insert into public.wishlist_invites (wishlist_id, code, created_by)
  values (wid, new_code, auth.uid());

  return new_code;
end;
$$;

revoke all on function public.create_wishlist_invite() from public, anon;
grant execute on function public.create_wishlist_invite() to authenticated;
