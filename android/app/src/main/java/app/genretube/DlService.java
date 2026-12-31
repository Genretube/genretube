package app.genretube;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.webkit.WebResourceResponse;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Downloads: videos (up to 4K) and songs, kept in the app's own storage so they play with no connection.
 * YouTube serves a video's picture and sound as separate files; both are saved as they come (no re-encoding) and the
 * player plays them together, as it does online. Each file is fetched in ranges (an open-ended request is slowed to
 * about the speed of playback) and continues from where it stopped after a failure or a restart.
 * The page plans a download (gt-native.js picks the streams) and reads the files back at /dl/<id>/<name>.
 * A foreground service of type dataSync keeps it going with the app in the background, with progress in a notification.
 */
public class DlService extends Service {
    static final String CH = "downloads";
    static final int NID = 8;
    static final long CHUNK = 4L * 1024 * 1024;
    static final ExecutorService EX = Executors.newFixedThreadPool(2);
    static final Map<String, Job> JOBS = new ConcurrentHashMap<>();
    static volatile DlService inst;
    static volatile Context app;

    static class Job {
        final String id; final JSONObject spec;
        volatile long done, total; volatile String state = "queued", err = ""; volatile boolean cancel;
        Job(String id, JSONObject spec) { this.id = id; this.spec = spec; }
    }

    static File root(Context c) { File d = new File(c.getFilesDir(), "dl"); if (!d.exists()) d.mkdirs(); return d; }
    static boolean okId(String id) { return id != null && id.matches("[\\w-]{11}"); }

    /** spec: {id, parts:[{name, url}], thumb, meta:{...}} from gt-native.js */
    static String start(Context c, String json) {
        try {
            app = c.getApplicationContext();
            JSONObject spec = new JSONObject(json);
            String id = spec.getString("id");
            if (!okId(id)) return "{\"error\":\"bad id\"}";
            Job old = JOBS.get(id);
            if (old != null && ("downloading".equals(old.state) || "queued".equals(old.state))) return status(old).toString();
            File dir = new File(root(c), id); dir.mkdirs();
            JSONObject meta = spec.optJSONObject("meta"); if (meta == null) meta = new JSONObject();
            meta.put("id", id); meta.put("state", "downloading"); meta.put("parts", spec.getJSONArray("parts").length());
            JSONArray names = new JSONArray(); JSONArray ps = spec.getJSONArray("parts");
            for (int i = 0; i < ps.length(); i++) names.put(ps.getJSONObject(i).getString("name"));
            meta.put("files", names);
            // a download again in another quality: the old files go
            File[] olds = dir.listFiles();
            if (olds != null) for (File f : olds) {
                String n = f.getName(), b = n.replaceAll("\\.(part|fid)$", "");
                if ((n.startsWith("v.") || n.startsWith("a.")) && !names.toString().contains("\"" + b + "\"")) f.delete();
            }
            if (!meta.has("at")) meta.put("at", System.currentTimeMillis());
            try { File om = new File(dir, "meta.json"); if (om.exists()) { long at = new JSONObject(read(om)).optLong("at", 0); if (at > 0) meta.put("at", at); } } catch (Exception e) { /* new */ }   // keeps its place in the list
            write(new File(dir, "meta.json"), meta.toString());
            Job j = new Job(id, spec); JOBS.put(id, j);
            EX.execute(() -> run(j));
            ensure(c);
            return status(j).toString();
        } catch (Exception e) { return "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}"; }
    }

