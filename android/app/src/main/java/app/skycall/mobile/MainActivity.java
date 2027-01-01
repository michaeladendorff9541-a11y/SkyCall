package app.skycall.mobile;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

// Test wrapper only: CI artifacts use a temporary debug signing certificate.
public final class MainActivity extends Activity {
    private static final Uri SKYCall_URI =
            Uri.parse("https://skycall.michael-adendorff9541.workers.dev/");
    private static final long BROWSER_BIND_TIMEOUT_MS = 8000L;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private CustomTabsServiceConnection connection;
    private boolean launched;
    private final Runnable bindTimeout = this::openBrowserFallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        openSkyCall();
    }

    private void openSkyCall() {
        launched = false;
        mainHandler.removeCallbacks(bindTimeout);
        mainHandler.postDelayed(bindTimeout, BROWSER_BIND_TIMEOUT_MS);

        connection = new CustomTabsServiceConnection() {
            @Override
            public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
                if (launched || isFinishing()) return;
                mainHandler.removeCallbacks(bindTimeout);
                try {
                    client.warmup(0L);
                    CustomTabsSession session = client.newSession(new CustomTabsCallback());
                    new TrustedWebActivityIntentBuilder(SKYCall_URI)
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
                if (!launched && !isFinishing()) openBrowserFallback();
            }
        };

        boolean bound = CustomTabsClient.bindCustomTabsService(
                this, "com.android.chrome", connection);
        if (!bound) openBrowserFallback();
    }

    private void openBrowserFallback() {
        if (launched || isFinishing()) return;
        launched = true;
        mainHandler.removeCallbacks(bindTimeout);
        releaseConnection();

        try {
            startActivity(new Intent(Intent.ACTION_VIEW, SKYCall_URI));
            finish();
        } catch (RuntimeException error) {
            showBrowserUnavailableScreen();
        }
    }

    private void showBrowserUnavailableScreen() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        int padding = dp(28);
        layout.setPadding(padding, padding, padding, padding);

        TextView title = new TextView(this);
        title.setText("SkyCall could not open");
        title.setTextSize(22);
        title.setGravity(Gravity.CENTER);
        layout.addView(title, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView message = new TextView(this);
        message.setText("A compatible browser is needed to use SkyCall. Check your internet connection and make sure Chrome or another browser is installed and up to date.");
        message.setTextSize(16);
        message.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams messageParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        messageParams.topMargin = dp(16);
        layout.addView(message, messageParams);

        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setOnClickListener(view -> openSkyCall());
        LinearLayout.LayoutParams buttonParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        buttonParams.topMargin = dp(24);
        layout.addView(retry, buttonParams);

        Button browser = new Button(this);
        browser.setText("Open SkyCall in browser");
        browser.setOnClickListener(view -> {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, SKYCall_URI));
                finish();
            } catch (RuntimeException ignored) {
                // Keep the recovery screen visible when no browser can handle the link.
            }
        });
        layout.addView(browser, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        setContentView(layout);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void releaseConnection() {
        if (connection != null) {
            try {
                unbindService(connection);
            } catch (IllegalArgumentException ignored) {
                // The service may already have disconnected.
            }
            connection = null;
        }
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacks(bindTimeout);
        releaseConnection();
        super.onDestroy();
    }
}
