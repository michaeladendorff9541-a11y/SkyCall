-- SkyCall Hearts: isolated collectible system.
-- Run once in Supabase SQL Editor. Does not alter existing wishlist tables or columns.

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
  unique(user_id,roll_date)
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

create index if not exists skycall_hearts_owner_idx on public.skycall_user_hearts(owner_id,acquired_at desc);
create index if not exists skycall_gifts_recipient_idx on public.skycall_heart_gifts(recipient_id,status,created_at desc);
create unique index if not exists skycall_one_pending_gift_per_heart on public.skycall_heart_gifts(heart_instance_id) where status='pending';

alter table public.skycall_heart_types enable row level security;
alter table public.skycall_user_hearts enable row level security;
alter table public.skycall_heart_daily_rolls enable row level security;
alter table public.skycall_heart_gifts enable row level security;

drop policy if exists "Signed-in users can view heart designs" on public.skycall_heart_types;
create policy "Signed-in users can view heart designs" on public.skycall_heart_types for select to authenticated using(true);
drop policy if exists "Users can view their own hearts" on public.skycall_user_hearts;
create policy "Users can view their own hearts" on public.skycall_user_hearts for select to authenticated using(owner_id=auth.uid());
drop policy if exists "Users can view their own daily rolls" on public.skycall_heart_daily_rolls;
create policy "Users can view their own daily rolls" on public.skycall_heart_daily_rolls for select to authenticated using(user_id=auth.uid());
drop policy if exists "Gift participants can view gifts" on public.skycall_heart_gifts;
create policy "Gift participants can view gifts" on public.skycall_heart_gifts for select to authenticated using(sender_id=auth.uid() or recipient_id=auth.uid());

grant select on public.skycall_heart_types,public.skycall_user_hearts,public.skycall_heart_daily_rolls,public.skycall_heart_gifts to authenticated;
revoke insert,update,delete on public.skycall_heart_types,public.skycall_user_hearts,public.skycall_heart_daily_rolls,public.skycall_heart_gifts from anon,authenticated;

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

create or replace function public.skycall_award_heart_on_product()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_roll_id uuid;
  v_type public.skycall_heart_types%rowtype;
  v_drop double precision;
  v_rarity double precision;
  v_heart_id uuid;
  v_today date := (now() at time zone 'UTC')::date;
begin
  if auth.uid() is null or auth.uid() <> new.created_by then return new; end if;

  insert into public.skycall_heart_daily_rolls(user_id,roll_date,wishlist_id,product_id)
  values(new.created_by,v_today,new.wishlist_id,new.id)
  on conflict(user_id,roll_date) do nothing
  returning id into v_roll_id;

  if v_roll_id is null then return new; end if;

  -- A 20% daily discovery chance; rarity is a separate independent roll.
  v_drop := random();
  if v_drop >= 0.20 then return new; end if;

  v_rarity := random();
  if v_rarity < 0.65 then
    select * into v_type from public.skycall_heart_types where rarity='common' order by random() limit 1;
  elsif v_rarity < 0.88 then
    select * into v_type from public.skycall_heart_types where rarity='rare' order by random() limit 1;
  elsif v_rarity < 0.98 then
    select * into v_type from public.skycall_heart_types where rarity='epic' order by random() limit 1;
  else
    select * into v_type from public.skycall_heart_types where rarity='legendary' order by random() limit 1;
  end if;

  if v_type.id is not null then
    insert into public.skycall_user_hearts(owner_id,heart_type_id,source_wishlist_id,source_product_id)
    values(new.created_by,v_type.id,new.wishlist_id,new.id) returning id into v_heart_id;
    update public.skycall_heart_daily_rolls set won=true,heart_instance_id=v_heart_id where id=v_roll_id;
  end if;
  return new;
end $$;

drop trigger if exists skycall_product_heart_drop on public.products;
create trigger skycall_product_heart_drop after insert on public.products
for each row execute function public.skycall_award_heart_on_product();

