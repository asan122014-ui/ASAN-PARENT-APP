package com.asan.parent;

import android.view.View;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

final class SafeWindowInsets {
    static void install(View content, WebView webView) {
        final boolean[] previousImeVisibility = {false};
        ViewCompat.setOnApplyWindowInsetsListener(content, (view, insets) -> {
            int bars = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
            Insets safe = insets.getInsets(bars);
            Insets keyboard = insets.getInsets(WindowInsetsCompat.Type.ime());
            boolean imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime());
            if (imeVisible != previousImeVisibility[0]) {
                previousImeVisibility[0] = imeVisible;
                webView.evaluateJavascript("window.__asanKeyboardVisible=" + imeVisible
                    + ";window.dispatchEvent(new Event('asan-keyboard-visibility'));", null);
            }
            view.setPadding(safe.left, safe.top, safe.right, Math.max(safe.bottom, keyboard.bottom));
            return new WindowInsetsCompat.Builder(insets)
                .setInsets(bars | WindowInsetsCompat.Type.ime(), Insets.NONE).build();
        });
        ViewCompat.requestApplyInsets(content);
    }
}
