package app.skycall.mobile;

final class SkyCallConfig {
    // The root origin serves the built SkyCall app, manifest, and launcher icon.
    // It also provides the origin-root location required for Digital Asset Links.
    static final String START_URL = "https://skycall.michael-adendorff9541.workers.dev/";

    private SkyCallConfig() {
        // No instances.
    }
}
