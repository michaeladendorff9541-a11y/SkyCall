# SkyCall Chat: end-to-end encryption implementation plan

## Status

**End-to-end encryption is not implemented yet. Temporary plaintext messaging is enabled for limited tester use only.**

A persistent warning is displayed in the chat interface. Users are told that messages are not end-to-end encrypted and are advised to keep personal information to a minimum. This temporary mode is not suitable for confidential conversations.

The shared Supabase project has a dedicated `is_temporary` marker. Authenticated users can read and insert only temporary messages in conversations where they are members, and senders must match the authenticated user. Existing rows default to `is_temporary = false` and remain inaccessible to ordinary clients; they are not encrypted and are not shown in the temporary chat UI.

## Temporary tester mode

- Chat is available only on the feature branch until explicitly approved for production.
- Temporary messages are plaintext in Supabase and must not contain sensitive or confidential information.
- Row Level Security requires authenticated conversation membership for reads and inserts, and requires `sender_id = auth.uid()`.
- Only rows with `is_temporary = true` are exposed through client policies. Historical rows remain hidden.
- This mode is for feature testing, not a substitute for E2EE. Remove or migrate it only after a deliberate release decision.

## Approved architecture

- Supabase remains the identity and product-data system for SkyCall accounts, wishlist collaboration, SkyCall Hearts, and connection requests.
- Matrix is the dedicated messaging transport and room/event store.
- The browser client uses `matrix-js-sdk` with its Rust WebAssembly crypto backend (`initRustCrypto()`).
- Matrix encryption keys and crypto state are stored in browser IndexedDB; secret-storage bootstrap and recovery must be designed before messaging is enabled.
- Direct and group conversations are Matrix rooms with encryption enabled before any member can send a message.
- Device verification must be available to users, and unverified/new devices must be clearly identified.
- The server stores encrypted event payloads. Some room, device, timing, and membership metadata may remain visible.

## Required infrastructure (not yet provisioned)

A Matrix homeserver is required. The current Cloudflare Worker is a static-asset host, not a Matrix homeserver, and Supabase is not a Matrix homeserver.

Before client integration can be completed, provision a dedicated Matrix homeserver with:
- HTTPS and a stable Matrix client-server API URL.
- Registration/login restricted to SkyCall provisioning.
- A server-side provisioning bridge that maps an authenticated Supabase user to a Matrix account without exposing an admin or registration secret to the browser.
- Backups, retention controls, rate limits, abuse controls, monitoring, and an update policy.
- A documented account deletion and device revocation process.

No homeserver URL, admin token, or service secret is to be committed to the repository or exposed as a Vite `VITE_*` variable.

## Client implementation requirements

1. Pin and review a supported `matrix-js-sdk` release and its Rust crypto/WASM dependencies.
2. Create exactly one MatrixClient per active browser crypto store; the SDK warns that multiple clients sharing an IndexedDB crypto store can corrupt crypto state.
3. Authenticate through a server-side provisioning flow; never put Matrix admin credentials in the client.
4. Initialize `initRustCrypto()` before sync, room creation, or message display.
5. Bootstrap secret storage and provide a tested recovery flow.
6. Create rooms with encryption enabled before inviting other members or sending events.
7. Verify devices using supported Matrix verification flows and display trust state.
8. Send and render only Matrix encrypted room events; no plaintext fallback and no Supabase message-body writes.
9. Handle device changes, lost devices, key backup/recovery, membership changes, room history visibility, logout, and account deletion.
10. Test on Android Chrome/PWA and at least two independent accounts/devices.

## Release gate

Do not enable the composer or merge/deploy to production until all of the following are verified:
- Network/server inspection confirms message bodies are ciphertext before they leave the sender.
- A server/database operator cannot decrypt message bodies using server-side access alone.
- Both participants can exchange messages and recover history according to the declared backup policy.
- Unverified devices are visibly flagged and can be rejected/revoked.
- Group membership changes and device revocation behave as expected.
- App restart, offline/reconnect, and Android PWA tests pass.
- No plaintext path remains in the client or Supabase message table.
- Security review is completed. Do not describe the system as audited or guarantee absolute security without an independent audit.

## Historical Supabase messages

Existing rows in `public.skycall_chat_messages` are legacy plaintext. They must not be imported into encrypted Matrix rooms as if they had been encrypted end-to-end. Keep them inaccessible to ordinary clients unless a separate, explicit migration/export decision is made. Retroactive encryption is not possible.
