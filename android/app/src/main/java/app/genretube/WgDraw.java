package app.genretube;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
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
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.style.ForegroundColorSpan;

import java.util.ArrayList;
import java.util.Locale;

/**
 * The four Music widgets, painted as pictures here in the app. A home screen shows widget text in a locked-down mode
 * that ignores an app's own fonts, and it can't blur, so the type in its real faces (Poppins, Inter, Doto) and the
 * frosted glass are drawn into a bitmap; the buttons are invisible tap areas laid over it.
 * Sizes follow the approved mock-ups: k is px per mock-up px (330 px wide for Lyrics and Player, 184 for Cover; Now
 * playing is laid out in dp, as it was).
 */
final class WgDraw {
    private WgDraw() {}

    /** a tap area: the view in the layout it goes to, what it does, where (px) */
    static final class Hit {
        final String act, desc; final RectF r; final boolean round;
        Hit(String act, RectF r, String desc, boolean round) { this.act = act; this.r = r; this.desc = desc; this.round = round; }
    }
    /** one painted widget: the picture, the tap areas, and where the parts that change on their own go */
    static final class Out {
        Bitmap bg, spinBm;
        final ArrayList<Hit> hits = new ArrayList<>();
        RectF l1, l2, spin;   // the time strip (Player, Cover) or the line being sung (Lyrics); the next line; Cover's turning disc
        float k;              // px per mock-up px
        float lyTop, lyColW, lyAvail;
        int W, H;
        String key = "";
    }

    /** positions can be set from the app only on Android 12 and later; before that everything goes into the picture */
    static boolean layered() { return Build.VERSION.SDK_INT >= 31; }

