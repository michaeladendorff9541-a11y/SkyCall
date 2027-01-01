# SkyCall Android APK Workstream

**Status:** Feasibility confirmed at the hosting-configuration level; Android wrapper/build and public release are not yet implemented. No APK, release signing key, valid Digital Asset Links association, website download button, or production change has been created.

## Goal

Offer an independently installable Android APK while keeping the existing PWA available for Android users who prefer browser installation and for iPhone users.

## Preferred packaging

Use a Trusted Web Activity (TWA) generated with Google's Bubblewrap CLI. A TWA opens the owned web app in a browser-powered full-screen experience. It is not a full native rewrite and still depends on the website and a compatible browser. If Digital Asset Links verification fails, Chrome falls back to a browser Custom Tab rather than granting the verified full-screen experience.

Official references:
- Chrome TWA quick start: https://developer.chrome.com/docs/android/trusted-web-activity/quick-start
- Chrome Android web app concepts and Digital Asset Links: https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs
- Bubblewrap CLI: https://github.com/GoogleChromeLabs/bubblewrap

## Hosting assessment

The current public PWA is a GitHub Pages **project site**:

- Origin: `https://michaeladendorff9541-a11y.github.io`
- App path: `/SkyCall/`
- Current PWA URL: `https://michaeladendorff9541-a11y.github.io/SkyCall/`

TWA verification requires the Digital Asset Links file at the web origin's root well-known path, not merely under the project path:

`/.well-known/assetlinks.json`

The project-site path alone does not provide that root-level location.

### Existing Cloudflare Worker: promising candidate

A read-only inspection of the connected Cloudflare account found:

- Worker name: `skycall`
- workers.dev hostname enabled: `https://skycall.michael-adendorff9541.workers.dev`
- Current deployed version: `7bccf5ed-779d-4dfe-a338-682982431c8d` (version 19)
- Worker version metadata reports static assets served directly with `base_path: "/"` and SPA fallback handling.
- The Worker currently has no configured bindings and no custom Worker domains attached.
- The repository's `wrangler.jsonc` points its static assets directory at `./dist`.

This makes the workers.dev origin a strong no-cost candidate for the TWA host. An automated, read-only HTTPS preflight run from GitHub Actions has now confirmed:

- `/` returns the SkyCall app HTML and root-relative built assets.
- `/manifest.webmanifest` returns valid JSON with the expected SkyCall name, standalone display mode, and portrait orientation.
- The manifest's 512px launcher icon is reachable and has a valid PNG signature.
- `/.well-known/assetlinks.json` currently returns the SPA fallback HTML, **not** a Digital Asset Links JSON document. The association is therefore not configured and TWA verification is not yet possible.

The corrected preflight reports this missing association accurately and exits successfully for the pre-release state. The GitHub Pages build also passed in the same PR check; its deploy job was skipped because this is a pull request. No production Pages deployment or Worker production change was made.

The next step is to generate the Bubblewrap Android project and add the real root-level Digital Asset Links JSON only after the permanent package ID and release certificate fingerprint are known. Do not use an empty or placeholder association.

Do not repurpose or change the existing Worker production deployment as part of this feasibility check. Its Git-connected preview system automatically creates isolated PR preview deployments; those previews are not the production Worker.

### Other options

1. A dedicated GitHub Pages user-site repository for the `github.io` origin, if one can be created without disrupting the existing site. A read-only repository lookup did not find that user-site repository.
2. An existing user-controlled custom domain, if one is available and can serve the app and root well-known file.
3. A native Android WebView wrapper only as a fallback if TWA hosting cannot be safely verified. Do not silently substitute it; it has different security and browser behaviour.

Do not purchase a domain or introduce a paid service.

## Proposed Android identity

- Display name: SkyCall
- Proposed application ID: `app.skycall.mobile` (provisional; treat as permanent once the first public release is signed)
- Orientation: portrait.
- App icon: reuse the approved SkyCall icon after checking adaptive-icon rendering.
- Start URL: use the selected verified origin's root app URL. Prefer the Cloudflare workers.dev root only after the preview checks pass.
- Scope: keep navigation within the chosen SkyCall origin; external links should open safely outside the TWA.

## Signing and release security

- Do not generate or publish a release signing key inside an automated build.
- The owner must create one long-lived key locally and retain at least two secure user-controlled backups before release signing is enabled.
- Never commit the keystore, passwords, private key, or signing credentials to Git or chat.
- Store CI signing material only in encrypted GitHub Actions secrets after the original backup is secured.
- Use the same signing identity for every update; losing it can prevent in-place updates.
- Derive the SHA-256 signing-certificate fingerprint from the actual release key and use that exact fingerprint in Digital Asset Links.
- Do not publish an unsigned or ephemeral debug-signed APK as the public release.
- Keep release artifacts separate from source code and provide version information and a SHA-256 checksum.

## Implementation phases

### Phase 1 — hosting and PWA validation
- Test the Cloudflare workers.dev root app, manifest, icon, and root-path static serving on an isolated PR preview.
- Run Bubblewrap's PWA quality validation against the selected origin.
- Confirm the permanent Android application ID before generating a distributable package.
- Do not add a fake or placeholder `assetlinks.json` to production.

### Phase 2 — wrapper and reproducible build
- Generate and commit the Bubblewrap Android project on this branch.
- Add a GitHub Actions workflow that builds on demand and on Android-wrapper changes.
- First build without release signing and keep test artifacts private to the workflow.
- Add release signing only after the owner has backed up the long-lived key and configured secrets.
- Pin build tooling and dependencies; avoid installing a moving `latest` toolchain in release builds.

### Phase 3 — verification and device testing
- Verify the APK signature and package ID.
- Publish the real Digital Asset Links file only after the release certificate fingerprint is known.
- Verify the association from the actual app origin and exact release certificate.
- Test install, launch, update-over-install, uninstall/reinstall, portrait orientation, Android back navigation, login, chat, connection loss/recovery, and notifications.
- Test on a real Android device and supported Chrome version.
- Confirm no private API responses or sensitive app data are cached by the service worker.
- Test the existing iPhone PWA separately; the Android APK does not replace it.

### Phase 4 — public download
- Publish only a signed, verified release APK.
- Add an Android download section to the website only after a tested APK exists.
- Show version, release date, file size, SHA-256 checksum, and installation guidance.
- Retain the PWA installation option and clearly distinguish it from the APK.
- Keep a previous known-good APK available for rollback where practical.

## Release gates

Do not publish or deploy the APK until:
- The chosen app origin and root well-known path are verified over HTTPS.
- The Android package ID is fixed.
- A stable signing key is safely backed up and protected.
- The release APK is signed and its fingerprint matches Digital Asset Links.
- CI build and artifact checks pass.
- Android install, launch, update, authentication, and messaging tests pass on a real device.
- No critical/high security issue remains unresolved.
- The user explicitly approves the release and website download link.

## Current state

This workstream remains isolated from `main`. The existing GitHub Pages PWA and its production URL are unchanged. The Cloudflare Worker is a promising root-origin candidate based on read-only configuration inspection, but its public HTTP behaviour and TWA suitability still need testing. No APK or release key exists yet.