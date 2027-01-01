# SkyCall three-app ecosystem architecture

Status: Group 0 architecture proposal for implementation review
Decision baseline: one shared codebase and backend, three separately branded app experiences

## Product shape

SkyCall is one ecosystem with three independently usable applications:

1. **SkyCall Chat** — private communication, friend connections, profiles, conversations and calling features when supported.
2. **SkyCall Wishlist** — personal and shared wishlists, saved product links, gift ideas, notes and gift status.
3. **SkyCall Movie Night** — movie discovery, release tracking, cinema and streaming availability, watchlists, reminders and group plans. Broader real-world experiences can be added only where they naturally support movie-night planning.

The apps should feel independent to users. Each has its own name, icon, manifest, navigation, entry experience and feature surface. They share identity and selected ecosystem services.

## Architecture decision

### Phase 1: same-origin, separately scoped app experiences

Keep one repository, one React/Vite toolchain and the existing Supabase project. Initially host the three app entry points beneath one HTTPS origin using separate paths:

- `/chat/`
- `/wishlist/`
- `/movie-night/`

Each path will have a dedicated app shell and web-app manifest with its own name, icons, theme and start URL/scope. Shared authentication storage can therefore remain on the same origin during the first implementation, avoiding an unsafe or brittle cross-subdomain token-sharing mechanism.

The existing deployed SkyCall URL and routes must remain compatible during migration. The exact production route mapping will be introduced only after the current route behaviour, GitHub Pages base path and Cloudflare deployment configuration are tested.

### Future domain option

Dedicated subdomains (for example, `chat.<owned-domain>`, `wishlist.<owned-domain>`, and `movienight.<owned-domain>`) may be considered later. They are not a prerequisite. Browser storage is origin-scoped, so a shared Supabase project alone does not automatically share an active browser session across subdomains. If separate origins are adopted, use a reviewed OAuth/PKCE or central identity handoff; never copy access or refresh tokens through query strings, local storage bridges, logs or analytics.

## Shared platform packages

Extract shared code gradually from the current application; do not perform a wholesale rewrite.

- **Identity and session:** Supabase Auth, account lifecycle, sign-in, sign-out and session refresh.
- **Profile and preferences:** shared profile identity, locale, privacy and notification preferences.
- **Data access:** typed/centralised Supabase access helpers, consistent error handling and RLS assumptions.
- **Design system:** accessible primitives, typography, spacing, colours and responsive layout tokens. App-specific branding remains configurable.
- **Notifications:** generic-by-default notification preferences and delivery infrastructure.
- **Platform utilities:** browser/PWA detection, safe deep links, offline status and capability detection.
- **Quality tooling:** shared tests, lint/build checks, security checks and release validation.

A possible future repository layout is:

```text
apps/
  chat/
  wishlist/
  movie-night/
packages/
  auth/
  data/
  design-system/
  notifications/
  platform/
supabase/
  migrations/
  functions/
tests/
docs/
```

This is a target structure, not a mandate to move files immediately. The first step is to map existing components and dependencies and identify safe extraction seams.

## App boundaries

### SkyCall Chat
Owns conversations, connection requests, group membership, messages, chat media and call experiences. It must not become a public social directory. Existing chat data and working flows must be preserved.

### SkyCall Wishlist
Owns wishlist collections, items, product/book links, optional budget and currency fields, gift notes, reservation/gift status and explicit sharing permissions. Existing wishlist functionality is retained and migrated carefully.

### SkyCall Movie Night
Owns movie records, release information, availability observations, watchlists, reminders and group movie plans. External provider information must show its source, geography and freshness. If a provider cannot verify availability, show unknown/unverified rather than inventing a result.

## Identity and sharing model

- One SkyCall account identity is used across all three apps.
- During the same-origin phase, apps use the shared Supabase session rather than creating app-specific accounts.
- App-specific profiles or preferences may be stored separately, but must reference the same authenticated user ID.
- Sharing is explicit and recipient-scoped. Private items remain private unless the owner deliberately shares them.
- Connection requests require an owner-controlled invitation and approval flow. Existing chat-code behaviour must be reviewed before replacement.
- Revocation, blocking, expiry, use limits and rate limits are required before broadly releasing invitation links.
- Group plans and shared wishlists must enforce membership at the database layer using RLS, not only hide UI controls.

## Privacy and security requirements

- No public account directory, unrestricted username lookup or nearby-user discovery.
- Never expose Supabase service-role keys or other privileged secrets in client code.
- Keep RLS enabled and test owner/member isolation for every new table and RPC.
- Review SECURITY DEFINER functions, explicit grants, search paths and execute permissions.
- Push notifications are generic by default and do not disclose private message, gift or wishlist content on lock screens.
- Do not claim end-to-end encryption until a protocol is selected, implemented, audited and tested.
- Do not claim native calling, background delivery or platform capability unless it is verified on the relevant platform.
- Do not collect or process payments. Per-person costs are informational only.

## Mobile and installation strategy

