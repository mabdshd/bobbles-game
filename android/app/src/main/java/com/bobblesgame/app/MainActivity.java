package com.bobblesgame.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

/**
 * Android's launch screen shows Maple on the sky (drawable/splash_maple). It stays up until the game's own first
 * picture, the same Maple in the same place, is ready underneath, so the hand-over can't be seen (10G).
 * It never waits longer than 2.5 seconds.
 */
public class MainActivity extends BridgeActivity {
    private long shownAt = 0;
    private long loadedAt = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        shownAt = SystemClock.uptimeMillis();
        splash.setKeepOnScreenCondition(this::keepSplash);
        super.onCreate(savedInstanceState);
    }

    private boolean keepSplash() {
        long now = SystemClock.uptimeMillis();
        if (now - shownAt > 2500) return false;
        Bridge b = getBridge();
        WebView web = b == null ? null : b.getWebView();
        if (web == null || web.getProgress() < 100) return true;
        if (loadedAt == 0) loadedAt = now;
        return now - loadedAt < 150;
    }
}
