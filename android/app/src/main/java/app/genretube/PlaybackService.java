package app.genretube;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.IBinder;

/**
 * Keeps a playing video going with the screen off or the app in the background, and puts its controls on the lock
 * screen and in the notification shade. Android freezes an app soon after it leaves the screen; a foreground service
 * of type mediaPlayback is the sanctioned way to keep playing. The notification is a MediaStyle one tied to the app's
 * media session, which is what the lock screen shows. Its buttons send the same broadcasts as the picture-in-picture
 * buttons, so the page handles them in one place (GT_PIPACT).
 */
public class PlaybackService extends Service {
    static final String CH = "playback";
    static final int ID = 7;
    static volatile PlaybackService inst;
    static volatile android.media.session.MediaSession.Token token;
    static volatile String title = "", artist = "";
    static volatile Bitmap art;
    static volatile boolean playing;
    /** Music plays songs: Previous and Next. A video gets 10 seconds back and forward. */
    static volatile boolean music;
    /** The sound is on the paired laptop and this phone only works it: nothing here needs to stay awake for it. */
    static volatile boolean far;

    /** Show or refresh the notification; starts the service the first time something plays. */
    static void update(Context c) {
        PlaybackService s = inst;
        if (s != null) { s.refresh(); return; }
        if (!playing) return;
        try {
            Intent i = new Intent(c, PlaybackService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception e) { /* not allowed from the background right now: the next play from the app starts it */ }
    }

    static void stop(Context c) {
        PlaybackService s = inst;
        if (s != null) s.end();
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() { super.onCreate(); inst = this; LockPlayer.attach(this); QuietWait.attach(this); }

    @Override
    public int onStartCommand(Intent i, int flags, int startId) {
        Notification n = build();
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(ID, n);
        } catch (Exception e) { end(); return START_NOT_STICKY; }
        locks((playing && !far) || QuietWait.waiting);
        return START_NOT_STICKY;
    }

    void refresh() {
        try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(ID, build()); } catch (Exception e) { /* gone */ }
        locks((playing && !far) || QuietWait.waiting);   // stopped by an ad in another app: awake until it is over (three minutes at most)
    }

    // While something plays with the screen off, the phone may idle its CPU and put Wi-Fi into power saving, which
    // starves the stream and makes the sound choppy. Hold both only while playing; let go the moment it pauses.
    android.os.PowerManager.WakeLock cpu;
    android.net.wifi.WifiManager.WifiLock wifi;

    @SuppressWarnings("deprecation")
    void locks(boolean on) {
        try {
            if (on) {
                if (cpu == null) {
                    cpu = ((android.os.PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "genretube:playback");
                    cpu.setReferenceCounted(false);
                }
                cpu.acquire(3 * 60 * 60 * 1000L);   // renewed on every song and play/pause, so this only ends a forgotten one
                if (wifi == null) {
                    android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                    if (wm != null) { wifi = wm.createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_HIGH_PERF, "genretube:playback"); wifi.setReferenceCounted(false); }
                }
                if (wifi != null && !wifi.isHeld()) wifi.acquire();
            } else {
                if (cpu != null && cpu.isHeld()) cpu.release();
                if (wifi != null && wifi.isHeld()) wifi.release();
            }
        } catch (Exception e) { /* playback goes on without them */ }
    }

    @SuppressWarnings("deprecation")
    void end() {
        QuietWait.detach();
        locks(false);
        LockPlayer.detach(this);
        inst = null;
        try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Exception e) { /* not foreground */ }
        stopSelf();
    }

    // swiped away from recent apps: nothing is left to play
    @Override public void onTaskRemoved(Intent root) { end(); super.onTaskRemoved(root); }

    @Override public void onDestroy() { if (inst == this) QuietWait.detach(); locks(false); LockPlayer.detach(this); if (inst == this) inst = null; super.onDestroy(); }

    Notification.Action act(String a, int icon, String label, int code) {
        Intent i = new Intent(MainActivity.PIP_ACT).setPackage(getPackageName()).putExtra("a", a);
        PendingIntent pi = PendingIntent.getBroadcast(this, 100 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), label, pi).build();
    }

    @SuppressWarnings("deprecation")
    Notification build() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CH, Words.t(this, "Playing now"), NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
            b = new Notification.Builder(this, CH);
        } else b = new Notification.Builder(this);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent content = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        b.setSmallIcon(playing ? android.R.drawable.ic_media_play : android.R.drawable.ic_media_pause)
            .setContentTitle(title == null || title.isEmpty() ? "genretube" : title)
            .setContentText(artist == null ? "" : artist)
            .setContentIntent(content)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(playing || QuietWait.waiting)
            .setShowWhen(false)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_TRANSPORT);
        if (art != null) b.setLargeIcon(art);
        if (music) {
            b.addAction(act("prev", android.R.drawable.ic_media_previous, Words.t(this, "Previous"), 5));
            b.addAction(act("toggle", playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? Words.t(this, "Pause") : Words.t(this, "Play"), 2));
            b.addAction(act("next", android.R.drawable.ic_media_next, Words.t(this, "Next"), 4));
        } else {
            b.addAction(act("back", android.R.drawable.ic_media_rew, Words.t(this, "Back 10 seconds"), 1));
            b.addAction(act("toggle", playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? Words.t(this, "Pause") : Words.t(this, "Play"), 2));
            b.addAction(act("fwd", android.R.drawable.ic_media_ff, Words.t(this, "Forward 10 seconds"), 3));
            b.addAction(act("next", android.R.drawable.ic_media_next, Words.t(this, "Next video"), 4));
        }
        Notification.MediaStyle st = new Notification.MediaStyle().setShowActionsInCompactView(0, 1, 2);
        if (token != null) st.setMediaSession(token);
        b.setStyle(st);
        return b.build();
    }
}
