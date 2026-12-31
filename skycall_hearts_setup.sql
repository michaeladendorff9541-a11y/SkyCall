-- SkyCall compatibility + Hearts migration.
-- Additive only: preserves existing product columns and rows.
-- Product aliases let the current app work with the original database schema.

alter table public.products
  add column if not exists description text,
  add column if not exists price numeric,
  add column if not exists min_price numeric,
  add column if not exists max_price numeric,
  add column if not exists sale_percentage numeric not null default 20,
  add column if not exists currency_code text not null default 'INR',
  add column if not exists country_code text not null default 'IN',
  add column if not exists category text not null default 'Wishlist',
  add column if not exists store_location text,
  add column if not exists status text not null default 'wanted';

update public.products
set description = coalesce(description, notes),
    price = coalesce(price, current_price),
    max_price = coalesce(max_price, target_price),
    sale_percentage = coalesce(sale_percentage, alert_discount_percent),
    store_location = coalesce(store_location, store),
    status = coalesce(status, 'wanted')
where description is null
   or price is null
   or max_price is null
   or sale_percentage is null
   or store_location is null
   or status is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.products'::regclass
      and conname = 'products_status_check'
  ) then
    alter table public.products
      add constraint products_status_check check (status in ('wanted','purchased')) not valid;
  end if;
end $$;

create index if not exists products_wishlist_created_idx
  on public.products(wishlist_id, created_at desc);

-- Tighten existing wishlist RPC helpers and remove anonymous access.
create or replace function public.is_wishlist_member(p_wishlist_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.wishlist_members m
    where m.wishlist_id = p_wishlist_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.create_wishlist_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wishlist_id uuid;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;

  select m.wishlist_id into v_wishlist_id
  from public.wishlist_members m
  where m.user_id = auth.uid()
  order by m.created_at desc
  limit 1;

  if v_wishlist_id is null then
    raise exception 'No wishlist found for this account';
  end if;

  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.wishlist_invites(wishlist_id, code, created_by)
  values(v_wishlist_id, v_code, auth.uid());

  return v_code;
end;
$$;

create or replace function public.join_wishlist_with_code(invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wishlist_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;

  select i.wishlist_id into v_wishlist_id
  from public.wishlist_invites i
  where i.code = upper(trim(invite_code))
    and i.expires_at > now()
  order by i.created_at desc
  limit 1;

  if v_wishlist_id is null then
    raise exception 'Invite code is invalid or expired';
  end if;

  insert into public.wishlist_members(wishlist_id, user_id, role)
  values(v_wishlist_id, auth.uid(), 'member')
  on conflict(wishlist_id, user_id) do nothing;

  return v_wishlist_id;
end;
$$;

revoke all on function public.is_wishlist_member(uuid) from public, anon;
revoke all on function public.create_wishlist_invite() from public, anon;
revoke all on function public.join_wishlist_with_code(text) from public, anon;
revoke all on function public.add_wishlist_owner() from public, anon, authenticated;
grant execute on function public.is_wishlist_member(uuid) to authenticated;
grant execute on function public.create_wishlist_invite() to authenticated;
grant execute on function public.join_wishlist_with_code(text) to authenticated;

-- Shared wishlists are private to signed-in members.
drop policy if exists "Members can see products" on public.products;
drop policy if exists "Members can edit products" on public.products;
drop policy if exists "Members can delete products" on public.products;
drop policy if exists "Members can see membership" on public.wishlist_members;
drop policy if exists "Members can view their wishlists" on public.wishlists;
drop policy if exists "Owners can update their wishlist" on public.wishlists;

create policy "Authenticated members can edit products"
on public.products for update to authenticated
using (public.is_wishlist_member(wishlist_id))
with check (public.is_wishlist_member(wishlist_id));

create policy "Authenticated members can delete products"
on public.products for delete to authenticated
using (public.is_wishlist_member(wishlist_id));

create policy "Authenticated members can view wishlists"
on public.wishlists for select to authenticated
using (created_by = auth.uid() or public.is_wishlist_member(id));

create policy "Authenticated owners can update wishlists"
on public.wishlists for update to authenticated
using (exists (
  select 1 from public.wishlist_members m
  where m.wishlist_id = id and m.user_id = auth.uid() and m.role = 'owner'
))
with check (exists (
  select 1 from public.wishlist_members m
  where m.wishlist_id = id and m.user_id = auth.uid() and m.role = 'owner'
));

-- Internal privileged routines live outside the exposed API schema.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table if not exists public.skycall_heart_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  rarity text not null check (rarity in ('common','rare','epic','legendary')),
  note text not null,
  color text not null default '#D98C9B',
  created_at timestamptz not null default now()
);

create table if not exists public.skycall_user_hearts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  heart_type_id uuid not null references public.skycall_heart_types(id),
  source_wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  source_product_id uuid references public.products(id) on delete set null,
  acquired_at timestamptz not null default now()
);