- Preserve the current Android package ID and established signing identity. The repository contains both a legacy TWA wrapper and a newer Capacitor Android project; the currently configured test-APK release pipeline builds the Capacitor project.
- Keep iPhone Safari and iOS standalone PWA as first-class test targets.
- Each app receives a distinct manifest and icon set, with correct scope and start URL.
- Capacitor Android and iOS project scaffolds already exist. Their app-specific integration, native plugin coverage and device behaviour must be audited before the three-app split; do not treat project presence or Android CI success as proof of iOS readiness.
- Do not assume Capacitor native detection works inside the existing TWA.
- Test each app independently in browser and installed mode, including update, deep-link, authentication and logout behaviour.

## Migration approach

1. Inventory current routes, components, state, Supabase tables/RPCs, PWA assets, Android wrapper and deployment workflows.
2. Identify the current wishlist/chat boundary and any shared components.
3. Define stable route and app-shell contracts while keeping the existing root route functional.
4. Introduce shared identity and design primitives without changing database behaviour.
5. Extract Chat and Wishlist into separate app entry points incrementally.
6. Add Movie Night as a third app only after the shared foundations are stable.
7. Add cross-app links and sharing after access-control tests pass.
8. Consider separate domains or native packaging only after same-origin behaviour and mobile acceptance tests pass.

Every migration must be additive where possible, reversible, and covered by regression tests. Do not apply new production schema changes as part of the architecture-only stage.

## Current repository observations (2027-01-02)

- The repository is a React 18 / Vite application with Supabase JS 2.x.
- The main application is still a single React entry point; Chat is a separate component, while Wishlist and other features remain within the main application.
- The existing PWA has one `public/manifest.webmanifest` and one service worker.
- Capacitor dependencies and configuration exist, but the existing Android release is a TWA and should not be treated as proof that native Capacitor apps are already built or tested.
- The README still describes an older single shared-wishlist product and needs a later documentation correction.
- Discover work exists in draft PR #48. It should remain isolated until its scope is mapped into this three-app structure; do not merge it or apply its database migration to production during Group 0.
- Several security-related draft PRs are open. They need a coordinated review rather than independent merges that could conflict with the shared foundation.

## Group 0 acceptance criteria

- [ ] Confirm current production routes and deployment base paths.
- [ ] Inventory all existing screens, data tables, RPCs and shared state.
- [ ] Map each existing feature to Chat, Wishlist, Movie Night or shared platform.
- [ ] Confirm session behaviour on same-origin paths and verify logout/session expiry.
- [ ] Define per-app manifest, icon and service-worker strategy.
- [ ] Review open draft PRs for conflicts and sequence dependencies.
- [ ] Produce a migration plan that preserves production data, Android signing identity and iPhone PWA support.
- [ ] No production schema changes, merges or releases are required to complete this architecture review.

Group 0 is complete only when the inventory and route/session proof are recorded and the migration plan is testable. Passing documentation review alone is not sufficient.


## Verified Group 0 inventory snapshot (2027-01-02)

### Frontend and navigation

- `src/main.jsx` mounts one React root and imports `src/App.jsx`.
- `src/App.jsx` owns the current wishlist UI, account/session state, profile, app settings, notification setup and the chat-launch state.
- Chat is lazy-loaded from `src/Chat.jsx`, but is opened as an in-page overlay controlled by `showChat`; it is not currently a separate route or independently installable app.
- No router or three-app route dispatch was found in the main entry point.
- The current manifest is a single `public/manifest.webmanifest` for SkyCall. `public/sw.js` uses one root registration scope and one shared cache namespace.
- The Supabase client is created in `src/supabase.js` from the Vite public URL and publishable/anon key. The current same-origin app therefore has one client/session boundary; separate app path session persistence has not yet been exercised.
- The Vite base path is configurable and defaults to `/SkyCall/` in GitHub Actions and `/` elsewhere. This must be considered in every route, asset, manifest and service-worker path.

### Current feature mapping

| Existing area | Target owner | Current implementation |
| --- | --- | --- |
| Account sign-in/session | Shared platform | In the main App component using Supabase Auth |
| Wishlist lists and products | Wishlist | Main App component and existing `wishlists`, `wishlist_members`, `products` tables |
| Retailer search links and currency settings | Wishlist | Main App component and `src/retailerLinks.js` |
| Profile and avatar | Shared platform, surfaced in Chat | Main App component and `skycall_profiles` plus private avatar storage |
| Connection requests and account codes | Chat | `src/Chat.jsx`, chat RPCs and `skycall_chat_connections` |
| Direct/group conversations and temporary messages | Chat | `src/Chat.jsx` and chat tables |
| Friendship progress and collectibles | Chat/shared social layer | Existing friendship and heart tables/RPCs; exact ownership to be settled in Group 1 |
| Push subscriptions | Shared platform | Main App component, service worker and `skycall_push_subscriptions` |
| Discover saved-item foundation | Movie Night / Wishlist boundary to be resolved | Draft PR #48 only; not in main and no production migration applied |

