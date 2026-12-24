package com.asan.parent;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.widget.Toast;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.pm.PackageInfoCompat;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.install.model.UpdateAvailability;

/** Play determines which releases this particular install is eligible to receive. */
final class ParentUpdateGate {
    private static final String PLAY_STORE = "com.android.vending";
    private static final long CHECK_TIMEOUT_MS = 8000L;
    private static final long RESUME_CHECK_INTERVAL_MS = 5 * 60 * 1000L;
    private final MainActivity activity;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private AlertDialog dialog;
    private boolean resumed;
    private int generation;
    private long lastCheck = -RESUME_CHECK_INTERVAL_MS;
    private Runnable timeout;

    ParentUpdateGate(MainActivity activity) {
        this.activity = activity;
    }

    void onResume() {
        resumed = true;
        // No polling or forced restart while a parent is using a foreground ride.
        // A return from Google Play (or an existing gate) always triggers a fresh check.
        if (dialog == null && SystemClock.elapsedRealtime() - lastCheck < RESUME_CHECK_INTERVAL_MS) return;
        check();
    }

    void onPause() {
        resumed = false;
        generation++;
        cancelTimeout();
    }

    void onDestroy() {
        onPause();
        clearGate();
    }

    private boolean isCurrent(int request) {
        return resumed && request == generation && !activity.isFinishing() && !activity.isDestroyed();
    }

    @SuppressWarnings("deprecation")
    private boolean installedByPlay() throws PackageManager.NameNotFoundException {
        PackageManager pm = activity.getPackageManager();
        String installer = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? pm.getInstallSourceInfo(activity.getPackageName()).getInstallingPackageName()
                : pm.getInstallerPackageName(activity.getPackageName());
        return PLAY_STORE.equals(installer);
    }

    private long currentVersion() throws PackageManager.NameNotFoundException {
        PackageInfo info = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
        return PackageInfoCompat.getLongVersionCode(info);
    }

    private void check() {
        cancelTimeout();
        final int request = ++generation;
        try {
            if (!installedByPlay()) { clearGate(); return; }
            final long installedVersion = currentVersion();
            AppUpdateManager manager = AppUpdateManagerFactory.create(activity);
            timeout = () -> finishCheck(request, false);
            handler.postDelayed(timeout, CHECK_TIMEOUT_MS);
            manager.getAppUpdateInfo()
                .addOnSuccessListener(activity, info -> onPlayResult(request, installedVersion, info))
                .addOnFailureListener(activity, ignored -> finishCheck(request, false));
        } catch (PackageManager.NameNotFoundException | RuntimeException ignored) {
            finishCheck(request, false);
        }
    }

    private void onPlayResult(int request, long installedVersion, AppUpdateInfo info) {
        if (!isCurrent(request)) return;
        try {
            int status = info.updateAvailability();
            boolean available = status == UpdateAvailability.UPDATE_AVAILABLE
                    || status == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS;
            finishCheck(request, ParentUpdatePolicy.requiresUpdate(true, available,
                    installedVersion, info.availableVersionCode()));
        } catch (RuntimeException ignored) {
            finishCheck(request, false);
        }
    }

    private void finishCheck(int request, boolean required) {
        if (!isCurrent(request)) return;
        lastCheck = SystemClock.elapsedRealtime();
        generation++; // Reject late results after timeout, pause, or a completed check.
        cancelTimeout();
        if (required) showGate();
        else clearGate();
    }

    private void cancelTimeout() {
        if (timeout != null) handler.removeCallbacks(timeout);
        timeout = null;
    }

    private void showGate() {
        if (dialog != null && dialog.isShowing()) return;
        dialog = new AlertDialog.Builder(activity)
                .setTitle("Update required")
                .setMessage("A newer version of ASAN Rides is available. Please update from Google Play to continue.")
                .setPositiveButton("Update now", null)
                .setNegativeButton("Exit app", (ignored, which) -> activity.finish())
                .setCancelable(false)
                .create();
        dialog.setCanceledOnTouchOutside(false);
        final AlertDialog shown = dialog;
        shown.setOnDismissListener(ignored -> { if (dialog == shown) dialog = null; });
        dialog.show();
        // Keep the gate in place while Play opens and until a fresh eligibility
        // check confirms the update is no longer required. No Later or Back bypass.
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> openPlayStore());
    }

    private void openPlayStore() {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW,
                    Uri.parse("market://details?id=" + activity.getPackageName()));
            intent.setPackage(PLAY_STORE);
            activity.startActivity(intent);
        } catch (RuntimeException ignored) {
            // Never trap a parent if Play itself can't be opened.
            clearGate();
            Toast.makeText(activity, "Google Play is unavailable. Please try updating later.", Toast.LENGTH_LONG).show();
        }
    }

    private void clearGate() {
        AlertDialog current = dialog;
        dialog = null;
        if (current != null) current.dismiss();
    }
}
