# SkyCall Privacy Shield — implementation audit

**Status: live database audit completed for the checks below. A narrowly scoped privilege hardening has been applied and verified. This document itself does not change application code.**

## What the current code already does

- The chat push function looks up a message by ID and verifies that the authenticated sender owns it and that it is marked temporary.
- Message notifications contain only the generic text "You have a new message." The message body is not included in the push payload.
- Push subscriptions have Row Level Security policies restricting authenticated users to their own subscription rows.
- The browser bundle uses the Supabase anon/publishable key. This is expected for a browser client; it is not a substitute for Row Level Security. Service-role and VAPID private keys must remain server-side.
- The chat client currently reads and writes message bodies as plaintext in `skycall_chat_messages`. The existing temporary-chat warning is accurate and must remain until the message protocol changes.

## Live Supabase checks (2027-01-01)

The connected production database was inspected read-only before applying one privilege-only hardening:

- All 18 discovered public tables have RLS enabled.
- Chat message SELECT requires `is_temporary = true` and conversation membership. INSERT requires `is_temporary = true`, `sender_id = auth.uid()`, and conversation membership. Authenticated users have no direct UPDATE or DELETE privilege on chat messages.
- Chat conversation/member rows are readable only through membership policies. Connection rows are readable only by either participant.
- The five flagged chat `SECURITY DEFINER` RPC functions were inspected. Each checks caller identity and/or constrains the operation to the caller's own membership, connection, or account code. They use an empty fixed search path. They are intentionally callable by authenticated users for current app functionality; the Supabase advisor warning remains for continued review.
- The two RLS-without-policy tables (`public.SkyCall` and `public.wishlist_invites`) have no anon/authenticated data-operation grants, so they are currently inaccessible through those client roles.
- Avatar storage policies scope uploads/replacements/deletes to the user's own folder and reads to owners or accepted connections/shared-wishlist members.
- Push notifications remain generic and do not include message contents.

### Applied privilege hardening

The live database previously granted `TRUNCATE`, `TRIGGER`, and `REFERENCES` to `anon` and/or `authenticated` on public tables, including tables protected by RLS. Those privileges are not needed by the browser app.

- Revoked `TRUNCATE`, `TRIGGER`, and `REFERENCES` from `PUBLIC`, `anon`, and `authenticated` on all existing public tables.
- Updated default privileges for tables created by the `postgres` role in the `public` schema to stop granting `TRUNCATE`, `TRIGGER`, `REFERENCES`, or `MAINTAIN` to `anon` and `authenticated`.
- Re-queried every public table. Verification returned **false** for all six checks: anon/authenticated `TRUNCATE`, `TRIGGER`, and `REFERENCES`.
- No rows or table contents were changed. Normal application SELECT/INSERT/UPDATE/DELETE grants were not intentionally altered.

### Remaining limits

This is not an independent penetration test. Default privileges for objects created under other owner roles, full Auth configuration, live secret rotation, and complete storage bucket settings still need separate review. The Supabase security advisor still reports five authenticated-callable `SECURITY DEFINER` functions, two RLS tables with no policies, and leaked-password protection disabled. The last setting is relevant to password authentication; SkyCall is moving to email OTP, but it should be revisited if password sign-in is re-enabled.

## Important limits in this audit

The live database checks above cover current public-table RLS, selected grants, chat RPC definitions, and avatar storage policies. This remains a source-and-configuration review, not an independent penetration test.

## Findings that need attention before expanding messaging

1. **Verify live chat policies.** Confirm that authenticated users can select messages only when they are members of the relevant conversation; inserts require the sender to equal `auth.uid()` and membership in that conversation; updates/deletes are denied unless there is an explicit product requirement. Verify conversation/member policies cannot be bypassed through RPC functions.
2. **Verify all SECURITY DEFINER functions.** Review ownership, fixed `search_path`, explicit execute grants, input validation, and whether each function checks the caller's identity and membership. Do not rely on client-side checks.
3. **Verify storage access.** Confirm avatar objects are private and signed URLs are scoped to authorised users; review upload size/type restrictions and object-path ownership.
4. **Verify profile and wishlist policies.** The checked-in setup SQL is not a complete live schema. Compare its policies and grants with the actual deployed database before changing them.
5. **Verify push subscriptions.** Keep notification content generic. Confirm subscriptions are deleted on sign-out/device removal and that the Edge Function never accepts arbitrary recipient IDs or notification text from the browser.
6. **Reduce retained data.** Define a user-facing retention/deletion policy before adding automatic message expiry. Do not silently delete users' conversations or friendship progress.
7. **Protect local data.** Only encrypt data that is actually stored locally. Keep encryption keys out of localStorage, IndexedDB plaintext records, logs, analytics, URLs, and push payloads.

## Chosen implementation order

### Stage A — establish the baseline
- Review default privileges for any additional table-owner roles and complete Auth/storage configuration; retain the current verified RLS and grant baseline.
- Add repeatable tests for cross-user access denial, sender spoofing, non-member reads, and unauthorised updates/deletes.
- Keep generic push notification text.

### Stage B — local privacy controls
- Add an optional local app lock, with clear disclosure that it protects access to the app UI on that device and does not encrypt server-side messages.
- If local message caching is introduced, encrypt the cache with Web Crypto and avoid persisting a raw key alongside ciphertext.
- Add a user-controlled encrypted offline export only when the exact exported data and recovery model are defined and tested.

### Stage C — message confidentiality
- Evaluate a maintained, reviewed E2EE protocol/library for direct and group chats, device verification, key rotation, recovery, and iOS/Android PWA compatibility.
- Do not invent a protocol or label the current plaintext chat as private/E2EE.
- Do not deploy a custom crypto design without independent security review.

## Release gates

- No migration is applied to production until it has been checked against the live schema and tested on a disposable project.
- No change is merged merely because the frontend build passes.
- A feature is not described as E2EE unless network inspection proves plaintext is encrypted before leaving the sender's device and the receiving device can authenticate/decrypt it with user-held keys.
- Android Chrome and iOS Safari/Home Screen PWA must both be tested.
