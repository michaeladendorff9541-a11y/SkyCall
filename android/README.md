# SkyCall Android test wrapper

This project is a pre-release Android launcher for the SkyCall web app.

- Package ID: `app.skycall.mobile`
- Test version: `0.1.0-test`
- Target URL: `https://skycall.michael-adendorff9541.workers.dev/`
- Launch mechanism: AndroidX Trusted Web Activity (TWA), with a browser fallback.

## Important test-build limitations

The CI artifact is a **debug-signed test APK**, not a public release. Its debug signing certificate is temporary and is not the future release identity. If a later APK is signed with the permanent release key, uninstall this test build before installing that release build; Android will not accept it as an in-place update when the signing certificates differ.

The website has not yet published a valid Digital Asset Links association for this package and certificate. Until that association is published and verified, Chrome may display the website in a Custom Tab with browser UI instead of verified full-screen TWA mode. This is expected during this testing stage.

The app opens the live SkyCall web origin, so app data and account behaviour are still governed by the website and its backend. This wrapper does not add end-to-end encryption or offline message storage.

## Build

The GitHub Actions workflow builds `app-debug.apk` and uploads it as the short-lived artifact `skycall-android-test-apk`. No release key or production deployment is involved.
