package app.skycall.mobile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.net.URI;

import org.junit.Test;

public final class SkyCallConfigTest {
    @Test
    public void launchUrlUsesExpectedHttpsWorkerRoot() {
        URI uri = URI.create(SkyCallConfig.START_URL);

        assertEquals("https", uri.getScheme());
        assertEquals("skycall.michael-adendorff9541.workers.dev", uri.getHost());
        assertEquals("/", uri.getPath());
        assertEquals(-1, uri.getPort());
        assertNull(uri.getUserInfo());
        assertNull(uri.getQuery());
        assertNull(uri.getFragment());
    }
}
