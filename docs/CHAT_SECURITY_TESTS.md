# Running SkyCall chat security regression checks

The SQL suite in `supabase/tests/chat_rls_regression.test.sql` uses pgTAP to check SkyCall's chat authorization contract.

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

A separate read-only catalog query was executed against the hosted project on 2027-01-01. **All 14 equivalent catalog/privilege checks returned true**, covering the RLS flags, message policy conditions, direct table privileges, and elevated table privileges. This confirms the inspected policy and grant definitions currently match the intended contract.

This was not a pgTAP execution and did not create or sign in as two test users. The hosted project does not currently have pgTAP installed, and I did not enable an extension in production just to run this suite. The pgTAP file therefore remains unexecuted until it is run against a disposable local Supabase database with pgTAP available. A catalog pass does not prove runtime isolation between two independent authenticated sessions.