create table if not exists public.skycall_heart_daily_rolls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  roll_date date not null,
  wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  won boolean not null default false,
  heart_instance_id uuid references public.skycall_user_hearts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(user_id, roll_date)
);

create table if not exists public.skycall_heart_gifts (
  id uuid primary key default gen_random_uuid(),
  heart_instance_id uuid not null references public.skycall_user_hearts(id) on delete cascade,
  wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check(sender_id <> recipient_id)
);

create index if not exists skycall_hearts_owner_idx
  on public.skycall_user_hearts(owner_id, acquired_at desc);
create index if not exists skycall_gifts_recipient_idx
  on public.skycall_heart_gifts(recipient_id, status, created_at desc);
create unique index if not exists skycall_one_pending_gift_per_heart
  on public.skycall_heart_gifts(heart_instance_id) where status = 'pending';

alter table public.skycall_heart_types enable row level security;
alter table public.skycall_user_hearts enable row level security;
alter table public.skycall_heart_daily_rolls enable row level security;
alter table public.skycall_heart_gifts enable row level security;

drop policy if exists "Signed-in users can view heart designs" on public.skycall_heart_types;
create policy "Signed-in users can view heart designs"
on public.skycall_heart_types for select to authenticated using (true);

drop policy if exists "Users can view their own hearts" on public.skycall_user_hearts;
create policy "Users can view their own hearts"
on public.skycall_user_hearts for select to authenticated using (owner_id = auth.uid());

drop policy if exists "Users can view their own daily rolls" on public.skycall_heart_daily_rolls;
create policy "Users can view their own daily rolls"
on public.skycall_heart_daily_rolls for select to authenticated using (user_id = auth.uid());

drop policy if exists "Gift participants can view gifts" on public.skycall_heart_gifts;
create policy "Gift participants can view gifts"
on public.skycall_heart_gifts for select to authenticated
using (sender_id = auth.uid() or recipient_id = auth.uid());

revoke all on public.skycall_heart_types, public.skycall_user_hearts,
  public.skycall_heart_daily_rolls, public.skycall_heart_gifts
from anon, authenticated;
grant select on public.skycall_heart_types, public.skycall_user_hearts,
  public.skycall_heart_daily_rolls, public.skycall_heart_gifts to authenticated;

