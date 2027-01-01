-- Private-by-default foundation for SkyCall Discover.
-- Availability is user-maintained until verified provider integrations are added.
create table if not exists public.skycall_discover_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  item_type text not null default 'other'
    check (item_type in ('product','book','movie','series','game','event','place','other')),
  description text not null default ''
    check (char_length(description) <= 2000),
  source_url text,
  release_date date,
  availability_state text not null default 'unknown'
    check (availability_state in ('unknown','upcoming','available','unavailable','delayed')),
  availability_note text not null default ''
    check (char_length(availability_note) <= 500),
  country_code text not null default 'ZA'
    check (country_code ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint skycall_discover_source_https check (
    source_url is null or (
      char_length(source_url) <= 2048 and source_url ~* '^https://'
    )
  )
);

create index if not exists skycall_discover_items_owner_updated_idx
  on public.skycall_discover_items (owner_id, updated_at desc);
create index if not exists skycall_discover_items_owner_type_idx
  on public.skycall_discover_items (owner_id, item_type);

alter table public.skycall_discover_items enable row level security;

drop policy if exists "Owners can read their Discover items" on public.skycall_discover_items;
create policy "Owners can read their Discover items"
  on public.skycall_discover_items
  for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Owners can add their Discover items" on public.skycall_discover_items;
create policy "Owners can add their Discover items"
  on public.skycall_discover_items
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can update their Discover items" on public.skycall_discover_items;
create policy "Owners can update their Discover items"
  on public.skycall_discover_items
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can delete their Discover items" on public.skycall_discover_items;
create policy "Owners can delete their Discover items"
  on public.skycall_discover_items
  for delete to authenticated
  using (owner_id = (select auth.uid()));

create or replace function public.skycall_set_discover_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $function$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$function$;

revoke all on function public.skycall_set_discover_updated_at() from public, anon, authenticated;

drop trigger if exists skycall_discover_items_set_updated_at on public.skycall_discover_items;
create trigger skycall_discover_items_set_updated_at
  before update on public.skycall_discover_items
  for each row execute function public.skycall_set_discover_updated_at();

revoke all on table public.skycall_discover_items from public, anon, authenticated;
grant select, insert, update, delete on table public.skycall_discover_items to authenticated;
