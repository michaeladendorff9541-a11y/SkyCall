# SkyCall Android APK Workstream

**Status:** Planning and feasibility stage. No Android package, signing key, website download button, Digital Asset Links file, or production deployment has been created.

## Goal

Offer an independently installable Android APK from the SkyCall website while keeping the existing PWA available for Android users who prefer browser installation and for iPhone users.

## Preferred packaging

Use a Trusted Web Activity (TWA) generated with Google's maintained Bubblewrap tooling, provided the website-origin verification requirement can be satisfied. A TWA opens the owned web app in a browser-powered full-screen experience. It is not a full native rewrite and it still depends on the website and a compatible browser.

Official references:
- Chrome TWA quick start: https://developer.chrome.com/docs/android/trusted-web-activity/quick-start
- Chrome Android web app concepts and Digital Asset Links: https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs
- Bubblewrap CLI: https://github.com/GoogleChromeLabs/bubblewrap

## Critical hosting constraint discovered

The current production site is a GitHub Pages **project site**:

- Origin: `https://michaeladendorff9541-a11y.github.io`
- App path: `/SkyCall/`
- Current web app URL: `https://michaeladendorff9541-a11y.github.io/SkyCall/`

TWA verification requires a Digital Asset Links file at the website origin's well-known path:

`https://michaeladendorff9541-a11y.github.io/.well-known/assetlinks.json`

A file placed only at `/SkyCall/.well-known/assetlinks.json` is not the origin-root path required by Android verification. The current repository's project-site deployment does not by itself provide that root-level file. Therefore, do not generate a TWA APK and claim verified full-screen operation until a valid root-origin hosting solution is confirmed.

Possible no-additional-cost solutions to assess:
1. A dedicated GitHub Pages user-site repository for the `github.io` origin, if available and safe to configure without disrupting the existing SkyCall Pages project.
2. The connected Cloudflare account already has a Worker named `skycall` with the workers.dev hostname `https://skycall.michael-adendorff9541.workers.dev`. This is a candidate root origin, but its current request handling and ability to serve the complete SkyCall app plus `/.well-known/assetlinks.json` have not yet been verified. Do not change or repurpose that Worker until its deployed code, bindings, and current responsibilities are understood.
3. An existing user-controlled custom domain, if one is already configured and can serve both the SkyCall app and `/.well-known/assetlinks.json`.
4. If none of these can safely provide the required origin-root file, assess a native Android WebView wrapper as a fallback. Explain the trade-offs and security implications before selecting it; do not silently substitute it for a TWA.

Do not purchase a domain or introduce a paid service.

## Proposed Android identity

- Display name: SkyCall
- Proposed application ID: `app.skycall.mobile` (provisional; confirm before first public release because changing it later creates a separate Android app)
- Minimum Android version: choose after checking the current PWA/browser feature requirements and target devices.
- Orientation: portrait, consistent with the PWA.
- App icon: reuse the existing approved SkyCall icon after checking Android adaptive-icon requirements.
- Web start URL: `https://michaeladendorff9541-a11y.github.io/SkyCall/` unless a verified owned origin is selected.

## Signing and release security

- Generate one long-lived Android signing key and preserve it in at least two secure user-controlled backups before publishing.
- Never commit the keystore, passwords, private key, or signing credentials to Git.
- Store CI signing material only in encrypted GitHub Actions secrets after the owner has safely retained the original backup.
- Use the same signing identity for every update; losing it can prevent in-place updates.
- Derive the SHA-256 signing-certificate fingerprint from the actual release key and use that exact fingerprint in the origin-root Digital Asset Links file.
- Do not publish an unsigned APK or a debug-signed APK as the public release.
- Do not generate a new release key on every CI run.
- Keep release artifacts separate from source code and provide checksums and version information.

## Planned implementation phases

### Phase 1 — feasibility and wrapper
- Confirm a suitable origin-root Digital Asset Links hosting route.
- Confirm the permanent Android application ID.
- Generate the TWA project from the deployed web manifest using Bubblewrap.
- Configure app name, icon, portrait orientation, theme colours, launch URL, and Android back navigation.
- Keep the Android project on this branch; do not touch production deployment.

### Phase 2 — reproducible build
- Add a GitHub Actions workflow that builds the Android project on demand and on changes to the Android wrapper.
- Initially validate compilation without exposing any signing material.
- Add release signing only after the owner has generated and backed up the long-lived key and configured repository secrets.
- Store test APKs as workflow artifacts, not as public website downloads.

### Phase 3 — verification and device testing
- Verify the APK signature and package ID.
- Verify Digital Asset Links from the actual production origin and exact release certificate.
- Test install, launch, update-over-install, uninstall/reinstall, orientation, back navigation, login, chat, connection loss/recovery, and notifications.
- Test on a real Android device and supported Chrome version.
- Confirm no private API responses or sensitive app data are cached by the service worker.
- Test the existing iPhone PWA separately; the Android APK does not replace it.

### Phase 4 — public download
- Publish only a signed, verified release APK.
- Add an Android download section to the website only after a tested APK exists.
- Show version, release date, file size, checksum, and installation guidance.
- Retain the PWA installation option and clearly distinguish it from the APK.
- Keep a previous known-good APK available for rollback where practical.

## Release gates

Do not publish or deploy the APK until:
- The origin-root Digital Asset Links route is verified (for TWA).
- A stable signing key is safely backed up and protected.
- The release APK is signed and its fingerprint matches Digital Asset Links.
- CI build and artifact checks pass.
- Android install, launch, update, authentication, and messaging tests pass.
- No critical/high security issue remains unresolved.
- The user explicitly approves the release and website download link.

## Current state

This workstream is intentionally isolated from `main`. The existing SkyCall PWA and production URL remain unchanged. No APK is available yet. The first blocker to resolve is the origin-root Digital Asset Links hosting constraint; signing and public download come afterwards.
