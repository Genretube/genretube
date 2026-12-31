package app.genretube;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.RenderEffect;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;
import android.net.Uri;
import android.text.format.DateFormat;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Arrays;
import java.util.HashSet;

/**
 * The lock-screen player: over the keyguard while a song plays. Clock and date, the words being sung (the line now,
 * big; the next one dim, rising into its place), the song with its picture, and Previous / Play / Next.
 * Swipe up unlocks (the phone asks for the PIN or fingerprint as usual) and it goes; unlocking any other way closes it
 * too. A song without timed words shows its cover in their place.
 *
 * Opened by LockPlayer (a full-screen-intent notification when the screen goes off). It never turns the screen on.
 *
 * The looks (Today, Depth, Words first, Clock on the side, Poster, Record, Quiet, Glass, Yours) are drawn by a page from
 * the app's own files (lockscreen.html), fed through Bridge; holding the clock changes the look. The page reaches
 * nothing but those files. If it cannot start, the screen built here in views (Today) is shown instead.
 * Opened from the app with "pick", it shows the looks to choose from, over the app rather than the keyguard.
 */
public class LockPlayerActivity extends Activity {
    static volatile LockPlayerActivity alive;

    final Handler h = new Handler(Looper.getMainLooper());
    final PathInterpolator EASE = new PathInterpolator(.2f, .8f, .2f, 1f);
    float dp;
    FrameLayout root;
    LinearLayout col;
    ImageView bg, cover, bigCover, pp;
    TextView title, artist, cur, nxt, hint;
    View lyrBox, bar, barFill;
    Typeface inter, interM, heavy;

    // what is on screen now
    String shownT = null, shownA = null;
    Bitmap shownArt;
    boolean shownPlay, shownLyr, ticking, openApp;
    int shownLine = -99;
    boolean flip = false;   // a Play/Pause tap shows at once; the page confirms

