-- Preserve the existing wishlist access rules while evaluating auth.uid()
-- once per statement instead of once per row.
drop policy if exists "Authenticated members can view wishlists" on public.wishlists;
create policy "Authenticated members can view wishlists"
on public.wishlists
for select
to authenticated
using (
  created_by = (select auth.uid())
  or public.is_wishlist_member(id)
);

drop policy if exists "Authenticated owners can update wishlists" on public.wishlists;
create policy "Authenticated owners can update wishlists"
on public.wishlists
for update
to authenticated
using (
  exists (
    select 1
    from public.wishlist_members m
    where m.wishlist_id = wishlists.id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  )
)
with check (
  exists (
    select 1
    from public.wishlist_members m
    where m.wishlist_id = wishlists.id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  )
);
