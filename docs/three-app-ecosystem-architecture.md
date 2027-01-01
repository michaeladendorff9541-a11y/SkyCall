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

- Preserve the existing Android TWA/release identity and signing key while it remains in use.
- Keep iPhone Safari and iOS standalone PWA as first-class test targets.
- Each app receives a distinct manifest and icon set, with correct scope and start URL.
- Capacitor is a possible route to native Android/iOS packaging, but adding native projects is a later group after route, plugin and build compatibility audits.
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
