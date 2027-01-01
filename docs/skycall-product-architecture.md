# SkyCall product architecture — Discover, Plans and privacy

## Product direction

SkyCall is a communication and practical utility app first. Social features are secondary and exist to help people coordinate real-world activities, share discoveries and keep memories with people they have deliberately connected with. SkyCall is not intended to become a public social network.

## Core areas

- **Chats:** private direct and group conversations, calls and media.
- **Discover:** private saved-item tracking for products, books, movies, series, games, events, places and other interests.
- **Plans:** shared activities linked to a Discover item or created independently; attendance, dates, location, optional per-person cost, bring-along checklist, assignments and reminders.
- **Surprise:** private gift reveal cards that wrap an external retailer/product link and sender-authored note. SkyCall does not buy goods or process payments.
- **Profile:** account, privacy, device and notification settings. No public people directory.

## Discover delivery model

The first implementation stores user-owned items and lets the owner record release dates, availability status, source links and notes. It does not claim to automatically monitor providers. Later provider adapters may add verified cinema, streaming, retail, bookstore, game, event and local-place availability. Each adapter must document freshness, geographic coverage, attribution, rate limits, licence and free-tier constraints. When exact availability cannot be confirmed, show the source and timestamp and label the result as unknown or unverified.

## Privacy requirements

1. No public directory, public username lookup, phone-number lookup or nearby-user discovery.
2. New connections require an owner-controlled invitation link with a cryptographically random token, expiration, use limit and revocation. The recipient must request access and the owner must approve.
3. Invitations must not reveal whether an account exists. Tokens must be stored hashed, must not appear in analytics or logs, and must be invalidated on revocation or expiry.
4. Users can remove a connection, block it, and revoke all outstanding invitations. Blocking prevents new requests and calls/messages from that account and removes its access to shared spaces where appropriate.
5. Groups are invite-only. Rejoining after removal requires a fresh, owner-approved invitation. Group members must not be exposed to outsiders.
6. Discover items are private to their owner by default. Sharing requires an explicit per-item or per-plan action with a clear recipient preview.
7. Plans and reminders are visible only to invited members. Optional per-person cost is informational only; SkyCall does not collect or process payments.
8. Surprise links reveal only sender-selected details. Never expose retailer account details, order IDs, shipping addresses, private receipts or tracking credentials.
9. Avoid invasive cross-account device fingerprinting. Rate-limit and abuse-monitor invitation creation and requests while minimising retained metadata.
10. Push notifications remain generic by default and must not reveal sensitive item, message or gift contents on a locked screen.

## Technical and release constraints

- Preserve React/Vite, Supabase, existing app identity, Android signing compatibility and iPhone Safari/PWA support.
- Do not introduce paid APIs, subscriptions, hosting or services.
- Keep database changes additive, owner-scoped and protected by RLS.
- Do not deploy schema changes to production until migrations and RLS tests pass in a disposable environment.
- Do not claim automatic provider checks, E2EE, native call support or device testing until implemented and verified.
- Every feature must have source tests, database policy tests, accessibility checks, offline/reconnect behaviour and Android/iPhone regression coverage before release.

## Current implementation status

- Discover private saved-item foundation: implemented on the feature branch; availability values are user-maintained.
- Provider integrations and automatic alerts: not implemented.
- Plans and group reminders: design only.
- Surprise gift links: design only.
- Invitation-link lifecycle, connection blocking and anti-harassment controls: design only; current chat still uses shareable account codes and does not yet expose a complete block/revoke workflow.
- End-to-end encryption: not implemented; current temporary chat remains plaintext with an explicit warning.