insert into public.skycall_heart_types(slug,name,rarity,note,color) values
('little-promise','Little Promise','common','I love you, just as you are.','#D98C9B'),
('favourite-hello','Favourite Hello','common','You are my favourite hello.','#E6A2A7'),
('everyday-sweetness','Everyday Sweetness','common','You make ordinary days feel lovely.','#D98983'),
('pocket-heart','Pocket Heart','common','A little heart, with a lot of love.','#E8A7B0'),
('warm-place','Warm Place','rare','You make the world feel a little softer.','#DFA77F'),
('soft-return','Soft Return','rare','My thoughts always find their way back to you.','#D58C83'),
('chosen-company','Chosen Company','rare','I would choose your company on any kind of day.','#C98F9D'),
('lighter-days','Lighter Days','rare','You make even the busiest days feel lighter.','#D9A17D'),
('close-at-heart','Close at Heart','epic','No matter the distance, you are close to my heart.','#A99ACD'),
('quiet-wonder','Quiet Wonder','epic','You are one of my favourite little wonders.','#A78CB9'),
('always-choose','Always Choose','epic','Of all the ways to say it, I still choose you.','#9C91C8'),
('wherever-we-go','Wherever We Go','epic','Wherever life wanders, my heart remembers you.','#B39ACD'),
('home-in-you','Home in You','legendary','With you, even the quiet feels like home.','#D4AD58'),
('one-feeling','One Feeling','legendary','If I could keep one feeling, it would be loving you.','#C9A04E'),
('favourite-wonder','Favourite Wonder','legendary','Of all the little wonders, you are my favourite.','#E0BD70'),
('heart-finds-you','My Heart Finds You','legendary','My heart finds its way back to you.','#D9B45D')
on conflict(slug) do nothing;

create or replace function private.skycall_award_heart_on_product()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_roll_id uuid;
  v_type public.skycall_heart_types%rowtype;
  v_roll double precision;
  v_rarity double precision;
  v_heart_id uuid;
  v_today date := (now() at time zone 'UTC')::date;
begin
  if auth.uid() is null or auth.uid() <> new.created_by then
    return new;
  end if;

  insert into public.skycall_heart_daily_rolls(user_id, roll_date, wishlist_id, product_id)
  values(new.created_by, v_today, new.wishlist_id, new.id)
  on conflict(user_id, roll_date) do nothing
  returning id into v_roll_id;

  if v_roll_id is null then
    return new;
  end if;

  -- One 20% discovery roll per signed-in user per UTC day.
  v_roll := pg_catalog.random();
  if v_roll >= 0.20 then
    return new;
  end if;

  -- Rarity is a separate roll: common 65%, rare 23%, epic 10%, legendary 2%.
  v_rarity := pg_catalog.random();
  if v_rarity < 0.65 then
    select * into v_type from public.skycall_heart_types
      where rarity = 'common' order by pg_catalog.random() limit 1;
  elsif v_rarity < 0.88 then
    select * into v_type from public.skycall_heart_types
      where rarity = 'rare' order by pg_catalog.random() limit 1;
  elsif v_rarity < 0.98 then
    select * into v_type from public.skycall_heart_types
      where rarity = 'epic' order by pg_catalog.random() limit 1;
  else
    select * into v_type from public.skycall_heart_types
      where rarity = 'legendary' order by pg_catalog.random() limit 1;
  end if;

  if v_type.id is not null then
    insert into public.skycall_user_hearts(owner_id, heart_type_id, source_wishlist_id, source_product_id)
    values(new.created_by, v_type.id, new.wishlist_id, new.id)
    returning id into v_heart_id;

    update public.skycall_heart_daily_rolls
    set won = true, heart_instance_id = v_heart_id
    where id = v_roll_id;
  end if;

  return new;
end;
$$;

drop trigger if exists skycall_product_heart_drop on public.products;
create trigger skycall_product_heart_drop
after insert on public.products
for each row execute function private.skycall_award_heart_on_product();

