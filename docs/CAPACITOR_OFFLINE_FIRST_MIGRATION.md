# SkyCall Capacitor and offline-first migration

## Status

**Phase 0 — baseline and readiness audit.** This document records the verified starting architecture and the order of work. No production code, Supabase schema, production secrets, or deployed hosting configuration is changed by this phase.

Baseline branch: `main`  
Migration branch: `architecture/capacitor-offline-first`  
Baseline commit: `ffb961880a641cc75db448c5de5968f04d6cae15`

## Verified current architecture

- Front end: React 18 + Vite 6.
- Backend: Supabase JS v2, configured using `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Android: custom AndroidX Browser / Chrome Custom Tabs Trusted Web Activity wrapper. `MainActivity` launches `SkyCallConfig.START_URL`; it is not a locally bundled web app.
- Web/PWA: a service worker caches a small application shell and later caches same-origin Vite assets on demand. It attempts network-first navigation and falls back to cached `index.html`.
- iOS: current web/PWA delivery; there is no native iOS project.
- Vite supports a GitHub Pages `/SkyCall/` base path, which must not leak into the native packaged build.
- Existing application features and workflows must remain available during migration.

## Migration principles

1. Keep the current production web app deployable while the native migration is developed on an isolated branch.
2. Reuse the React/Vite application; do not rewrite the product in Kotlin or Swift.
3. Bundle the compiled Vite output in the native package using Capacitor's local `webDir: dist`.
4. Keep Supabase as the shared backend. Never embed service-role credentials in a client bundle.
5. Introduce offline persistence in a separate, explicitly versioned data layer. Do not treat service-worker cache as a database.
6. Queue only operations whose semantics are understood and whose server-side effects can be made idempotent. Never blindly replay non-idempotent chat or invite operations.
7. Keep authentication/session behaviour secure. Define logout, account switching, expiry, and local-data ownership before caching private records.
8. Preserve current PWA deployment for iPhone/browser users until the native iOS build is separately verified.
9. Do not claim end-to-end encryption, hardware-backed key storage, or offline live chat unless implemented and independently tested.
10. Keep the cream visual design, accessibility, reduced-motion behaviour, and existing user-facing copy intact.

## Readiness blockers found

- Capacitor core, CLI, Android, and iOS packages are absent.
- No Capacitor configuration points to `dist`.
- Android activity currently uses `TrustedWebActivityIntentBuilder` and Chrome Custom Tabs.
- No dedicated IndexedDB offline repository / schema migration layer was detected in the app entry and primary component.
- No durable mutation outbox was detected in the primary app/data modules.
- Existing service-worker shell caching is partial and is not a substitute for local APK assets or data persistence.
- Supabase client configuration and auth/session persistence need a dedicated native-runtime review.
- Native build must use a root base path while GitHub Pages continues to use `/SkyCall/`.

The automated readiness script is a static inventory. It intentionally reports blockers until the relevant implementation exists; it does not claim the project is already migrated.

## Phased implementation and acceptance gates

### Phase 1 — dependency and build foundation
- Select mutually compatible Capacitor versions and pin them.
- Add Capacitor config with `webDir: dist`, app ID `app.skycall.mobile`, and SkyCall app name.
- Keep Vite's Pages base path behaviour, but explicitly set native build base to `/`.
- Generate Android/iOS platform projects without deleting the existing Android release path until the new one builds.
- Ensure CI can build web, Android debug, and Android release variants reproducibly.

**Gate:** web build and existing tests pass; Capacitor sync succeeds; native app loads the local bundled entry point with network disabled.

### Phase 2 — native integration
- Replace the TWA launcher with Capacitor Android while preserving application ID and signing certificate continuity.
- Add iOS platform configuration and document Xcode/signing requirements.
- Audit status bar, keyboard, safe areas, back navigation, external links, file/image picker, notifications and deep links.
- Keep outbound retailer links in the system browser and validate URL schemes.

**Gate:** Android package identity/signing continuity verified; native shell works without Chrome; iOS project builds in macOS CI or is explicitly marked awaiting Apple tooling.

### Phase 3 — offline data foundation
- Inventory every Supabase read/write and classify as read-only, idempotent mutation, non-idempotent mutation, realtime, or online-only.
- Define IndexedDB stores, schema versioning, account/user scoping, retention, and logout purge behaviour.
- Add repositories and a local read-through cache for wishlist/profile/settings only where data ownership and privacy rules are clear.
- Add durable outbox records with operation IDs, retries/backoff, expiry, and conflict policy.
- Use server constraints/RPC idempotency keys where required; do not assume client-only duplicate prevention is sufficient.
- Avoid caching private chat messages until threat model, retention, and encryption decisions are resolved.

**Gate:** offline startup and cached read tests pass; queued changes survive process restart; duplicate replay is harmless; account switch/logout cannot expose previous user's local data.

### Phase 4 — sync and resilience
- Add online/offline detection as a hint, not source of truth.
- Reconcile server state on reconnect, with bounded retries and observable sync status.
- Handle stale writes and conflicts explicitly; never silently overwrite newer server data.
- Keep realtime chat, push delivery, retailer search, and shared live updates clearly marked as online-only.
- Test partial failures, expired sessions, clock skew, storage quota, and interrupted uploads.

**Gate:** deterministic integration tests cover reconnect, retries, conflict resolution, expired auth, duplicate events and storage failure.

### Phase 5 — optimisation
- Capture baseline bundle size, route/component render profile, startup time, and network request count.
- Lazy-load noncritical screens and heavy media only where it improves measured performance.
- Review React state churn, list rendering, image sizing/compression, cache headers, Supabase query count and payload size.
- Preserve accessibility, keyboard use, touch targets, reduced motion and low-end-device behaviour.
- Avoid speculative micro-optimisations without measurements.

**Gate:** publish before/after measurements and confirm no functional regression.

### Phase 6 — security and release diagnostics
- Review RLS policies and every exposed RPC/storage policy; client-side checks are not authorization.
- Scan repository history/current files for accidental secrets; rotate any actual leaked secret rather than merely deleting it.
- Validate auth persistence, session clearing, deep links, external navigation, file access and local data isolation.
- Run dependency audit and update only with compatibility tests.
- Run unit, interaction, retailer, build, lint, Android, offline, sync and security regression suites.
- Test signed APK certificate fingerprint against the existing release identity.
- Run physical Android and iPhone test matrix before claiming device readiness.

## Known boundaries

- Supabase-backed shared data and realtime functions require internet.
- Retailer search and external shopping pages require internet.
- Offline access means locally cached/created content can be viewed and eligible edits can be queued; it does not mean the backend or other user's device is reachable.
- iOS distribution/signing requires Apple tooling and credentials. No Apple credentials are requested or stored in this repository.
- The current chat warning about temporary chat not being end-to-end encrypted must remain until a complete, audited E2EE implementation exists.
