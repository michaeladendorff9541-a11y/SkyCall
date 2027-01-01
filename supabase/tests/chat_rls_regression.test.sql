-- SkyCall chat authorization regression checks.
-- Run against a disposable/local Supabase database with pgTAP enabled:
--   supabase test db
-- This file is read-only: it inspects policies and grants and creates no fixtures.

begin;

select plan(14);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.skycall_chat_conversations'::regclass),
  'conversation table has row-level security enabled'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.skycall_chat_members'::regclass),
  'conversation-members table has row-level security enabled'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.skycall_chat_messages'::regclass),
  'message table has row-level security enabled'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.skycall_chat_connections'::regclass),
  'connection table has row-level security enabled'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'skycall_chat_messages'
      and cmd = 'SELECT'
      and 'authenticated' = any(roles)
  ),
  'authenticated message reads have an explicit policy'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'skycall_chat_messages'
      and cmd = 'SELECT'
      and lower(coalesce(qual, '')) like '%is_temporary = true%'
  ),
  'message read policy excludes non-temporary legacy rows'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'skycall_chat_messages'
      and cmd = 'SELECT'
      and lower(coalesce(qual, '')) like '%is_skycall_chat_member%'
  ),
  'message read policy requires conversation membership'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'skycall_chat_messages'
      and cmd = 'INSERT'
      and 'authenticated' = any(roles)
  ),
  'authenticated message inserts have an explicit policy'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'skycall_chat_messages'
      and cmd = 'INSERT'
      and lower(coalesce(with_check, '')) like '%is_temporary = true%'
      and lower(coalesce(with_check, '')) like '%sender_id =%'
      and lower(coalesce(with_check, '')) like '%auth.uid()%'
      and lower(coalesce(with_check, '')) like '%is_skycall_chat_member%'
  ),
  'message inserts require temporary flag, authenticated sender identity, and conversation membership'
);

select ok(
  not has_table_privilege('authenticated', 'public.skycall_chat_messages', 'UPDATE'),
  'authenticated clients cannot directly update messages'
);

select ok(
  not has_table_privilege('authenticated', 'public.skycall_chat_messages', 'DELETE'),
  'authenticated clients cannot directly delete messages'
);

select ok(
  not has_table_privilege('anon', 'public.skycall_chat_messages', 'SELECT')
  and not has_table_privilege('anon', 'public.skycall_chat_messages', 'INSERT'),
  'anonymous clients cannot read or insert messages'
);

select ok(
  not has_table_privilege('anon', 'public.skycall_chat_messages', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.skycall_chat_messages', 'TRUNCATE')
  and not has_table_privilege('anon', 'public.skycall_chat_messages', 'TRIGGER')
  and not has_table_privilege('authenticated', 'public.skycall_chat_messages', 'TRIGGER')
  and not has_table_privilege('anon', 'public.skycall_chat_messages', 'REFERENCES')
  and not has_table_privilege('authenticated', 'public.skycall_chat_messages', 'REFERENCES'),
  'browser roles have no truncate, trigger, or references privileges on messages'
);

select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'skycall_chat_messages'
      and cmd in ('UPDATE', 'DELETE', 'ALL')
      and 'authenticated' = any(roles)
  ),
  'no authenticated update/delete/all message policy is present'
);

select * from finish();

rollback;