    // ---------- small tools ----------
    static Paint paint() { return new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG); }
    static Paint fill(int color) { Paint p = paint(); p.setColor(color); return p; }
    static TextPaint text(Context c, int font, float px, int color, float ls) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(Widgets.font(c, font)); p.setTextSize(px); p.setColor(color); p.setLetterSpacing(ls);
        return p;
    }
    static int a(int color, float alpha) { return (color & 0x00FFFFFF) | (Math.round(Math.max(0, Math.min(1, alpha)) * 255) << 24); }
    static int white(float alpha) { return a(0xFFFFFFFF, alpha); }

    /** a layout whose lines are lh px apart, whatever the font's own spacing */
    static StaticLayout lay(CharSequence s, TextPaint p, float width, float lh) {
        Paint.FontMetrics fm = p.getFontMetrics();
        float natural = fm.descent - fm.ascent;
        float add = lh - natural;
        return StaticLayout.Builder.obtain(s, 0, s.length(), p, Math.max(1, Math.round(width)))
            .setLineSpacing(add, 1f).setIncludePad(false).build();
    }
    /** a layout's height: the last line's spacing doesn't count, so n lines are n x lh */
    static float lh(StaticLayout L, float lh) { return L.getLineCount() * lh; }
    /** draw a layout so that its first line box (lh tall) starts at y: the glyphs sit in the middle of the box, as CSS does */
    static void drawAt(Canvas cv, StaticLayout L, float x, float y, float lh) {
        Paint.FontMetrics fm = L.getPaint().getFontMetrics();
        float natural = fm.descent - fm.ascent;
        cv.save(); cv.translate(x, y + (lh - natural) / 2f); L.draw(cv); cv.restore();
    }

    static void icon(Context c, Canvas cv, int res, float x, float y, float s, float alpha) {
        Drawable d = c.getDrawable(res);
        if (d == null) return;
        d = d.mutate();
        d.setBounds(Math.round(x), Math.round(y), Math.round(x + s), Math.round(y + s));
        d.setAlpha(Math.round(255 * alpha));
        d.draw(cv);
    }
    static void iconC(Context c, Canvas cv, int res, float cx, float cy, float s, float alpha) { icon(c, cv, res, cx - s / 2, cy - s / 2, s, alpha); }

    /** CSS box-shadow for a circle or a rounded box: offset dy, blur (CSS px, already scaled), spread */
    static void shadow(Canvas cv, RectF r, float rad, float dy, float blur, float spread, int color) {
        if (blur <= 0) return;
        Paint p = fill(color); p.setMaskFilter(new BlurMaskFilter(blur / 2f * 1.15f, BlurMaskFilter.Blur.NORMAL));
        RectF s = new RectF(r.left - spread, r.top - spread + dy, r.right + spread, r.bottom + spread + dy);
        cv.drawRoundRect(s, Math.max(0, rad + spread), Math.max(0, rad + spread), p);
    }

    /** a picture drawn into a circle or a rounded box, filling it (CSS background-size: cover) */
    static void photo(Canvas cv, Bitmap src, RectF r, float rad) {
        if (src == null) return;
        Paint p = paint();
        BitmapShader sh = new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        float s = Math.max(r.width() / src.getWidth(), r.height() / src.getHeight());
        Matrix m = new Matrix(); m.setScale(s, s);
        m.postTranslate(r.left + (r.width() - src.getWidth() * s) / 2f, r.top + (r.height() - src.getHeight() * s) / 2f);
        sh.setLocalMatrix(m); p.setShader(sh);
        cv.drawRoundRect(r, rad, rad, p);
    }

    /** a linear gradient over r at a CSS angle (180: top to bottom), with stops */
    static void grad(Canvas cv, RectF r, float deg, int[] colors, float[] stops) {
        double an = Math.toRadians(deg);
        float dx = (float) Math.sin(an), dy = (float) -Math.cos(an);
        float L = Math.abs(r.width() * dx) + Math.abs(r.height() * dy), cx = r.centerX(), cy = r.centerY();
        Paint p = paint();
        p.setShader(new LinearGradient(cx - dx * L / 2, cy - dy * L / 2, cx + dx * L / 2, cy + dy * L / 2, colors, stops, Shader.TileMode.CLAMP));
        cv.drawRect(r, p);
    }

    /** the light rim of glass: inset 0 1px 0 (a highlight along the top edge) and inset 0 0 0 1px (a faint ring) */
    static void rim(Canvas cv, RectF r, float rad, float k, float top, float ring) {
        float w = Math.max(1f, k);
        RectF in = new RectF(r.left + w / 2, r.top + w / 2, r.right - w / 2, r.bottom - w / 2);
        Paint p = paint(); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(w);
        if (ring > 0) { p.setColor(white(ring)); cv.drawRoundRect(in, rad, rad, p); }
        if (top > 0) {
            p.setShader(new LinearGradient(0, r.top, 0, r.top + Math.max(2 * w, Math.min(rad, r.height() / 2)), white(top), 0x00FFFFFF, Shader.TileMode.CLAMP));
            cv.drawRoundRect(in, rad, rad, p);
        }
    }

    /** CSS filter: saturate(s) brightness(b) */
    static Paint tone(float sat, float bright) {
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG);
        ColorMatrix cm = new ColorMatrix(); cm.setSaturation(sat);
        ColorMatrix br = new ColorMatrix(); br.setScale(bright, bright, bright, 1); cm.postConcat(br);
        p.setColorFilter(new ColorMatrixColorFilter(cm));
        return p;
    }

    /** box blur, three times (looks like a Gaussian with sigma about r) */
    static void blur3(Bitmap b, int r) { if (r < 1) return; Widgets.blur(b, r); Widgets.blur(b, r); Widgets.blur(b, r); }

    /**
     * The cover blurred as CSS does it (blur(sigma) of the picture made zoom x bigger than the box it fills), as a small
     * picture to draw stretched over a w x h box: blurred at 40 px, enlarged, blurred again. sigma is a share of w.
     */
    static Bitmap blurred(Bitmap src, int w, int h, float zoom, float sigma, int fallback) {
        int sw = 40, sh = Math.max(8, Math.round(40f * h / Math.max(1, w)));
        Bitmap s = Bitmap.createBitmap(sw, sh, Bitmap.Config.ARGB_8888);
        Canvas cs = new Canvas(s);
        if (src != null) {
            float sc = Math.max((float) sw / src.getWidth(), (float) sh / src.getHeight()) * zoom;
            Matrix m = new Matrix(); m.setScale(sc, sc); m.postTranslate((sw - src.getWidth() * sc) / 2f, (sh - src.getHeight() * sc) / 2f);
            cs.drawBitmap(src, m, new Paint(Paint.FILTER_BITMAP_FLAG));
        } else cs.drawColor(fallback);
        blur3(s, 1);   // sigma about 1.4 px of 40
        int mw = Math.max(sw, Math.min(240, w / 5)), mh = Math.max(sh, Math.round((float) mw * h / Math.max(1, w)));
        Bitmap m = Bitmap.createScaledBitmap(s, mw, mh, true);
        float more = (float) Math.sqrt(Math.max(0, sigma * sigma - (1.4f / 40) * (1.4f / 40))) * mw;
        blur3(m, Math.max(1, Math.round(more - .5f)));
        return m;
    }
    /** the same picture blurred further (frosted glass on top of frosted glass) */
    static Bitmap blurMore(Bitmap m, float sigma) {
        Bitmap b = m.copy(Bitmap.Config.ARGB_8888, true);
        blur3(b, Math.max(1, Math.round(sigma * b.getWidth() - .5f)));
        return b;
    }

    /** draw `pic` stretched over the whole widget, but only inside shape (a rounded box); toned like the base */
    static void frostIn(Canvas cv, RectF shape, float rad, Bitmap pic, RectF whole, Paint tone, Runnable tint) {
        RectF bd = new RectF(shape.left - 2, shape.top - 2, shape.right + 2, shape.bottom + 2);
        int sc = cv.saveLayer(bd, null);
        cv.drawRoundRect(shape, rad, rad, fill(0xFFFFFFFF));
        Paint si = new Paint(); si.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        int s2 = cv.saveLayer(bd, si);
        cv.drawBitmap(pic, null, whole, tone);
        if (tint != null) tint.run();
        cv.restoreToCount(s2);
        cv.restoreToCount(sc);
    }

    static String up(String s) { return s.toUpperCase(Locale.getDefault()); }
    static String clock(long ms) {
        long s = Math.max(0, ms) / 1000;
        return s >= 3600 ? String.format(Locale.US, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String.format(Locale.US, "%d:%02d", s / 60, s % 60);
    }

    /** the biggest size from max down to min at which s takes at most n lines of width w; returns {size, lines} */
    static float[] fit(Context c, String s, int font, float max, float min, float w, float ls, float lhMult, int n, float step) {
        for (float z = max; z >= min - .001f; z -= step) {
            StaticLayout L = lay(s, text(c, font, z, 0xFFFFFFFF, ls), w, z * lhMult);
            if (L.getLineCount() <= n) return new float[]{z, L.getLineCount()};
        }
        StaticLayout L = lay(s, text(c, font, min, 0xFFFFFFFF, ls), w, min * lhMult);
        return new float[]{min, L.getLineCount()};
    }
    /** a title that never gets cut: one line as big as it fits, else two lines smaller, else three, else as many as it takes */
    static float[] title(Context c, String s, int font, float[][] tiers, float w, float ls, float lhMult) {
        for (int i = 0; i < tiers.length; i++) {
            float[] z = fit(c, s, font, tiers[i][0], tiers[i][1], w, ls, lhMult, i + 1, Math.max(.25f, tiers[i][0] / 46f));
            if (z[1] <= i + 1 || i == tiers.length - 1) return z;
        }
        return new float[]{tiers[tiers.length - 1][1], 9};
    }

    // ==================================================================================================================
    // Player (4x4): the approved design without the card behind. The cover blurred under frosted glass, the cover in a
    // circle, previous / play / next, the song in the dot-matrix face on a glass pill with share and like, then a
    // second pill with shuffle, the time and repeat.
    // ==================================================================================================================
    static Out player(Context c, int W, int H) {
        Out o = new Out();
        float k = W / 330f; o.k = k;
        int[] P = Widgets.pal();
        boolean none = Widgets.id.isEmpty(), on = Widgets.playing && !none;
        String ti = none ? Words.t(c, "Nothing playing") : Widgets.t, ar = none ? "genretube Music" : Widgets.a;
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); o.bg = b;
        Canvas cv = new Canvas(b);
        RectF all = new RectF(0, 0, W, H);
        float rad = 36 * k;

        // the card: .bg (the cover, 1.16 x 1.15 bigger, blur 14px, saturate 1.25, brightness .78), .tint, .sheen
        Bitmap pic = blurred(Widgets.art, W, H, 1.16f * 1.15f, 14f / 330f, P[Widgets.DK]);
        Paint tone = tone(1.25f, .78f);
        cv.drawColor(P[Widgets.DK]);
        cv.drawBitmap(pic, null, all, tone);
        Runnable tint = () -> {
            grad(cv, all, 180, new int[]{a(P[Widgets.V], .33f), a(P[Widgets.DK], .6f)}, null);
            grad(cv, all, 180, new int[]{0x0D000000, 0x40000000}, null);
        };
        tint.run();
        grad(cv, all, 160, new int[]{white(.08f), 0x00FFFFFF}, new float[]{0, .4f});

        // header: the badge, where it plays from, "Now playing"
        float hy = 20 * k, hs = 22 * k, hx = 27 * k, hc = hy + hs / 2;
        cv.drawCircle(hx + hs / 2, hc, hs / 2, fill(white(.28f)));
        Bitmap lg = Widgets.whiteLogo(c);
        float ls = 14 * k;
        RectF lr = new RectF(hx + (hs - ls) / 2, hc - ls / 2, hx + (hs + ls) / 2, hc + ls / 2);
        cv.drawBitmap(lg, null, lr, paint());
        String pn = up(on || none ? Words.t(c, "Now playing") : Words.t(c, "Play now"));
        TextPaint pnP = text(c, R.font.wg_doto_700, 12.5f * k, white(.45f), .08f);
        float pnW = pnP.measureText(pn), pnR = W - 25 * k;
        Paint.FontMetrics pf = pnP.getFontMetrics();
        cv.drawText(pn, pnR - pnW, hc - (pf.ascent + pf.descent) / 2, pnP);
        String cx = up(Widgets.ctx.isEmpty() ? Words.t(c, "Music") : Widgets.ctx);
        float cxL = hx + hs + 9 * k, cxW = pnR - pnW - 8 * k - cxL;
        float[] cz = fit(c, cx, R.font.wg_inter_600, 13 * k, 10 * k, cxW, .03f, 1.2f, 1, .5f * k);
        if (cz[1] > 1) cz = fit(c, cx, R.font.wg_inter_600, 11.5f * k, 9 * k, cxW, .03f, 1.15f, 2, .5f * k);
        StaticLayout cxL1 = lay(cx, text(c, R.font.wg_inter_600, cz[0], white(.92f), .03f), cxW, cz[0] * 1.15f);
        float cxH = lh(cxL1, cz[0] * 1.15f);
        drawAt(cv, cxL1, cxL, hc - cxH / 2, cz[0] * 1.15f);
        float headB = Math.max(hy + hs, hc + cxH / 2);
        o.hits.add(new Hit("open", new RectF(0, 0, W, headB + 6 * k), Words.t(c, "Open Music"), false));

        // the pills, from the bottom up
        float side = 13 * k, pgH = 46 * k, pgB = H - 17 * k, pgT = pgB - pgH;
        boolean shareOn = !none && !Widgets.shareTx.isEmpty();
        float ic = 21 * k, heartX = W - side - 16 * k - ic, shareX = heartX - 16 * k - ic;
        float txL = side + 18 * k, txR = (shareOn ? shareX : heartX) - 16 * k, txW = txR - txL;
        float[] tz = title(c, up(ti), R.font.wg_doto_800, new float[][]{{23 * k, 15 * k}, {18 * k, 12 * k}, {13 * k, 10 * k}}, txW, .03f, 1f);
        StaticLayout tL = lay(up(ti), text(c, R.font.wg_doto_800, tz[0], 0xFFFFFFFF, .03f), txW, tz[0]);
        float[] az = fit(c, ar, R.font.wg_inter_400, 13.5f * k, 11 * k, txW, 0, 1.21f, 1, .5f * k);
        StaticLayout aL = lay(ar, text(c, R.font.wg_inter_400, az[0], white(.62f), 0), txW, az[0] * 1.21f);
        float tH = lh(tL, tz[0]), aH = lh(aL, az[0] * 1.21f), block = tH + 5 * k + aH;
        float tpH = Math.max(66 * k, block + 22 * k), tpB = pgT - 8 * k, tpT = tpB - tpH;
        RectF tp = new RectF(side, tpT, W - side, tpB), pg = new RectF(side, pgT, W - side, pgB);

        // the middle: the cover in a circle, previous / play / next, between the header and the pills
        float midT = headB + 10 * k, midB = tpT - 9 * k;
        float D = Math.min(132 * k, Math.min(midB - midT, (W - 2 * side) * .45f));
        float cy = (headB + tpT) / 2f;
        if (D >= 44 * k) {
            RectF disc = new RectF(side, cy - D / 2, side + D, cy + D / 2);
            shadow(cv, disc, D / 2, 10 * k, 30 * k, -10 * k, 0x99000000);
            if (Widgets.art != null) photo(cv, Widgets.art, disc, D / 2); else cv.drawCircle(disc.centerX(), disc.centerY(), D / 2, fill(P[Widgets.MU]));
            o.hits.add(new Hit("open", disc, Words.t(c, "Open Music"), true));
        } else D = 0;
        float cL = side + D, cR = W - side, gap = (cR - cL - 98 * k) / 4f;
        float prevX = cL + gap, ppX = prevX + 22 * k + gap, nextX = ppX + 54 * k + gap;
        iconC(c, cv, R.drawable.wg_i_prev_o, prevX + 11 * k, cy, 22 * k, 1);
        iconC(c, cv, R.drawable.wg_i_next_o, nextX + 11 * k, cy, 22 * k, 1);
        RectF pp = new RectF(ppX, cy - 27 * k, ppX + 54 * k, cy + 27 * k);
        shadow(cv, pp, 27 * k, 6 * k, 18 * k, -8 * k, 0x66000000);
        cv.drawCircle(pp.centerX(), pp.centerY(), 27 * k, fill(white(.2f)));
        rim(cv, pp, 27 * k, k, .22f, 0);
        iconC(c, cv, on ? R.drawable.wg_i_pause_f : R.drawable.wg_i_play_f, pp.centerX(), cy, 20 * k, 1);
        o.hits.add(new Hit("prev", hitAround(prevX + 11 * k, cy, 44 * k), Words.t(c, "Previous"), true));
        o.hits.add(new Hit("toggle", hitAround(pp.centerX(), cy, 58 * k), on ? Words.t(c, "Pause") : Words.t(c, "Play"), true));
        o.hits.add(new Hit("next", hitAround(nextX + 11 * k, cy, 44 * k), Words.t(c, "Next"), true));

        // the glass pills: the card blurred again behind them, white .10, a light top edge and a faint ring
        Bitmap pic2 = blurMore(pic, 14f / 330f);
        for (RectF r : new RectF[]{tp, pg}) {
            float rr = Math.min(30 * k, r.height() / 2);
            frostIn(cv, r, rr, pic2, all, tone, tint);
            cv.drawRoundRect(r, rr, rr, fill(white(.10f)));
            rim(cv, r, rr, k, .14f, .08f);
        }
        drawAt(cv, tL, txL, tp.centerY() - block / 2, tz[0]);
        drawAt(cv, aL, txL, tp.centerY() - block / 2 + tH + 5 * k, az[0] * 1.21f);
        if (shareOn) {
            iconC(c, cv, R.drawable.wg_i_share, shareX + ic / 2, tp.centerY(), ic, 1);
            o.hits.add(new Hit("share", hitAround(shareX + ic / 2, tp.centerY(), 44 * k), Words.t(c, "Share"), true));
        }
        boolean lk = Widgets.liked && !none;
        iconC(c, cv, lk ? R.drawable.wg_i_heart : R.drawable.wg_i_heart_o, heartX + ic / 2, tp.centerY(), ic, 1);
        o.hits.add(new Hit("like", hitAround(heartX + ic / 2, tp.centerY(), 44 * k), lk ? Words.t(c, "Liked. Tap to remove") : Words.t(c, "Like"), true));
        o.hits.add(new Hit("open", new RectF(tp.left, tp.top, (shareOn ? shareX : heartX) - 8 * k, tp.bottom), ti + ", " + ar, false));

        // shuffle, the time strip, repeat (a small dot under shuffle or repeat when it's on)
        float pi = 19 * k, shX = pg.left + 16 * k, rpX = pg.right - 16 * k - pi, pc = pg.centerY();
        iconC(c, cv, R.drawable.wg_i_shuf, shX + pi / 2, pc, pi, 1);
        iconC(c, cv, R.drawable.wg_i_rep, rpX + pi / 2, pc, pi, 1);
        if (Widgets.shuf) cv.drawCircle(shX + pi / 2, pc + pi / 2 + 3.5f * k, 1.5f * k, fill(0xFFFFFFFF));
        if (Widgets.rep) cv.drawCircle(rpX + pi / 2, pc + pi / 2 + 3.5f * k, 1.5f * k, fill(0xFFFFFFFF));
        o.hits.add(new Hit("shuf", hitAround(shX + pi / 2, pc, 44 * k), Widgets.shuf ? Words.t(c, "Shuffle is on") : Words.t(c, "Shuffle"), true));
        o.hits.add(new Hit("rep", hitAround(rpX + pi / 2, pc, 44 * k), Widgets.rep ? Words.t(c, "Repeating this song") : Words.t(c, "Repeat"), true));
        o.l1 = new RectF((float) Math.floor(shX + pi + 9 * k), (float) Math.floor(pg.top + 4 * k), (float) Math.ceil(rpX - 9 * k), (float) Math.ceil(pg.bottom - 4 * k));
        if (!layered()) { Bitmap s = playerStrip(c, o); cv.drawBitmap(s, o.l1.left, o.l1.top, null); }

        rim(cv, all, rad, k, .18f, .08f);
        Widgets.corners(b, rad);
        return o;
    }

    static RectF hitAround(float cx, float cy, float s) { return new RectF(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2); }

    /** Player's time: 0:50, the bar, -3:15 (Inter 11.5, white .62) */
    static Bitmap playerStrip(Context c, Out o) {
        float k = o.k; RectF r = o.l1;
        Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(r.width())), Math.max(1, Math.round(r.height())), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        timeBar(c, cv, b.getWidth(), b.getHeight(), k, R.font.wg_inter_400, 11.5f, white(.62f), 2f, white(.25f), 9f, true);
        return b;
    }

    /** the time gone, the bar and the time left. inline: all on one line (Player); else times above the bar (Cover) */
    static void timeBar(Context c, Canvas cv, int w, int h, float k, int font, float size, int col, float barH, int barBg, float gap, boolean inline) {
        boolean none = Widgets.id.isEmpty();
        long p = none ? 0 : Widgets.pos(), d = Widgets.durMs;
        String el = clock(p), rm = d > 0 && !none ? "-" + clock(d - p) : "";
        TextPaint tp = text(c, font, size * k, col, 0);
        if (Build.VERSION.SDK_INT >= 26) tp.setFontFeatureSettings("'tnum'");
        Paint.FontMetrics fm = tp.getFontMetrics();
        float frac = d > 0 && !none ? Math.max(0, Math.min(1, p / (float) d)) : 0;
        if (inline) {
            float base = h / 2f - (fm.ascent + fm.descent) / 2, elW = tp.measureText(el), rmW = tp.measureText(rm);
            cv.drawText(el, 0, base, tp);
            if (!rm.isEmpty()) cv.drawText(rm, w - rmW, base, tp);
            float bl = elW + gap * k, br = w - (rm.isEmpty() ? 0 : rmW + gap * k), by = h / 2f;
            bar(cv, bl, br, by, barH * k, barBg, frac);
        } else {
            float base = -fm.ascent;
            cv.drawText(el, 0, base, tp);
            if (!rm.isEmpty()) cv.drawText(rm, w - tp.measureText(rm), base, tp);
            bar(cv, 0, w, h - barH * k / 2, barH * k, barBg, frac);
        }
    }
    static void bar(Canvas cv, float l, float r, float cy, float bh, int bg, float frac) {
        if (r - l < 4) return;
        RectF t = new RectF(l, cy - bh / 2, r, cy + bh / 2);
        cv.drawRoundRect(t, bh, bh, fill(bg));
        if (frac > 0) cv.drawRoundRect(new RectF(l, t.top, l + Math.max(bh, (r - l) * frac), t.bottom), bh, bh, fill(0xFFFFFFFF));
    }

    // ==================================================================================================================
    // Cover (2x2): the approved design scaled to the cell. A frosted frame, the cover edge to edge, a little copy of the
    // cover turning in the top left, share and like in the top right, then the time and three buttons.
    // ==================================================================================================================
    static Out cover(Context c, int W, int H) {
        Out o = new Out();
        float k = Math.min(W, H) / 184f; o.k = k;
        int[] P = Widgets.pal();
        boolean none = Widgets.id.isEmpty(), on = Widgets.playing && !none;
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); o.bg = b;
        Canvas cv = new Canvas(b);
        RectF all = new RectF(0, 0, W, H);
        float rad = 30 * k, f = 8 * k;

        // the frame: frosted, like Player's card
        Bitmap pic = blurred(Widgets.art, W, H, 1.16f * 1.15f, 14f / 184f, P[Widgets.DK]);
        cv.drawColor(P[Widgets.DK]);
        cv.drawBitmap(pic, null, all, tone(1.25f, .78f));
        grad(cv, all, 180, new int[]{a(P[Widgets.V], .33f), a(P[Widgets.DK], .6f)}, null);
        grad(cv, all, 160, new int[]{white(.08f), 0x00FFFFFF}, new float[]{0, .4f});

        // the cover, edge to edge, with a shade from its darkest colour rising from the bottom
        RectF ph = new RectF(f, f, W - f, H - f);
        float pr = 23 * k;
        if (Widgets.art != null) photo(cv, Widgets.art, ph, pr); else cv.drawRoundRect(ph, pr, pr, fill(P[Widgets.MU]));
        int sc = cv.saveLayer(ph, null);
        cv.drawRoundRect(ph, pr, pr, fill(0xFFFFFFFF));
        Paint in = paint(); in.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        in.setShader(new LinearGradient(0, ph.top, 0, ph.bottom, new int[]{0x1F000000, 0, a(P[Widgets.DK], 0), a(P[Widgets.DK], .9f)}, new float[]{0, .3f, .52f, 1}, Shader.TileMode.CLAMP));
        cv.drawRect(ph, in);
        cv.restoreToCount(sc);
        // what the glass buttons blur: the photo with its shade, small and blurred
        Bitmap phPic = Bitmap.createBitmap(Math.max(8, Math.round(ph.width() / 8)), Math.max(8, Math.round(ph.height() / 8)), Bitmap.Config.ARGB_8888);
        new Canvas(phPic).drawBitmap(b, new Rect(Math.round(ph.left), Math.round(ph.top), Math.round(ph.right), Math.round(ph.bottom)),
            new RectF(0, 0, phPic.getWidth(), phPic.getHeight()), new Paint(Paint.FILTER_BITMAP_FLAG));
        blur3(phPic, Math.max(1, Math.round(phPic.getWidth() * .05f)));

        // top: the turning cover on the left, share and like on the right, all inside the photo
        float bs = 30 * k, top = ph.top + 7 * k;
        RectF disc = new RectF(ph.left + 7 * k, top, ph.left + 7 * k + bs, top + bs);
        o.spin = disc; o.spinBm = miniDisc(Widgets.art, Math.round(bs), P[Widgets.MU]);
        if (!on || !layered() || Widgets.saver(c)) cv.drawBitmap(o.spinBm, null, disc, paint());
        o.hits.add(new Hit("open", disc, Words.t(c, "Open Music"), true));
        RectF like = new RectF(ph.right - 7 * k - bs, top, ph.right - 7 * k, top + bs);
        RectF share = new RectF(like.left - 5 * k - bs, top, like.left - 5 * k, top + bs);
        boolean shareOn = !none && !Widgets.shareTx.isEmpty();
        boolean lk = Widgets.liked && !none;
        glassBtn(cv, like, phPic, ph, k);
        iconC(c, cv, lk ? R.drawable.wg_i_heart : R.drawable.wg_i_heart_o, like.centerX(), like.centerY(), 14 * k, 1);
        o.hits.add(new Hit("like", hitAround(like.centerX(), like.centerY(), Math.max(bs, 34 * k)), lk ? Words.t(c, "Liked. Tap to remove") : Words.t(c, "Like"), true));
        if (shareOn) {
            glassBtn(cv, share, phPic, ph, k);
            iconC(c, cv, R.drawable.wg_i_share, share.centerX(), share.centerY(), 14 * k, 1);
            o.hits.add(new Hit("share", hitAround(share.centerX(), share.centerY(), Math.max(bs, 34 * k)), Words.t(c, "Share"), true));
        }

        // bottom: the time over the bar, then previous / play / next
        float cs = 27 * k, ctlT = H - 9 * k - cs, cgap = 8 * k, cx0 = W / 2f - cs * 1.5f - cgap;
        int[] ics = {R.drawable.wg_i_prev_s, on ? R.drawable.wg_i_pause_s : R.drawable.wg_i_play_s, R.drawable.wg_i_next_s};
        String[] acts = {"prev", "toggle", "next"}, names = {Words.t(c, "Previous"), on ? Words.t(c, "Pause") : Words.t(c, "Play"), Words.t(c, "Next")};
        for (int i = 0; i < 3; i++) {
            RectF bt = new RectF(cx0 + i * (cs + cgap), ctlT, cx0 + i * (cs + cgap) + cs, ctlT + cs);
            glassBtn(cv, bt, phPic, ph, k);
            iconC(c, cv, ics[i], bt.centerX(), bt.centerY(), 12 * k, 1);
            o.hits.add(new Hit(acts[i], hitAround(bt.centerX(), bt.centerY(), Math.max(cs, 34 * k)), names[i], true));
        }
        TextPaint tp = text(c, R.font.wg_inter_600, 9.5f * k, 0xFFFFFFFF, 0);
        Paint.FontMetrics fm = tp.getFontMetrics();
        float barB = ctlT - 9 * k, stripT = barB - 2.5f * k - 4 * k - (fm.descent - fm.ascent);
        o.l1 = new RectF((float) Math.floor(12 * k), (float) Math.floor(stripT), (float) Math.ceil(W - 12 * k), (float) Math.ceil(barB));
        if (!layered()) cv.drawBitmap(coverStrip(c, o), o.l1.left, o.l1.top, null);
        o.hits.add(0, new Hit("open", new RectF(ph), (none ? Words.t(c, "Nothing playing") : Widgets.t + ", " + Widgets.a) + ". " + Words.t(c, "Open Music"), false));

        rim(cv, all, rad, k, .18f, .08f);
        Widgets.corners(b, rad);
        return o;
    }

    /** a glass button over the photo: the photo blurred behind it, a dark tint, a faint light rim */
    static void glassBtn(Canvas cv, RectF r, Bitmap phPic, RectF ph, float k) {
        float rr = Math.min(r.width(), r.height()) / 2;
        int sc = cv.saveLayer(r.left - 1, r.top - 1, r.right + 1, r.bottom + 1, null);
        cv.drawRoundRect(r, rr, rr, fill(0xFFFFFFFF));
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG); p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        cv.drawBitmap(phPic, null, ph, p);
        cv.restoreToCount(sc);
        cv.drawRoundRect(r, rr, rr, fill(0x80282828));
        rim(cv, r, rr, Math.max(1f, k * .6f), .16f, .08f);
    }

    /** the little turning copy of the cover: a circle with a light ring */
    static Bitmap miniDisc(Bitmap art, int S, int fallback) {
        Bitmap b = Bitmap.createBitmap(Math.max(8, S), Math.max(8, S), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        RectF r = new RectF(0, 0, b.getWidth(), b.getHeight());
        if (art != null) photo(cv, art, r, r.width() / 2); else cv.drawCircle(r.centerX(), r.centerY(), r.width() / 2, fill(fallback));
        Paint ring = paint(); ring.setStyle(Paint.Style.STROKE); float w = Math.max(1.5f, S / 22f); ring.setStrokeWidth(w); ring.setColor(white(.22f));
        cv.drawCircle(r.centerX(), r.centerY(), r.width() / 2 - w / 2, ring);
        cv.drawCircle(r.centerX(), r.centerY(), Math.max(1.2f, S / 16f), fill(0x99000000));
        return b;
    }

    static Bitmap coverStrip(Context c, Out o) {
        RectF r = o.l1;
        Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(r.width())), Math.max(1, Math.round(r.height())), Bitmap.Config.ARGB_8888);
        timeBar(c, new Canvas(b), b.getWidth(), b.getHeight(), o.k, R.font.wg_inter_600, 9.5f, 0xFFFFFFFF, 2.5f, white(.3f), 0, false);
        return b;
    }

    // ==================================================================================================================
    // Now playing (4x2): the card as it was (the cover, the song, Pause and where it plays), now frosted, with Previous
    // and Next either side of the Pause pill.
    // ==================================================================================================================
    static Out wide(Context c, int W, int H) {
        Out o = new Out();
        float d = Widgets.dens(c), k = d; o.k = k;
        float Wd = W / d, Hd = H / d;
        int[] P = Widgets.pal();
        boolean none = Widgets.id.isEmpty(), on = Widgets.playing && !none;
        String ti = none ? Words.t(c, "Nothing playing") : Widgets.t, ar = none ? "genretube Music" : Widgets.a;
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); o.bg = b;
        Canvas cv = new Canvas(b);
        RectF all = new RectF(0, 0, W, H);
        float rad = 22 * k;

        Bitmap pic = blurred(Widgets.art, W, H, 1.16f * 1.15f, .05f, P[Widgets.MU]);
        cv.drawColor(P[Widgets.MU]);
        cv.drawBitmap(pic, null, all, tone(1.2f, .85f));
        cv.drawRect(all, fill(a(P[Widgets.MU], .62f)));
        grad(cv, all, 135, new int[]{white(.16f), 0x00FFFFFF, 0x2E000000}, new float[]{0, .55f, 1});

        float S = Math.max(72, Math.min(Math.min(150, Wd * .42f), Hd - 28)) * k;
        RectF cvr = new RectF(14 * k, (H - S) / 2f, 14 * k + S, (H + S) / 2f);
        shadow(cv, cvr, 9 / 96f * S, 6 * k, 16 * k, -6 * k, 0x80000000);
        if (Widgets.art != null) photo(cv, Widgets.art, cvr, 9 / 96f * S); else cv.drawRoundRect(cvr, 9 / 96f * S, 9 / 96f * S, fill(P[Widgets.DK]));

        float colL = cvr.right + 14 * k, colR = W - 14 * k, colW = colR - colL, top = cvr.top + 4 * k;
        float icS = 22 * k;
        TextPaint np = text(c, R.font.wg_inter_500, 10.5f * k, white(.72f), .06f);
        Paint.FontMetrics nf = np.getFontMetrics();
        cv.drawText(up(Words.t(c, "Now playing")) + " \u2022", colL, top - nf.ascent, np);
        float y = top + (nf.descent - nf.ascent) + 5 * k;
        // the controls row sits at the bottom of the cover; the title and artist take what's above it
        float rowH = 26 * k, rowB = cvr.bottom, rowT = rowB - rowH;
        float budget = rowT - 6 * k - y;
        float tW = colW - icS - 6 * k;   // the note sits in the top right
        float[] tz = null, azz = null; StaticLayout tL = null, aL = null;
        for (float z = 17 * k; z >= 11 * k - .001f; z -= .5f * k) {
            tL = lay(ti, text(c, R.font.wg_inter_500, z, 0xFFFFFFFF, -.01f), tW, z * 1.2f);
            float azv = Math.max(10.5f * k, Math.min(13.5f * k, z * 13.5f / 17f));
            aL = lay(ar, text(c, R.font.wg_inter_400, azv, white(.7f), 0), colW, azv * 1.21f);
            tz = new float[]{z}; azz = new float[]{azv};
            if (tL.getLineCount() <= 3 && lh(tL, z * 1.2f) + 2 * k + lh(aL, azv * 1.21f) <= budget) break;
        }
        drawAt(cv, tL, colL, y, tz[0] * 1.2f);
        y += lh(tL, tz[0] * 1.2f) + 2 * k;
        drawAt(cv, aL, colL, y, azz[0] * 1.21f);

        // previous, Pause, next
        float cb = 22 * k, g = 5 * k, rc = rowT + rowH / 2;
        String lab = on ? Words.t(c, "Pause") : Words.t(c, "Play");
        TextPaint lp = text(c, R.font.wg_inter_600, 12.5f * k, 0xFFFFFFFF, 0);
        float pillW = lp.measureText(lab) + 26 * k;
        RectF prev = new RectF(colL, rc - cb / 2, colL + cb, rc + cb / 2);
        RectF pill = new RectF(prev.right + g, rowT, prev.right + g + pillW, rowB);
        RectF next = new RectF(pill.right + g, rc - cb / 2, pill.right + g + cb, rc + cb / 2);
        cv.drawRoundRect(pill, rowH / 2, rowH / 2, fill(white(.2f)));
        Paint.FontMetrics lf = lp.getFontMetrics();
        cv.drawText(lab, pill.left + 13 * k, rc - (lf.ascent + lf.descent) / 2, lp);
        for (RectF r : new RectF[]{prev, next}) cv.drawCircle(r.centerX(), r.centerY(), cb / 2, fill(white(.2f)));
        iconC(c, cv, R.drawable.wg_i_prev_s, prev.centerX(), rc, 10 * k, 1);
        iconC(c, cv, R.drawable.wg_i_next_s, next.centerX(), rc, 10 * k, 1);
        o.hits.add(new Hit("prev", hitAround(prev.centerX(), rc, 36 * k), Words.t(c, "Previous"), true));
        o.hits.add(new Hit("toggle", new RectF(pill.left, rc - 18 * k, pill.right, rc + 18 * k), lab, false));
        o.hits.add(new Hit("next", hitAround(next.centerX(), rc, 36 * k), Words.t(c, "Next"), true));

        // the note in the top right; the phone or headphones level with the buttons
        icon(c, cv, R.drawable.wg_i_note, W - 14 * k - icS, 13 * k, icS, .85f);
        boolean hp = Widgets.phones(c); Widgets.phonesWas = hp ? 1 : 0;
        float devX = Math.max(next.right + 8 * k, W - 14 * k - icS);
        icon(c, cv, hp ? R.drawable.wg_i_phones : R.drawable.wg_i_phone, devX, rc - icS / 2, icS, .85f);
        o.hits.add(0, new Hit("open", new RectF(all), none ? Words.t(c, "Nothing playing. Open Music") : ti + ", " + ar, false));

        rim(cv, all, rad, k, .16f, .05f);
        Widgets.corners(b, rad);
        return o;
    }

    // ==================================================================================================================
    // Lyrics (4x4): the approved design. Glass in the cover's colour, the cover, the song, a big quote mark, the line
    // being sung word by word (words sung in white, the rest lighter) and the next line blurred underneath.
    // ==================================================================================================================
    static Out lyrics(Context c, int W, int H) {
        Out o = new Out();
        float k = W / 330f; o.k = k;
        float Hd = H / k;
        int[] P = Widgets.pal();
        boolean none = Widgets.id.isEmpty();
        String ti = none ? Words.t(c, "Nothing playing") : Widgets.t, ar = none ? "genretube Music" : Widgets.a;
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); o.bg = b;
        Canvas cv = new Canvas(b);
        RectF all = new RectF(0, 0, W, H);
        float rad = 38 * k;

        // the glass: the cover's colour made soft, lighter towards the edges, a soft white glow inside the rim
        cv.drawColor(P[Widgets.LT]);
        RadialGradient rg = new RadialGradient(0, 0, 1, new int[]{0x00FFFFFF, 0x00FFFFFF, white(.34f)}, new float[]{0, .35f, 1}, Shader.TileMode.CLAMP);
        Matrix m = new Matrix(); m.setScale(1.2f * W, .95f * H); m.postTranslate(.55f * W, .55f * H); rg.setLocalMatrix(m);
        Paint gp = paint(); gp.setShader(rg); cv.drawRect(all, gp);
        Path frame = new Path(); frame.setFillType(Path.FillType.EVEN_ODD);
        frame.addRect(-W, -H, 2 * W, 2 * H, Path.Direction.CW); frame.addRoundRect(all, rad, rad, Path.Direction.CW);
        Paint glow = fill(white(.18f)); glow.setMaskFilter(new BlurMaskFilter(Math.max(1f, 23 * k), BlurMaskFilter.Blur.NORMAL));
        cv.drawPath(frame, glow);

        // header: the cover, the song (Poppins 700, capitals) and the artist
        float pl = 27 * k, pr = 26 * k, pt = 26 * k;
        float cover = Math.max(48, Math.min(84, Hd * .255f)) * k;
        float tW = W - pr - (pl + cover + 18 * k);
        float[] tz = title(c, up(ti), R.font.wg_poppins_700, new float[][]{{19 * k, 14 * k}, {16 * k, 12 * k}, {13 * k, 11 * k}}, tW, .01f, 1.1f);
        StaticLayout tL = lay(up(ti), text(c, R.font.wg_poppins_700, tz[0], 0xFFFFFFFF, .01f), tW, tz[0] * 1.1f);
        float az = fit(c, ar, R.font.wg_poppins_400, 14 * k, 11 * k, tW, 0, 1.4f, 1, .5f * k)[0];
        StaticLayout aL = lay(ar, text(c, R.font.wg_poppins_400, az, white(.82f), 0), tW, az * 1.4f);
        float th = lh(tL, tz[0] * 1.1f) + 6 * k + lh(aL, az * 1.4f), head = Math.max(cover, th);
        RectF cr = new RectF(pl, pt + (head - cover) / 2, pl + cover, pt + (head + cover) / 2);
        shadow(cv, cr, 19 / 84f * cover, 10 * k, 24 * k, -8 * k, 0x47000000);
        if (Widgets.art != null) photo(cv, Widgets.art, cr, 19 / 84f * cover); else cv.drawRoundRect(cr, 19 / 84f * cover, 19 / 84f * cover, fill(P[Widgets.DK]));
        float ty = pt + (head - th) / 2;
        drawAt(cv, tL, cr.right + 18 * k, ty, tz[0] * 1.1f);
        drawAt(cv, aL, cr.right + 18 * k, ty + lh(tL, tz[0] * 1.1f) + 6 * k, az * 1.4f);

        // the quote mark (Georgia 700 72px in a 34px box in the mock-up; the phone's serif here)
        boolean q = Hd >= 250;
        float y = pt + head;
        int i = Widgets.lineAt(Widgets.pos());
        boolean note = none || i == -9 && Widgets.lyricsHere();
        if (q) {
            y += 22 * k;
            if (!note) {
                Paint qp = new Paint(Paint.ANTI_ALIAS_FLAG); qp.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD)); qp.setTextSize(72 * k); qp.setColor(0xFFFFFFFF);
                Rect gb = new Rect(); qp.getTextBounds("\u201C", 0, 1, gb);
                cv.drawText("\u201C", pl - gb.left, y + 11 * k - gb.top, qp);
            }
            y += 34 * k;
        }
        y += 12 * k;
        o.lyTop = y; o.lyColW = W - pl - pr; o.lyAvail = H - y - 12 * k;
        Widgets.corners(b, rad);
        Paint edge = paint(); edge.setStyle(Paint.Style.STROKE); edge.setStrokeWidth(1.5f * k); edge.setColor(P[Widgets.LB]);
        cv.drawRoundRect(new RectF(.75f * k, .75f * k, W - .75f * k, H - .75f * k), rad - .75f * k, rad - .75f * k, edge);

        o.hits.add(new Hit("open", new RectF(all), none ? Words.t(c, "Lyrics. Nothing playing") : Words.f(c, "Lyrics for {}", ti + ", " + ar), false));
        if (!layered()) {
            LyPair lp = lyPair(c, o, W, H, i, Widgets.litAt(i, Widgets.pos()), true);
            if (lp.cur != null) cv.drawBitmap(lp.cur, lp.curR.left, lp.curR.top, null);
            if (lp.next != null) cv.drawBitmap(lp.next, lp.nextR.left, lp.nextR.top, null);
        }
        return o;
    }

    /** the line being sung and the next one, as two pictures with where they go */
    static final class LyPair { Bitmap cur, next; RectF curR, nextR; }

    static LyPair lyPair(Context c, Out o, int W, int H, int i, int lit, boolean wantNext) {
        float k = o.k;
        LyPair r = new LyPair();
        String cur, next = ""; boolean note = false;
        String[] tx = Widgets.lyTx;
        if (Widgets.id.isEmpty()) { cur = Words.t(c, "Lyrics show here, line by line"); note = true; }
        else if (i == -9) { if (Widgets.lyricsHere()) { cur = Words.t(c, "No synced lyrics for this song"); note = true; } else cur = Widgets.GAP; }
        else if (i < 0) { cur = Widgets.GAP; next = tx.length > 0 ? tx[0] : ""; }
        else { cur = tx[i].isEmpty() ? Widgets.GAP : tx[i]; next = i + 1 < tx.length ? tx[i + 1] : ""; }
        float col = o.lyColW;
        // as big as fits: 25 down to 16 (19 at most for a note)
        float z = 16 * k;
        for (float s = 25 * k; s >= 16 * k - .001f; s -= k) {
            StaticLayout L = lay(cur, text(c, R.font.wg_poppins_600, s, 0xFFFFFFFF, -.005f), col, s * 1.24f);
            if (lh(L, s * 1.24f) <= o.lyAvail) { z = s; break; }
        }
        if (note) z = Math.min(z, 19 * k);
        CharSequence shown;
        if (note) { shown = cur; }
        else if (Widgets.GAP.equals(cur)) shown = cur;
        else shown = lit(cur, lit);
        TextPaint tp = text(c, R.font.wg_poppins_600, z, note ? white(.85f) : Widgets.GAP.equals(cur) ? white(.85f) : white(.5f), -.005f);
        StaticLayout L = lay(shown, tp, col, z * 1.24f);
        float h = lh(L, z * 1.24f);
        int pad = Math.round(4 * k);
        Bitmap cb = Bitmap.createBitmap(Math.round(col) + 2 * pad, Math.max(1, Math.round(h) + 2 * pad), Bitmap.Config.ARGB_8888);
        drawAt(new Canvas(cb), L, pad, pad, z * 1.24f);
        r.cur = cb; r.curR = new RectF(27 * k - pad, o.lyTop - pad, 27 * k - pad + cb.getWidth(), o.lyTop - pad + cb.getHeight());
        if (wantNext && !next.isEmpty()) {
            // filter: blur(4.5px), white .62, clipped by the widget's rounded corners
            float ny = o.lyTop + h + 14 * k;
            int bp = Math.round(14 * k);
            int nh = Math.round(Math.min(H - (ny - bp), 2 * z * 1.24f + 2 * bp));
            if (nh > bp + 4) {
                Bitmap nb = Bitmap.createBitmap(Math.round(col) + 2 * bp, nh, Bitmap.Config.ARGB_8888);
                Canvas nc = new Canvas(nb);
                float ox = 27 * k - bp, oy = ny - bp;
                Path clip = new Path(); clip.addRoundRect(new RectF(-ox, -oy, W - ox, H - oy), 38 * k, 38 * k, Path.Direction.CW);
                nc.clipPath(clip);
                TextPaint np = text(c, R.font.wg_poppins_600, z, white(.62f), -.005f);
                np.setMaskFilter(new BlurMaskFilter(Math.max(1f, (4.5f * k - .5f) / .57735f), BlurMaskFilter.Blur.NORMAL));
                StaticLayout N = lay(next, np, col, z * 1.24f);
                drawAt(nc, N, bp, bp, z * 1.24f);
                r.next = nb; r.nextR = new RectF(ox, oy, ox + nb.getWidth(), oy + nb.getHeight());
            }
        }
        return r;
    }

    /** the line with its first k words in white; the rest keep the paint's lighter colour */
    static CharSequence lit(String s, int k) {
        if (k <= 0) return s;
        int i = 0, n = s.length(), seen = 0, end = 0;
        while (i < n && seen < k) {
            while (i < n && Character.isWhitespace(s.charAt(i))) i++;
            while (i < n && !Character.isWhitespace(s.charAt(i))) i++;
            seen++; end = i;
        }
        SpannableString sp = new SpannableString(s);
        sp.setSpan(new ForegroundColorSpan(0xFFFFFFFF), 0, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return sp;
    }
}
