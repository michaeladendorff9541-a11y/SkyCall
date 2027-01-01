# SkyCall Android application

SkyCall's Android download is a signed Android APK that launches the hosted SkyCall app in an AndroidX Trusted Web Activity (TWA).

- Package ID: `app.skycall.mobile`
- Release version: `0.1.0`
- Target URL: `https://skycall.michael-adendorff9541.workers.dev/`
- Launch mechanism: verified AndroidX Trusted Web Activity (TWA), with a browser fallback.
- Signing: the permanent release keystore is supplied to GitHub Actions through repository secrets; private signing material is not stored in this repository.

## What is included in the APK

The APK is a downloadable, installable Android application with its own package ID, launcher icon, and signed release identity. It contains the Android launcher and TWA integration. The SkyCall interface and web assets are served from the HTTPS Worker origin, rather than copied into the APK.

This hosted approach is intentional for the current release: it preserves the web platform capabilities used by SkyCall, including the service-worker update path and browser-managed web features. It also means an internet connection is required to load the app and use server-backed features. The APK is not currently a self-contained offline copy of the complete web app.

The iPhone experience remains the installable PWA in Safari; Android APK packaging does not replace or remove that path.

## Security disclosure in chat

The chat privacy and encryption notice is part of the SkyCall web app. It must remain visible by default, include an accessible close button, and be dismissible for the current chat session. It appears again when chat is reopened. The Android release safety check verifies these source-level requirements so a future change cannot silently remove the close control.

The notice is an honest disclosure: temporary chat is not yet end-to-end encrypted. The TWA wrapper does not add encryption or offline message storage.

## Build and release

The GitHub Actions workflow builds, tests, signs, verifies, and uploads the release APK. It also records the APK SHA-256 checksum and signing-certificate details. The release key and passwords are read from GitHub Actions secrets and must never be committed to source control.

A release artifact is not considered device-tested merely because CI succeeds. Install the signed APK on a real Android device and verify launch, sign-in, chat, dismissal and reappearance of the security notice, and the main app flows before calling that release complete.

## Future offline/native work

A self-contained offline-first or native Android client would be a separate architecture project. It would need an explicit feature-parity plan and regression testing for authentication, file/photo selection, notifications, service-worker update behaviour, and the shared iPhone PWA. Do not replace the current TWA with a basic WebView as a cosmetic packaging change; that could remove platform capabilities the app currently relies on.
