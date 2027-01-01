# SkyCall Android APK Workstream

**Status:** Android wrapper and reproducible debug APK build are implemented on this isolated branch. The Cloudflare root origin passed the automated hosting preflight. A valid Digital Asset Links association and permanent release signing key are still outstanding. No public APK release, website download button, or production deployment has been made.

## Goal

Offer an independently installable Android APK while keeping the existing PWA available for Android users who prefer browser installation and for iPhone users.

## Preferred packaging

Use an AndroidX Trusted Web Activity (TWA). A TWA opens the owned web app in a browser-powered full-screen experience. It is not a full native rewrite and still depends on the website and a compatible browser. If Digital Asset Links verification fails, Chrome falls back to a browser Custom Tab and displays browser UI.

Official references:
- Chrome TWA quick start: https://developer.chrome.com/docs/android/trusted-web-activity/quick-start
- Chrome Android web app concepts and Digital Asset Links: https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs
- Bubblewrap CLI: https://github.com/GoogleChromeLabs/bubblewrap

## Hosting origin

The selected no-cost origin is:

`https://skycall.michael-adendorff9541.workers.dev/`

The GitHub Actions hosting preflight has confirmed that this origin serves:
- The SkyCall app HTML and built root-relative assets at `/`.
- `/manifest.webmanifest` with the expected SkyCall name, standalone display mode, and portrait orientation.
- The manifest's 512px launcher icon as a valid PNG.
- The root-level Digital Asset Links path is reachable, but it currently returns the SPA fallback HTML rather than a valid association document.

The app wrapper is configured to launch this root origin. The prior GitHub Pages project URL is not suitable for TWA verification because its required well-known file must be at the domain origin root, not below `/SkyCall/`.

The existing Worker is Git-connected and automatically creates isolated preview deployments for PRs. This workstream does not change the production Worker configuration or deploy a production change. Do not repurpose or change the Worker production deployment without a separate review and explicit release approval.

## Android identity

- Display name: SkyCall Test for test builds; public display name can be SkyCall at release.
- Application ID: `app.skycall.mobile`.
- Orientation: portrait.
- Launch URL: `https://skycall.michael-adendorff9541.workers.dev/`.
- The wrapper is a thin TWA launcher, not a native messaging rewrite.

## Why the URL is still visible

Chrome only grants verified full-screen TWA presentation when the web origin publishes a valid Digital Asset Links statement at:

`https://skycall.michael-adendorff9541.workers.dev/.well-known/assetlinks.json`

The JSON must identify package `app.skycall.mobile` and include the SHA-256 fingerprint of the exact certificate used to sign the installed APK. A missing, malformed, or mismatched statement causes browser UI to remain visible. Do not use a placeholder fingerprint.

## Signing and release security

- Do not generate or publish a release signing key inside an automated build.
- The owner should create one long-lived key locally with help from a trusted adult if needed, and retain at least two secure user-controlled backups before release signing is enabled.
- Never commit the keystore, passwords, private key, or signing credentials to Git or chat.
- Store CI signing material only in encrypted GitHub Actions secrets after the original backup is secured.
- Use the same signing identity for every update; losing it can prevent in-place updates.
- Derive the SHA-256 certificate fingerprint from the actual signing key and use that exact fingerprint in Digital Asset Links.
- The CI debug key is temporary and is not appropriate for the public origin association or public distribution.
- Keep release artifacts separate from source code and provide version information and a SHA-256 checksum.

## Implementation phases

### Completed on this branch
- AndroidX TWA launcher and recovery screen.
- Android test-build workflow with unit tests, lint, package/label inspection, APK signature verification, SHA-256 checksum, and dependency inventory.
- Automated HTTPS hosting preflight for app root, manifest, icon, and Digital Asset Links endpoint.
- Launch URL and unit tests updated to the Cloudflare root origin.

### Remaining before verified full-screen testing
1. Create and securely back up the permanent signing key outside Git and chat.
2. Configure encrypted CI secrets for that key only after backup.
3. Build the APK signed with that key and extract its SHA-256 certificate fingerprint.
4. Publish the exact Digital Asset Links JSON at the root well-known URL.
5. Verify the association using Google's Digital Asset Links tooling and install the matching signed APK.
6. Test launch, update-over-install, portrait orientation, Android back navigation, login, chat, connection loss/recovery, and notifications on a real Android device.
7. Test the existing iPhone PWA separately; the Android APK does not replace it.

## Public download release gates

Do not publish or deploy the APK until:
- The origin and root well-known path are verified over HTTPS.
- The package ID is fixed.
- A stable signing key is safely backed up and protected.
- The release APK is signed and its fingerprint matches the published Digital Asset Links statement.
- CI build and artifact checks pass.
- Android install, launch, update, authentication, and messaging tests pass on a real device.
- No critical/high security issue remains unresolved.
- The user explicitly approves the release and website download link.

## Current state

This workstream remains isolated on branch `android/apk-twa` and in draft PR #28. The production GitHub Pages PWA is unchanged. The Cloudflare origin passed the automated app/manifest/icon preflight, but the association file and stable signing identity are still missing. No production deployment or public release has occurred.
