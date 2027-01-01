# Android download security and transparency

## What this document means

SkyCall aims to make Android downloads verifiable and transparent. No developer can force Google Play Protect or third-party antivirus products to classify an APK as safe. A clean build and valid signature are evidence about the file and its origin; they are not a guarantee of a clean antivirus verdict.

## Current test APK

The current APK is a test build, not a public release. It is signed with a temporary Android debug certificate. Debug certificates are not a stable publisher identity and must not be used for public distribution.

## Permission inventory

The Android wrapper currently declares:
- `android.permission.INTERNET`: required to load the SkyCall website.
- A package visibility query for Chrome: used to connect to Chrome Custom Tabs / Trusted Web Activity.

It does not currently declare contacts, microphone, camera, location, SMS, phone, accessibility-service, notification-listener, device-admin, or broad file-storage permissions. This list describes the Android wrapper manifest; the web application may request browser capabilities separately when a feature needs them.

The manifest disables cleartext HTTP traffic and Android automatic app backup. The wrapper opens the HTTPS SkyCall website; it is not a native messaging implementation and does not change the web application's encryption or backend.

## Build verification

The CI workflow:
- Runs Android unit tests and Android Lint.
- Checks the expected application ID and explicit test label.
- Verifies the APK's Android signing structure with `apksigner`.
- Produces a SHA-256 checksum sidecar.
- Publishes a runtime dependency inventory alongside the APK.

Users should download the APK and its checksum from the same official SkyCall GitHub repository release/artifact page. A checksum detects accidental or malicious file substitution only when the expected checksum is obtained through a trusted, independent channel. It does not prove the app is benign.

## Public release requirements

Before public APK distribution:
1. Create a permanent release signing key and keep two secure backups under the owner's control. Never commit or upload the private key or its password to source control or chat.
2. Use that same signing identity for all future updates.
3. Publish the signing certificate fingerprint and release checksum with each release.
4. Publish a clear privacy policy, support/contact route, source repository, version history, and permission explanation.
5. Run independent static and dynamic security analysis on the exact release APK, then record the tool names, versions, dates, and results. Do not claim a clean result unless the scan was actually run.
6. Test installation and update behaviour on supported Android versions and review any Play Protect warning using the exact APK hash.
7. Keep the release build reproducible from reviewed source and retain the build logs and dependency inventory.

## Antivirus and reputation limitations

New sideloaded APKs may receive generic unknown-app or low-reputation warnings even when their signature is valid. A valid signature proves that the APK has not changed since signing and identifies the signing key; it does not certify that the code is harmless. Antivirus vendors make independent decisions and may need to review a false positive. Do not tell users to disable Play Protect or bypass a security warning.
