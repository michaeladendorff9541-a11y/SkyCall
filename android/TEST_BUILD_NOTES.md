# Android test build notes

The wrapper launches SkyCall using AndroidX `TrustedWebActivityIntent.launchTrustedWebActivity` at the Cloudflare Worker root origin: `https://skycall.michael-adendorff9541.workers.dev/`. The automated hosting preflight passed against this origin: the app HTML, web manifest, and 512px launcher icon are reachable from the root.

The root Digital Asset Links endpoint is not yet configured. Until a valid `/.well-known/assetlinks.json` is served with the SHA-256 fingerprint matching the APK's signing certificate, Chrome will display Custom Tab browser UI rather than a verified full-screen Trusted Web Activity.

The current CI test APK uses a temporary debug signing certificate. It is not the permanent release signing identity and must not be used to publish the production association. A stable owner-controlled release key must be created and backed up before release signing and the final Digital Asset Links statement are configured.
