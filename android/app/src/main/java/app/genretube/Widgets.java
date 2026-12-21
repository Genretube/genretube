package app.genretube;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * genretube Music on the home screen: five widgets drawn with RemoteViews (Now playing, Turntable, Live lyrics, Glass,
 * Obsidian). The Music page tells us what plays through GTNative.widget / widgetLyrics; the position comes from the
 * N.progress reports the lock screen already gets. Everything here runs on one background thread ("gt-widgets"), so
 * state needs no locks.
 *
 * Battery: nothing here polls. The turntable turns inside the home screen's own drawing (a rotate animation on a
 * ViewFlipper, see widget_tt_play.xml): that costs the home screen a frame per refresh, but only while music plays and
 * the home screen is on view (it stops when another app is open, the screen is off, or Battery Saver is on). Obsidian's clock is a Chronometer the home screen ticks itself. While music
 * plays and the screen is on, we send one small update per lyric line (only with a Live lyrics widget placed) and one
 * progress update every 5 seconds (only with Now playing or Obsidian placed). Screen off: nothing at all.
 */
public class Widgets {
    static final String TAG = "gt-widgets";
    static final String ACT = "app.genretube.WIDGET_ACT";
    /** an Intent extra for MainActivity: what a widget asked for while the app wasn't running */
    static final String EXTRA = "gt_wact";
    static final int NP = 0, TT = 1, LY = 2, GLASS = 3, OBS = 4;
    static final Class<?>[] CLS = {Np.class, Turntable.class, Lyrics.class, Glass.class, Obsidian.class};
    static final String[] ACTS = {"open", "toggle", "next", "prev", "play"};

