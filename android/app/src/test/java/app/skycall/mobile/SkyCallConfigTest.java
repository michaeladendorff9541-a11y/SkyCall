package app.skycall.mobile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.net.URI;

import org.junit.Test;

public final class SkyCallConfigTest {
    @Test
    public void launchUrlUsesExpectedHttpsProjectSite() {
        URI uri = URI.create(SkyCallConfig.START_URL);

        assertEquals("https", uri.getScheme());
        assertEquals("michaeladendorff9541-a11y.github.io", uri.getHost());
        assertEquals("/SkyCall/", uri.getPath());
        assertEquals(-1, uri.getPort());
        assertNull(uri.getUserInfo());
        assertNull(uri.getQuery());
        assertNull(uri.getFragment());
    }
}
