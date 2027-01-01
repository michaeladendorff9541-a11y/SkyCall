# Running SkyCall chat security regression checks

The SQL suite in `supabase/tests/chat_rls_regression.test.sql` uses pgTAP to check the live schema's chat authorization contract.

## Run locally

1. Install the Supabase CLI and initialise/link a disposable development project.
2. Ensure the local database has the same chat tables, grants, RLS policies, and helper functions as the target schema.
3. Start the local stack.
4. Run:

```sh
supabase test db
```

Do not run schema-changing experiments against production. The test file itself is read-only and wraps its assertions in a transaction that is rolled back.

## What is covered

- RLS enabled on chat conversations, members, messages, and connections.
- Message reads require the temporary-message flag and conversation membership.
- Message inserts require the temporary-message flag, sender identity matching `auth.uid()`, and conversation membership.
- Authenticated clients cannot directly update or delete messages.
- Anonymous clients cannot read or insert messages.
- Browser roles lack `TRUNCATE`, `TRIGGER`, and `REFERENCES` privileges on the message table.
- No authenticated UPDATE/DELETE/ALL message policy is present.

## What is not covered

These catalog-level tests do not prove that every RLS policy behaves correctly with two real user sessions, do not test all RPC functions, storage object paths, realtime broadcasts, Edge Functions, or iOS/Android browser storage. A second stage should add disposable-user integration tests and run them against a local Supabase instance before any production schema changes.

The tests intentionally preserve the current restriction that only rows marked `is_temporary = true` are available to the tester chat. They do not imply message encryption or E2EE.

## Current execution status

The connected hosted Supabase project does not currently have the pgTAP extension installed. I did not enable an extension in production just to run this suite. The suite therefore remains unexecuted until it is run against a disposable local Supabase database with pgTAP available. A passing frontend build would not substitute for this database-level test.
