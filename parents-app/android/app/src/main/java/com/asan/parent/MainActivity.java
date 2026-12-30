package com.asan.parent;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import com.getcapacitor.WebViewListener;
import androidx.core.view.WindowCompat;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.parents.app.SessionVaultPlugin;

public class MainActivity extends BridgeActivity {
    private boolean splashContentReady = false;
    private boolean splashExited = false;
    private ParentUpdateGate parentUpdateGate;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        final long splashStarted = SystemClock.uptimeMillis();
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        splash.setKeepOnScreenCondition(() -> !splashContentReady && SystemClock.uptimeMillis() - splashStarted < 8000);
        splash.setOnExitAnimationListener(provider -> {
            provider.remove();
            splashExited = true;
            if (getBridge() != null) notifySplashReleased(getBridge().getWebView());
        });
        // Register before BridgeActivity creates the JavaScript/native bridge.
        registerPlugin(SessionVaultPlugin.class);
        registerPlugin(InvoiceFilesPlugin.class);
        registerPlugin(RiderContactsPlugin.class);
        registerPlugin(ParentPermissionsPlugin.class);
        super.onCreate(savedInstanceState);
        parentUpdateGate = new ParentUpdateGate(this);
        // Always consume Android hardware and gesture Back, even before React is ready.
        // Never delegate to WebView history or to the OS default task-exit action.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (getBridge() != null) getBridge().triggerWindowJSEvent("asan:native-back");
            }
        });
        // Disable native WebView page zoom, not OS text size or JavaScript map zoom.
        WebView webView = getBridge().getWebView();
        webView.getSettings().setSupportZoom(false);
        webView.getSettings().setBuiltInZoomControls(false);
        webView.getSettings().setDisplayZoomControls(false);
        WindowCompat.enableEdgeToEdge(getWindow());
        SafeWindowInsets.install((android.view.View) webView.getParent(), webView);
        // SafeWindowInsets owns native bar, cutout and keyboard padding.
        // Capacitor SystemBars inset handling is disabled in capacitor.config.json.
        // Keep the normal viewport; do not duplicate native padding in the webpage.
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                .setAppearanceLightStatusBars(true);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                .setAppearanceLightNavigationBars(true);
        getBridge().addWebViewListener(new WebViewListener() {
            @Override public void onPageLoaded(WebView webView) { splashContentReady = true; if (splashExited) notifySplashReleased(webView); }
            @Override public void onReceivedError(WebView webView) { splashContentReady = true; }
            @Override public void onReceivedHttpError(WebView webView) { splashContentReady = true; }
        });
    }

    private void notifySplashReleased(WebView webView) {
        if (webView != null) {
            webView.evaluateJavascript(
                "if (!window.__asanNativeSplashReleased) { window.__asanNativeSplashReleased = true; window.dispatchEvent(new Event('asan:native-splash-ready')); }", null);
        }
    }
    @Override public void onResume() {
        super.onResume();
        if (parentUpdateGate != null) parentUpdateGate.onResume();
    }

    @Override public void onPause() {
        if (parentUpdateGate != null) parentUpdateGate.onPause();
        super.onPause();
    }

    @Override public void onDestroy() {
        if (parentUpdateGate != null) parentUpdateGate.onDestroy();
        super.onDestroy();
    }

}
