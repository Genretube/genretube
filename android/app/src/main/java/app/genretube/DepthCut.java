package app.genretube;

import android.content.Context;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.SystemClock;
import android.util.Base64;
import android.util.LruCache;

import com.google.android.gms.common.moduleinstall.ModuleInstall;
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenter;
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;

/**
 * The Depth look on the lock screen: what is in a cover (a person, a band, an object, a drawn shape) cut out on the
 * phone with Google's subject segmentation (ML Kit, part of Play services; no server), so the page can stand it in
 * front of the clock. Each cover is cut once and kept for the last few songs. A phone without Play services, or
 * before the model has arrived, gets "none" and the clock simply stays in front.
 */
final class DepthCut {
    private DepthCut() { }

    private static final LruCache<Integer, String> DONE = new LruCache<>(6);
    private static int busy;
    private static long failAt;

    static synchronized boolean has(Bitmap art) { return art != null && DONE.get(System.identityHashCode(art)) != null; }

    /** the cut-out for this cover as JSON for the page; "none" when it has none; "" while it is being found */
    static synchronized String get(Context c, Bitmap art, Runnable ready) {
        if (art == null) return "none";
        int k = System.identityHashCode(art);
        String r = DONE.get(k);
        if (r != null) return r;
        if (busy == k) return "";
        if (busy != 0 || SystemClock.elapsedRealtime() - failAt < 30000) return "none";
        busy = k;
        try { start(c.getApplicationContext(), art, k, ready); }
        catch (Throwable t) { busy = 0; DONE.put(k, "none"); return "none"; }
        return "";
    }

    private static synchronized void finish(int k, String out) { if (busy == k) busy = 0; DONE.put(k, out); }
    private static synchronized void failed(int k) { if (busy == k) busy = 0; failAt = SystemClock.elapsedRealtime(); }

    private static SubjectSegmenter client() {
        return SubjectSegmentation.getClient(new SubjectSegmenterOptions.Builder().enableForegroundBitmap().build());
    }

    /** the model comes through Play services: ask for it as soon as the Depth look is chosen */
    static void prepare(Context c) {
        try {
            SubjectSegmenter s = client();
            ModuleInstall.getClient(c.getApplicationContext())
                .installModules(ModuleInstallRequest.newBuilder().addApi(s).build())
                .addOnCompleteListener(t -> { try { s.close(); } catch (Throwable ignored) { } });
        } catch (Throwable ignored) { }
    }

    private static void start(Context c, Bitmap art, int k, Runnable ready) {
        Bitmap b = LockPlayerActivity.trimBands(art);
        float f = Math.min(1f, 512f / Math.max(b.getWidth(), b.getHeight()));
        if (f < 1f) b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * f)), Math.max(1, Math.round(b.getHeight() * f)), true);
        if (b.getConfig() != Bitmap.Config.ARGB_8888) b = b.copy(Bitmap.Config.ARGB_8888, false);
        final SubjectSegmenter s = client();
        s.process(InputImage.fromBitmap(b, 0))
            .addOnSuccessListener(res -> {
                final Bitmap fg = res.getForegroundBitmap();
                try { s.close(); } catch (Throwable ignored) { }
                new Thread(() -> { finish(k, describe(fg)); ready.run(); }, "gt-depth").start();
            })
            .addOnFailureListener(e -> {
                try { s.close(); } catch (Throwable ignored) { }
                failed(k);
                prepare(c);   // most often the model is not on the phone yet
                ready.run();
            });
    }

    /** where the subject is (fractions of the cover), how much of it there is, how bright it is, and the cut-out itself */
    static String describe(Bitmap fg) {
        try {
            if (fg == null) return "none";
            int w = fg.getWidth(), h = fg.getHeight();
            int[] px = new int[w * h];
            fg.getPixels(px, 0, w, 0, 0, w, h);
            int n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
            double lum = 0;
            for (int y = 0, i = 0; y < h; y++) {
                for (int x = 0; x < w; x++, i++) {
                    int p = px[i];
                    if ((p >>> 24) > 127) {
                        n++;
                        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
                        lum += (0.2126 * ((p >> 16) & 255) + 0.7152 * ((p >> 8) & 255) + 0.0722 * (p & 255)) / 255.0;
                    }
                }
            }
            if (n < w * h * 0.01) return "none";
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            @SuppressWarnings("deprecation")
            Bitmap.CompressFormat fmt = Build.VERSION.SDK_INT >= 30 ? Bitmap.CompressFormat.WEBP_LOSSY : Bitmap.CompressFormat.WEBP;
            fg.compress(fmt, 88, o);
            return new JSONObject()
                .put("u", "data:image/webp;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP))
                .put("x", x0 / (double) w).put("y", y0 / (double) h).put("w", (x1 - x0) / (double) w).put("h", (y1 - y0) / (double) h)
                .put("ar", n / (double) (w * h)).put("b", lum / n)
                .toString();
        } catch (Throwable t) { return "none"; }
    }
}