### Live database catalogue review

- The connected production project currently exposes 18 tables in the `public` schema. All 18 have RLS enabled.
- The tables include the existing wishlist, chat, profile, push, friendship and collectible data. There is no Movie Night schema yet.
- The current policy catalogue has no direct table policies on `public.SkyCall` and `public.wishlist_invites`. Their intended access model must be confirmed (particularly whether `wishlist_invites` is deliberately RPC-only) before any policy or grant changes. Do not add broad client policies simply to silence the advisor.
- The live schema includes five SECURITY DEFINER functions that are callable by authenticated clients and need a focused source/permission review. Their existence is not automatically a vulnerability; the intended caller, owner checks, search_path and grants must be verified individually. The inspected functions use an empty search_path and deny anon execution. The conversation-creation RPC checks accepted connections and participant limits; the response RPC restricts updates to the request recipient. The account-code request RPC currently returns a distinguishable not-found error and no rate-limit control was visible in its function body, so anti-enumeration/rate-limit protections are a priority before broadening connection invitations.
- Supabase security advisors currently report those five SECURITY DEFINER RPCs and disabled leaked-password protection. The health advisor returned no findings.
- The performance advisor reports 17 currently unused indexes. Do not remove them based only on this snapshot; low traffic and recent creation can make valid indexes appear unused. Revisit with query plans and longer usage evidence.
- No production schema, grants, policies, data or auth settings were changed during this inventory.

### Open pull-request coordination

At the time of this audit, these relevant PRs are open and unmerged:

- **#49** — this architecture baseline.
- **#48** — private Discover foundation; keep isolated until the Movie Night/Wishlist ownership boundary and app route are settled.
- **#47** — friendship progress SELECT grant; production hotfix already exists, but the repository migration remains unmerged.
- **#27** and **#24** — Privacy Shield design/audit work.
- **#25** — chat RLS regression test suite.
- **#22** — passwordless email OTP change.

These branches were created from different historical main commits. Do not merge them as a batch. Before integrating any one, rebase/compare against current main, inspect the full diff, check for conflicts and run the applicable tests. PR #22 also needs real email-template and device-flow verification before release.

### Group 0 remaining proof

- [ ] Verify actual deployed routes and redirects for the GitHub Pages and Cloudflare hosting targets.
- [ ] Run a controlled same-origin path/session persistence test without changing production data or user accounts.
- [ ] Verify logout, expired session, refresh and cross-app deep-link behaviour in browser and installed PWA.
- [ ] Inspect RLS policies, grants and function definitions for the two no-policy tables and five SECURITY DEFINER functions.
- [ ] Inspect deployment and Android release workflows, including the existing TWA signing/update chain.
- [ ] Confirm the PWA multi-manifest/service-worker design against current Android Chrome and iOS Safari constraints before implementing it.



### Mobile packaging clarification (verified against repository and latest release workflow)

- The repository contains **two Android projects**: the legacy `android/` TWA wrapper and the newer `capacitor/android/` native Capacitor project.
- The currently configured release workflow `.github/workflows/android-apk-release.yml` builds and publishes the **Capacitor Android APK** from `capacitor/android/`. The latest observed run (2027-01-01, run ID 53148507412) completed both validation and release jobs successfully.
- That run verified the package ID and the established signing certificate fingerprint `0015ff27096a777fe9a2e2c1dd1cbf59f9cb56d9517f7f4cbcb0bd8cf4c06166`, then uploaded the APK to the existing `skycall-android-test` release.
- The root `android/README.md` still describes the legacy TWA release and is now stale relative to the latest Capacitor release workflow. This documentation mismatch must be corrected in a dedicated mobile/release documentation task, without changing package ID, signing key or release behaviour.
- A Capacitor iOS project scaffold also exists at `capacitor/ios/`. Its presence is not evidence of a successful iOS build, signing, TestFlight submission or physical-device test. iOS build validation requires macOS/Xcode; no such validation was established by the Android workflow.
- CI success proves build/signature checks only. It does not prove real-device installation, update, login, notification, audio, camera or call behaviour.



### Route and deployment verification limitation

- The current GitHub Pages workflow and Cloudflare Worker workflow are separate deployment targets with different Vite base-path expectations. GitHub Pages builds under `/SkyCall/`; the Worker build uses the root path.
- The latest observed main-branch GitHub Actions runs for commit `a394ef3` completed successfully for the Pages build/deploy and the Capacitor Android release workflow.
- A direct live-page fetch through the available web inspection path was unavailable during this audit, so this is not a claim that browser navigation or deep links were verified against production.
- The `/chat/`, `/wishlist/` and `/movie-night/` routes do not yet exist in the source. No redirect, path persistence or cross-app session behaviour is claimed as tested.
- The current `src/App.jsx` owns authentication state and renders the Chat overlay; the Supabase client is a singleton module. A same-origin path architecture is a strong candidate, but its actual session persistence and PWA scope behaviour must be proven in a browser test before app extraction.