create or replace function private.get_my_heart_discovery(p_product_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;

  select case when r.won then
    pg_catalog.jsonb_build_object(
      'won', true, 'heart_id', h.id, 'name', t.name,
      'rarity', t.rarity, 'note', t.note, 'color', t.color
    )
    else pg_catalog.jsonb_build_object('won', false)
  end
  into v_result
  from public.skycall_heart_daily_rolls r
  left join public.skycall_user_hearts h on h.id = r.heart_instance_id
  left join public.skycall_heart_types t on t.id = h.heart_type_id
  where r.user_id = auth.uid() and r.product_id = p_product_id
  limit 1;

  return coalesce(v_result, pg_catalog.jsonb_build_object('won', false));
end;
$$;

create or replace function private.get_my_skycall_hearts(p_wishlist_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;
  if not public.is_wishlist_member(p_wishlist_id) then
    raise exception 'You are not a member of this shared wishlist';
  end if;

  select pg_catalog.jsonb_build_object(
    'hearts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', h.id, 'name', t.name, 'rarity', t.rarity,
        'note', t.note, 'color', t.color, 'acquired_at', h.acquired_at
      ) order by h.acquired_at desc)
      from public.skycall_user_hearts h
      join public.skycall_heart_types t on t.id = h.heart_type_id
      where h.owner_id = auth.uid() and h.source_wishlist_id = p_wishlist_id
    ), '[]'::jsonb),
    'incoming', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'gift_id', g.id, 'heart_id', h.id, 'name', t.name,
        'rarity', t.rarity, 'note', t.note, 'color', t.color, 'sender_id', g.sender_id
      ) order by g.created_at desc)
      from public.skycall_heart_gifts g
      join public.skycall_user_hearts h on h.id = g.heart_instance_id
      join public.skycall_heart_types t on t.id = h.heart_type_id
      where g.recipient_id = auth.uid()
        and g.wishlist_id = p_wishlist_id and g.status = 'pending'
    ), '[]'::jsonb),
    'collaborators', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('user_id', m.user_id) order by m.created_at)
      from public.wishlist_members m
      where m.wishlist_id = p_wishlist_id and m.user_id <> auth.uid()
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

