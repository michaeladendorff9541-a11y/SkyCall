-- Two-user integration tests for chat RLS.
-- Run ONLY against a disposable/local Supabase database:
--   supabase test db
-- Never run this fixture script against production.
--
-- Fixtures are inserted as the database test owner, then all assertions run
-- under the authenticated role with Supabase JWT claim settings. The outer
-- transaction is rolled back so no test users or conversations persist.

begin;

select plan(7);

-- Deterministic fixture IDs make failures reproducible. These accounts exist
-- only inside this transaction and must be absent from any real environment.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  is_sso_user, is_anonymous
) values
  ('a1000000-0000-4000-8000-000000000001','authenticated','authenticated','rls-a@example.invalid','',now(),'{}','{}',now(),now(),false,false),
  ('a1000000-0000-4000-8000-000000000002','authenticated','authenticated','rls-b@example.invalid','',now(),'{}','{}',now(),now(),false,false),
  ('a1000000-0000-4000-8000-000000000003','authenticated','authenticated','rls-outsider@example.invalid','',now(),'{}','{}',now(),now(),false,false);

insert into public.skycall_chat_connections (requester_id, addressee_id, status)
values
  ('a1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002','accepted');

insert into public.skycall_chat_conversations (id, kind, created_by)
values ('c1000000-0000-4000-8000-000000000001','direct','a1000000-0000-4000-8000-000000000001');

insert into public.skycall_chat_members (conversation_id,user_id)
values
  ('c1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001'),
  ('c1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002');

insert into public.skycall_chat_messages
  (id,conversation_id,sender_id,body,is_temporary)
values
  ('d1000000-0000-4000-8000-000000000001',
   'c1000000-0000-4000-8000-000000000001',
   'a1000000-0000-4000-8000-000000000001',
   'member-only fixture message',true);

-- User B is a legitimate member and must see the message.
set local role authenticated;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
select ok(
  (select count(*) = 1 from public.skycall_chat_messages
   where id='d1000000-0000-4000-8000-000000000001'),
  'conversation member can read the temporary message'
);

-- User C is authenticated but is not a member and must see zero rows.
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000003',true);
select ok(
  (select count(*) = 0 from public.skycall_chat_messages
   where id='d1000000-0000-4000-8000-000000000001'),
  'non-member cannot read another conversation'
);

-- User C cannot insert into the conversation, even with their own sender ID.
select throws_ok(
  $$insert into public.skycall_chat_messages
      (conversation_id,sender_id,body,is_temporary)
    values
      ('c1000000-0000-4000-8000-000000000001',
       'a1000000-0000-4000-8000-000000000003',
       'unauthorised outsider insert',true)$$,
  '42501',
  null,
  'non-member cannot insert into another conversation'
);

-- User B cannot forge User A as the sender.
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
select throws_ok(
  $$insert into public.skycall_chat_messages
      (conversation_id,sender_id,body,is_temporary)
    values
      ('c1000000-0000-4000-8000-000000000001',
       'a1000000-0000-4000-8000-000000000001',
       'spoofed sender insert',true)$$,
  '42501',
  null,
  'member cannot spoof another sender identity'
);

-- A valid member may insert as themselves.
select lives_ok(
  $$insert into public.skycall_chat_messages
      (conversation_id,sender_id,body,is_temporary)
    values
      ('c1000000-0000-4000-8000-000000000001',
       'a1000000-0000-4000-8000-000000000002',
       'valid member message',true)$$,
  'member can insert a temporary message as themselves'
);

-- Existing legacy/non-temporary rows must remain hidden even from members.
reset role;
insert into public.skycall_chat_messages
  (id,conversation_id,sender_id,body,is_temporary)
values
  ('d1000000-0000-4000-8000-000000000002',
   'c1000000-0000-4000-8000-000000000001',
   'a1000000-0000-4000-8000-000000000001',
   'legacy plaintext fixture',false);

set local role authenticated;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
select ok(
  (select count(*) = 0 from public.skycall_chat_messages
   where id='d1000000-0000-4000-8000-000000000002'),
  'conversation member cannot read a non-temporary legacy message'
);

-- Sender B cannot update or delete any message directly.
select throws_ok(
  $$update public.skycall_chat_messages
    set body='tampered' where id='d1000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'authenticated member cannot directly update message body'
);

select * from finish();
rollback;
