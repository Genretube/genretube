package app.genretube;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/* About once a day, with any network: asks GitHub for the newest release (the same public check the app makes while open)
   and, when it is newer than this one, shows one notification for that version. Tapping it opens the app with the
   Update bar showing; nothing is downloaded or installed from here. Settings > About > Tell me about updates turns it off. */
public class UpdateJob extends JobService {
    static final int ID = 7101;
    static final String CH = "upd";
    static final String REL = "https://api.github.com/repos/Genretube/genretube/releases/latest";
    static final String EXTRA = "gt-upd";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("gt.upd", MODE_PRIVATE); }
    static boolean on(Context c) { return prefs(c).getBoolean("on", true); }

    static void set(Context c, boolean v) { prefs(c).edit().putBoolean("on", v).apply(); schedule(c); }

    static void schedule(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null) return;
            if (!on(c)) { js.cancel(ID); return; }
            for (JobInfo j : js.getAllPendingJobs()) if (j.getId() == ID) return;
            js.schedule(new JobInfo.Builder(ID, new ComponentName(c, UpdateJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(24 * 3600_000L)
                    .setPersisted(true)
                    .build());
        } catch (Exception ignored) { }
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            try { check(getApplicationContext()); } catch (Exception ignored) { }
            jobFinished(p, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) { return true; }

    static boolean newer(String a, String b) {
        String[] x = a.replaceFirst("^[vV]", "").split("\\."), y = b.replaceFirst("^[vV]", "").split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p > q;
        }
        return false;
    }
    static int num(String s) { try { return Integer.parseInt(s.replaceAll("\\D.*", "")); } catch (Exception e) { return 0; } }

    static void check(Context c) throws Exception {
        if (!on(c)) return;
        HttpURLConnection h = (HttpURLConnection) new URL(REL).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(20000);
        h.setRequestProperty("Accept", "application/vnd.github+json");
        h.setRequestProperty("User-Agent", "genretube");
        if (h.getResponseCode() != 200) return;
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = h.getInputStream()) { byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
        JSONObject j = new JSONObject(out.toString("UTF-8"));
        String v = j.optString("tag_name", "").replaceFirst("^[vV]", "");
        boolean apk = false;
        JSONArray as = j.optJSONArray("assets");
        if (as != null) for (int i = 0; i < as.length(); i++) if (as.getJSONObject(i).optString("name", "").toLowerCase().endsWith(".apk")) apk = true;
        String mine = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        if (v.isEmpty() || !apk || !newer(v, mine)) return;
        SharedPreferences p = prefs(c);
        if (v.equals(p.getString("told", ""))) return;           // one notification per version
        notifyNew(c, v);
        p.edit().putString("told", v).apply();
    }

    static void notifyNew(Context c, String v) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null)
            nm.createNotificationChannel(new NotificationChannel(CH, Words.t(c, "App updates"), NotificationManager.IMPORTANCE_DEFAULT));
        Intent it = new Intent(c, MainActivity.class).putExtra(EXTRA, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, ID, it, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(Words.f(c, "genretube {} is ready", v))
                .setContentText(Words.t(c, "Tap to update."))
                .setContentIntent(pi)
                .setAutoCancel(true);
        try { nm.notify(ID, b.build()); } catch (SecurityException ignored) { }
    }
}