    static void run(Job j) {
        File dir = new File(root(app), j.id);
        try {
            j.state = "downloading";
            JSONArray ps = j.spec.getJSONArray("parts");
            long[] sizes = new long[ps.length()];
            // sizes first, so the progress covers every file
            for (int i = 0; i < ps.length(); i++) {
                JSONObject p = ps.getJSONObject(i);
                File fin = new File(dir, p.getString("name"));
                File ff = new File(dir, p.getString("name") + ".fid");
                boolean same = p.optString("fid", "").equals(ff.exists() ? read(ff) : "");
                sizes[i] = fin.exists() && same ? fin.length() : size(p.getString("url"));
            }
            long tot = 0; for (long s : sizes) tot += Math.max(0, s); j.total = tot;
            long base = 0;
            for (int i = 0; i < ps.length(); i++) {
                JSONObject p = ps.getJSONObject(i);
                File fin = new File(dir, p.getString("name")), part = new File(dir, p.getString("name") + ".part");
                // a file (or half of one) is kept only if it is the same stream: a retry or a new quality can pick another
                String fid = p.optString("fid", ""); File ff = new File(dir, p.getString("name") + ".fid");
                if (!fid.equals(ff.exists() ? read(ff) : "")) { part.delete(); fin.delete(); write(ff, fid); }
                if (fin.exists()) { base += fin.length(); j.done = base; continue; }
                long have = part.exists() ? part.length() : 0, size = sizes[i];
                try (RandomAccessFile out = new RandomAccessFile(part, "rw")) {
                    out.seek(have);
                    int tries = 0, refused = 0;
                    while (have < size) {
                        if (j.cancel) throw new IOException("cancelled");
                        long end = Math.min(size - 1, have + CHUNK - 1), before = have;
                        HttpURLConnection c = MainActivity.piece(p.getString("url"), have, end);
                        int code = c.getResponseCode();
                        if (code != 206) {
                            c.disconnect();
                            android.util.Log.w("gt-dl", j.id + " " + p.getString("name") + " bytes=" + have + "-" + end + "/" + size + " -> " + code);
                            // YouTube refuses for a while now and then: wait and ask again, then let the page get new addresses
                            if (code == 403 && ++refused <= 4) { Thread.sleep(3000L * refused); continue; }
                            throw new IOException("HTTP " + code);
                        }
                        refused = 0;
                        try (InputStream in = c.getInputStream()) {
                            byte[] buf = new byte[64 * 1024]; int n;
                            while (have <= end && (n = in.read(buf, 0, (int) Math.min(buf.length, end - have + 1))) > 0) {
                                if (j.cancel) throw new IOException("cancelled");
                                out.write(buf, 0, n); have += n; j.done = base + have;
                            }
                        } catch (IOException e) {
                            if (j.cancel || ++tries > 5) throw e;   // a dropped connection: carry on from here
                            Thread.sleep(1000L * tries);
                        } finally { c.disconnect(); }
                        if (have == before && ++tries > 5) throw new IOException("no data");
                    }
                }
                if (!part.renameTo(fin)) throw new IOException("could not save");
                base += size;
            }
            String th = j.spec.optString("thumb", "");
            if (th.startsWith("https://")) { try { save(th, new File(dir, "thumb.jpg")); } catch (Exception e) { /* no picture */ } }
            JSONObject meta = new JSONObject(read(new File(dir, "meta.json")));
            meta.put("state", "done"); meta.put("bytes", base); meta.put("done_at", System.currentTimeMillis());
            write(new File(dir, "meta.json"), meta.toString());
            j.state = "done";
        } catch (Exception e) {
            if (j.cancel) { del(dir); JOBS.remove(j.id); }
            else {
                j.state = "failed"; j.err = String.valueOf(e.getMessage());
                try { JSONObject meta = new JSONObject(read(new File(dir, "meta.json"))); meta.put("state", "failed"); meta.put("err", j.err); write(new File(dir, "meta.json"), meta.toString()); } catch (Exception x) { /* gone */ }
            }
        }
        if (j.state.equals("done")) JOBS.remove(j.id);
        DlService s = inst; if (s != null) s.refresh();
    }