create or replace function public.get_my_heart_discovery(p_product_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select case when r.won then jsonb_build_object('won',true,'heart_id',h.id,'name',t.name,'rarity',t.rarity,'note',t.note,'color',t.color)
    else jsonb_build_object('won',false) end
  into v_result
  from public.skycall_heart_daily_rolls r
  left join public.skycall_user_hearts h on h.id=r.heart_instance_id
  left join public.skycall_heart_types t on t.id=h.heart_type_id
  where r.user_id=auth.uid() and r.product_id=p_product_id
  order by r.created_at desc limit 1;
  return coalesce(v_result,jsonb_build_object('won',false));
end $$;

create or replace function public.get_my_skycall_hearts(p_wishlist_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if not public.is_wishlist_member(p_wishlist_id) then raise exception 'You are not a member of this shared wishlist'; end if;

  select jsonb_build_object(
    'hearts',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'name',t.name,'rarity',t.rarity,'note',t.note,'color',t.color,'acquired_at',h.acquired_at) order by h.acquired_at desc)
      from public.skycall_user_hearts h join public.skycall_heart_types t on t.id=h.heart_type_id
      where h.owner_id=auth.uid() and h.source_wishlist_id=p_wishlist_id),'[]'::jsonb),
    'incoming',coalesce((select jsonb_agg(jsonb_build_object('gift_id',g.id,'heart_id',h.id,'name',t.name,'rarity',t.rarity,'note',t.note,'color',t.color,'sender_id',g.sender_id) order by g.created_at desc)
      from public.skycall_heart_gifts g join public.skycall_user_hearts h on h.id=g.heart_instance_id
      join public.skycall_heart_types t on t.id=h.heart_type_id
      where g.recipient_id=auth.uid() and g.wishlist_id=p_wishlist_id and g.status='pending'),'[]'::jsonb),
    'collaborators',coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id) order by m.created_at)
      from public.wishlist_members m where m.wishlist_id=p_wishlist_id and m.user_id<>auth.uid()),'[]'::jsonb)
  ) into v_result;
  return v_result;
end $$;

create or replace function public.send_skycall_heart(p_heart_id uuid,p_recipient_id uuid,p_wishlist_id uuid)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_gift_id uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if p_recipient_id=auth.uid() then raise exception 'You cannot send a heart to yourself'; end if;
  if not public.is_wishlist_member(p_wishlist_id) or not exists(select 1 from public.wishlist_members where wishlist_id=p_wishlist_id and user_id=p_recipient_id) then
    raise exception 'Both people must belong to this shared wishlist';
  end if;
  if not exists(select 1 from public.skycall_user_hearts where id=p_heart_id and owner_id=auth.uid() and source_wishlist_id=p_wishlist_id) then
    raise exception 'That heart is not in your collection';
  end if;
  if exists(select 1 from public.skycall_heart_gifts where heart_instance_id=p_heart_id and status='pending') then
    raise exception 'That heart already has a pending gift';
  end if;
  insert into public.skycall_heart_gifts(heart_instance_id,wishlist_id,sender_id,recipient_id)
  values(p_heart_id,p_wishlist_id,auth.uid(),p_recipient_id) returning id into v_gift_id;
  return v_gift_id;
end $$;

create or replace function public.respond_skycall_heart_gift(p_gift_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_gift public.skycall_heart_gifts%rowtype;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into v_gift from public.skycall_heart_gifts where id=p_gift_id for update;
  if v_gift.id is null or v_gift.recipient_id<>auth.uid() then raise exception 'Gift not found'; end if;
  if v_gift.status<>'pending' then raise exception 'This gift has already been answered'; end if;
  if not public.is_wishlist_member(v_gift.wishlist_id)
     or not exists(select 1 from public.wishlist_members where wishlist_id=v_gift.wishlist_id and user_id=v_gift.sender_id) then
    raise exception 'Both people must still belong to this shared wishlist';
  end if;
  if p_accept then
    update public.skycall_user_hearts set owner_id=auth.uid()
      where id=v_gift.heart_instance_id and owner_id=v_gift.sender_id and source_wishlist_id=v_gift.wishlist_id;
    if not found then raise exception 'This heart is no longer available to transfer'; end if;
    update public.skycall_heart_gifts set status='accepted',responded_at=now() where id=p_gift_id;
  else
    update public.skycall_heart_gifts set status='declined',responded_at=now() where id=p_gift_id;
  end if;
  return true;
end $$;

revoke all on function public.skycall_award_heart_on_product() from public,anon,authenticated;
revoke all on function public.get_my_heart_discovery(uuid) from public,anon;
revoke all on function public.get_my_skycall_hearts(uuid) from public,anon;
revoke all on function public.send_skycall_heart(uuid,uuid,uuid) from public,anon;
revoke all on function public.respond_skycall_heart_gift(uuid,boolean) from public,anon;
grant execute on function public.get_my_heart_discovery(uuid) to authenticated;
grant execute on function public.get_my_skycall_hearts(uuid) to authenticated;
grant execute on function public.send_skycall_heart(uuid,uuid,uuid) to authenticated;
grant execute on function public.respond_skycall_heart_gift(uuid,boolean) to authenticated;