    // ---------- the five providers ----------
    public static class Base extends AppWidgetProvider {
        int kind() { return NP; }
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
            final Context a = c.getApplicationContext(); final int k = kind();
            later(goAsync(), () -> { load(a); idsAt = 0; for (int id : ids) push(a, m, k, id); schedule(a); });
        }
        @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
            final Context a = c.getApplicationContext(); final int k = kind();
            later(goAsync(), () -> { load(a); push(a, m, k, id); });
        }
        @Override public void onDeleted(Context c, int[] ids) { idsAt = 0; }
        @Override public void onEnabled(Context c) { idsAt = 0; }
        @Override public void onDisabled(Context c) { idsAt = 0; }
    }
    public static class Np extends Base { @Override int kind() { return NP; } }
    public static class Turntable extends Base { @Override int kind() { return TT; } }
    public static class Lyrics extends Base { @Override int kind() { return LY; } }
    public static class Glass extends Base { @Override int kind() { return GLASS; } }
    public static class Obsidian extends Base { @Override int kind() { return OBS; } }

    /** The widgets' buttons (not exported: only our own PendingIntents reach it). */
    public static class Act extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            String a = i.getStringExtra("a");
            if (a == null || !Arrays.asList(ACTS).contains(a)) return;
            act(c.getApplicationContext(), a);
        }
    }

    // ---------- the thread everything runs on ----------
    static Handler H;
    static synchronized Handler h() {
        if (H == null) { HandlerThread t = new HandlerThread("gt-widgets"); t.start(); H = new Handler(t.getLooper()); }
        return H;
    }
    static void later(BroadcastReceiver.PendingResult r, Runnable job) {
        h().post(() -> { try { job.run(); } catch (Throwable e) { Log.w(TAG, "widget job", e); } finally { if (r != null) r.finish(); } });
    }
    static void run(Runnable job) { later(null, job); }
    static final ExecutorService NET = Executors.newFixedThreadPool(2);

    // ---------- what plays ----------
    static boolean loaded;
    static String id = "", t = "", a = "", al = "", artUrl = "";
    static boolean playing;
    static long posMs, posAt, durMs;
    static float rate = 1f;
    static String[] qT = {}, qA = {}, qArt = {};
    static Bitmap art; static String artHave = "";
    static final Bitmap[] qBm = new Bitmap[3];
    static final String[] qHave = {"", "", ""};
    static String lyId = ""; static long[] lyMs = {}; static String[] lyTx = {};
    static boolean lyGot;              // the page answered for this song (lines or none)
    static int lyShown = -3, lySlot = 0;
    static long progAt;
    static final Map<String, Bitmap> drawn = new HashMap<>();   // bitmaps made from the current art, by kind and size
    static Bitmap logo;

    static long pos() {
        long p = playing ? posMs + (long) ((SystemClock.elapsedRealtime() - posAt) * rate) : posMs;
        return durMs > 0 ? Math.max(0, Math.min(p, durMs)) : Math.max(0, p);
    }

    // ---------- from the page (GTNative) ----------
    static void onPayload(Context c, String json) {
        final Context ac = c.getApplicationContext();
        run(() -> {
            load(ac);
            try {
                JSONObject j = new JSONObject(json);
                parse(j);
                prefs(ac).edit().putString("np", j.toString()).apply();
            } catch (Exception e) { Log.w(TAG, "bad payload", e); return; }
            fetchAll(ac);
            renderAll(ac);
            schedule(ac);
        });
    }

    static void onLyrics(Context c, String json) {
        final Context ac = c.getApplicationContext();
        run(() -> {
            load(ac);
            try {
                JSONObject j = new JSONObject(json);
                parseLyrics(j);
                prefs(ac).edit().putString("ly", j.toString()).apply();
            } catch (Exception e) { Log.w(TAG, "bad lyrics", e); return; }
            lyShown = -3;
            if (ids(ac, LY).length > 0) renderKind(ac, LY);
            schedule(ac);
        });
    }

    /** N.progress: where the song is, how fast, and whether it plays (every few seconds and on every change) */
    static void onProgress(Context c, double at, double len, float speed, boolean isPlaying) {
        final Context ac = c.getApplicationContext();
        run(() -> {
            load(ac);
            if (id.isEmpty()) return;
            long was = pos(), now = (long) Math.max(0, at * 1000);
            posMs = now; posAt = SystemClock.elapsedRealtime(); rate = speed > 0 ? speed : 1f;
            if (len > 0 && !Double.isInfinite(len) && !Double.isNaN(len)) durMs = (long) (len * 1000);
            boolean changed = playing != isPlaying;
            playing = isPlaying;
            if (changed) renderAll(ac);
            else if (Math.abs(was - now) > 1500 && ids(ac, OBS).length > 0) renderKind(ac, OBS);   // a seek: Obsidian's clock jumps
            schedule(ac);
        });
    }

    /** the page went away (another page, or the app closed): nothing plays */
    static void stopped(Context c) {
        final Context ac = c.getApplicationContext();
        run(() -> { load(ac); if (playing) { posMs = pos(); posAt = SystemClock.elapsedRealtime(); playing = false; renderAll(ac); } schedule(ac); });
    }

    /** the app opened or closed: the buttons switch between "tell the running app" and "open the app" */
    static void appChanged(Context c) {
        final Context ac = c.getApplicationContext();
        run(() -> { load(ac); if (any(ac)) renderAll(ac); });
    }

    static boolean any(Context c) {
        for (int k = 0; k < CLS.length; k++) if (ids(c, k).length > 0) return true;
        return false;
    }

    static void act(Context c, String act) {
        MainActivity live = MainActivity.live;
        if (live != null) {
            if ("toggle".equals(act) && !id.isEmpty()) run(() -> {   // show it at once; the page confirms a moment later
                posMs = pos(); posAt = SystemClock.elapsedRealtime(); playing = !playing; renderAll(c); schedule(c);
            });
            live.widgetAct(act);
            return;
        }
        // the app was closed after these buttons were drawn: open it to do it, and draw buttons that open it directly
        try {
            c.startActivity(new Intent(c, MainActivity.class).setAction("app.genretube.W_" + act).putExtra(EXTRA, act)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        } catch (Exception e) { Log.w(TAG, "open app", e); }
        run(() -> { load(c); renderAll(c); });
    }

    // ---------- state ----------
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("gt_widgets", Context.MODE_PRIVATE); }

    static void parse(JSONObject j) {
        String nid = j.optString("id", "");
        if (!nid.equals(id)) { lyShown = -3; }
        id = nid; t = j.optString("t", ""); a = j.optString("a", ""); al = j.optString("al", "");
        String nu = j.optString("art", "");
        if (!nu.equals(artUrl)) { artUrl = nu; art = null; artHave = ""; drawn.clear(); }
        playing = j.optBoolean("playing", false);
        posMs = (long) Math.max(0, j.optDouble("pos", 0) * 1000); posAt = SystemClock.elapsedRealtime();
        double d = j.optDouble("dur", 0); durMs = d > 0 && !Double.isInfinite(d) ? (long) (d * 1000) : 0;
        JSONArray n = j.optJSONArray("next");
        int k = n == null ? 0 : Math.min(3, n.length());
        qT = new String[k]; qA = new String[k]; qArt = new String[k];
        for (int i = 0; i < k; i++) {
            JSONObject o = n.optJSONObject(i); if (o == null) o = new JSONObject();
            qT[i] = o.optString("t", ""); qA[i] = o.optString("a", ""); qArt[i] = o.optString("art", "");
        }
    }

    static void parseLyrics(JSONObject j) {
        lyId = j.optString("id", "");
        JSONArray l = j.optJSONArray("lines");
        int n = l == null ? 0 : l.length();
        long[] ms = new long[n]; String[] tx = new String[n]; int k = 0;
        for (int i = 0; i < n; i++) {
            JSONArray r = l.optJSONArray(i);
            if (r == null || r.length() < 2) continue;
            ms[k] = (long) r.optDouble(0, 0); tx[k] = r.optString(1, "").trim(); k++;
        }
        // in time order (a stable sort keeps lines that share a time in their order)
        Integer[] ord = new Integer[k]; for (int i = 0; i < k; i++) ord[i] = i;
        final long[] m0 = ms; Arrays.sort(ord, (x, y) -> Long.compare(m0[x], m0[y]));
        lyMs = new long[k]; lyTx = new String[k];
        for (int i = 0; i < k; i++) { lyMs[i] = ms[ord[i]]; lyTx[i] = tx[ord[i]]; }
        lyGot = true;
    }

    static String base(String s) { return s != null && s.length() == 12 && s.endsWith("v") ? s.substring(0, 11) : s == null ? "" : s; }
    static boolean lyricsHere() { return !id.isEmpty() && lyGot && base(lyId).equals(base(id)); }

    /** after the process was gone: draw the last song again, paused (nothing can be playing any more) */
    static void load(Context c) {
        if (loaded) return;
        loaded = true;
        try {
            SharedPreferences p = prefs(c);
            String np = p.getString("np", null);
            if (np != null) { parse(new JSONObject(np)); playing = false; }
            String ly = p.getString("ly", null);
            if (ly != null) parseLyrics(new JSONObject(ly));
        } catch (Exception e) { Log.w(TAG, "restore", e); }
        fetchAll(c);
        // the screen: no lyric or progress updates while it is off
        try {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_SCREEN_OFF);
            f.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
            BroadcastReceiver r = new BroadcastReceiver() {
                @Override public void onReceive(Context x, Intent i) {
                    run(() -> {
                        if (PowerManager.ACTION_POWER_SAVE_MODE_CHANGED.equals(i.getAction())) { renderKind(c, TT); return; }
                        if (Intent.ACTION_SCREEN_ON.equals(i.getAction())) { lyShown = -3; progAt = 0; }
                        schedule(c);
                    });
                }
            };
            if (android.os.Build.VERSION.SDK_INT >= 33) c.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED); else c.registerReceiver(r, f);
        } catch (Exception e) { Log.w(TAG, "screen receiver", e); }
    }

    static int[][] idsCache = new int[CLS.length][];
    static long idsAt;
    static int[] ids(Context c, int kind) {
        long now = SystemClock.elapsedRealtime();
        if (idsAt == 0 || now - idsAt > 10000) {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (int k = 0; k < CLS.length; k++) {
                try { idsCache[k] = m.getAppWidgetIds(new ComponentName(c, CLS[k])); } catch (Exception e) { idsCache[k] = new int[0]; }
            }
            idsAt = now;
        }
        int[] r = idsCache[kind]; return r == null ? new int[0] : r;
    }

    // ---------- pictures ----------
    /** pictures from the disk cache at once; the rest are fetched and drawn when they come */
    static void fetchAll(Context c) {
        if (!artUrl.isEmpty() && !artUrl.equals(artHave)) {
            Bitmap b = cached(c, artUrl, 400);
            if (b != null) { art = b; artHave = artUrl; drawn.clear(); } else fetch(c, artUrl, 400, -1);
        }
        for (int i = 0; i < 3; i++) {
            String u = i < qArt.length ? qArt[i] : "";
            if (u.equals(qHave[i])) continue;
            qBm[i] = u.isEmpty() ? null : cached(c, u, 72); qHave[i] = qBm[i] != null ? u : "";
            if (qBm[i] == null && !u.isEmpty()) fetch(c, u, 72, i);
        }
    }

    static final java.util.Set<String> loading = new java.util.HashSet<>();
    static void fetch(Context c, String u, int max, int slot) {
        if (!loading.add(u + "|" + max)) return;
        NET.execute(() -> {
            Bitmap b = null;
            try { b = image(c, u, max); } catch (Throwable e) { Log.w(TAG, "art " + u, e); }
            final Bitmap bm = b;
            run(() -> {
                loading.remove(u + "|" + max);
                if (bm == null) return;
                if (slot < 0) {
                    if (!u.equals(artUrl)) return;
                    art = bm; artHave = u; drawn.clear(); renderAll(c);
                } else {
                    if (slot >= qArt.length || !u.equals(qArt[slot])) return;
                    qBm[slot] = bm; qHave[slot] = u;
                    if (ids(c, NP).length > 0) renderKind(c, NP);
                }
            });
        });
    }

    static File cacheFile(Context c, String u, int max) {
        File d = new File(c.getFilesDir(), "widgets"); if (!d.exists()) d.mkdirs();
        return new File(d, Integer.toHexString(u.hashCode()) + "-" + Integer.toHexString(u.length()) + "-" + max + ".jpg");
    }
    static Bitmap cached(Context c, String u, int max) {
        if (u == null || u.isEmpty()) return null;
        File f = cacheFile(c, u, max);
        return f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
    }

    /** a cover from YouTube's image servers or from a download (/dl/<id>/thumb.jpg), as a square of at most max px */
    static Bitmap image(Context c, String u, int max) throws Exception {
        Bitmap b = cached(c, u, max);
        if (b != null) return b;
        byte[] data;
        String path = u.startsWith("/dl/") ? u : u.startsWith(MainActivity.BASE + "dl/") ? u.substring(MainActivity.BASE.length() - 1) : null;
        if (path != null) {
            String[] p = path.split("\\?")[0].split("/");   // "", "dl", id, name
            if (p.length != 4 || !p[2].matches("[\\w-]+") || !p[3].matches("[\\w.-]+")) return null;
            File f = new File(new File(DlService.root(c), p[2]), p[3]);
            if (!f.exists()) return null;
            try (InputStream in = new FileInputStream(f)) { data = readAll(in); }
        } else {
            URL url = new URL(u);
            String host = url.getHost() == null ? "" : url.getHost();
            if (!"https".equals(url.getProtocol()) || !(host.endsWith(".ytimg.com") || host.endsWith(".googleusercontent.com") || host.endsWith(".ggpht.com"))) return null;
            HttpURLConnection con = (HttpURLConnection) url.openConnection();
            con.setConnectTimeout(8000); con.setReadTimeout(10000);
            try (InputStream in = con.getInputStream()) { data = readAll(in); } finally { con.disconnect(); }
        }
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(data, 0, data.length, o);
        int s = 1; while (Math.min(o.outWidth, o.outHeight) / (s * 2) >= max) s *= 2;
        o = new BitmapFactory.Options(); o.inSampleSize = s;
        Bitmap raw = BitmapFactory.decodeByteArray(data, 0, data.length, o);
        if (raw == null) return null;
        b = square(trimBars(raw), max);
        try (FileOutputStream out = new FileOutputStream(cacheFile(c, u, max))) { b.compress(Bitmap.CompressFormat.JPEG, 92, out); }
        prune(c);
        return b;
    }

    static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
        while ((n = in.read(buf)) > 0) { o.write(buf, 0, n); if (o.size() > 12 << 20) throw new Exception("too big"); }
        return o.toByteArray();
    }

    static void prune(Context c) {
        File[] fs = new File(c.getFilesDir(), "widgets").listFiles();
        if (fs == null || fs.length <= 40) return;
        Arrays.sort(fs, (x, y) -> Long.compare(x.lastModified(), y.lastModified()));
        for (int i = 0; i < fs.length - 30; i++) fs[i].delete();
    }

    /** video thumbnails (hqdefault) carry black bars above and below the picture: cut them off */
    static Bitmap trimBars(Bitmap b) {
        int w = b.getWidth(), h = b.getHeight();
        if (h < 32 || w < 32) return b;
        int top = 0, bot = h - 1;
        while (top < h / 4 && dark(b, top)) top++;
        while (bot > h * 3 / 4 && dark(b, bot)) bot--;
        if (top < 3 && h - 1 - bot < 3) return b;
        return Bitmap.createBitmap(b, 0, top, w, bot - top + 1);
    }
    static boolean dark(Bitmap b, int y) {
        int w = b.getWidth(), sum = 0, n = 0;
        for (int x = 0; x < w; x += Math.max(1, w / 24)) { int p = b.getPixel(x, y); sum += Color.red(p) + Color.green(p) + Color.blue(p); n++; }
        return sum / Math.max(1, n * 3) < 14;
    }

    static Bitmap square(Bitmap src, int max) {
        int s = Math.min(src.getWidth(), src.getHeight()), out = Math.min(max, s);
        Bitmap b = Bitmap.createBitmap(out, out, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Rect from = new Rect((src.getWidth() - s) / 2, (src.getHeight() - s) / 2, (src.getWidth() + s) / 2, (src.getHeight() + s) / 2);
        cv.drawBitmap(src, from, new Rect(0, 0, out, out), new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG));
        return b;
    }

    static Bitmap logo(Context c) {
        if (logo == null) logo = BitmapFactory.decodeResource(c.getResources(), R.drawable.wg_logo);
        return logo;
    }

    /** the cover with rounded corners, size px square; radius as a share of the side */
    static Bitmap rounded(Context c, Bitmap src, int size, float radius, String key) {
        String k = "r" + key + size + "/" + radius;
        Bitmap have = drawn.get(k); if (have != null) return have;
        if (src == null) src = logo(c);
        Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        BitmapShader sh = new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        float s = Math.min(src.getWidth(), src.getHeight()), sc = size / s;
        Matrix m = new Matrix(); m.setScale(sc, sc); m.postTranslate(-(src.getWidth() * sc - size) / 2f, -(src.getHeight() * sc - size) / 2f);
        sh.setLocalMatrix(m); p.setShader(sh);
        cv.drawRoundRect(new RectF(0, 0, size, size), size * radius, size * radius, p);
        drawn.put(k, b);
        return b;
    }

    /** a blur of the cover filling the widget, like the board's filter:blur(30px) saturate(1.6) under a dark veil;
     *  drawn at half size with the widget's rounded corners (24dp) */
    static Bitmap ambient(Context c, int w, int h, float sat, float bright, int veil, String key) {
        float dens = c.getResources().getDisplayMetrics().density;
        int ow = Math.max(16, Math.min(560, w / 2)), oh = Math.max(16, Math.round((float) ow * h / Math.max(1, w)));
        String k = "a" + key + ow + "x" + oh;
        Bitmap have = drawn.get(k); if (have != null) return have;
        int sw = 40, sh = Math.max(8, Math.round(40f * h / Math.max(1, w)));
        Bitmap small = Bitmap.createBitmap(sw, sh, Bitmap.Config.ARGB_8888);
        Canvas cs = new Canvas(small);
        Paint fp = new Paint(Paint.FILTER_BITMAP_FLAG);
        if (art != null) {
            // centre-cropped and enlarged 1.4x, like the board's transform:scale(1.4)
            float s = Math.max((float) sw / art.getWidth(), (float) sh / art.getHeight()) * 1.4f;
            Matrix m = new Matrix(); m.setScale(s, s); m.postTranslate((sw - art.getWidth() * s) / 2f, (sh - art.getHeight() * s) / 2f);
            cs.drawBitmap(art, m, fp);
        } else {
            // nothing playing: the deep violet of the board's "Listen together" card
            Paint g = new Paint(); g.setShader(new LinearGradient(0, 0, sw, sh, 0xFF1A1033, 0xFF0B0B0D, Shader.TileMode.CLAMP));
            cs.drawRect(0, 0, sw, sh, g);
        }
        blur(small, 3); blur(small, 3); blur(small, 3);
        // a middle step makes the enlarging smooth (no bilinear seams)
        int mw = Math.max(sw, ow / 3), mh = Math.max(sh, oh / 3);
        Bitmap mid = Bitmap.createScaledBitmap(small, mw, mh, true);
        blur(mid, 2);
        Bitmap out = Bitmap.createBitmap(ow, oh, Bitmap.Config.ARGB_8888);
        Canvas co = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float r = 24 * dens * ow / (float) w;
        co.drawRoundRect(new RectF(0, 0, ow, oh), r, r, p);
        p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        p.setFilterBitmap(true);
        ColorMatrix cm = new ColorMatrix(); cm.setSaturation(sat);
        ColorMatrix br = new ColorMatrix(); br.setScale(bright, bright, bright, 1); cm.postConcat(br);
        p.setColorFilter(new ColorMatrixColorFilter(cm));
        co.drawBitmap(mid, null, new Rect(0, 0, ow, oh), p);
        if (veil != 0) co.drawColor(veil, PorterDuff.Mode.SRC_ATOP);
        drawn.put(k, out);
        return out;
    }

    /** box blur in place (three runs of it look like a Gaussian) */
    static void blur(Bitmap b, int r) {
        int w = b.getWidth(), h = b.getHeight();
        int[] px = new int[w * h], tmp = new int[w * h];
        b.getPixels(px, 0, w, 0, 0, w, h);
        pass(px, tmp, w, h, r, true); pass(tmp, px, w, h, r, false);
        b.setPixels(px, 0, w, 0, 0, w, h);
    }
    static void pass(int[] in, int[] out, int w, int h, int r, boolean horiz) {
        int lines = horiz ? h : w, len = horiz ? w : h, div = 2 * r + 1;
        for (int l = 0; l < lines; l++) {
            int sa = 0, sr = 0, sg = 0, sb = 0;
            for (int i = -r; i <= r; i++) {
                int p = in[idx(l, Math.max(0, Math.min(len - 1, i)), w, horiz)];
                sa += p >>> 24; sr += (p >> 16) & 255; sg += (p >> 8) & 255; sb += p & 255;
            }
            for (int i = 0; i < len; i++) {
                out[idx(l, i, w, horiz)] = (sa / div) << 24 | (sr / div) << 16 | (sg / div) << 8 | (sb / div);
                int p0 = in[idx(l, Math.max(0, i - r), w, horiz)], p1 = in[idx(l, Math.min(len - 1, i + r + 1), w, horiz)];
                sa += (p1 >>> 24) - (p0 >>> 24); sr += ((p1 >> 16) & 255) - ((p0 >> 16) & 255);
                sg += ((p1 >> 8) & 255) - ((p0 >> 8) & 255); sb += (p1 & 255) - (p0 & 255);
            }
        }
    }
    static int idx(int line, int i, int w, boolean horiz) { return horiz ? line * w + i : i * w + line; }

    /** the record: grooves, a faint rim and the cover as its label (with the spindle hole). It is what turns. */
    static Bitmap record(Context c, int S) {
        String k = "rec" + S;
        Bitmap have = drawn.get(k); if (have != null) return have;
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        float cx = S / 2f, R = S / 2f - 1, u = S / 160f;   // u: one CSS px of the board's 160px widget
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xFF0A0A0A); cv.drawCircle(cx, cx, R, p);
        float labR = R * 0.34f;
        p.setStyle(Paint.Style.STROKE);
        // grooves: the board's repeating-radial-gradient (#0a0a0a 0-1.2px, #161616 1.4-2.4px), with a few wider gaps between songs
        p.setStrokeWidth(Math.max(1f, 1.0f * u));
        int n = 0;
        for (float rr = labR + 6 * u; rr < R - 2 * u; rr += 2.4f * u, n++) {
            p.setColor(n % 17 == 8 ? 0xFF050505 : 0xFF161616);
            cv.drawCircle(cx, cx, rr, p);
        }
        p.setStrokeWidth(Math.max(1f, u)); p.setColor(0x0FFFFFFF); cv.drawCircle(cx, cx, R - u / 2, p);   // inset 0 0 0 1px rgba(255,255,255,.06)
        p.setStyle(Paint.Style.FILL);
        // the label: the cover, a 3px dark ring round it
        p.setColor(0xFF0B0B0B); cv.drawCircle(cx, cx, labR + 3 * u, p);
        Bitmap src = art != null ? art : logo(c);
        Paint lp = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        BitmapShader sh = new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        float s = 2 * labR / Math.min(src.getWidth(), src.getHeight());
        Matrix m = new Matrix(); m.setScale(s, s); m.postTranslate(cx - src.getWidth() * s / 2, cx - src.getHeight() * s / 2);
        sh.setLocalMatrix(m); lp.setShader(sh);
        cv.drawCircle(cx, cx, labR, lp);
        // spindle hole: 9px, black with a #333 ring
        p.setColor(0xFF000000); cv.drawCircle(cx, cx, 4.5f * u, p);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(Math.max(1f, u)); p.setColor(0xFF333333); cv.drawCircle(cx, cx, 4.5f * u, p);
        drawn.put(k, b);
        return b;
    }

    /** what stays still over the turning record: the light on the vinyl and the tonearm (on the record, or off when paused) */
    static Bitmap overlay(int S, boolean on) {
        String k = "ov" + S + on;
        Bitmap have = drawn.get(k); if (have != null) return have;
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        float cx = S / 2f, R = S / 2f - 1, labR = R * 0.34f + 3 * S / 160f;
        // sheen: the board's conic-gradient(from 30deg, transparent 0 10%, rgba(255,255,255,.12) 14%, transparent 20% 55%, .09 60%, transparent 66%)
        SweepGradient sg = new SweepGradient(cx, cx,
            new int[]{0, 0, 0x1FFFFFFF, 0, 0, 0x17FFFFFF, 0, 0},
            new float[]{0f, .10f, .14f, .20f, .55f, .60f, .66f, 1f});
        Matrix m = new Matrix(); m.setRotate(-60, cx, cx); sg.setLocalMatrix(m);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setShader(sg);
        Path ring = new Path(); ring.setFillType(Path.FillType.EVEN_ODD);
        ring.addCircle(cx, cx, R, Path.Direction.CW); ring.addCircle(cx, cx, labR, Path.Direction.CW);
        cv.drawPath(ring, p);
        // tonearm, after the board's .arm SVG: pivot top right, a bent arm, the headshell on the grooves
        float px = 0.88f * S, py = 0.10f * S;
        Paint a = new Paint(Paint.ANTI_ALIAS_FLAG);
        a.setShadowLayer(0.02f * S, 0, 0.012f * S, 0x99000000);
        cv.save();
        cv.rotate(on ? -5f : -20f, px, py);
        Path arm = new Path();
        float ex = px - 0.03f * S, ey = py + 0.40f * S, hx = px - 0.10f * S, hy = py + 0.50f * S;
        float sx = ex + (hx - ex) * 0.45f, sy = ey + (hy - ey) * 0.45f;
        arm.moveTo(px, py); arm.lineTo(ex, ey); arm.lineTo(sx, sy);
        a.setStyle(Paint.Style.STROKE); a.setStrokeWidth(0.024f * S); a.setStrokeCap(Paint.Cap.ROUND); a.setStrokeJoin(Paint.Join.ROUND);
        a.setColor(0xFFC9C9C9); cv.drawPath(arm, a);
        a.setStrokeWidth(0.055f * S); a.setStrokeCap(Paint.Cap.BUTT); a.setColor(0xFFD9D9D9);
        cv.drawLine(sx, sy, hx, hy, a);
        cv.restore();
        a.setStyle(Paint.Style.FILL); a.setColor(0xFF2B2B2B); cv.drawCircle(px, py, 0.065f * S, a);
        a.clearShadowLayer();
        a.setStyle(Paint.Style.STROKE); a.setStrokeWidth(Math.max(1f, 0.0125f * S)); a.setColor(0xFF555555); cv.drawCircle(px, py, 0.065f * S, a);
        a.setStyle(Paint.Style.FILL); a.setColor(0xFF888888); cv.drawCircle(px, py, 0.025f * S, a);
        drawn.put(k, b);
        return b;
    }

    // ---------- drawing the widgets ----------
    static void renderAll(Context c) { for (int k = 0; k < CLS.length; k++) renderKind(c, k); }
    static void renderKind(Context c, int kind) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int wid : ids(c, kind)) push(c, m, kind, wid);
    }
    static void push(Context c, AppWidgetManager m, int kind, int wid) {
        try { m.updateAppWidget(wid, build(c, m, kind, wid)); }
        catch (Exception e) { Log.w(TAG, "update " + kind, e); }
    }

    static PendingIntent open(Context c, String act, int code) {
        Intent i = new Intent(c, MainActivity.class).setAction("app.genretube.W_" + act).putExtra(EXTRA, act)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 400 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    /** a button: tells the running app, without opening it; with the app closed it opens it to do the same */
    static PendingIntent btn(Context c, String act) {
        int code = Arrays.asList(ACTS).indexOf(act);
        boolean none = id.isEmpty();
        if (none && !"open".equals(act)) act = "toggle".equals(act) || "play".equals(act) ? "play" : "open";
        if (MainActivity.live == null || "open".equals(act) || none)
            return open(c, act, code);
        Intent i = new Intent(c, Act.class).setAction(ACT).putExtra("a", act);
        return PendingIntent.getBroadcast(c, 300 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static int[] sizePx(Context c, AppWidgetManager m, int wid, int kind) {
        float d = c.getResources().getDisplayMetrics().density;
        int wDp = 0, hDp = 0;
        try { Bundle o = m.getAppWidgetOptions(wid); wDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH); hDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT); } catch (Exception e) { /* none */ }
        boolean wide = kind == NP || kind == LY;
        if (wDp <= 0) wDp = wide ? 330 : 160;
        if (hDp <= 0) hDp = 160;
        return new int[]{Math.round(wDp * d), Math.round(hDp * d)};
    }

    static String fmt(long ms) { long s = ms / 1000; return s >= 3600 ? String.format(java.util.Locale.US, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String.format(java.util.Locale.US, "%d:%02d", s / 60, s % 60); }
    static int prog() { return durMs > 0 ? (int) Math.min(1000, pos() * 1000 / durMs) : 0; }

    static RemoteViews build(Context c, AppWidgetManager m, int kind, int wid) {
        String pkg = c.getPackageName();
        boolean none = id.isEmpty();
        String title = none ? "Nothing playing" : t, artist = none ? "genretube Music" : a;
        int[] sz = sizePx(c, m, wid, kind);
        float d = c.getResources().getDisplayMetrics().density;
        RemoteViews rv;
        switch (kind) {
            case NP: {
                rv = new RemoteViews(pkg, R.layout.widget_np);
                rv.setImageViewBitmap(R.id.w_bg, ambient(c, sz[0], sz[1], 1.6f, 1f, 0x59000000, "np"));
                rv.setImageViewBitmap(R.id.w_cover, rounded(c, art, Math.min(400, Math.round(132 * d)), 14 / 132f, "np"));
                rv.setTextViewText(R.id.w_eyebrow, none || playing ? "Now playing" : "Paused");
                rv.setTextViewText(R.id.w_title, title);
                rv.setTextViewText(R.id.w_artist, artist);
                rv.setProgressBar(R.id.w_prog, 1000, prog(), false);
                playIcon(rv, R.id.w_play_i, R.id.w_play);
                int[] qv = {R.id.w_q1, R.id.w_q2};
                for (int i = 0; i < 2; i++) {
                    Bitmap q = i < qArt.length ? qBm[i] : null;
                    if (q == null) rv.setViewVisibility(qv[i], View.GONE);
                    else { rv.setViewVisibility(qv[i], View.VISIBLE); rv.setImageViewBitmap(qv[i], rounded(c, q, Math.round(22 * d), 5 / 22f, "q" + i + qHave[i].hashCode())); }
                }
                rv.setOnClickPendingIntent(R.id.w_root, btn(c, "open"));
                rv.setOnClickPendingIntent(R.id.w_play, btn(c, "toggle"));
                rv.setOnClickPendingIntent(R.id.w_next, btn(c, "next"));
                rv.setOnClickPendingIntent(R.id.w_prev, btn(c, "prev"));
                rv.setContentDescription(R.id.w_root, none ? "Nothing playing. Open Music" : title + ", " + artist);
                return rv;
            }
            case TT: {
                int S = Math.max(64, Math.min(420, Math.min(sz[0], sz[1])));
                Bitmap rec = record(c, S);
                if (playing && !none && !saver(c)) {
                    rv = new RemoteViews(pkg, R.layout.widget_tt_play);
                    // the same picture twice: the ViewFlipper turns one copy a full circle, then the other
                    rv.setImageViewBitmap(R.id.tt_rec_a, rec);
                    rv.setImageViewBitmap(R.id.tt_rec_b, rec);
                } else {
                    rv = new RemoteViews(pkg, R.layout.widget_tt);
                    rv.setImageViewBitmap(R.id.tt_rec, rec);
                }
                rv.setImageViewBitmap(R.id.tt_over, overlay(S, playing && !none));
                playIcon(rv, R.id.w_play_i, R.id.w_play);
                rv.setOnClickPendingIntent(R.id.w_root, btn(c, "toggle"));
                rv.setOnClickPendingIntent(R.id.w_play, btn(c, "toggle"));
                rv.setContentDescription(R.id.w_root, none ? "Turntable. Nothing playing" : title + ", " + artist + (playing ? ". Tap to pause" : ". Tap to play"));
                return rv;
            }
            case LY: {
                rv = new RemoteViews(pkg, R.layout.widget_lyrics);
                rv.setImageViewBitmap(R.id.w_bg, ambient(c, sz[0], sz[1], 1.7f, 0.6f, 0, "ly"));
                rv.setImageViewBitmap(R.id.w_cover, rounded(c, art, Math.round(18 * d), 4 / 18f, "ly"));
                rv.setTextViewText(R.id.w_title, none ? "genretube Music" : t + (a.isEmpty() ? "" : " · " + a));
                int i = lineAt(pos());
                lines(rv, 0, i); lines(rv, 1, i);   // both copies: right whichever one the home screen shows
                lyShown = i;
                rv.setOnClickPendingIntent(R.id.w_root, btn(c, "open"));
                return rv;
            }
            case GLASS: {
                rv = new RemoteViews(pkg, R.layout.widget_glass);
                rv.setImageViewBitmap(R.id.w_cover, rounded(c, art, Math.round(62 * d), 12 / 62f, "gl"));
                rv.setTextViewText(R.id.w_title, title);
                rv.setTextViewText(R.id.w_artist, artist);
                playIcon(rv, R.id.w_play_i, R.id.w_play_i);
                rv.setOnClickPendingIntent(R.id.w_root, btn(c, "open"));
                rv.setOnClickPendingIntent(R.id.w_play_i, btn(c, "toggle"));
                rv.setOnClickPendingIntent(R.id.w_next, btn(c, "next"));
                rv.setOnClickPendingIntent(R.id.w_prev, btn(c, "prev"));
                return rv;
            }
            default: {
                rv = new RemoteViews(pkg, R.layout.widget_obsidian);
                rv.setTextViewText(R.id.w_eyebrow, none ? "● READY" : playing ? "● PLAYING" : "● PAUSED");
                rv.setTextColor(R.id.w_eyebrow, playing && !none ? 0xFFE52A20 : 0x8CFFFFFF);
                rv.setImageViewBitmap(R.id.w_cover, rounded(c, art, Math.round(28 * d), 6 / 28f, "ob"));
                rv.setTextViewText(R.id.w_title, title);
                rv.setTextViewText(R.id.w_artist, artist + (durMs > 0 && !none ? " · " + fmt(durMs) : ""));
                rv.setChronometer(R.id.w_time, SystemClock.elapsedRealtime() - (none ? 0 : pos()), null, playing && !none);
                rv.setProgressBar(R.id.w_prog, 1000, prog(), false);
                playIcon(rv, R.id.w_play_i, R.id.w_play_i);
                rv.setOnClickPendingIntent(R.id.w_root, btn(c, "open"));
                rv.setOnClickPendingIntent(R.id.w_play_i, btn(c, "toggle"));
                return rv;
            }
        }
    }

    /** Battery Saver on: the record stands still (the turning is the one thing here that draws every frame) */
    static boolean saver(Context c) {
        try { return ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isPowerSaveMode(); } catch (Exception e) { return false; }
    }

    static void playIcon(RemoteViews rv, int icon, int target) {
        boolean on = playing && !id.isEmpty();
        rv.setImageViewResource(icon, on ? R.drawable.wg_ic_pause : R.drawable.wg_ic_play);
        rv.setContentDescription(target, on ? "Pause" : "Play");
    }

    // ---------- lyrics ----------
    /** the line being sung at ms: -1 before the first one */
    static int lineAt(long ms) {
        if (!lyricsHere() || lyMs.length == 0) return -9;
        int lo = 0, hi = lyMs.length - 1, r = -1;
        while (lo <= hi) { int mid = (lo + hi) >>> 1; if (lyMs[mid] <= ms) { r = mid; lo = mid + 1; } else hi = mid - 1; }
        return r;
    }
    static final String GAP = "• • •";
    static void lines(RemoteViews rv, int slot, int i) {
        int p = slot == 0 ? R.id.ly_p0 : R.id.ly_p1, cu = slot == 0 ? R.id.ly_c0 : R.id.ly_c1, n = slot == 0 ? R.id.ly_n0 : R.id.ly_n1;
        String sp, sc, sn;
        if (id.isEmpty()) { sp = ""; sc = "Nothing playing"; sn = "Lyrics show here, line by line"; }
        else if (i == -9) { sp = ""; sc = t; sn = lyricsHere() ? "No timed lyrics for this song" : ""; }
        else if (i < 0) { sp = ""; sc = GAP; sn = lyTx.length > 0 ? lyTx[0] : ""; }
        else {
            sp = i > 0 ? lyTx[i - 1] : ""; sc = lyTx[i].isEmpty() ? GAP : lyTx[i]; sn = i + 1 < lyTx.length ? lyTx[i + 1] : "";
        }
        rv.setTextViewText(p, sp); rv.setTextViewText(cu, sc); rv.setTextViewText(n, sn);
    }

    /** the next line: written into the copy that isn't showing, then the flipper slides it in */
    static void pushLine(Context c, int i) {
        int[] ids = ids(c, LY);
        if (ids.length == 0) return;
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_lyrics);
        lySlot = 1 - lySlot;
        lines(rv, lySlot, i);
        rv.setDisplayedChild(R.id.ly_flip, lySlot);
        try { AppWidgetManager.getInstance(c).partiallyUpdateAppWidget(ids, rv); } catch (Exception e) { Log.w(TAG, "line", e); }
        lyShown = i;
    }

    static void pushProgress(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int p = prog();
        for (int k : new int[]{NP, OBS}) {
            int[] ids = ids(c, k);
            if (ids.length == 0) continue;
            RemoteViews rv = new RemoteViews(c.getPackageName(), k == NP ? R.layout.widget_np : R.layout.widget_obsidian);
            rv.setProgressBar(R.id.w_prog, 1000, p, false);
            try { m.partiallyUpdateAppWidget(ids, rv); } catch (Exception e) { Log.w(TAG, "progress", e); }
        }
        progAt = SystemClock.elapsedRealtime();
    }

    static final Runnable TICK = () -> { Context c = Widgets.appCtx; if (c != null) schedule(c); };
    static Context appCtx;

    /** while music plays with the screen on: the next lyric line exactly when it starts, and the progress every 5 s */
    static void schedule(Context c) {
        appCtx = c.getApplicationContext();
        Handler hh = h();
        hh.removeCallbacks(TICK);
        boolean screen = true;
        try { screen = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive(); } catch (Exception e) { /* assume on */ }
        if (!screen || id.isEmpty()) return;
        long now = SystemClock.elapsedRealtime(), p = pos(), wait = Long.MAX_VALUE;
        if (ids(c, LY).length > 0 && lyricsHere() && lyMs.length > 0) {
            int i = lineAt(p);
            if (i != lyShown) pushLine(c, i);
            if (playing && i + 1 < lyMs.length) wait = Math.max(40, (long) ((lyMs[i + 1] - p) / rate) + 30);
        }
        if (playing && durMs > 0 && (ids(c, NP).length > 0 || ids(c, OBS).length > 0)) {
            if (now - progAt >= 4900) pushProgress(c);
            wait = Math.min(wait, Math.max(100, 5000 - (SystemClock.elapsedRealtime() - progAt)));
        }
        if (playing && wait != Long.MAX_VALUE) hh.postDelayed(TICK, wait);
    }
}
