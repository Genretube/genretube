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
import android.graphics.BlurMaskFilter;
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
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.graphics.Typeface;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.PowerManager;
import android.os.SystemClock;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.style.ForegroundColorSpan;
import android.util.Log;
import android.util.TypedValue;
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
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * genretube Music on the home screen, drawn with RemoteViews. Four widgets, every colour taken from the cover:
 * Lyrics (frosted, word by word), Full size (frosted, everything), Small square (the cover edge to edge) and Small wide
 * (one card in the cover's colour). The old Turntable stays for anyone who placed one, but isn't offered any more.
 * The Music page tells us what plays through GTNative.widget / widgetLyrics; the position comes from the N.progress
 * reports the lock screen already gets. Everything here runs on one background thread ("gt-widgets"), so state needs
 * no locks.
 *
 * Battery: nothing here polls. While music plays and the screen is on, we send one small update per lyric line and one
 * per word (only with a Lyrics widget placed), and the progress bar every 5 seconds (only with Full size or Small square
 * placed). The times tick in the home screen's own Chronometers. Screen off: nothing at all.
 */
public class Widgets {
    static final String TAG = "gt-widgets";
    static final String ACT = "app.genretube.WIDGET_ACT";
    /** an Intent extra for MainActivity: what a widget asked for while the app wasn't running */
    static final String EXTRA = "gt_wact";
    /** NP: Small wide, LY: Lyrics, GLASS: Full size, OBS: Small square (the class names stay so placed widgets keep working) */
    static final int NP = 0, TT = 1, LY = 2, GLASS = 3, OBS = 4;
    static final Class<?>[] CLS = {Np.class, Turntable.class, Lyrics.class, Glass.class, Obsidian.class};
    static final String[] ACTS = {"open", "toggle", "next", "prev", "play", "like", "shuf", "rep"};

    // ---------- the providers ----------
    public static class Base extends AppWidgetProvider {
        int kind() { return NP; }
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
            final Context a = c.getApplicationContext(); final int k = kind();
            later(goAsync(), () -> { load(a); idsAt = 0; for (int id : ids) push(a, m, k, id); schedule(a); MainActivity l = MainActivity.live; if (l != null) l.widgetResend(); });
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
    static String id = "", t = "", a = "", al = "", artUrl = "", ctx = "", shareTx = "";
    static boolean playing, liked, shuf, rep;
    static long posMs, posAt, durMs;
    static float rate = 1f;
    static String[] qT = {}, qA = {}, qArt = {};
    static Bitmap art; static String artHave = "";
    static final Bitmap[] qBm = new Bitmap[3];
    static final String[] qHave = {"", "", ""};
    static String lyId = ""; static long[] lyMs = {}; static String[] lyTx = {};
    static boolean lyGot;              // the page answered for this song (lines or none)
    static int lyShown = -3, lyLit = -1;
    static long timesAt, lyAt;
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
            LockPlayerActivity.poke();   // the lock-screen player reads the same song and words
            if (any(ac)) fetchAll(ac);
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
            LockPlayerActivity.poke();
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
            else if (Math.abs(was - now) > 1500) { renderKind(ac, OBS); renderKind(ac, GLASS); }   // a seek: the clocks jump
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
            // show it at once; the page confirms a moment later
            if (!id.isEmpty() && ("toggle".equals(act) || "like".equals(act) || "shuf".equals(act) || "rep".equals(act))) run(() -> {
                if ("toggle".equals(act)) { posMs = pos(); posAt = SystemClock.elapsedRealtime(); playing = !playing; }
                else if ("like".equals(act)) liked = !liked;
                else if ("shuf".equals(act)) shuf = !shuf;
                else rep = !rep;
                renderAll(c); schedule(c);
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
        if (!nid.equals(id)) { lyShown = -3; lyLit = -1; }
        id = nid; t = j.optString("t", ""); a = j.optString("a", ""); al = j.optString("al", "");
        ctx = j.optString("ctx", ""); shareTx = j.optString("sh", "");
        liked = j.optBoolean("lk", false); shuf = j.optBoolean("sf", false); rep = j.optBoolean("rp", false);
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
        lyGot = true; wsLine = -1;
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
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_USER_PRESENT);
            f.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
            BroadcastReceiver r = new BroadcastReceiver() {
                @Override public void onReceive(Context x, Intent i) {
                    run(() -> {
                        if (PowerManager.ACTION_POWER_SAVE_MODE_CHANGED.equals(i.getAction())) { renderKind(c, TT); return; }
                        if (Intent.ACTION_SCREEN_ON.equals(i.getAction())) { lyShown = -3; lyLit = -1; timesAt = 0; }
                        schedule(c);
                    });
                }
            };
            if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED); else c.registerReceiver(r, f);
        } catch (Exception e) { Log.w(TAG, "screen receiver", e); }
        // headphones in or out: Small wide shows where it plays
        try {
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
            am.registerAudioDeviceCallback(new AudioDeviceCallback() {
                @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { route(c); }
                @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { route(c); }
            }, h());
        } catch (Exception e) { Log.w(TAG, "audio devices", e); }
    }
    static int phonesWas = -1;
    static void route(Context c) {
        int now = phones(c) ? 1 : 0;
        if (now != phonesWas) { phonesWas = now; renderKind(c, NP); }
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
            Bitmap b = cached(c, artUrl, 480);
            if (b != null) { art = b; artHave = artUrl; drawn.clear(); } else fetch(c, artUrl, 480, -1);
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

    /** the cover with rounded corners, size px square; radius as a share of the side (0.5: a circle). ring: a thin light edge */
    static Bitmap rounded(Context c, Bitmap src, int size, float radius, String key) { return rounded(c, src, size, radius, key, 0); }
    static Bitmap rounded(Context c, Bitmap src, int size, float radius, String key, int ring) {
        String k = "r" + key + size + "/" + radius + "/" + ring;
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
        if (ring != 0) {
            Paint r = new Paint(Paint.ANTI_ALIAS_FLAG); r.setStyle(Paint.Style.STROKE); float w = Math.max(1f, size / 22f);
            r.setStrokeWidth(w); r.setColor(ring);
            cv.drawRoundRect(new RectF(w / 2, w / 2, size - w / 2, size - w / 2), size * radius, size * radius, r);
        }
        drawn.put(k, b);
        return b;
    }

    /** the corners cut away (before Android 12 the home screen doesn't clip a widget to its outline) */
    static void corners(Bitmap b, float r) {
        Canvas cv = new Canvas(b);
        Path p = new Path(); p.setFillType(Path.FillType.EVEN_ODD);
        p.addRect(-2, -2, b.getWidth() + 2, b.getHeight() + 2, Path.Direction.CW);
        p.addRoundRect(new RectF(0, 0, b.getWidth(), b.getHeight()), r, r, Path.Direction.CW);
        Paint x = new Paint(Paint.ANTI_ALIAS_FLAG); x.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.CLEAR));
        cv.drawPath(p, x);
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

    // ---------- colours from the cover ----------
    /** V vibrant, DK dark, MU muted, LT the lyrics glass, LB its edge */
    static final int V = 0, DK = 1, MU = 2, LT = 3, LB = 4;
    static Bitmap palFor; static int[] palC;
    static int[] pal() { if (palC == null || palFor != art) { palC = palette(art); palFor = art; } return palC; }
    static Bitmap ghFor; static int ghC;
    /** the next song's dark colour, for the card behind Full size */
    static int ghostDark() {
        Bitmap q = qBm[0];
        if (q == null) return 0xFF1C1C1E;
        if (q != ghFor) { ghC = palette(q)[DK]; ghFor = q; }
        return ghC;
    }

    /** the cover's strongest hue (most saturated, mid-light pixels win; a grey cover keeps its average), then the
     *  colours the widgets use, made from that hue at set lightness so white text always reads */
    static int[] palette(Bitmap src) {
        if (src == null) return new int[]{0xFF6E6E73, 0xFF1C1C1E, 0xFF3A3A3C, 0xFF8E8E93, 0xFF7C7C80};
        Bitmap s = Bitmap.createScaledBitmap(src, 40, 40, true);
        int[] px = new int[1600]; s.getPixels(px, 0, 40, 0, 0, 40, 40);
        float[] w = new float[36], r = new float[36], g = new float[36], b = new float[36], hsl = new float[3];
        float ar = 0, ag = 0, ab = 0, tot = 0;
        for (int p : px) {
            int R = (p >> 16) & 255, G = (p >> 8) & 255, B = p & 255;
            ar += R; ag += G; ab += B;
            toHsl(R, G, B, hsl);
            if (hsl[1] < .15f || hsl[2] < .12f || hsl[2] > .88f) continue;
            float k = hsl[1] * (1 - Math.abs(hsl[2] - .5f) * 1.4f);
            int bin = Math.min(35, (int) (hsl[0] / 10f));
            w[bin] += k; r[bin] += R * k; g[bin] += G * k; b[bin] += B * k; tot += k;
        }
        int baseC;
        if (tot < 1600 * .04f) baseC = Color.rgb((int) (ar / 1600), (int) (ag / 1600), (int) (ab / 1600));
        else {
            int best = 0; float bw = -1;
            for (int i = 0; i < 36; i++) { float x = w[(i + 35) % 36] + w[i] + w[(i + 1) % 36]; if (x > bw) { bw = x; best = i; } }
            float sw = 0, sr = 0, sg = 0, sb = 0;
            for (int j = -1; j <= 1; j++) { int i = (best + j + 36) % 36; sw += w[i]; sr += r[i]; sg += g[i]; sb += b[i]; }
            baseC = Color.rgb(Math.round(sr / sw), Math.round(sg / sw), Math.round(sb / sw));
        }
        toHsl(Color.red(baseC), Color.green(baseC), Color.blue(baseC), hsl);
        float h = hsl[0], sat = hsl[1], l = hsl[2];
        // a black-and-white cover keeps grey glass: only a cover with real colour is pushed to a soft, clear colour
        float ls = sat < .12f ? sat : Math.max(.32f, Math.min(.72f, sat));
        return new int[]{
            fromHsl(h, Math.min(.8f, sat), Math.max(.4f, Math.min(.6f, l))),
            fromHsl(h, Math.min(.7f, sat * .9f), .2f),
            fromHsl(h, Math.min(.6f, sat * .75f), .34f),
            fromHsl(h, ls, .64f),
            fromHsl(h, ls, .55f)};
    }
    static void toHsl(int R, int G, int B, float[] o) {
        float r = R / 255f, g = G / 255f, b = B / 255f, mx = Math.max(r, Math.max(g, b)), mn = Math.min(r, Math.min(g, b)), l = (mx + mn) / 2, h = 0, s = 0;
        if (mx != mn) {
            float d = mx - mn; s = l > .5f ? d / (2 - mx - mn) : d / (mx + mn);
            h = mx == r ? (g - b) / d + (g < b ? 6 : 0) : mx == g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
        }
        o[0] = h; o[1] = s; o[2] = l;
    }
    static int fromHsl(float h, float s, float l) {
        float c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60f) % 2 - 1)), m = l - c / 2, r, g, b;
        if (h < 60) { r = c; g = x; b = 0; } else if (h < 120) { r = x; g = c; b = 0; } else if (h < 180) { r = 0; g = c; b = x; }
        else if (h < 240) { r = 0; g = x; b = c; } else if (h < 300) { r = x; g = 0; b = c; } else { r = c; g = 0; b = x; }
        return Color.rgb(Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255));
    }
    static int alpha(int c, int a) { return (c & 0x00FFFFFF) | (a << 24); }

    // ---------- the widgets' pictures ----------
    static float dens(Context c) { return c.getResources().getDisplayMetrics().density; }

    static Bitmap wLogo;
    /** the app's logo in white, for the badge on Full size */
    static Bitmap whiteLogo(Context c) {
        if (wLogo != null) return wLogo;
        int S = Math.max(16, Math.round(14 * dens(c)));
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        ColorMatrix cm = new ColorMatrix(); cm.setSaturation(0);
        ColorMatrix br = new ColorMatrix(); br.setScale(2.2f, 2.2f, 2.2f, .9f); cm.postConcat(br);
        p.setColorFilter(new ColorMatrixColorFilter(cm));
        Canvas cv = new Canvas(b);
        Path clip = new Path(); clip.addRoundRect(new RectF(0, 0, S, S), S * 4 / 14f, S * 4 / 14f, Path.Direction.CW); cv.clipPath(clip);
        cv.drawBitmap(logo(c), null, new Rect(0, 0, S, S), p);
        return wLogo = b;
    }

    // ---------- type ----------
    static final Map<Integer, Typeface> FONTS = new HashMap<>();
    static Typeface font(Context c, int res) {
        Typeface f = FONTS.get(res);
        if (f == null) {
            try { f = Build.VERSION.SDK_INT >= 26 ? c.getResources().getFont(res) : Typeface.DEFAULT; } catch (Exception e) { f = Typeface.DEFAULT; }
            FONTS.put(res, f);
        }
        return f;
    }
    /** a paint for measuring and drawing: size in dp */
    static TextPaint tp(Context c, int res, float sizeDp, float ls) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG); p.setTypeface(font(c, res)); p.setTextSize(sizeDp * dens(c)); p.setLetterSpacing(ls);
        return p;
    }
    static StaticLayout layout(CharSequence s, TextPaint p, int widthPx, float mult) {
        return StaticLayout.Builder.obtain(s, 0, s.length(), p, Math.max(1, widthPx)).setLineSpacing(0, mult).setIncludePad(false).build();
    }
    static String up(String s) { return s.toUpperCase(Locale.getDefault()); }
    // ---------- drawing the widgets ----------
    static void renderAll(Context c) { for (int k = 0; k < CLS.length; k++) renderKind(c, k); }
    static void renderKind(Context c, int kind) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int wid : ids(c, kind)) push(c, m, kind, wid);
    }
    static boolean lite;
    static void push(Context c, AppWidgetManager m, int kind, int wid) {
        try { m.updateAppWidget(wid, build(c, m, kind, wid)); }
        catch (Throwable e) {
            // some home screens refuse large pictures: smaller ones first, then without the cover rather than stay on the placeholder
            Log.w(TAG, "update " + kind, e);
            if (!lite) { lite = true; drawn.clear(); try { m.updateAppWidget(wid, build(c, m, kind, wid)); return; } catch (Throwable e1) { Log.w(TAG, "update lite " + kind, e1); } }
            Bitmap keep = art; art = null; drawn.clear();
            try { m.updateAppWidget(wid, build(c, m, kind, wid)); } catch (Throwable e2) { Log.w(TAG, "update plain " + kind, e2); }
            finally { art = keep; drawn.clear(); }
        }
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
    /** Share: the phone's share sheet with the song's name and link, straight from the home screen */
    static PendingIntent share(Context c) {
        Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, shareTx);
        Intent ch = Intent.createChooser(s, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 450, ch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** the widget's size on the home screen, in px (portrait: the narrowest width and the tallest height it gets) */
    static int[] sizePx(Context c, AppWidgetManager m, int wid, int kind) {
        float d = dens(c) * (lite ? .7f : 1f);
        int wDp = 0, hDp = 0;
        try { Bundle o = m.getAppWidgetOptions(wid); wDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH); hDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT); } catch (Exception e) { /* none */ }
        if (wDp <= 0) wDp = kind == OBS || kind == TT ? 150 : 320;
        if (hDp <= 0) hDp = kind == OBS || kind == TT ? 150 : kind == NP ? 160 : 340;
        return new int[]{Math.max(32, Math.round(wDp * d)), Math.max(32, Math.round(hDp * d))};
    }

    /** headphones (wired, Bluetooth or USB) are where it plays */
    static boolean phones(Context c) {
        try {
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
            for (AudioDeviceInfo i : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                int k = i.getType();
                if (k == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || k == AudioDeviceInfo.TYPE_WIRED_HEADSET || k == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                    || k == AudioDeviceInfo.TYPE_USB_HEADSET || (Build.VERSION.SDK_INT >= 31 && k == AudioDeviceInfo.TYPE_BLE_HEADSET)) return true;
            }
        } catch (Exception e) { /* the phone */ }
        return false;
    }

    /** the painted widgets, by widget id: where the time and the lyric lines go when they change */
    static final Map<Integer, WgDraw.Out> outs = new HashMap<>();
    static final int[] T = {R.id.t_0, R.id.t_1, R.id.t_2, R.id.t_3, R.id.t_4, R.id.t_5, R.id.t_6, R.id.t_7};
    static int layoutOf(int kind) {
        return kind == NP ? R.layout.widget_wide : kind == LY ? R.layout.widget_lyrics : kind == GLASS ? R.layout.widget_full : R.layout.widget_sq;
    }
    /** a view laid over the picture at r (px); Android 12 and later */
    static void place(RemoteViews rv, int view, RectF r) {
        if (Build.VERSION.SDK_INT < 31) return;
        rv.setViewVisibility(view, View.VISIBLE);
        rv.setViewLayoutMargin(view, RemoteViews.MARGIN_LEFT, r.left, TypedValue.COMPLEX_UNIT_PX);
        rv.setViewLayoutMargin(view, RemoteViews.MARGIN_TOP, r.top, TypedValue.COMPLEX_UNIT_PX);
        rv.setViewLayoutWidth(view, Math.max(1, r.width()), TypedValue.COMPLEX_UNIT_PX);
        rv.setViewLayoutHeight(view, Math.max(1, r.height()), TypedValue.COMPLEX_UNIT_PX);
    }

    static RemoteViews build(Context c, AppWidgetManager m, int kind, int wid) {
        if (kind == TT) return turntable(c, m, wid);
        int[] sz = sizePx(c, m, wid, kind);
        WgDraw.Out o = kind == NP ? WgDraw.wide(c, sz[0], sz[1]) : kind == LY ? WgDraw.lyrics(c, sz[0], sz[1])
            : kind == GLASS ? WgDraw.player(c, sz[0], sz[1]) : WgDraw.cover(c, sz[0], sz[1]);
        o.W = sz[0]; o.H = sz[1];
        outs.put(wid, o);
        RemoteViews rv = new RemoteViews(c.getPackageName(), layoutOf(kind));
        rv.setImageViewBitmap(R.id.w_bg, o.bg);
        rv.setOnClickPendingIntent(R.id.w_root, btn(c, "open"));
        boolean none = id.isEmpty(), lay = WgDraw.layered();
        String desc = none ? Words.t(c, "Nothing playing. Open Music") : t + ", " + a;
        for (WgDraw.Hit h : o.hits) if ("open".equals(h.act)) { desc = h.desc; break; }
        rv.setContentDescription(R.id.w_root, desc);
        // the buttons: invisible, over the ones drawn in the picture
        int n = 0;
        if (lay) for (WgDraw.Hit h : o.hits) {
            if ("open".equals(h.act) || n >= T.length) continue;
            place(rv, T[n], h.r);
            rv.setOnClickPendingIntent(T[n], "share".equals(h.act) ? share(c) : btn(c, h.act));
            rv.setContentDescription(T[n], h.desc);
            n++;
        }
        for (; n < T.length; n++) rv.setViewVisibility(T[n], View.GONE);
        // what changes on its own: the time (Player, Cover), the line being sung (Lyrics)
        rv.setViewVisibility(R.id.w_l1, View.GONE); rv.setViewVisibility(R.id.w_l2, View.GONE);
        if (lay && (kind == GLASS || kind == OBS) && o.l1 != null) {
            rv.setImageViewBitmap(R.id.w_l1, kind == GLASS ? WgDraw.playerStrip(c, o) : WgDraw.coverStrip(c, o));
            place(rv, R.id.w_l1, o.l1);
            timesAt = SystemClock.elapsedRealtime();
        }
        if (kind == LY) {
            long p = pos();
            int i = lineAt(p), lit = litAt(i, p);
            if (lay) lyApply(c, rv, o, i, lit, true);
            lyShown = i; lyLit = lit; lyAt = SystemClock.elapsedRealtime();
        }
        // Cover's little disc turns while the song plays (not with Battery Saver on)
        if (lay && kind == OBS && o.spin != null && o.spinBm != null && playing && !none && !saver(c)) {
            rv.setImageViewBitmap(R.id.w_spin_a, o.spinBm); rv.setImageViewBitmap(R.id.w_spin_b, o.spinBm);
            place(rv, R.id.w_spin, o.spin);
        } else rv.setViewVisibility(R.id.w_spin, View.GONE);
        return rv;
    }

    /** the old Turntable, for anyone who placed one (it isn't offered any more) */
    static RemoteViews turntable(Context c, AppWidgetManager m, int wid) {
        String pkg = c.getPackageName();
        boolean none = id.isEmpty(), on = playing && !none;
        String title = none ? Words.t(c, "Nothing playing") : t, artist = none ? "genretube Music" : a;
        int[] sz = sizePx(c, m, wid, TT);
        int S = Math.max(64, Math.min(420, Math.min(sz[0], sz[1])));
        Bitmap rec = record(c, S);
        RemoteViews rv;
        if (on && !saver(c)) {
            rv = new RemoteViews(pkg, R.layout.widget_tt_play);
            // the same picture twice: the ViewFlipper turns one copy a full circle, then the other
            rv.setImageViewBitmap(R.id.tt_rec_a, rec);
            rv.setImageViewBitmap(R.id.tt_rec_b, rec);
        } else {
            rv = new RemoteViews(pkg, R.layout.widget_tt);
            rv.setImageViewBitmap(R.id.tt_rec, rec);
        }
        rv.setImageViewBitmap(R.id.tt_over, overlay(S, on));
        playIcon(rv, R.id.w_play_i, R.id.w_play, R.drawable.wg_ic_play, R.drawable.wg_ic_pause);
        rv.setOnClickPendingIntent(R.id.w_root, btn(c, "toggle"));
        rv.setOnClickPendingIntent(R.id.w_play, btn(c, "toggle"));
        rv.setContentDescription(R.id.w_root, none ? Words.t(c, "Turntable. Nothing playing") : title + ", " + artist + ". " + Words.t(c, playing ? "Tap to pause" : "Tap to play"));
        return rv;
    }

    /** Battery Saver on: the record stands still (the turning is the one thing here that draws every frame) */
    static boolean saver(Context c) {
        try { return ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isPowerSaveMode(); } catch (Exception e) { return false; }
    }

    static void playIcon(RemoteViews rv, int icon, int target, int playRes, int pauseRes) {
        boolean on = playing && !id.isEmpty();
        rv.setImageViewResource(icon, on ? pauseRes : playRes);
        rv.setContentDescription(target, Words.t(null, on ? "Pause" : "Play"));
    }

    /** the record: grooves, a faint rim and the cover as its label (with the spindle hole). It is what turns. */
    static Bitmap record(Context c, int S) {
        String k = "rec" + S;
        Bitmap have = drawn.get(k); if (have != null) return have;
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        float cx = S / 2f, R = S / 2f - 1, u = S / 160f;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xFF0A0A0A); cv.drawCircle(cx, cx, R, p);
        float labR = R * 0.34f;
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(Math.max(1f, 1.0f * u));
        int n = 0;
        for (float rr = labR + 6 * u; rr < R - 2 * u; rr += 2.4f * u, n++) {
            p.setColor(n % 17 == 8 ? 0xFF050505 : 0xFF161616);
            cv.drawCircle(cx, cx, rr, p);
        }
        p.setStrokeWidth(Math.max(1f, u)); p.setColor(0x0FFFFFFF); cv.drawCircle(cx, cx, R - u / 2, p);
        p.setStyle(Paint.Style.FILL);
        p.setColor(0xFF0B0B0B); cv.drawCircle(cx, cx, labR + 3 * u, p);
        Bitmap src = art != null ? art : logo(c);
        Paint lp = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        BitmapShader sh = new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        float s = 2 * labR / Math.min(src.getWidth(), src.getHeight());
        Matrix m = new Matrix(); m.setScale(s, s); m.postTranslate(cx - src.getWidth() * s / 2, cx - src.getHeight() * s / 2);
        sh.setLocalMatrix(m); lp.setShader(sh);
        cv.drawCircle(cx, cx, labR, lp);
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
        SweepGradient sg = new SweepGradient(cx, cx,
            new int[]{0, 0, 0x1FFFFFFF, 0, 0, 0x17FFFFFF, 0, 0},
            new float[]{0f, .10f, .14f, .20f, .55f, .60f, .66f, 1f});
        Matrix m = new Matrix(); m.setRotate(-60, cx, cx); sg.setLocalMatrix(m);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setShader(sg);
        Path ring = new Path(); ring.setFillType(Path.FillType.EVEN_ODD);
        ring.addCircle(cx, cx, R, Path.Direction.CW); ring.addCircle(cx, cx, labR, Path.Direction.CW);
        cv.drawPath(ring, p);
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

    // ---------- lyrics ----------
    /** the line being sung at ms: -1 before the first one, -9 without timed lyrics */
    static int lineAt(long ms) {
        if (!lyricsHere() || lyMs.length == 0) return -9;
        int lo = 0, hi = lyMs.length - 1, r = -1;
        while (lo <= hi) { int mid = (lo + hi) >>> 1; if (lyMs[mid] <= ms) { r = mid; lo = mid + 1; } else hi = mid - 1; }
        return r;
    }
    static final String GAP = "• • •";

    /** when each word of line i starts. Lyrics are timed per line, so the words are spread over the time it takes to
     *  sing them (by their length; never longer than the gap to the next line, nor slower than a slow singer) */
    static int wsLine = -1; static long[] ws = {};
    static long[] words(int i) {
        if (i == wsLine) return ws;
        String s = lyTx[i].trim();
        String[] w = s.isEmpty() ? new String[0] : s.split("\\s+");
        long st = lyMs[i], nx = i + 1 < lyMs.length ? lyMs[i + 1] : st + 4000;
        int chars = 0; for (String x : w) chars += x.length();
        long dur = Math.max(300, Math.min((long) ((nx - st) * .85), 700 + chars * 75L));
        long[] r = new long[w.length]; int acc = 0;
        for (int k = 0; k < w.length; k++) { r[k] = st + dur * acc / Math.max(1, chars); acc += w[k].length(); }
        wsLine = i; ws = r;
        return r;
    }
    static int litAt(int i, long p) {
        if (i < 0 || i >= lyTx.length || lyTx[i].isEmpty()) return 0;
        int n = 0; for (long x : words(i)) if (x <= p) n++;
        return n;
    }
    /** the line being sung (and, when the line changes, the next one) into the views over Lyrics' picture */
    static void lyApply(Context c, RemoteViews rv, WgDraw.Out o, int i, int lit, boolean line) {
        WgDraw.LyPair p = WgDraw.lyPair(c, o, o.W, o.H, i, lit, line);
        rv.setImageViewBitmap(R.id.w_l1, p.cur); place(rv, R.id.w_l1, p.curR);
        if (!line) return;
        if (p.next != null) { rv.setImageViewBitmap(R.id.w_l2, p.next); place(rv, R.id.w_l2, p.nextR); }
        else rv.setViewVisibility(R.id.w_l2, View.GONE);
    }

    /** a new line, or more words of it lit: only the line's picture is sent (the next line too when the line changes).
     *  Before Android 12 nothing can be placed over the picture, so the whole picture goes, once per line. */
    static void pushLy(Context c, int i, int lit, boolean line) {
        int[] ids = ids(c, LY);
        lyShown = i; lyLit = lit; lyAt = SystemClock.elapsedRealtime();
        if (ids.length == 0) return;
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int wid : ids) {
            WgDraw.Out o = outs.get(wid);
            if (o == null || !WgDraw.layered()) { if (line || o == null) push(c, m, LY, wid); continue; }
            RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_lyrics);
            lyApply(c, rv, o, i, lit, line);
            try { m.partiallyUpdateAppWidget(wid, rv); } catch (Exception e) { Log.w(TAG, "lyrics", e); }
        }
    }

    /** Player's and Cover's time and bar: a small picture each second (every 5 s, the whole widget, before Android 12) */
    static void pushTimes(Context c) {
        timesAt = SystemClock.elapsedRealtime();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int kind : new int[]{GLASS, OBS}) for (int wid : ids(c, kind)) {
            WgDraw.Out o = outs.get(wid);
            if (o == null || !WgDraw.layered()) { push(c, m, kind, wid); continue; }
            if (o.l1 == null) continue;
            RemoteViews rv = new RemoteViews(c.getPackageName(), layoutOf(kind));
            rv.setImageViewBitmap(R.id.w_l1, kind == GLASS ? WgDraw.playerStrip(c, o) : WgDraw.coverStrip(c, o));
            try { m.partiallyUpdateAppWidget(wid, rv); } catch (Exception e) { Log.w(TAG, "time", e); }
        }
    }

    // ---------- the status-bar island ----------
    /** the line being sung goes where the phone shows what plays (the island, the notification shade), only while the
     *  phone is unlocked and the song plays; the lock screen and a paused song keep the artist (GitHub #48) */
    static final boolean ISLAND = true;
    static void island(Context c, int i) {
        MainActivity l = MainActivity.live;
        if (l == null) return;
        String tx = null;
        if (ISLAND && playing && lyricsHere() && i >= 0 && i < lyTx.length && !lyTx[i].isEmpty() && unlocked(c)) tx = lyTx[i];
        l.islandLine(tx);
    }
    static boolean unlocked(Context c) {
        try {
            if (!((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive()) return false;
            android.app.KeyguardManager k = (android.app.KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
            return k == null || !k.isKeyguardLocked();
        } catch (Exception e) { return false; }
    }

    static final Runnable TICK = () -> { Context c = Widgets.appCtx; if (c != null) schedule(c); };
    static Context appCtx;

    /** while music plays with the screen on: the next lyric line and the next word when they start (at most four
     *  pictures a second, so fast verses don't flood the home screen), and the time each second */
    static void schedule(Context c) {
        appCtx = c.getApplicationContext();
        Handler hh = h();
        hh.removeCallbacks(TICK);
        boolean screen = true;
        try { screen = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive(); } catch (Exception e) { /* assume on */ }
        if (!screen || id.isEmpty()) { island(c, -9); return; }
        long now = SystemClock.elapsedRealtime(), p = pos(), wait = Long.MAX_VALUE;
        boolean lyW = ids(c, LY).length > 0, lay = WgDraw.layered();
        if ((lyW || ISLAND) && lyricsHere() && lyMs.length > 0) {
            int i = lineAt(p), lit = litAt(i, p);
            if (i != lyShown) { if (lyW) pushLy(c, i, lit, true); else { lyShown = i; lyLit = lit; } }
            else if (lyW && lay && lit != lyLit) {
                long since = now - lyAt;
                if (since >= 250) pushLy(c, i, lit, false); else wait = Math.min(wait, 250 - since);
            }
            island(c, i);
            if (playing) {
                if (i + 1 < lyMs.length) wait = Math.min(wait, Math.max(40, (long) ((lyMs[i + 1] - p) / rate) + 30));
                if (lyW && lay && i >= 0 && !lyTx[i].isEmpty()) {
                    long[] w = words(i);
                    if (lyLit < w.length) wait = Math.min(wait, Math.max(60, (long) ((w[Math.max(0, lyLit)] - p) / rate) + 15));
                }
            }
        } else island(c, -9);
        if (playing && (ids(c, GLASS).length > 0 || ids(c, OBS).length > 0)) {
            long step = lay ? 1000 : 5000;
            if (SystemClock.elapsedRealtime() - timesAt >= step - 80) pushTimes(c);
            long next = lay ? (long) ((1000 - pos() % 1000) / rate) + 25 : step - (SystemClock.elapsedRealtime() - timesAt);
            wait = Math.min(wait, Math.max(100, next));
        }
        if (playing && wait != Long.MAX_VALUE) hh.postDelayed(TICK, wait);
    }

}
