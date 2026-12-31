-- SKYCall database setup for Supabase
-- Run this whole file in Supabase > SQL Editor > New query > Run.
create extension if not exists pgcrypto;

create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our Wishlist',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.wishlist_members (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  unique (wishlist_id,user_id)
);

-- Bring an existing membership table up to date without removing memberships.
alter table public.wishlist_members
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  price numeric(12,2),
  min_price numeric(12,2),
  max_price numeric(12,2),
  sale_percentage integer not null default 20 check (sale_percentage between 1 and 100),
  currency_code text not null default 'INR',
  country_code text not null default 'IN' check (country_code in ('IN','AU','ZA')),
  product_url text,
  image_url text,
  category text default 'Wishlist',
  store_location text,
  status text not null default 'wanted' check (status in ('wanted','purchased')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add wishlist shopping preferences to existing product tables without losing data.
alter table public.products
  add column if not exists min_price numeric(12,2),
  add column if not exists max_price numeric(12,2),
  add column if not exists sale_percentage integer not null default 20,
  add column if not exists currency_code text not null default 'INR',
  add column if not exists country_code text not null default 'IN';

create table if not exists public.wishlist_invites (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  code text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);

alter table public.wishlists enable row level security;
alter table public.wishlist_members enable row level security;
alter table public.products enable row level security;
alter table public.wishlist_invites enable row level security;

create or replace function public.is_wishlist_member(p_wishlist_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.wishlist_members m where m.wishlist_id=p_wishlist_id and m.user_id=auth.uid()) $$;

drop policy if exists "Members can view their wishlists" on public.wishlists;
create policy "Members can view their wishlists" on public.wishlists for select using (created_by=auth.uid() or public.is_wishlist_member(id));
drop policy if exists "Signed-in users can create a wishlist" on public.wishlists;
create policy "Signed-in users can create a wishlist" on public.wishlists for insert to authenticated with check (created_by=auth.uid());
drop policy if exists "Owners can update their wishlist" on public.wishlists;
create policy "Owners can update their wishlist" on public.wishlists for update using (exists(select 1 from wishlist_members m where m.wishlist_id=id and m.user_id=auth.uid() and m.role='owner')) with check (exists(select 1 from wishlist_members m where m.wishlist_id=id and m.user_id=auth.uid() and m.role='owner'));

drop policy if exists "Members can see membership" on public.wishlist_members;
create policy "Members can see membership" on public.wishlist_members for select using (public.is_wishlist_member(wishlist_id));
drop policy if exists "Users can add themselves as first member" on public.wishlist_members;
create policy "Users can add themselves as first member" on public.wishlist_members for insert to authenticated with check (user_id=auth.uid() and exists(select 1 from wishlists w where w.id=wishlist_id and w.created_by=auth.uid()));
drop policy if exists "Members can see products" on public.products;
create policy "Members can see products" on public.products for select using (public.is_wishlist_member(wishlist_id));
drop policy if exists "Members can add products" on public.products;
create policy "Members can add products" on public.products for insert to authenticated with check (public.is_wishlist_member(wishlist_id) and created_by=auth.uid());
drop policy if exists "Members can edit products" on public.products;
create policy "Members can edit products" on public.products for update using (public.is_wishlist_member(wishlist_id)) with check (public.is_wishlist_member(wishlist_id));
drop policy if exists "Members can delete products" on public.products;
create policy "Members can delete products" on public.products for delete using (public.is_wishlist_member(wishlist_id));

create or replace function public.create_wishlist_invite()
returns text language plpgsql security definer set search_path=public
as $$
declare wid uuid; new_code text;
begin
  select wishlist_id into wid from public.wishlist_members where user_id=auth.uid() order by created_at desc limit 1;
  if wid is null then raise exception 'No wishlist found for this account'; end if;
  new_code := upper(encode(gen_random_bytes(5),'hex'));
  insert into public.wishlist_invites(wishlist_id,code,created_by) values(wid,new_code,auth.uid());
  return new_code;
end $$;

create or replace function public.join_wishlist_with_code(invite_code text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare wid uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select wishlist_id into wid from public.wishlist_invites
   where code=upper(trim(invite_code)) and expires_at>now()
   order by created_at desc limit 1;
  if wid is null then raise exception 'Invite code is invalid or expired'; end if;
  insert into public.wishlist_members(wishlist_id,user_id,role)
  values(wid,auth.uid(),'member') on conflict(wishlist_id,user_id) do nothing;
  return wid;
end $$;

-- Remove default PUBLIC/anonymous execution from privileged functions.
revoke all on function public.create_wishlist_invite() from public, anon;
revoke all on function public.join_wishlist_with_code(text) from public, anon;
revoke all on function public.is_wishlist_member(uuid) from public, anon;
grant execute on function public.create_wishlist_invite() to authenticated;
grant execute on function public.join_wishlist_with_code(text) to authenticated;
grant execute on function public.is_wishlist_member(uuid) to authenticated;

-- Allow signed-in app users to reach these tables; RLS policies still scope rows.
grant select, insert on public.wishlists to authenticated;
grant select, insert on public.wishlist_members to authenticated;
grant select, insert, update, delete on public.products to authenticated;