create or replace function private.send_skycall_heart(
  p_heart_id uuid, p_recipient_id uuid, p_wishlist_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gift_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;
  if p_recipient_id = auth.uid() then
    raise exception 'You cannot send a heart to yourself';
  end if;
  if not public.is_wishlist_member(p_wishlist_id)
     or not exists (
       select 1 from public.wishlist_members
       where wishlist_id = p_wishlist_id and user_id = p_recipient_id
     ) then
    raise exception 'Both people must belong to this shared wishlist';
  end if;
  if not exists (
    select 1 from public.skycall_user_hearts
    where id = p_heart_id and owner_id = auth.uid()
      and source_wishlist_id = p_wishlist_id
  ) then
    raise exception 'That heart is not in your collection';
  end if;

  insert into public.skycall_heart_gifts(heart_instance_id, wishlist_id, sender_id, recipient_id)
  values(p_heart_id, p_wishlist_id, auth.uid(), p_recipient_id)
  returning id into v_gift_id;

  return v_gift_id;
exception
  when unique_violation then
    raise exception 'That heart already has a pending gift';
end;
$$;

create or replace function private.respond_skycall_heart_gift(p_gift_id uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gift public.skycall_heart_gifts%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;

  select * into v_gift
  from public.skycall_heart_gifts
  where id = p_gift_id
  for update;

  if v_gift.id is null or v_gift.recipient_id <> auth.uid() then
    raise exception 'Gift not found';
  end if;
  if v_gift.status <> 'pending' then
    raise exception 'This gift has already been answered';
  end if;
  if not public.is_wishlist_member(v_gift.wishlist_id)
     or not exists (
       select 1 from public.wishlist_members
       where wishlist_id = v_gift.wishlist_id and user_id = v_gift.sender_id
     ) then
    raise exception 'Both people must still belong to this shared wishlist';
  end if;

  if p_accept then
    update public.skycall_user_hearts
    set owner_id = auth.uid()
    where id = v_gift.heart_instance_id
      and owner_id = v_gift.sender_id
      and source_wishlist_id = v_gift.wishlist_id;

    if not found then
      raise exception 'This heart is no longer available to transfer';
    end if;

    update public.skycall_heart_gifts
    set status = 'accepted', responded_at = now()
    where id = p_gift_id;
  else
    update public.skycall_heart_gifts
    set status = 'declined', responded_at = now()
    where id = p_gift_id;
  end if;

  return true;
end;
$$;

-- Public RPC wrappers are invoker functions; privileged work stays private.
create or replace function public.get_my_heart_discovery(p_product_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.get_my_heart_discovery(p_product_id); $$;

create or replace function public.get_my_skycall_hearts(p_wishlist_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.get_my_skycall_hearts(p_wishlist_id); $$;

create or replace function public.send_skycall_heart(p_heart_id uuid, p_recipient_id uuid, p_wishlist_id uuid)
returns uuid language sql security invoker set search_path = ''
as $$ select private.send_skycall_heart(p_heart_id, p_recipient_id, p_wishlist_id); $$;

create or replace function public.respond_skycall_heart_gift(p_gift_id uuid, p_accept boolean)
returns boolean language sql security invoker set search_path = ''
as $$ select private.respond_skycall_heart_gift(p_gift_id, p_accept); $$;

revoke all on function private.skycall_award_heart_on_product() from public, anon, authenticated;
revoke all on function private.get_my_heart_discovery(uuid) from public, anon, authenticated;
revoke all on function private.get_my_skycall_hearts(uuid) from public, anon, authenticated;
revoke all on function private.send_skycall_heart(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function private.respond_skycall_heart_gift(uuid, boolean) from public, anon, authenticated;
grant execute on function private.get_my_heart_discovery(uuid) to authenticated;
grant execute on function private.get_my_skycall_hearts(uuid) to authenticated;
grant execute on function private.send_skycall_heart(uuid, uuid, uuid) to authenticated;
grant execute on function private.respond_skycall_heart_gift(uuid, boolean) to authenticated;

revoke all on function public.get_my_heart_discovery(uuid) from public, anon;
revoke all on function public.get_my_skycall_hearts(uuid) from public, anon;
revoke all on function public.send_skycall_heart(uuid, uuid, uuid) from public, anon;
revoke all on function public.respond_skycall_heart_gift(uuid, boolean) from public, anon;
grant execute on function public.get_my_heart_discovery(uuid) to authenticated;
grant execute on function public.get_my_skycall_hearts(uuid) to authenticated;
grant execute on function public.send_skycall_heart(uuid, uuid, uuid) to authenticated;
grant execute on function public.respond_skycall_heart_gift(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';


-- Policy cleanup: remove older permissive rules that would override owner-only edits.
drop policy if exists "Members can update their wishlists" on public.wishlists;
drop policy if exists "Signed-in users can create a wishlist" on public.wishlists;
drop policy if exists "Authenticated users can create wishlists" on public.wishlists;
create policy "Authenticated users can create wishlists"
on public.wishlists for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "Users can add themselves as first member" on public.wishlist_members;
create policy "Users can add themselves as first member"
on public.wishlist_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.wishlists w
    where w.id = wishlist_members.wishlist_id
      and w.created_by = (select auth.uid())
  )
);

drop policy if exists "Members can add products" on public.products;
create policy "Members can add products"
on public.products for insert to authenticated
with check (
  public.is_wishlist_member(wishlist_id)
  and created_by = (select auth.uid())
);

-- Supporting indexes for common lookups and foreign-key joins.
create index if not exists products_created_by_idx on public.products(created_by);
create index if not exists skycall_daily_roll_heart_idx on public.skycall_heart_daily_rolls(heart_instance_id);
create index if not exists skycall_daily_roll_product_idx on public.skycall_heart_daily_rolls(product_id);
create index if not exists skycall_daily_roll_wishlist_idx on public.skycall_heart_daily_rolls(wishlist_id);
create index if not exists skycall_gifts_sender_idx on public.skycall_heart_gifts(sender_id);
create index if not exists skycall_gifts_wishlist_idx on public.skycall_heart_gifts(wishlist_id);
create index if not exists skycall_hearts_type_idx on public.skycall_user_hearts(heart_type_id);
create index if not exists skycall_hearts_product_idx on public.skycall_user_hearts(source_product_id);
create index if not exists wishlist_invites_creator_idx on public.wishlist_invites(created_by);
create index if not exists wishlist_invites_wishlist_idx on public.wishlist_invites(wishlist_id);
create index if not exists wishlist_members_user_idx on public.wishlist_members(user_id);
create index if not exists wishlists_created_by_idx on public.wishlists(created_by);

notify pgrst, 'reload schema';

-- Keep privileged wishlist operations private; expose only invoker wrappers.
create or replace function private.is_wishlist_member(p_wishlist_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.wishlist_members m
    where m.wishlist_id = p_wishlist_id and m.user_id = auth.uid()
  );
$$;

create or replace function private.create_wishlist_invite()
returns text language plpgsql security definer set search_path = ''
as $$
declare v_wishlist_id uuid; v_code text;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select m.wishlist_id into v_wishlist_id
  from public.wishlist_members m where m.user_id=auth.uid()
  order by m.created_at desc limit 1;
  if v_wishlist_id is null then raise exception 'No wishlist found for this account'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.wishlist_invites(wishlist_id,code,created_by)
  values(v_wishlist_id,v_code,auth.uid());
  return v_code;
end;
$$;

create or replace function private.join_wishlist_with_code(invite_code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_wishlist_id uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select i.wishlist_id into v_wishlist_id
  from public.wishlist_invites i
  where i.code=upper(trim(invite_code)) and i.expires_at>now()
  order by i.created_at desc limit 1;
  if v_wishlist_id is null then raise exception 'Invite code is invalid or expired'; end if;
  insert into public.wishlist_members(wishlist_id,user_id,role)
  values(v_wishlist_id,auth.uid(),'member')
  on conflict(wishlist_id,user_id) do nothing;
  return v_wishlist_id;
end;
$$;

create or replace function public.is_wishlist_member(p_wishlist_id uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_wishlist_member(p_wishlist_id); $$;
create or replace function public.create_wishlist_invite()
returns text language sql security invoker set search_path = ''
as $$ select private.create_wishlist_invite(); $$;
create or replace function public.join_wishlist_with_code(invite_code text)
returns uuid language sql security invoker set search_path = ''
as $$ select private.join_wishlist_with_code(invite_code); $$;

revoke all on function private.is_wishlist_member(uuid) from public,anon,authenticated;
revoke all on function private.create_wishlist_invite() from public,anon,authenticated;
revoke all on function private.join_wishlist_with_code(text) from public,anon,authenticated;
grant execute on function private.is_wishlist_member(uuid) to authenticated;
grant execute on function private.create_wishlist_invite() to authenticated;
grant execute on function private.join_wishlist_with_code(text) to authenticated;
revoke all on function public.is_wishlist_member(uuid) from public,anon;
revoke all on function public.create_wishlist_invite() from public,anon;
revoke all on function public.join_wishlist_with_code(text) from public,anon;
grant execute on function public.is_wishlist_member(uuid) to authenticated;
grant execute on function public.create_wishlist_invite() to authenticated;
grant execute on function public.join_wishlist_with_code(text) to authenticated;

drop policy if exists "Members can update their wishlists" on public.wishlists;
drop policy if exists "Signed-in users can create a wishlist" on public.wishlists;
drop policy if exists "Authenticated users can create wishlists" on public.wishlists;
create policy "Authenticated users can create wishlists"
on public.wishlists for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "Users can view their own hearts" on public.skycall_user_hearts;
create policy "Users can view their own hearts"
on public.skycall_user_hearts for select to authenticated
using (owner_id = (select auth.uid()));
drop policy if exists "Users can view their own daily rolls" on public.skycall_heart_daily_rolls;
create policy "Users can view their own daily rolls"
on public.skycall_heart_daily_rolls for select to authenticated
using (user_id = (select auth.uid()));
drop policy if exists "Gift participants can view gifts" on public.skycall_heart_gifts;
create policy "Gift participants can view gifts"
on public.skycall_heart_gifts for select to authenticated
using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));

create index if not exists skycall_hearts_source_wishlist_idx
on public.skycall_user_hearts(source_wishlist_id);

notify pgrst, 'reload schema';
