package app.skycall.mobile;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

// Test wrapper only: debug-signed CI artifacts are not release builds.
public final class MainActivity extends Activity {
    private static final String SKYCall_URL = "https://skycall.michael-adendorff9541.workers.dev/";
    private CustomTabsServiceConnection connection;
    private boolean launched;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        openSkyCall();
    }

    private void openSkyCall() {
        connection = new CustomTabsServiceConnection() {
            @Override
            public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
                client.warmup(0L);
                CustomTabsSession session = client.newSession(new CustomTabsCallback());
                try {
                    new TrustedWebActivityIntentBuilder(Uri.parse(SKYCall_URL))
                            .build(session)
                            .launchTrustedWebActivity(MainActivity.this);
                    launched = true;
                    finish();
                } catch (RuntimeException error) {
                    openBrowserFallback();
                }
            }

            @Override
            public void onServiceDisconnected(ComponentName name) {
                // The launched browser owns the web session; no private app data is retained here.
            }
        };

        boolean bound = CustomTabsClient.bindCustomTabsService(this, "com.android.chrome", connection);
        if (!bound) openBrowserFallback();
    }

    private void openBrowserFallback() {
        if (launched) return;
        launched = true;
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(SKYCall_URL));
            startActivity(intent);
        } catch (RuntimeException error) {
            Toast.makeText(this, "Could not open SkyCall. Please install or update a supported browser.", Toast.LENGTH_LONG).show();
        }
        finish();
    }

    @Override
    protected void onDestroy() {
        if (connection != null) {
            try { unbindService(connection); } catch (IllegalArgumentException ignored) { }
            connection = null;
        }
        super.onDestroy();
    }
}
