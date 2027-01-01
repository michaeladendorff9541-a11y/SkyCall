# SkyCall Privacy Shield — Security Workstream

**Status:** Active planning and audit branch  
**Branch:** `security/privacy-shield`  
**Baseline:** `main` at the commit containing PR #26 (2027-01-01)  
**Production impact:** None. This branch is isolated and has not been merged or deployed.

## Mission

Improve SkyCall's security and privacy using established, maintainable techniques that fit the existing free infrastructure. Work incrementally, test every change, and never imply that these measures provide end-to-end encryption.

This workstream is a defence-in-depth programme, not a replacement cryptographic protocol. It must not invent its own messaging encryption scheme.

## Non-negotiable rules

1. Never claim end-to-end encryption until an established protocol is implemented, independently reviewed, and passes the release gates in `docs/E2EE-ARCHITECTURE.md`.
2. Never send service-role keys, Supabase secret keys, VAPID private keys, session tokens, or recovery secrets to the browser, repository, logs, support messages, or an unencrypted export.
3. Never silently fall back from encrypted mode to plaintext if E2EE is introduced.
4. Never weaken RLS, grants, membership checks, or storage policies to make a feature work.
5. No paid infrastructure, paid dependencies, hosted branches, or new subscriptions without explicit approval. Existing free-tier limits and provider terms still apply.
6. No destructive production database changes or production test fixtures. Use local/disposable environments for integration tests.
7. Keep Android and iPhone browser/PWA compatibility in the acceptance criteria.
8. Do not cache private chat bodies, authentication responses, or other private API responses in the service worker's Cache Storage.
9. Treat browser-side encryption as protection for data at rest on that device only; it does not protect plaintext while a user is viewing or typing, nor from a compromised device/browser.
10. Make small pull requests. No automatic merge to `main` until checks pass and the change is reviewed.

## Baseline observations

These observations were made from the current `main` source and the prior read-only Supabase security audit. They are a starting point, not a complete independent penetration test.

### Existing safeguards

- Supabase is initialised in `src/supabase.js` using the public anon/publishable client key; no service-role key is present in that file.
- The previous live database audit found RLS enabled on all 18 discovered public tables.
- Chat message read/insert policies were scoped to temporary messages and conversation membership; inserts also checked that `sender_id` matched the signed-in user.
- Normal authenticated clients had no direct UPDATE or DELETE privilege on chat messages.
- Direct client TRUNCATE, REFERENCES, and TRIGGER privileges had been revoked from `anon` and `authenticated` across public tables, with default privileges also tightened.
- Avatar storage policies were scoped to owners and permitted sharing relationships.
- Push notification bodies were designed to be generic and omit message text.
- The chat UI labels the feature as temporary chat and explicitly says it is not end-to-end encrypted.

### Known limitations and audit items

- Chat bodies are currently plaintext in the database. The UI filters to `is_temporary=true`; this is not cryptographic confidentiality.
- `src/App.jsx` still contains password-authentication state in the current production baseline. The passwordless-login proposal in PR #22 was not merged as of this baseline. Do not assume OTP-only login is live.
- The app currently stores a country preference in browser local storage. Review any future local persistence carefully; do not put chat bodies, tokens, or secrets there.
- The service worker caches the app shell and same-origin static assets. Review cache rules whenever new API or private-data requests are introduced.
- The previous database review found several callable SECURITY DEFINER RPCs that were inspected for fixed search paths and caller/membership checks. They remain privileged code and need regression coverage and periodic review.
- The previous live review identified Supabase Auth leaked-password protection as disabled. This should be reviewed against the current authentication configuration before password auth is retained or re-enabled.
- Existing historic chat data may be plaintext; a later encryption feature cannot retroactively make old copies, backups, exports, or screenshots confidential.
- No claim is made that metadata, recipient devices, screenshots, backups, browser extensions, or compromised endpoints are protected.

## Work plan and order

### Phase 0 — Establish repeatable security checks