    // the looks page
    WebView web;
    View mover;              // what the swipe up moves: the page, or the views
    volatile boolean webMode, pageReady, hold, pick, started;
    String lastSig = "";
    volatile float insT = 36, insB = 20;   // the status bar and the gesture bar, in the page's units (361 across)
    static final HashSet<String> LOOKS = new HashSet<>(Arrays.asList("today", "depth", "words", "side", "poster", "vinyl", "quiet", "glass", "mine"));

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        alive = this;
        LockPlayer.cancel(this);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true);
        else w.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        w.setBackgroundDrawableResource(android.R.color.black);
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
        else w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams lp = w.getAttributes(); lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; w.setAttributes(lp); }
        dp = getResources().getDisplayMetrics().density;
        inter = Widgets.font(this, R.font.wg_inter_400);
        interM = Widgets.font(this, R.font.wg_inter_500);
        heavy = Build.VERSION.SDK_INT >= 28 ? Typeface.create(interM, 800, false) : Typeface.create(interM, Typeface.BOLD);
        pick = getIntent() != null && getIntent().getBooleanExtra("pick", false);
        if (!buildWeb()) { build(); mover = col; }
        IntentFilter f = new IntentFilter(Intent.ACTION_USER_PRESENT); f.addAction(Intent.ACTION_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(present, f, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(present, f);
    }

    // unlocked some other way (fingerprint on the lock screen, face, a smart lock): the phone is open, this goes
    final BroadcastReceiver present = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (Intent.ACTION_SCREEN_ON.equals(i.getAction())) { js("LK.screen(true)"); refresh(true); startTick(); return; }
            if (!openApp && !pick) finishQuiet();
        }
    };

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i); LockPlayer.cancel(this);
        if (i != null && i.getBooleanExtra("pick", false)) { pick = true; js("LK.gallery()"); }
        else refresh(true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        LockPlayer.cancel(this);
        // the phone is not locked (it woke inside the lock delay, or it has no lock): nothing to show over
        if (!pick && awake() && !locked()) { finishQuiet(); return; }
        if (web != null) { web.onResume(); js("LK.screen(true)"); }
        refresh(true);
        startTick();
    }

    @Override protected void onPause() {
        super.onPause(); stopTick();
        if (web != null) { js("LK.screen(false)"); web.onPause(); }
    }

    @Override protected void onStart() { super.onStart(); started = true; }

    // out of sight: the looks were left (home, another app), or the phone opened without it. Either way it
    // goes, so a stopped copy never sits in the background and keeps the next one from showing
    @Override protected void onStop() {
        super.onStop(); started = false;
        if (!isFinishing() && (pick || (awake() && !locked()))) finishQuiet();   // a screen-off stop keeps it for the next wake
    }

    /** on screen now; a copy that's stopped behind something else doesn't count, the next lock brings it back */
    static boolean onScreen() {
        final LockPlayerActivity a = alive;
        return a != null && a.started && !a.isFinishing() && !a.isDestroyed();
    }

    @Override
    protected void onDestroy() {
        stopTick();
        try { unregisterReceiver(present); } catch (Exception ignored) { }
        if (web != null) { try { web.destroy(); } catch (Exception ignored) { } web = null; }
        if (alive == this) alive = null;
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        // the page closes its own looks row or editor first
        if (webMode && pageReady && web != null) {
            web.evaluateJavascript("window.LK?LK.back():false", r -> { if (!"true".equals(r)) finishQuiet(); });
            return;
        }
        finishQuiet();
    }

    /** something it shows changed (a new song, its cover, its words): drawn now, not at the next tick */
    static void poke() {
        final LockPlayerActivity a = alive;
        if (a != null) a.h.post(() -> { if (!a.isFinishing() && !a.isDestroyed()) a.refresh(false); });
    }

    void finishQuiet() { stopTick(); finish(); overridePendingTransition(0, android.R.anim.fade_out); }

    boolean awake() { try { return ((PowerManager) getSystemService(POWER_SERVICE)).isInteractive(); } catch (Exception e) { return true; } }
    boolean locked() { try { KeyguardManager k = (KeyguardManager) getSystemService(KEYGUARD_SERVICE); return k != null && k.isKeyguardLocked(); } catch (Exception e) { return true; } }

    int px(float v) { return Math.round(v * dp); }

    TextView text(Typeface tf, float sp, int color) {
        TextView t = new TextView(this);
        t.setTypeface(tf); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); t.setTextColor(color);
        t.setIncludeFontPadding(false);
        return t;
    }

    ImageView icon(int res, int sizeDp, int color) {
        ImageView v = new ImageView(this);
        v.setImageResource(res); v.setColorFilter(color);
        v.setScaleType(ImageView.ScaleType.FIT_CENTER);
        v.setLayoutParams(new LinearLayout.LayoutParams(px(sizeDp), px(sizeDp)));
        return v;
    }

    static void round(View v, float r) {
        v.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View view, Outline o) { o.setRoundRect(0, 0, view.getWidth(), view.getHeight(), r); }
        });
        v.setClipToOutline(true);
    }

    void build() {
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        // the cover, blown up and blurred, a little of its colour over black
        bg = new ImageView(this);
        bg.setScaleType(ImageView.ScaleType.CENTER_CROP);
        bg.setAlpha(0f);
        bg.setScaleX(1.35f); bg.setScaleY(1.35f);
        if (Build.VERSION.SDK_INT >= 31) bg.setRenderEffect(RenderEffect.createBlurEffect(px(70), px(70), Shader.TileMode.CLAMP));
        root.addView(bg, new FrameLayout.LayoutParams(-1, -1));
        View shade = new View(this);
        shade.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
            new int[]{0x99000000, 0x59000000, 0x80000000, 0xF2000000}));
        root.addView(shade, new FrameLayout.LayoutParams(-1, -1));

        col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(px(28), px(24), px(28), px(18));
        root.addView(col, new FrameLayout.LayoutParams(-1, -1));

        // clock and date
        TextClock clock = new TextClock(this);
        clock.setFormat12Hour("h:mm"); clock.setFormat24Hour("H:mm");
        clock.setTypeface(interM); clock.setTextSize(TypedValue.COMPLEX_UNIT_SP, 74); clock.setTextColor(Color.WHITE);
        clock.setLetterSpacing(-0.04f); clock.setIncludeFontPadding(false);
        col.addView(clock);
        TextClock date = new TextClock(this);
        date.setFormat12Hour("EEEE d MMMM"); date.setFormat24Hour("EEEE d MMMM");
        date.setTypeface(interM); date.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15); date.setTextColor(0x99FFFFFF);
        date.setIncludeFontPadding(false);
        LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(-2, -2); dl.topMargin = px(8);
        col.addView(date, dl);

        // the middle: the words, or the cover when the song has none
        FrameLayout mid = new FrameLayout(this);
        col.addView(mid, new LinearLayout.LayoutParams(-1, 0, 1f));
        LinearLayout ly = new LinearLayout(this);
        ly.setOrientation(LinearLayout.VERTICAL);
        cur = text(heavy, 30, Color.WHITE);
        cur.setLetterSpacing(-0.03f); cur.setLineSpacing(0, 1.08f); cur.setMaxLines(4); cur.setEllipsize(TextUtils.TruncateAt.END);
        nxt = text(heavy, 30, Color.WHITE);
        nxt.setLetterSpacing(-0.03f); nxt.setLineSpacing(0, 1.08f); nxt.setMaxLines(3); nxt.setEllipsize(TextUtils.TruncateAt.END);
        ly.addView(cur, new LinearLayout.LayoutParams(-1, -2));
        LinearLayout.LayoutParams nl = new LinearLayout.LayoutParams(-1, -2); nl.topMargin = px(18);
        ly.addView(nxt, nl);
        FrameLayout.LayoutParams lyl = new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER_VERTICAL);
        mid.addView(ly, lyl);
        lyrBox = ly;
        bigCover = new ImageView(this);
        bigCover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        round(bigCover, px(20));
        bigCover.setElevation(px(16));
        FrameLayout.LayoutParams bl = new FrameLayout.LayoutParams(px(280), px(280), Gravity.CENTER);
        mid.addView(bigCover, bl);
        // as big as the middle allows, square
        mid.addOnLayoutChangeListener((v, l, t, r, bt, ol, ot, or, ob) -> {
            int sz = Math.max(px(120), Math.min(Math.min(r - l, bt - t) - px(24), px(320)));
            ViewGroup.LayoutParams lp = bigCover.getLayoutParams();
            if (lp.width != sz) { lp.width = sz; lp.height = sz; v.post(() -> bigCover.setLayoutParams(lp)); }
        });

        // the song: picture, title, artist (tap: unlock and open the app)
        LinearLayout song = new LinearLayout(this);
        song.setOrientation(LinearLayout.HORIZONTAL);
        song.setGravity(Gravity.CENTER_VERTICAL);
        cover = new ImageView(this);
        cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        round(cover, px(10));
        cover.setBackgroundColor(0xFF161618);
        song.addView(cover, new LinearLayout.LayoutParams(px(52), px(52)));
        LinearLayout tx = new LinearLayout(this);
        tx.setOrientation(LinearLayout.VERTICAL);
        title = text(heavy, 17, Color.WHITE); title.setSingleLine(true); title.setEllipsize(TextUtils.TruncateAt.END); title.setLetterSpacing(-0.015f);
        artist = text(interM, 14, 0x9EFFFFFF); artist.setSingleLine(true); artist.setEllipsize(TextUtils.TruncateAt.END);
        tx.addView(title);
        LinearLayout.LayoutParams al = new LinearLayout.LayoutParams(-1, -2); al.topMargin = px(4);
        tx.addView(artist, al);
        LinearLayout.LayoutParams tl = new LinearLayout.LayoutParams(0, -2, 1f); tl.leftMargin = px(14);
        song.addView(tx, tl);
        song.setOnClickListener(v -> unlock(true));
        LinearLayout.LayoutParams sl = new LinearLayout.LayoutParams(-1, -2); sl.topMargin = px(14);
        col.addView(song, sl);

        // where the song is
        FrameLayout track = new FrameLayout(this);
        bar = track;
        GradientDrawable tb = new GradientDrawable(); tb.setColor(0x2EFFFFFF); tb.setCornerRadius(px(2));
        track.setBackground(tb);
        barFill = new View(this);
        GradientDrawable fb = new GradientDrawable(); fb.setColor(0xE6FFFFFF); fb.setCornerRadius(px(2));
        barFill.setBackground(fb);
        barFill.setPivotX(0);
        barFill.setScaleX(0);
        track.addView(barFill, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout.LayoutParams trl = new LinearLayout.LayoutParams(-1, px(3)); trl.topMargin = px(16);
        col.addView(track, trl);

        // Previous, Play / Pause, Next
        LinearLayout ctl = new LinearLayout(this);
        ctl.setOrientation(LinearLayout.HORIZONTAL);
        ctl.setGravity(Gravity.CENTER);
        View prev = button(R.drawable.lk_prev, 34, Words.t(this, "Previous"), () -> act("prev"));
        FrameLayout ppw = new FrameLayout(this);
        GradientDrawable pc = new GradientDrawable(); pc.setShape(GradientDrawable.OVAL); pc.setColor(Color.WHITE);
        ppw.setBackground(pc);
        pp = new ImageView(this);
        pp.setColorFilter(Color.BLACK);
        ppw.addView(pp, new FrameLayout.LayoutParams(px(30), px(30), Gravity.CENTER));
        ppw.setContentDescription(Words.t(this, "Play"));
        press(ppw, () -> { flip = true; shownPlay = !shownPlay; paintPlay(); act("toggle"); });
        View next = button(R.drawable.lk_next, 34, Words.t(this, "Next"), () -> act("next"));
        ctl.addView(prev, new LinearLayout.LayoutParams(px(64), px(64)));
        LinearLayout.LayoutParams pl = new LinearLayout.LayoutParams(px(70), px(70)); pl.leftMargin = px(30); pl.rightMargin = px(30);
        ctl.addView(ppw, pl);
        ctl.addView(next, new LinearLayout.LayoutParams(px(64), px(64)));
        LinearLayout.LayoutParams cl = new LinearLayout.LayoutParams(-1, -2); cl.topMargin = px(18);
        col.addView(ctl, cl);

        // swipe up to unlock
        View handle = new View(this);
        GradientDrawable hd = new GradientDrawable(); hd.setColor(0x66FFFFFF); hd.setCornerRadius(px(2));
        handle.setBackground(hd);
        LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(px(36), px(4)); hl.gravity = Gravity.CENTER_HORIZONTAL; hl.topMargin = px(22);
        col.addView(handle, hl);
        hint = text(interM, 12, 0x73FFFFFF);
        hint.setText(Words.t(this, "Swipe up to unlock"));
        LinearLayout.LayoutParams il = new LinearLayout.LayoutParams(-2, -2); il.gravity = Gravity.CENTER_HORIZONTAL; il.topMargin = px(8);
        col.addView(hint, il);

        // clear of the status bar, the cutout and the gesture bar
        root.setOnApplyWindowInsetsListener((v, ins) -> {
            int top, bot;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = i.top; bot = i.bottom;
            } else { top = ins.getSystemWindowInsetTop(); bot = ins.getSystemWindowInsetBottom(); }
            col.setPadding(px(28), top + px(28), px(28), bot + px(16));
            return ins;
        });
        setContentView(root);
    }

    View button(int res, int sizeDp, String label, Runnable r) {
        FrameLayout f = new FrameLayout(this);
        ImageView i = new ImageView(this);
        i.setImageResource(res); i.setColorFilter(Color.WHITE);
        f.addView(i, new FrameLayout.LayoutParams(px(sizeDp), px(sizeDp), Gravity.CENTER));
        f.setContentDescription(label);
        press(f, r);
        return f;
    }

    // a press shrinks the button a little and springs back
    void press(View v, Runnable r) {
        v.setClickable(true);
        v.setOnTouchListener((x, e) -> {
            if (e.getAction() == MotionEvent.ACTION_DOWN) x.animate().scaleX(.88f).scaleY(.88f).setDuration(100).start();
            else if (e.getAction() == MotionEvent.ACTION_UP || e.getAction() == MotionEvent.ACTION_CANCEL) x.animate().scaleX(1f).scaleY(1f).setDuration(260).setInterpolator(EASE).start();
            return false;
        });
        v.setOnClickListener(x -> { try { x.performHapticFeedback(android.view.HapticFeedbackConstants.KEYBOARD_TAP); } catch (Exception ignored) { } r.run(); });
    }

    /** the same broadcast the playing-now notification's buttons send: the page handles it in one place */
    void act(String a) {
        try {
            Intent i = new Intent(MainActivity.PIP_ACT).setPackage(getPackageName()).putExtra("a", a);
            sendBroadcast(i, MainActivity.INTERNAL_PERM);
        } catch (Exception ignored) { }
        h.postDelayed(() -> refresh(false), 350);
    }

    // ---------- swipe up ----------
    float downY, downX; boolean drag, dragOk; long downAt;
    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        if (mover == null || (webMode && hold && !drag)) return super.dispatchTouchEvent(e);
        int slop = ViewConfiguration.get(this).getScaledTouchSlop();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                downY = e.getRawY(); downX = e.getRawX(); drag = false; dragOk = true; downAt = SystemClock.uptimeMillis();
                mover.animate().cancel();
                break;
            case MotionEvent.ACTION_MOVE: {
                float dy = e.getRawY() - downY, dx = e.getRawX() - downX;
                if (!drag && dragOk && dy < -slop * 1.5f && Math.abs(dy) > Math.abs(dx)) {
                    drag = true;
                    MotionEvent c = MotionEvent.obtain(e); c.setAction(MotionEvent.ACTION_CANCEL); super.dispatchTouchEvent(c); c.recycle();
                }
                if (!drag && Math.abs(dx) > slop * 2) dragOk = false;
                if (drag) {
                    float t = Math.min(0, dy);
                    mover.setTranslationY(t * .6f);
                    mover.setAlpha(Math.max(.25f, 1f + t / (root.getHeight() * .55f)));
                    return true;
                }
                break;
            }
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                if (drag) {
                    float dy = e.getRawY() - downY;
                    long dt = Math.max(1, SystemClock.uptimeMillis() - downAt);
                    boolean go = e.getActionMasked() == MotionEvent.ACTION_UP && (dy < -root.getHeight() * .16f || (dy < -px(60) && dy / dt < -0.9f));
                    drag = false;
                    if (go) unlock(false); else settle();
                    return true;
                }
                break;
        }
        return super.dispatchTouchEvent(e);
    }

    void settle() { if (mover != null) mover.animate().translationY(0).alpha(1f).setDuration(380).setInterpolator(EASE).start(); }

    /** ask the phone to unlock (PIN, pattern or fingerprint as it's set up); when it opens, this goes */
    void unlock(boolean thenApp) {
        openApp = thenApp;
        if (mover != null) mover.animate().translationY(-px(40)).alpha(.4f).setDuration(220).setInterpolator(EASE).start();
        if (!locked()) { done(); return; }   // opened from the app (the looks): nothing to unlock
        KeyguardManager k = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        if (Build.VERSION.SDK_INT < 26 || k == null) { done(); return; }
        try {
            k.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                @Override public void onDismissSucceeded() { done(); }
                @Override public void onDismissCancelled() { openApp = false; settle(); }
                @Override public void onDismissError() { openApp = false; settle(); }
            });
        } catch (Exception e) { done(); }
    }

    void done() {
        if (openApp) {
            try {
                startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
            } catch (Exception ignored) { }
        }
        finishQuiet();
    }

    // ---------- keeping it current ----------
    final Runnable TICK = this::tick;
    void startTick() { if (!ticking) { ticking = true; h.post(TICK); } }
    void stopTick() { ticking = false; h.removeCallbacks(TICK); }

    void tick() {
        if (!ticking) return;
        long wait = refresh(false);
        if (!awake()) { ticking = false; return; }   // the screen is off: nothing to draw until it comes on
        if (ticking) h.postDelayed(TICK, wait);
    }

    /** draws what changed and says when to look again */
    long refresh(boolean now) {
        // nothing plays any more (the app closed, or a video took over): the normal lock screen is enough
        if (!pick && (PlaybackService.inst == null || !PlaybackService.music)) { finishQuiet(); return 1000; }
        if (webMode) { webRefresh(now); return 1000; }
        String t = PlaybackService.title == null ? "" : PlaybackService.title, a = PlaybackService.artist == null ? "" : PlaybackService.artist;
        Bitmap art = PlaybackService.art;
        if (!t.equals(shownT) || !a.equals(shownA)) { shownT = t; shownA = a; title.setText(t); artist.setText(a); shownLine = -99; }
        if (art != shownArt) { shownArt = art; paintArt(art, now); }
        boolean play = PlaybackService.playing;
        if (flip) { if (play == shownPlay) flip = false; }
        else if (play != shownPlay || now) { shownPlay = play; paintPlay(); }

        // the words: those the page sent for this song (the widgets keep them), at the song's position
        long[] ms = Widgets.lyMs; String[] tx = Widgets.lyTx;
        boolean have = Widgets.lyricsHere() && ms.length > 0 && ms.length == tx.length && sameSong();
        if (have != shownLyr || now) {
            shownLyr = have;
            lyrBox.setVisibility(have ? View.VISIBLE : View.GONE);
            bigCover.setVisibility(have ? View.GONE : View.VISIBLE);
            shownLine = -99;
        }
        long p = Widgets.pos(), dur = Widgets.durMs;
        barFill.setScaleX(dur > 0 ? Math.max(0f, Math.min(1f, p / (float) dur)) : 0f);
        long wait = 1000 - (p % 1000);
        if (have) {
            int i = lineAt(ms, p);
            if (i != shownLine) { showLine(tx, i, shownLine == -99 || now); shownLine = i; }
            if (Widgets.playing && i + 1 < ms.length) {
                float rate = Widgets.rate > 0 ? Widgets.rate : 1f;
                wait = Math.min(wait, Math.max(40, (long) ((ms[i + 1] - p) / rate) + 20));
            }
        }
        return Math.max(40, wait);
    }

    /** the widgets' song is the one the notification shows (the page sends both on every change) */
    boolean sameSong() {
        String wt = Widgets.t;
        return wt == null || wt.isEmpty() || shownT == null || shownT.isEmpty() || wt.equals(shownT);
    }

    static int lineAt(long[] ms, long p) {
        int lo = 0, hi = ms.length - 1, r = -1;
        while (lo <= hi) { int mid = (lo + hi) >>> 1; if (ms[mid] <= p) { r = mid; lo = mid + 1; } else hi = mid - 1; }
        return r;
    }

    static final String DOTS = "\u2022  \u2022  \u2022";
    static String lineTx(String[] tx, int i) {
        if (i < 0) return DOTS;
        if (i >= tx.length) return "";
        String s = tx[i] == null ? "" : tx[i].trim();
        return s.isEmpty() ? DOTS : s;
    }

    float NEXT_SCALE = .72f;
    ValueAnimator lineAnim;

    /** the line now, big; the next one dim. On a change the next line rises and grows into place while the old one
     *  lifts away, then the two are set to their new words (same size, so nothing jumps) */
    void showLine(String[] tx, int i, boolean instant) {
        final String c = lineTx(tx, i), n = i + 1 < tx.length ? lineTx(tx, i + 1) : "";
        if (lineAnim != null) { lineAnim.removeAllListeners(); lineAnim.cancel(); lineAnim = null; }
        if (instant || cur.getText().length() == 0) { setLines(c, n); return; }
        final float rise = nxt.getTop() - cur.getTop();
        lineAnim = ValueAnimator.ofFloat(0f, 1f);
        lineAnim.setDuration(420);
        lineAnim.setInterpolator(EASE);
        lineAnim.addUpdateListener(v -> {
            float f = (float) v.getAnimatedValue();
            cur.setTranslationY(-px(26) * f);
            cur.setAlpha(1f - f);
            nxt.setTranslationY(-rise * f);
            float s = NEXT_SCALE + (1f - NEXT_SCALE) * f;
            nxt.setScaleX(s); nxt.setScaleY(s);
            nxt.setAlpha(.34f + .66f * f);
        });
        lineAnim.addListener(new AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(Animator a) { setLines(c, n); }
        });
        lineAnim.start();
    }

    void setLines(String c, String n) {
        cur.setText(c); nxt.setText(n);
        boolean dots = DOTS.equals(c);
        cur.setTranslationY(0); cur.setAlpha(dots ? .55f : 1f);
        nxt.setPivotX(0); nxt.setPivotY(0);
        nxt.setTranslationY(0); nxt.setScaleX(NEXT_SCALE); nxt.setScaleY(NEXT_SCALE); nxt.setAlpha(.34f);
        if (lyrBox.getVisibility() == View.VISIBLE) {
            nxt.setVisibility(n.isEmpty() ? View.INVISIBLE : View.VISIBLE);
        }
    }

    void paintPlay() {
        pp.setImageResource(shownPlay ? R.drawable.lk_pause : R.drawable.lk_play);
        ((View) pp.getParent()).setContentDescription(shownPlay ? Words.t(this, "Pause") : Words.t(this, "Play"));
    }

    void paintArt(Bitmap art, boolean now) {
        Bitmap c = art == null ? null : trimBands(art);
        cover.setImageBitmap(c);
        bigCover.setImageBitmap(c);
        bigCover.setAlpha(c == null ? 0f : 1f);
        bg.setImageBitmap(c == null ? null : Build.VERSION.SDK_INT >= 31 ? c : soft(c));
        bg.animate().cancel();
        if (now) bg.setAlpha(c == null ? 0f : .62f);
        else bg.animate().alpha(c == null ? 0f : .62f).setDuration(900).start();
    }

    /** a video's picture (4:3 with black bands above and below a 16:9 frame): just the frame */
    static Bitmap trimBands(Bitmap b) {
        try {
            int w = b.getWidth(), h = b.getHeight();
            if (Math.abs(w / (float) h - 4f / 3f) < .02f) {
                int y = Math.round(h * .125f);
                return Bitmap.createBitmap(b, 0, y, w, h - 2 * y);
            }
        } catch (Exception ignored) { }
        return b;
    }

    /** before Android 12 there is no blur for views: a tiny copy, drawn large and smooth, looks the same */
    static Bitmap soft(Bitmap b) {
        try { return Bitmap.createScaledBitmap(b, 12, 12, true); } catch (Exception e) { return b; }
    }

    // ---------- the looks page ----------

    /** the page in a WebView over the keyguard; false when there is no WebView on this phone */
    boolean buildWeb() {
        try {
            root = new FrameLayout(this);
            root.setBackgroundColor(Color.BLACK);
            WebView w = new WebView(this);
            w.setBackgroundColor(Color.BLACK);
            WebSettings s = w.getSettings();
            s.setJavaScriptEnabled(true);
            s.setUseWideViewPort(true);          // the page is 361 across, like the board; Android fits it to the screen
            s.setLoadWithOverviewMode(true);
            s.setSupportZoom(false); s.setBuiltInZoomControls(false); s.setDisplayZoomControls(false);
            s.setTextZoom(100);
            s.setAllowFileAccess(false); s.setAllowContentAccess(false);
            s.setDomStorageEnabled(false);
            s.setMediaPlaybackRequiresUserGesture(true);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            w.setVerticalScrollBarEnabled(false); w.setHorizontalScrollBarEnabled(false);
            w.setOverScrollMode(View.OVER_SCROLL_NEVER);
            w.setHapticFeedbackEnabled(true);
            w.addJavascriptInterface(new Bridge(), "GTLock");
            w.setWebViewClient(new WebViewClient() {
                // only the page's own three files and its fonts, from the app; nothing else loads
                @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                    Uri u = r.getUrl();
                    String p = u.getPath();
                    if (!MainActivity.HOST.equals(u.getHost()) || p == null || p.contains("..")
                        || !(p.equals("/lockscreen.html") || p.equals("/lockscreen.css") || p.equals("/lockscreen.js") || p.startsWith("/vendor/fonts/")))
                        return deny();
                    try {
                        String mime = p.endsWith(".html") ? "text/html" : p.endsWith(".css") ? "text/css" : p.endsWith(".js") ? "application/javascript" : p.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
                        return new WebResourceResponse(mime, p.endsWith(".woff2") ? null : "utf-8", getAssets().open("www" + p));
                    } catch (Exception e) { return deny(); }
                }
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
                @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { h.post(() -> fallBack()); return true; }
            });
            root.addView(w, new FrameLayout.LayoutParams(-1, -1));
            root.setOnApplyWindowInsetsListener((v, ins) -> {
                int top, bot;
                if (Build.VERSION.SDK_INT >= 30) {
                    android.graphics.Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    top = i.top; bot = i.bottom;
                } else { top = ins.getSystemWindowInsetTop(); bot = ins.getSystemWindowInsetBottom(); }
                float k = getResources().getDisplayMetrics().widthPixels / 361f;
                insT = top / k; insB = bot / k;
                js("LK.poke()");
                return ins;
            });
            setContentView(root);
            web = w; webMode = true; mover = w;
            w.loadUrl("https://" + MainActivity.HOST + "/lockscreen.html");
            // the page did not start: the views instead
            h.postDelayed(() -> { if (webMode && !pageReady) fallBack(); }, 4000);
            return true;
        } catch (Throwable t) {
            web = null; webMode = false;
            return false;
        }
    }

    static WebResourceResponse deny() {
        return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null, new ByteArrayInputStream(new byte[0]));
    }

    void fallBack() {
        if (!webMode || isFinishing() || isDestroyed()) return;
        webMode = false; pageReady = false; hold = false;
        WebView w = web; web = null;
        if (w != null) { try { w.destroy(); } catch (Exception ignored) { } }
        build(); mover = col;
        refresh(true);
    }

    void js(String s) {
        WebView w = web;
        if (w != null && pageReady) w.evaluateJavascript("window.LK&&" + s, null);
    }

    /** something the page shows changed: it asks for the new state at once instead of at its next look */
    void webRefresh(boolean now) {
        String t = PlaybackService.title == null ? "" : PlaybackService.title;
        String sig = t + "\u0001" + PlaybackService.artist + "\u0001" + PlaybackService.playing + "\u0001" + System.identityHashCode(PlaybackService.art)
            + "\u0001" + lyKey(t) + "\u0001" + Widgets.liked + "\u0001" + cutKey();
        if (now || !sig.equals(lastSig)) { lastSig = sig; js("LK.poke()"); }
    }

    static boolean sameSong(String t) {
        String wt = Widgets.t;
        return wt == null || wt.isEmpty() || t == null || t.isEmpty() || wt.equals(t);
    }
    static boolean lyHave(String t) {
        long[] ms = Widgets.lyMs; String[] tx = Widgets.lyTx;
        return Widgets.lyricsHere() && ms.length > 0 && ms.length == tx.length && sameSong(t);
    }
    static String lyKey(String t) {
        return lyHave(t) ? "y" + Widgets.lyId + "#" + Widgets.lyMs.length + "#" + System.identityHashCode(Widgets.lyMs) : "n";
    }
    static String cutKey() {
        Bitmap a = PlaybackService.art;
        return System.identityHashCode(a) + ":" + (DepthCut.has(a) ? 1 : 0);
    }

    // the cover for the page, once per picture
    int artK; String artS;
    synchronized String artData() {
        Bitmap a = PlaybackService.art;
        if (a == null) return "";
        int k = System.identityHashCode(a);
        if (k == artK && artS != null) return artS;
        try {
            Bitmap b = trimBands(a);
            float f = Math.min(1f, 640f / Math.max(b.getWidth(), b.getHeight()));
            if (f < 1f) b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * f)), Math.max(1, Math.round(b.getHeight() * f)), true);
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 90, o);
            artS = "data:image/jpeg;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
            artK = k;
            return artS;
        } catch (Exception e) { return ""; }
    }

    /** what the page may ask and do. Everything it sends is checked: it is a page, so it is treated like one */
    final class Bridge {
        @JavascriptInterface public String state() {
            try {
                String t = PlaybackService.title == null ? "" : PlaybackService.title, a = PlaybackService.artist == null ? "" : PlaybackService.artist;
                boolean same = sameSong(t);
                SharedPreferencesBox p = new SharedPreferencesBox();
                return new JSONObject()
                    .put("t", t).put("a", a).put("p", PlaybackService.playing)
                    .put("pos", same ? Widgets.pos() : 0).put("dur", same ? Widgets.durMs : 0).put("r", Widgets.rate > 0 ? Widgets.rate : 1)
                    .put("lk", Widgets.liked)
                    .put("lyv", lyKey(t)).put("av", String.valueOf(System.identityHashCode(PlaybackService.art) * (PlaybackService.art == null ? 0 : 1))).put("cv", cutKey())
                    .put("look", p.look).put("mine", p.mine).put("opts", p.opts).put("pick", pick)
                    .put("h24", DateFormat.is24HourFormat(LockPlayerActivity.this))
                    .put("it", insT).put("ib", insB)
                    .toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public String lyrics() {
            try {
                String t = PlaybackService.title == null ? "" : PlaybackService.title;
                JSONArray out = new JSONArray();
                if (lyHave(t)) {
                    long[] ms = Widgets.lyMs; String[] tx = Widgets.lyTx;
                    for (int i = 0; i < ms.length && i < tx.length; i++) out.put(new JSONArray().put(ms[i]).put(tx[i] == null ? "" : tx[i]));
                }
                return out.toString();
            } catch (Exception e) { return "[]"; }
        }
        @JavascriptInterface public String art() { return artData(); }
        @JavascriptInterface public String cut() {
            return DepthCut.get(getApplicationContext(), PlaybackService.art, () -> h.post(() -> { if (!isFinishing()) refresh(false); }));
        }
        @JavascriptInterface public void act(String a) {
            if ("toggle".equals(a) || "next".equals(a) || "prev".equals(a)) h.post(() -> LockPlayerActivity.this.act(a));
        }
        @JavascriptInterface public void like() {
            if (!Widgets.liked) h.post(() -> Widgets.act(getApplicationContext(), "like"));
        }
        @JavascriptInterface public void seek(double ms) {
            if (!(ms >= 0) || ms > 24 * 3600e3) return;
            long at = (long) ms;
            MainActivity m = MainActivity.live;
            if (m == null) return;
            m.mediaJs("seek:" + at);
            Widgets.posMs = at; Widgets.posAt = SystemClock.elapsedRealtime();
        }
        @JavascriptInterface public void unlock(boolean thenApp) { h.post(() -> LockPlayerActivity.this.unlock(thenApp)); }
        @JavascriptInterface public void setLook(String k) {
            if (k == null || !LOOKS.contains(k)) return;
            LockPlayer.prefs(LockPlayerActivity.this).edit().putString("look", k).apply();
            if ("depth".equals(k)) DepthCut.prepare(getApplicationContext());
        }
        @JavascriptInterface public void setMine(String j) {
            if (j == null || j.length() > 400) return;
            try { new JSONObject(j); } catch (Exception e) { return; }
            LockPlayer.prefs(LockPlayerActivity.this).edit().putString("mine", j).apply();
        }
        // a ready-made look made yours (its words, buttons, name, date, progress), every look's in one small object
        @JavascriptInterface public void setOpts(String j) {
            if (j == null || j.length() > 2000) return;
            try { new JSONObject(j); } catch (Exception e) { return; }
            LockPlayer.prefs(LockPlayerActivity.this).edit().putString("opts", j).apply();
        }
        @JavascriptInterface public void hold(boolean on) { hold = on; }
        @JavascriptInterface public void haptic() { h.post(() -> { if (web != null) web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); }); }
        @JavascriptInterface public void tick() { h.post(() -> { if (web != null) web.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK); }); }
        @JavascriptInterface public void ready() {
            h.post(() -> { pageReady = true; js("LK.screen(" + awake() + ")"); refresh(true); });
        }
        @JavascriptInterface public void close() { h.post(() -> finishQuiet()); }
    }

    /** the look (Poster until one is chosen), Yours, and what was taken off the others, as saved */
    final class SharedPreferencesBox {
        final String look, mine, opts;
        SharedPreferencesBox() {
            android.content.SharedPreferences p = LockPlayer.prefs(LockPlayerActivity.this);
            String k = p.getString("look", "poster");
            look = LOOKS.contains(k) ? k : "poster";
            mine = p.getString("mine", "");
            opts = p.getString("opts", "");
        }
    }
}
