package app.genretube;

import android.app.ActivityOptions;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;

/**
 * Lyrics on the lock screen: when the screen goes off while a song plays, the lock-screen player (LockPlayerActivity)
 * is put over the keyguard, so waking the phone shows the words being sung, the song and its controls.
 *
 * Android 10+ blocks an app from opening a screen from the background, so it goes through a full-screen-intent
 * notification, which the system turns into the screen itself while the phone is locked. The notification is
 * cancelled the moment the screen is up. It waits for the keyguard: with a lock delay (the phone locks a few seconds
 * after the screen goes off) it checks every two seconds while the screen stays off.
 *
 * Its words and timing are the ones the page already sends for the home-screen widgets (Widgets.lyMs / lyTx /
 * pos()); the song, its picture and play state come from PlaybackService.
 */
final class LockPlayer {
    private LockPlayer() { }

    static final String CH = "lockplayer";
    static final int ID = 71;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("gt_lock", Context.MODE_PRIVATE); }
    static boolean on(Context c) { return prefs(c).getBoolean("on", true); }
    static void set(Context c, boolean v) { prefs(c).edit().putBoolean("on", v).apply(); }

    static boolean notesOn(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.areNotificationsEnabled();
        } catch (Exception e) { return false; }
    }

    /** Android lets it open over the lock screen: notifications allowed, and on Android 14+ full-screen intents too */
    static boolean allowed(Context c) {
        if (!notesOn(c)) return false;
        if (Build.VERSION.SDK_INT >= 34) {
            try {
                NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
                return nm != null && nm.canUseFullScreenIntent();
            } catch (Exception e) { return false; }
        }
        return true;
    }

    /** the system page where the missing permission is given: notifications first, then full-screen intents */
    static void openAllow(MainActivity a) {
        try {
            if (!notesOn(a)) {
                if (Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED
                        && !prefs(a).getBoolean("askedNotes", false)) {
                    prefs(a).edit().putBoolean("askedNotes", true).apply();
                    a.requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 78);
                    return;
                }
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName());
                a.startActivity(i);
                return;
            }
            if (Build.VERSION.SDK_INT >= 34) {
                a.startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + a.getPackageName())));
            }
        } catch (Exception e) {
            try { a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName()))); } catch (Exception ignored) { }
        }
    }

    // ---------- the screen going off, while PlaybackService runs ----------
    static BroadcastReceiver recv;
    static final Handler H = new Handler(Looper.getMainLooper());
    static Runnable wait;
    static long waitUntil;

    static void attach(Context svc) {
        if (recv != null) return;
        final Context c = svc.getApplicationContext();
        recv = new BroadcastReceiver() {
            @Override public void onReceive(Context x, Intent i) {
                if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) { waitUntil = android.os.SystemClock.elapsedRealtime() + 30 * 60 * 1000L; check(c); }
                else stopWaiting();
            }
        };
        try {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON);
            if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(recv, f, Context.RECEIVER_NOT_EXPORTED); else c.registerReceiver(recv, f);
        } catch (Exception e) { recv = null; }
    }

    static void detach(Context svc) {
        stopWaiting();
        if (recv == null) return;
        try { svc.getApplicationContext().unregisterReceiver(recv); } catch (Exception ignored) { }
        recv = null;
    }

    static void stopWaiting() { if (wait != null) { H.removeCallbacks(wait); wait = null; } }

    /** the screen is off: put the player up once the phone is locked, if a song plays and the setting is on */
    static void check(final Context c) {
        stopWaiting();
        if (!wanted(c)) return;
        boolean interactive = true, locked = false;
        try { interactive = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive(); } catch (Exception ignored) { }
        try { KeyguardManager k = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE); locked = k != null && k.isKeyguardLocked(); } catch (Exception ignored) { }
        if (interactive) return;                       // the screen came back on before the phone locked
        if (locked) { show(c); return; }
        if (android.os.SystemClock.elapsedRealtime() > waitUntil) return;
        wait = () -> check(c);
        H.postDelayed(wait, 2000);
    }

    static boolean wanted(Context c) {
        return on(c) && PlaybackService.inst != null && PlaybackService.playing && PlaybackService.music
            && !LockPlayerActivity.onScreen() && allowed(c);
    }

    @SuppressWarnings("deprecation")
    static void show(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                if (nm.getNotificationChannel(CH) == null) {
                    // full-screen intents only work on a high-importance channel; it makes no sound and no buzz
                    NotificationChannel ch = new NotificationChannel(CH, Words.t(c, "Lyrics on the lock screen"), NotificationManager.IMPORTANCE_HIGH);
                    ch.setSound(null, null); ch.enableVibration(false); ch.enableLights(false); ch.setShowBadge(false);
                    ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                    nm.createNotificationChannel(ch);
                }
                b = new Notification.Builder(c, CH);
            } else b = new Notification.Builder(c).setPriority(Notification.PRIORITY_MAX).setSound(null).setVibrate(null);
            Intent i = new Intent(c, LockPlayerActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi;
            if (Build.VERSION.SDK_INT >= 34) {
                ActivityOptions o = ActivityOptions.makeBasic();
                o.setPendingIntentCreatorBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED);
                pi = PendingIntent.getActivity(c, ID, i, fl, o.toBundle());
            } else pi = PendingIntent.getActivity(c, ID, i, fl);
            String t = PlaybackService.title;
            b.setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(t == null || t.isEmpty() ? "genretube" : t)
                .setContentText(PlaybackService.artist == null ? "" : PlaybackService.artist)
                .setCategory(Notification.CATEGORY_TRANSPORT)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setAutoCancel(true)
                .setGroup("gt.lock")   // its own group: Android must not bundle it with the playing-now notification
                .setFullScreenIntent(pi, true);
            if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(8000);   // gone on its own even if the screen never opened
            nm.notify(ID, b.build());
        } catch (Exception e) { /* not allowed right now: the normal lock screen controls stay */ }
    }

    static void cancel(Context c) {
        try { ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(ID); } catch (Exception ignored) { }
    }
}
