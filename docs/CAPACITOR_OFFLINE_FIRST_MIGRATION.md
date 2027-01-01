# SkyCall Capacitor and offline-first migration

## Status

**Phase 1 — native packaging foundation in progress.** Phase 0 baseline inventory is complete. Implementation is isolated from `main`; the production web app, deployed Worker, Supabase schema/data, and release signing secrets remain untouched.

Baseline branch: `main`  
Foundation branch: `architecture/capacitor-foundation`  
Preparation branch: `architecture/capacitor-offline-first`  
Pull request: [#39](https://github.com/michaeladendorff9541-a11y/SkyCall/pull/39)  
Baseline commit: `ffb961880a641cc75db448c5de5968f04d6cae15`

### Current implementation status

- Capacitor `9.2.1` is pinned across core, Android, iOS, and CLI. Native tooling runs on Node 24.
- `capacitor.config.json` uses `webDir: dist`, app ID `app.skycall.mobile`, and isolated native project paths `capacitor/android` and `capacitor/ios`. The existing root `android/` TWA project is preserved.
- Both Capacitor platform projects have been generated and synchronized with the local Vite bundle. The generated Android entry point extends `BridgeActivity`; iOS uses the Capacitor 9 SwiftUI entry point.
- Native startup is distinguished from PWA startup. Browser install prompts and service-worker registration are skipped inside Capacitor; the PWA lifecycle remains enabled in browser/PWA mode.
- The new Android manifest explicitly disables backup. The adaptive Android launcher icon uses the existing SkyCall mark.
- CI has passed `npm ci`, retailer and interaction tests, the production dependency audit, the web build, both platform-generation commands, Capacitor sync, and local-bundle/config checks.
- The first Android Gradle build reached the native lint task and exposed a lint-engine crash under AGP 9.4.1 / Gradle 9.8.2. The branch has been updated to AGP 9.5.3 / Gradle 9.9.3 for a clean rerun. Android debug/release/lint are not yet accepted.
- Android release versioning now uses a CI-derived code above the legacy release range, and the new Gradle project is wired to the existing PKCS12 signing environment variables; signed certificate continuity still needs an isolated verification build. The iOS project has a non-zero build-number baseline, but Xcode release automation, the iOS app icon, and physical-device checks are still outstanding.
- Offline IndexedDB caching and the durable mutation outbox have not been implemented. Chat remains online-only and uncached.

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

## Application data and capability inventory

The initial source review identified the following real flows. This classification is deliberately conservative; an operation is not queued offline merely because its UI can optimistically update.

| Feature / flow | Current behaviour | Offline-first treatment |
|---|---|---|
| Authentication | Supabase Auth `getSession`, auth-state subscription, email/password sign-in and sign-up | Preserve the existing auth lifecycle first. Native storage adapter/session persistence must be reviewed before migration. Sign-in/sign-up require network. |
| Wishlist membership | Reads wishlist memberships and wishlist record from Supabase; can join by invite RPC and create invite by RPC | Cache the last authorised membership/read snapshot. Invite creation and joining remain online-only. |
| Wishlist products | Reads `products` by wishlist ID; creates, updates, deletes and toggles purchased status | Best first candidate for local read cache. Mutations may be queued only after operation IDs, server-side idempotency, conflict policy and RLS are designed and tested. |
| Profile | Reads/upserts display name, status and avatar path | Cache non-sensitive profile display fields per account. Profile edits can be queued after idempotent upsert semantics are verified. |
| Avatar media | Uploads to Supabase Storage, creates signed URLs, removes old object | File selection/preview can work locally; upload, signed URL refresh and deletion require network. Never persist expiring signed URLs as durable references. |
| SkyCall Hearts | Uses RPCs to discover, send and respond to gifts; sends push function calls | Online-only. These operations have side effects and must not be replayed from a generic queue. |
| Push notifications | Uses service worker, PushManager, Notification permission and Supabase push function/subscription table | Platform-specific capability. Web Push support must remain separate from Capacitor native push; native push requires platform plugin and APNs/FCM configuration. |
| Chat connections and conversations | RPCs create/respond to connections and conversations; Supabase table reads | Online-only in initial migration. These RPCs create shared state and need dedicated idempotency design before any offline queue. |
| Temporary chat messages | Inserts plaintext `is_temporary` messages; realtime subscription; server trigger updates friendship progress | Do not cache message bodies or queue message sends in the initial offline release. Keep the existing temporary-chat security notice. |
| Retailer search | Opens external retailer search URLs | Online-only; open in system browser from native shell. |
| Product image capture/share | Uses browser file inputs, object URLs, clipboard and Web Share APIs | Validate Capacitor-compatible file picker/share behaviour; local previews only until explicitly saved. |
| Install/update manager | Uses PWA install prompt, service-worker update events and display-mode detection | Split web/PWA controls from native app update handling; do not show browser install prompts inside Capacitor. |

### Specific implementation cautions

- `src/App.jsx` currently assumes browser globals for display mode, service workers, PushManager, Notification, clipboard, share, object URLs and file selection. Wrap platform-specific calls behind capability adapters rather than scattering platform checks through UI components.
- `src/Chat.jsx` inserts temporary plaintext messages and relies on realtime events and a database trigger for friendship progress. A queued message could be duplicated or trigger rewards twice unless the server contract is changed; therefore chat remains online-only for the first offline release.
- Wishlist product operations are shared between collaborators. A local pending edit must not silently overwrite another collaborator's newer change. Use version/updated-at checks or a server-side mutation RPC with idempotency keys and explicit conflict responses.
- Profile avatar upload is a multi-step operation (upload new object, upsert profile, create signed URL, remove previous object). Treat it as an online workflow with cleanup/retry logic, not as a generic offline write.
- Existing Supabase client is created with default client options. Explicitly configure and test auth storage for Capacitor; do not change storage adapter without account-switch, expiry, refresh and logout tests.
- Browser push subscription records are distinct from native APNs/FCM tokens. Do not reuse a Web Push subscription as a native device token.

## Readiness blockers found

- The original root `android/` project still uses TWA and is intentionally preserved until the Capacitor release passes signing and device gates; it is not the new native runtime.
- Capacitor packages/config and both generated native projects now exist on the foundation branch.
- Android native Gradle lint/build must pass under the upgraded AGP/Gradle toolchain before the Android packaging gate can pass.
- The new native Android project still needs monotonic versionCode handling and the existing release signing identity.
- The iOS project still needs an Xcode 27+ build, app-icon verification, and device checks.
- No dedicated IndexedDB offline repository / schema migration layer has been implemented.
- No durable mutation outbox has been implemented.
- Existing service-worker shell caching is partial and is not a substitute for local APK assets or data persistence.
- Supabase client configuration and auth/session persistence need a dedicated native-runtime review.
- The native build uses a root base path while GitHub Pages continues to use `/SkyCall/`.
- Capacitor 9 raises the minimum supported OS versions to Android API 26 and iOS 16; older OS versions are outside this migration target.

The automated readiness script is a static inventory. It intentionally reports blockers until the relevant implementation exists; it does not claim the project is already migrated.

## Phased implementation and acceptance gates

### Phase 1 — dependency and build foundation
- [x] Select and pin Capacitor 9.2.1 across core, Android, iOS, and CLI; use Node 24 for Capacitor tooling.
- [x] Add Capacitor config with `webDir: dist`, app ID `app.skycall.mobile`, and SkyCall app name.
- [x] Keep Vite's Pages base path behaviour, but explicitly set native build base to `/`.
- [x] Generate Android/iOS platform projects in isolated paths without deleting the existing Android release project.
- [x] Generate and sync local web assets into both native projects; verify no remote `server.url` is configured.
- [ ] Pass Android debug, release, and lint builds under AGP 9.5.3 / Gradle 9.9.3.
- [ ] Configure monotonic native versioning and preserve the existing Android signing certificate.
- [ ] Build iOS with Xcode 27+ and verify native startup on simulator/device.
- [ ] Verify offline launch with network disabled on physical Android and iPhone devices.

**Gate:** web build and existing tests pass; Capacitor sync succeeds; Android debug/release/lint and iOS build pass; the packaged app loads its local bundle without network access; app ID and signing identity remain compatible.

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