- Recover or create a reproducible local Supabase schema/migration setup without touching production data.
- Run the existing chat RLS regression SQL tests against a disposable local database.
- Add automated source checks for accidental secret-key exposure and unsafe service-worker caching.
- Add a security review checklist to pull requests.
- Record exactly which tests ran and their environment; a read-only production catalog query is not a substitute for running integration tests.

**Exit criteria:** local schema is reproducible; tests run from a clean setup; CI reports the results accurately.

### Phase 1 — Authentication and session hardening

- Review current password/email authentication settings and email templates.
- Verify leaked-password protection and email confirmation/recovery settings.
- Review session persistence, refresh, expiry, sign-out, and revocation behaviour.
- Add clear device/session management only where the backend can enforce it.
- Never claim that deleting a user or clearing one browser session revokes every previously issued token without verifying that behaviour.

**Exit criteria:** documented auth configuration; tests for sign-in, sign-out, recovery, expired sessions, and revoked sessions on Android and iPhone.

### Phase 2 — Data minimisation and browser storage

- Inventory every browser storage location: localStorage, sessionStorage, IndexedDB, Cache Storage, service-worker messages, and logs.
- Keep private chat API responses out of service-worker caches.
- Store only data required for the feature and define deletion/retention behaviour.
- Avoid logging message bodies, access tokens, profile secrets, or push subscription secrets.
- If local encrypted storage is added, use Web Crypto with a reviewed design and a key derived from a user-controlled secret or platform-protected credential where supported. Do not hard-code keys or store the key beside ciphertext.
- Provide explicit recovery and loss semantics; do not create an export that contains active credentials.

**Exit criteria:** storage inventory and tests prove private API responses and secrets are not cached or logged; local-vault threat model and recovery design reviewed before implementation.

### Phase 3 — Application and API hardening

- Review input validation, output rendering, URL handling, upload validation, and rate limits.
- Review Content Security Policy and other security headers for the actual GitHub Pages/Cloudflare hosting path. Do not add a CSP that breaks the app or silently permits unsafe inline scripts.
- Review dependency versions, lockfile, advisories, and build provenance.
- Review Edge Functions for authentication, authorization, input limits, error leakage, and secret handling.
- Review RPCs, triggers, views, and SECURITY DEFINER functions with least privilege and fixed search paths.
- Preserve mobile PWA operation and accessibility.

**Exit criteria:** automated checks plus targeted tests; documented exceptions; no new critical/high unresolved findings.

### Phase 4 — E2EE evaluation (separate cryptographic project)

- Evaluate maintained, independently reviewed browser-capable protocols and implementations.
- Require direct and group messaging, membership/device changes, verification, revocation, recovery, forward secrecy/post-compromise properties, offline/reconnect behaviour, and iOS/Android PWA support.
- Assess server requirements and total ongoing cost before choosing an architecture.
- Keep plaintext legacy messages clearly identified; never silently migrate or represent them as encrypted.
- Require independent security review before enabling real users.

**Exit criteria:** a documented protocol decision, threat model, recovery plan, interoperability tests, independent review, and no plaintext fallback.

## Definition of done for each security change

- The threat and intended protection are stated.
- The change is minimal and uses established APIs/libraries.
- Tests cover allowed and denied access paths.
- Tests run in a disposable environment where database behaviour is involved.
- Android and iPhone PWA checks are completed when relevant.
- No secrets or private user content are committed or logged.
- Build and relevant checks pass on the exact PR head commit.
- User-facing claims match the actual implementation.
- The PR remains isolated until explicitly approved for production.

## Current status

This branch contains the security programme, baseline audit, E2EE/recovery-vault specification, and an initial zero-dependency source regression suite wired into CI. The new checks do not modify application behaviour, database schema, authentication, storage, or encryption. Database integration tests, protocol selection, recovery-vault implementation, E2EE implementation, and independent review remain outstanding. No production deployment has been made from this branch.