    static final Pattern CR = Pattern.compile("/(\\d+)\\s*$");
    static long size(String url) throws IOException, InterruptedException {
        for (int i = 1; ; i++) {
            HttpURLConnection c = MainActivity.piece(url, 0, 0);
            int code = c.getResponseCode();
            if (code == 403 && i <= 3) { c.disconnect(); Thread.sleep(3000L * i); continue; }
            return size(c);
        }
    }
    static long size(HttpURLConnection c) throws IOException {
        try {
            int code = c.getResponseCode();
            if (code >= 400) throw new IOException("HTTP " + code);
            String cr = c.getHeaderField("Content-Range");
            if (cr != null) { Matcher m = CR.matcher(cr); if (m.find()) return Long.parseLong(m.group(1)); }
            long l = c.getContentLengthLong(); if (l > 1) return l;
            throw new IOException("unknown size");
        } finally { c.disconnect(); }
    }
    static void save(String url, File f) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(15000);
        try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(f)) {
            byte[] b = new byte[32768]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n);
        } finally { c.disconnect(); }
    }
    static String read(File f) throws IOException {
        try (FileInputStream in = new FileInputStream(f)) { byte[] b = new byte[(int) f.length()]; int o = 0, n; while (o < b.length && (n = in.read(b, o, b.length - o)) > 0) o += n; return new String(b, StandardCharsets.UTF_8); }
    }
    static void write(File f, String s) throws IOException {
        File t = new File(f.getPath() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(t)) { out.write(s.getBytes(StandardCharsets.UTF_8)); }
        if (!t.renameTo(f)) { f.delete(); t.renameTo(f); }
    }
    static void del(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) del(x); f.delete(); }

    static JSONObject status(Job j) {
        JSONObject o = new JSONObject();
        try {
            o.put("id", j.id); o.put("state", j.state); o.put("done", j.done); o.put("total", j.total);
            o.put("pct", j.total > 0 ? Math.round(100.0 * j.done / j.total) : 0);
            if (!j.err.isEmpty()) o.put("err", j.err);
        } catch (Exception e) { /* none */ }
        return o;
    }
    /** Everything downloaded or downloading: the saved details of each, with live progress for the running ones. */
    static String list(Context c) {
        JSONArray out = new JSONArray();
        File[] ds = root(c).listFiles();
        if (ds != null) for (File d : ds) {
            try {
                File mf = new File(d, "meta.json"); if (!mf.exists()) continue;
                JSONObject m = new JSONObject(read(mf));
                Job j = JOBS.get(d.getName());
                if (j != null) { JSONObject s = status(j); m.put("state", s.get("state")); m.put("pct", s.get("pct")); m.put("done", j.done); m.put("total", j.total); if (s.has("err")) m.put("err", s.get("err")); }
                else if ("downloading".equals(m.optString("state"))) { m.put("state", "failed"); m.put("err", "stopped"); }   // the app was closed mid-way: it continues from there
                if ("done".equals(m.optString("state"))) m.put("pct", 100);
                out.put(m);
            } catch (Exception e) { /* skip a broken one */ }
        }
        return out.toString();
    }
    /** a small file the page keeps with a download (its captions) */
    static boolean put(Context c, String id, String name, String text) {
        if (!okId(id) || name == null || !name.matches("c-[\\w.-]{1,60}\\.json") || text == null || text.length() > 3_000_000) return false;
        File dir = new File(root(c), id); dir.mkdirs();
        try { write(new File(dir, name), text); return true; } catch (IOException e) { return false; }
    }
    static void delete(Context c, String id) {
        if (!okId(id)) return;
        Job j = JOBS.remove(id); if (j != null) j.cancel = true;
        del(new File(root(c), id));
    }

    // ---------- the page reads the files back (with Range, so the player can seek) ----------
    static final Pattern RANGE = Pattern.compile("bytes=(\\d+)-(\\d*)");
    static WebResourceResponse serve(Context c, String path, Map<String, String> reqH) {
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*"); h.put("Accept-Ranges", "bytes"); h.put("Cache-Control", "no-store");
        String[] p = path.split("/");   // "", "dl", id, name
        if (p.length != 4 || !okId(p[2]) || !p[3].matches("[\\w.-]+") || p[3].endsWith(".part")) return new WebResourceResponse("text/plain", null, 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
        File f = new File(new File(root(c), p[2]), p[3]);
        if (!f.exists()) return new WebResourceResponse("text/plain", null, 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
        String n = p[3], type = n.endsWith(".json") ? "application/json" : n.endsWith(".jpg") ? "image/jpeg" : n.endsWith(".m4a") ? "audio/mp4" : n.endsWith(".mp4") ? "video/mp4" : n.startsWith("a.") ? "audio/webm" : "video/webm";
        try {
            long len = f.length(), a = 0, b = len - 1;
            String rg = null; for (Map.Entry<String, String> e : reqH.entrySet()) if (e.getKey().equalsIgnoreCase("Range")) rg = e.getValue();
            Matcher m = RANGE.matcher(rg == null ? "" : rg);
            boolean ranged = m.find();
            if (ranged) { a = Long.parseLong(m.group(1)); if (!m.group(2).isEmpty()) b = Math.min(len - 1, Long.parseLong(m.group(2))); }
            if (a >= len) { h.put("Content-Range", "bytes */" + len); return new WebResourceResponse(type, null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0])); }
            FileInputStream in = new FileInputStream(f);
            long skip = a; while (skip > 0) { long s = in.skip(skip); if (s <= 0) break; skip -= s; }
            final long left0 = b - a + 1;
            InputStream body = new FilterInputStream(in) {
                long left = left0;
                @Override public int read() throws IOException { if (left <= 0) return -1; int x = super.read(); if (x >= 0) left--; return x; }
                @Override public int read(byte[] buf, int o, int l) throws IOException { if (left <= 0) return -1; int x = super.read(buf, o, (int) Math.min(l, left)); if (x > 0) left -= x; return x; }
            };
            h.put("Content-Length", String.valueOf(left0));
            if (ranged) h.put("Content-Range", "bytes " + a + "-" + b + "/" + len);
            return new WebResourceResponse(type, null, ranged ? 206 : 200, ranged ? "Partial Content" : "OK", h, body);
        } catch (IOException e) { return new WebResourceResponse("text/plain", null, 500, "Error", h, new ByteArrayInputStream(new byte[0])); }
    }

    // ---------- the notification that keeps it going ----------
    static void ensure(Context c) {
        if (inst != null) { inst.refresh(); return; }
        try {
            Intent i = new Intent(c, DlService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception e) { /* not allowed right now: the downloads still run while the app is open */ }
    }
    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { super.onCreate(); inst = this; app = getApplicationContext(); }
    @Override public int onStartCommand(Intent i, int flags, int startId) {
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NID, build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            else startForeground(NID, build());
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        tick();
        return START_NOT_STICKY;
    }
    final android.os.Handler H = new android.os.Handler(android.os.Looper.getMainLooper());
    void tick() { H.removeCallbacksAndMessages(null); refresh(); if (inst == this) H.postDelayed(this::tick, 1000); }
    int running() { int n = 0; for (Job j : JOBS.values()) if ("downloading".equals(j.state) || "queued".equals(j.state)) n++; return n; }
    void refresh() {
        if (running() == 0) { H.removeCallbacksAndMessages(null); end(); return; }
        try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NID, build()); } catch (Exception e) { /* none */ }
    }
    void end() {
        try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Exception e) { /* none */ }
        inst = null; stopSelf();
    }
    Notification build() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null)
            nm.createNotificationChannel(new NotificationChannel(CH, Words.t(this, "Downloads"), NotificationManager.IMPORTANCE_LOW));
        long d = 0, t = 0; int n = 0;
        for (Job j : JOBS.values()) if ("downloading".equals(j.state) || "queued".equals(j.state)) { d += j.done; t += j.total; n++; }
        int pct = t > 0 ? (int) Math.round(100.0 * d / t) : 0;
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent pi = PendingIntent.getActivity(this, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        return b.setSmallIcon(android.R.drawable.stat_sys_download).setContentTitle(n == 1 ? Words.t(this, "Downloading") : Words.f(this, "Downloading {}", String.valueOf(n)))
            .setContentText(pct + "%").setProgress(100, pct, t == 0).setOngoing(true).setOnlyAlertOnce(true).setContentIntent(pi).build();
    }
}
