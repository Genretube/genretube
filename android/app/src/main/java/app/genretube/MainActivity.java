package app.genretube;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebBackForwardList;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * genretube on the phone, with no computer: the app's pages ship inside the APK, and every
 * YouTube lookup (streams, search, channels, comments, captions) is made from the phone itself
 * through the small HTTP bridge below. gt-native.js answers the pages' /api/ calls with it.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String BASE = "https://" + HOST + "/";
    static final Pattern YT = Pattern.compile("(?:youtube\\.com/(?:watch\\?(?:.*&)?v=|shorts/|live/|embed/)|youtu\\.be/)([\\w-]{11})");

    WebView wv;
    FrameLayout root;
    final TopTint tint = new TopTint();
    // the window's background: black, except the band behind the status bar, which can take the page's top colour
    final class TopTint extends android.graphics.drawable.Drawable {
        final android.graphics.Paint p = new android.graphics.Paint();
        int cur = Color.BLACK; android.animation.ValueAnimator an;
        void to(int c, boolean smooth) {
            if (an != null) an.cancel();
            if (!smooth || c == cur) { cur = c; invalidateSelf(); return; }
            an = android.animation.ValueAnimator.ofObject(new android.animation.ArgbEvaluator(), cur, c);
            an.setDuration(450);
            an.addUpdateListener(a -> { cur = (int) a.getAnimatedValue(); invalidateSelf(); });
            an.start();
        }
        @Override public void draw(android.graphics.Canvas cv) {
            cv.drawColor(Color.BLACK);
            int top = root != null ? root.getPaddingTop() : 0;
            if (top > 0 && cur != Color.BLACK) { p.setColor(cur); cv.drawRect(0, 0, getBounds().width(), top, p); }
        }
        @Override public void setAlpha(int a) { }
        @Override public void setColorFilter(android.graphics.ColorFilter f) { }
        @Override public int getOpacity() { return android.graphics.PixelFormat.OPAQUE; }
    }
    /** the running app, for the home-screen widgets' buttons (Widgets.Act) */
    static volatile MainActivity live;
    View custom;
    WebChromeClient.CustomViewCallback customCb;
    ValueCallback<Uri[]> fileCb;
    static final int REQ_FILE = 42;
    final ExecutorService pool = Executors.newFixedThreadPool(8);

    // Android 12+ always shows a system splash: ours is plain black and leaves the moment the app draws. The opening
    // animation itself is the website's, played by the page (app/intro.js) so it runs as smoothly as it does there.
    volatile boolean pageReady = false;
    volatile boolean updAsk = false;

    // Android 13+: notifications need the person's yes. Asked once, a few seconds after the first start with the update
    // notification on; saying no only stops the notification (the Update bar inside the app still shows).
    void askNotifyOnce() {
        if (android.os.Build.VERSION.SDK_INT < 33 || !UpdateJob.on(this)) return;
        android.content.SharedPreferences p = UpdateJob.prefs(this);
        if (p.getBoolean("asked", false)) return;
        wv.postDelayed(() -> askNotify(true), 6000);
    }
    void askNotify(boolean once) {
        if (android.os.Build.VERSION.SDK_INT < 33 || isFinishing()) return;
        if (checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        if (once) UpdateJob.prefs(this).edit().putBoolean("asked", true).apply();
        requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 77);
    }
    void holdSplash() {
        if (android.os.Build.VERSION.SDK_INT < 31) return;
        getSplashScreen().setOnExitAnimationListener(v -> v.remove());
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        live = this;
        initSession();
        root = new FrameLayout(this);
        root.setBackground(tint);
        // Chromium pauses a video the moment its page is hidden (screen off, app in the background). While a video plays,
        // or sits paused with its controls on the lock screen, the page is told it is still on screen, so the sound goes
        // on and the lock-screen buttons reach a page that can act on them. With nothing playing it hides as usual.
        // for testing on a phone on a cable: "adb shell setprop log.tag.genretube VERBOSE" lets the computer look inside the
        // page (what is slow, what is drawn). Off everywhere else, and off again when the phone restarts
        if (android.util.Log.isLoggable("genretube", android.util.Log.VERBOSE)) WebView.setWebContentsDebuggingEnabled(true);
        wv = new WebView(this) {
            @Override protected void onWindowVisibilityChanged(int v) {
                if (v != View.VISIBLE && (playing || PlaybackService.inst != null)) { super.onWindowVisibilityChanged(View.VISIBLE); return; }
                super.onWindowVisibilityChanged(v);
            }
        };
        wv.setBackgroundColor(Color.BLACK);
        root.addView(wv, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        holdSplash();
        // opened from the "new version" notification: the page shows the Update bar (gt-native.js asks updAsked())
        updAsk = getIntent() != null && getIntent().getBooleanExtra(UpdateJob.EXTRA, false);
        UpdateJob.schedule(this);
        askNotifyOnce();
        // Android 15 draws apps under the status and navigation bars: keep the pages clear of them (not in full screen)
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (custom != null || nativeFs) { v.setPadding(0, 0, 0, 0); return in; }
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(s.left, s.top, s.right, s.bottom);
            } else {
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            }
            // the padding already keeps the page clear of the bars: newer WebViews also passed them on to the page
            // (env(safe-area-inset-bottom)), so bottom bars sat one navigation bar too high, with the list showing below
            if (android.os.Build.VERSION.SDK_INT >= 30) return WindowInsets.CONSUMED;
            return in.consumeSystemWindowInsets();
        });

        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " genretube-android/1.0");
        // the pages were drawn at about 85% of YouTube's sizes; each page gets a slightly narrower layout width that
        // Android scales up to the screen, so text, buttons and touch targets all match YouTube (Settings > Appearance)
        uiScale = getSharedPreferences("gt_ui", MODE_PRIVATE).getFloat("scale", 1.06f);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true);
        // wipe stale WebView HTTP cache whenever the APK version changes
        try {
            int curV = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            android.content.SharedPreferences sp = getSharedPreferences("gt_meta", MODE_PRIVATE);
            if (sp.getInt("vc", -1) != curV) {
                wv.clearCache(true);
                sp.edit().putInt("vc", curV).apply();
            }
        } catch (Exception ignored) { }
        android.content.SharedPreferences acct = getSharedPreferences("gt_acct", MODE_PRIVATE);
        acctUser = acct.getString("u", "0"); acctPage = acct.getString("p", "");
        wv.addJavascriptInterface(new Bridge(), "GTNative");

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                super.onPageStarted(v, url, icon);
                tint.to(Color.BLACK, false);   // a new page starts with a plain black status bar until it asks for a colour
                laptopVolume(-1);
                // leaving the watch page: nothing plays any more, so the screen may sleep again
                if (url == null || !url.contains("watch.html")) { getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); sessionState(false, false); PlaybackService.playing = false; PlaybackService.stop(MainActivity.this); }
                Widgets.stopped(MainActivity.this);   // the Music page (re)loads or is left: its song stopped
            }

            // Android ended the page's own process (another app needed the memory, an ad in a game often does): without this the
            // whole app went with it. The page starts again where it was, with the song paused where it stopped.
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { pageGone(v); return true; }

            @Override
            public void onPageFinished(WebView v, String url) {
                pageReady = true;
                if (wAct != null && url != null && url.contains("/music.html")) { v.evaluateJavascript(widgetJs(wAct), null); wAct = null; }
                // a page opened while in picture-in-picture shows only its video, like the one before it
                if (android.os.Build.VERSION.SDK_INT >= 26 && isInPictureInPictureMode())
                    v.evaluateJavascript("window.GT_PIPMODE&&GT_PIPMODE(true)", null);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String host = u.getHost() == null ? "" : u.getHost();
                // every YouTube media file goes through media(): YouTube throttles the open-ended download a <video> asks for
                // (about 135 KB/s, slower than the picture plays), but bounded pieces come at full speed (4 MB/s and more)
                // a live stream's playlists and pieces are small whole files: straight through, no splitting into ranges
                if (host.endsWith(".googlevideo.com") && "GET".equals(req.getMethod()) && (host.startsWith("manifest.") || u.getPath() != null && u.getPath().contains("/source/yt_live_broadcast/"))) {
                    try { return plain(u.toString()); }
                    catch (Exception e) { return json(502, "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}"); }
                }
                if (host.endsWith(".googlevideo.com") && "GET".equals(req.getMethod())) {
                    // on failure answer with an error the player can react to; returning null would let the WebView
                    // fetch the file itself, on the throttled path (about 135 KB/s)
                    try { return media(u.toString(), req.getRequestHeaders()); }
                    catch (Exception e) { return json(502, "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}"); }
                }
                if (!HOST.equals(host)) return null;
                String path = u.getPath() == null ? "/" : u.getPath();
                try {
                    if (path.equals("/api/media")) return media(u.getQueryParameter("u"), req.getRequestHeaders());
                    if (path.equals("/api/stream")) return stream(u.getQueryParameter("u"), req.getRequestHeaders());
                    if (path.startsWith("/__http/")) return relay(path.substring(8));
                    if (path.startsWith("/dl/")) return DlService.serve(MainActivity.this, path, req.getRequestHeaders());
                    if (path.startsWith("/api/")) return json(404, "{\"error\":\"not available in the phone app\"}");
                    return asset(path);
                } catch (Exception e) {
                    return json(502, "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}");
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                Matcher m = YT.matcher(u.toString());
                if (m.find()) { view.loadUrl(BASE + "watch.html?v=" + m.group(1)); return true; }
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public android.graphics.Bitmap getDefaultVideoPoster() {
                // no grey "play" square over a video that has no picture yet
                return android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888);
            }

            @Override
            public void onShowCustomView(View v, CustomViewCallback cb) {
                if (custom != null) { cb.onCustomViewHidden(); return; }
                custom = v; customCb = cb;
                root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                wv.setVisibility(View.GONE);
                root.setPadding(0, 0, 0, 0);
                immersive(true);
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            }

            @Override
            public void onHideCustomView() {
                if (custom == null) return;
                root.removeView(custom);
                custom = null;
                wv.setVisibility(View.VISIBLE);
                immersive(false);
                root.requestApplyInsets();
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                if (customCb != null) customCb.onCustomViewHidden();
                customCb = null;
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                android.util.Log.d("gt", m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try {
                    startActivityForResult(params.createIntent(), REQ_FILE);
                    return true;
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
            }
        });

        // read the big data files while the page starts
        for (String f : new String[]{"/catalog-data.json", "/gt-data.json", "/channel-meta.js", "/base-data.js", "/more-data.js", "/gt-verdicts.json"})
            pool.execute(() -> { try { file(f); } catch (IOException ignored) { } });
        // a widget opened the app: go straight to Music (a saved page would be the wrong one)
        String again = backTo; backTo = null;
        if (again != null) wv.loadUrl(again);
        else if (b != null && widgetIntent(getIntent()) == null) wv.restoreState(b);
        else wv.loadUrl(startUrl(getIntent()));
        Widgets.appChanged(this);
    }

    static String backTo;
    static long goneAt;
    void pageGone(WebView v) {
        if (v != wv) return;
        long now = android.os.SystemClock.elapsedRealtime();
        boolean twice = goneAt > 0 && now - goneAt < 20_000;   // twice in a row: something else is wrong, don't go round in circles
        goneAt = now;
        String u = null;
        try { u = v.getUrl(); } catch (Exception e) { /* no longer known */ }
        playing = false; hasVideo = false; PlaybackService.playing = false; laptopVolume(-1);
        PlaybackService.stop(this);
        try { root.removeView(v); v.destroy(); } catch (Exception e) { /* gone */ }
        if (isFinishing() || isDestroyed()) return;
        if (twice) { finish(); return; }
        backTo = u != null && u.startsWith(BASE) ? u : BASE + "tabs.html#home.html";
        recreate();
    }

    String startUrl(Intent it) {
        String wa = widgetIntent(it);
        if (wa != null) { wAct = wa; return BASE + "music.html"; }
        String vid = sharedVideo(it);
        return vid != null ? BASE + "watch.html?v=" + vid : BASE + "tabs.html#home.html?intro=1";
    }

    String sharedVideo(Intent it) {
        if (it == null) return null;
        String t = Intent.ACTION_SEND.equals(it.getAction()) ? it.getStringExtra(Intent.EXTRA_TEXT) : it.getDataString();
        if (t == null) return null;
        if (t.startsWith("vnd.youtube:")) { Matcher v = Pattern.compile("^vnd\\.youtube:(?://)?([\\w-]{11})").matcher(t); if (v.find()) return v.group(1); }
        Matcher m = YT.matcher(t);
        return m.find() ? m.group(1) : null;
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        if (it != null && it.getBooleanExtra(UpdateJob.EXTRA, false)) { wv.evaluateJavascript("window.GT_UPDATE&&GT_UPDATE.check(true)", null); return; }
        String wa = widgetIntent(it);
        if (wa != null) { widgetAct(wa); return; }
        String vid = sharedVideo(it);
        if (vid != null) wv.loadUrl(BASE + "watch.html?v=" + vid);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        wv.saveState(out);
    }

    // ---------- full screen of the app's own player: landscape, no system bars ----------
    volatile boolean nativeFs;
    boolean portraitHold;          // just left full screen: stay upright until the phone is upright too
    long uprightSince;
    android.view.OrientationEventListener orient;

    boolean autoRotate() {
        try { return android.provider.Settings.System.getInt(getContentResolver(), android.provider.Settings.System.ACCELEROMETER_ROTATION) == 1; }
        catch (Exception e) { return false; }
    }

    void setNativeFs(boolean on) {
        if (on == nativeFs) return;
        nativeFs = on;
        // in the picture-in-picture window: remember it, but don't turn the screen (that can end picture-in-picture)
        if (android.os.Build.VERSION.SDK_INT >= 26 && isInPictureInPictureMode()) return;
        immersive(on);
        if (on) { portraitHold = false; setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE); }
        else { portraitHold = true; setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT); }
        root.requestApplyInsets();
        watchOrientation();
        if (!on && !orient.canDetectOrientation()) { portraitHold = false; setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED); }
    }

    // held upright in full screen (auto-rotate on): leave full screen, as YouTube does;
    // after leaving, the screen stays upright until the phone is, so it does not flip straight back
    void watchOrientation() {
        if (orient == null) {
            orient = new android.view.OrientationEventListener(this) {
                @Override
                public void onOrientationChanged(int deg) {
                    if (deg == ORIENTATION_UNKNOWN) return;
                    // only while the app is on screen: after Home the phone is held upright, and leaving full screen then
                    // (forcing portrait) knocked the video out of picture-in-picture, which paused it
                    if (!resumed || (android.os.Build.VERSION.SDK_INT >= 26 && isInPictureInPictureMode())) { uprightSince = 0; return; }
                    boolean upright = deg <= 25 || deg >= 335;
                    long now = android.os.SystemClock.uptimeMillis();
                    if (!upright) { uprightSince = 0; return; }
                    if (uprightSince == 0) uprightSince = now;
                    if (portraitHold && !nativeFs) {
                        portraitHold = false;
                        runOnUiThread(() -> { setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED); watchOrientation(); });
                    } else if (nativeFs && autoRotate() && now - uprightSince > 700) {
                        uprightSince = 0;
                        runOnUiThread(() -> wv.evaluateJavascript("typeof setFS==='function'&&setFS(false)", null));
                    }
                }
            };
        }
        if (nativeFs || portraitHold) { if (orient.canDetectOrientation()) orient.enable(); }
        else orient.disable();
    }

    // ---------- home-screen widgets (Widgets.java): their buttons and taps ----------
    /** what a widget asked for, waiting for music.html to finish loading */
    volatile String wAct;

    /** the widget's action in an Intent that opened us; not when Android re-sends an old Intent from Recents */
    static String widgetIntent(Intent it) {
        if (it == null || (it.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        String a = it.getStringExtra(Widgets.EXTRA);
        if (a == null || !java.util.Arrays.asList(Widgets.ACTS).contains(a)) return null;
        it.removeExtra(Widgets.EXTRA);
        return a;
    }

    /** play, pause, next, previous or open Now Playing on the Music page; loads Music first if another page shows */
    void widgetAct(String a) {
        runOnUiThread(() -> {
            if (wv == null) return;
            String u = wv.getUrl();
            if (u != null && u.contains("/music.html")) wv.evaluateJavascript(widgetJs(a), null);
            else { wAct = "toggle".equals(a) ? "play" : a; wv.loadUrl(BASE + "music.html"); }
        });
    }

    /** a widget was just added: the Music page sends what's playing and its words again (GitHub #46, item 57) */
    void widgetResend() {
        runOnUiThread(() -> {
            if (wv == null) return;
            String u = wv.getUrl();
            if (u != null && (u.contains("/music.html") || u.contains("/watch.html"))) wv.evaluateJavascript("(function f(w){try{if(w.gtWidgetResend){w.gtWidgetResend();return 1}var l=w.document.querySelectorAll('iframe');for(var i=0;i<l.length;i++)if(l[i].contentWindow&&f(l[i].contentWindow))return 1}catch(e){}return 0})(window)", null);
        });
    }

    /** waits (up to 6 s) for the Music page to be ready, then does it. "open" opens the full Now Playing screen. */
    static String widgetJs(String a) {
        return "(function(a){var n=0;(function f(){var W=window;if(!W.GT_MUSIC){try{var b=document.getElementById('bf');if(b&&b.contentWindow&&b.contentWindow.GT_MUSIC)W=b.contentWindow}catch(e){}}var M=W.GT_MUSIC,B=W.document&&W.document.body;if(!M||!B){if(++n<40)setTimeout(f,150);return}"
            + "try{if(a==='open'){if(!B.classList.contains('npo')){M.act('open');setTimeout(function(){if(!B.classList.contains('npo')){var e=W.document.querySelector('[data-a=\"open\"]');e&&e.click()}},60)}}"
            + "else if(W===window&&window.GT_PIPACT)GT_PIPACT(a);else M.act(a)}catch(e){}})()})(" + JSONObject.quote(a) + ")";
    }

    // ---------- buttons in the picture-in-picture window: back 10 s, play or pause, forward 10 s ----------
    static final String PIP_ACT = "app.genretube.PIP";
    // a signature permission only this app holds: before Android 13 a receiver registered in code is exported,
    // so without it any installed app could broadcast to these receivers
    static final String INTERNAL_PERM = "app.genretube.permission.INTERNAL";
    boolean pipRecv;

    final java.util.List<android.content.BroadcastReceiver> receivers = new java.util.ArrayList<>();
    void registerPrivate(android.content.BroadcastReceiver r, android.content.IntentFilter f) {
        receivers.add(r);
        if (android.os.Build.VERSION.SDK_INT >= 33) registerReceiver(r, f, INTERNAL_PERM, null, android.content.Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(r, f, INTERNAL_PERM, null);
    }

    java.util.List<android.app.RemoteAction> pipActions() {
        ensurePipRecv();
        java.util.List<android.app.RemoteAction> l = new java.util.ArrayList<>();
        l.add(pipAction("back", android.R.drawable.ic_media_rew, Words.t(this, "Back 10 seconds"), 1));
        l.add(pipAction("toggle", playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? Words.t(this, "Pause") : Words.t(this, "Play"), 2));
        l.add(pipAction("fwd", android.R.drawable.ic_media_ff, Words.t(this, "Forward 10 seconds"), 3));
        return l;
    }

    // the buttons of the picture-in-picture window and of the playing-now notification (lock screen too)
    void ensurePipRecv() {
        if (!pipRecv) {
            android.content.BroadcastReceiver r = new android.content.BroadcastReceiver() {
                @Override
                public void onReceive(android.content.Context c, Intent i) {
                    String a = i.getStringExtra("a");
                    // only the three buttons this app made; never paste an extra into JavaScript unchecked
                    if (!"back".equals(a) && !"toggle".equals(a) && !"fwd".equals(a) && !"next".equals(a) && !"prev".equals(a)) return;
                    wv.evaluateJavascript("window.GT_PIPACT&&GT_PIPACT(" + JSONObject.quote(a) + ")", null);
                    if ("toggle".equals(a)) { playing = !playing; if (android.os.Build.VERSION.SDK_INT >= 26) updatePip(); PlaybackService.playing = playing; PlaybackService.update(MainActivity.this); }
                }
            };
            registerPrivate(r, new android.content.IntentFilter(PIP_ACT));
            pipRecv = true;
        }
    }

    android.app.RemoteAction pipAction(String a, int icon, String title, int code) {
        Intent i = new Intent(PIP_ACT).setPackage(getPackageName()).putExtra("a", a);
        android.app.PendingIntent pi = android.app.PendingIntent.getBroadcast(this, code, i,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE);
        return new android.app.RemoteAction(android.graphics.drawable.Icon.createWithResource(this, icon), title, title, pi);
    }

    void immersive(boolean on) {
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = on ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;
            getWindow().setAttributes(lp);
        }
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            if (on) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            } else c.show(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(on ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
        }
    }

    // ---------- picture in picture: the page reports what plays; leaving the app shrinks the video into a window ----------
    volatile boolean playing, hasVideo, autoPip = true;

    // ---------- earbuds, headsets, cars, watches: a system media session that drives the page ----------
    // A WebView's own navigator.mediaSession never reaches Android, so their buttons went to whichever app played last.
    android.media.session.MediaSession msess;
    void mediaJs(String a) { runOnUiThread(() -> { if (wv != null) wv.evaluateJavascript("window.GT_PIPACT&&GT_PIPACT(" + JSONObject.quote(a) + ")", null); }); }
    @SuppressWarnings("deprecation")
    void initSession() {
        try {
            msess = new android.media.session.MediaSession(this, "genretube");
            msess.setFlags(android.media.session.MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | android.media.session.MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
            msess.setCallback(new android.media.session.MediaSession.Callback() {
                @Override public void onPlay() { mediaJs("play"); }
                @Override public void onPause() { mediaJs("pause"); }
                @Override public void onStop() { mediaJs("pause"); }
                @Override public void onSkipToNext() { mediaJs("next"); }
                @Override public void onSkipToPrevious() { mediaJs("prev"); }
                @Override public void onFastForward() { mediaJs("fwd"); }
                @Override public void onRewind() { mediaJs("back"); }
                @Override public void onSeekTo(long pos) { mediaJs("seek:" + Math.max(0, pos)); }
            });
            PlaybackService.token = msess.getSessionToken();
        } catch (Exception e) { msess = null; }
        ensurePipRecv();
    }

    // While the phone works the paired laptop (gt-sync.js), its volume keys turn the laptop up and down, on the lock screen
    // too. v: how loud the laptop is, 0 to 100; -1: the keys are the phone's own again. In twenty steps, as Android has them.
    android.media.VolumeProvider laptopVol;
    void laptopVolume(int v) {
        final android.media.session.MediaSession m = msess;
        final boolean on = v >= 0 && m != null;
        if (PlaybackService.far != on) { PlaybackService.far = on; if (PlaybackService.inst != null) PlaybackService.update(this); }
        try {
            if (!on) {
                if (laptopVol == null) return;
                laptopVol = null;
                setMediaController(null);
                if (m != null) m.setPlaybackToLocal(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_MUSIC).build());
                return;
            }
            final int step = Math.min(20, Math.round(v / 5f));
            if (laptopVol != null) { if (laptopVol.getCurrentVolume() != step) laptopVol.setCurrentVolume(step); return; }
            laptopVol = new android.media.VolumeProvider(android.media.VolumeProvider.VOLUME_CONTROL_ABSOLUTE, 20, step) {
                @Override public void onSetVolumeTo(int s) { to(s); }
                @Override public void onAdjustVolume(int d) { if (d != 0) to(getCurrentVolume() + d); }
                void to(int s) {
                    final int n = Math.max(0, Math.min(20, s));
                    setCurrentVolume(n);
                    // the page that talks to the laptop is this one, or one of the frames in it
                    runOnUiThread(() -> { if (wv != null) wv.evaluateJavascript("(function f(w){try{if(w.GT_FARVOL){w.GT_FARVOL(" + (n * 5) + ");return true}for(var i=0;i<w.frames.length;i++)if(f(w.frames[i]))return true}catch(e){}return false})(window)", null); });
                }
            };
            m.setPlaybackToRemote(laptopVol);
            setMediaController(new android.media.session.MediaController(this, m.getSessionToken()));
        } catch (Exception e) { laptopVol = null; }
    }

    // what is playing, for the lock screen and the notification: title, channel and the video's picture
    String npThumb = "";
    volatile android.media.MediaMetadata.Builder npMb;
    volatile long npDur = 0, npPos = 0, npAt = 0;
    volatile float npSpeed = 1f;
    /** the line being sung, shown in place of the artist while the phone is unlocked (Widgets.island); null = the artist */
    volatile String islandTx = null;
    void islandLine(String line) {
        if (line == null ? islandTx == null : line.equals(islandTx)) return;
        islandTx = line;
        pushMeta(npMb);
    }
    void pushMeta(final android.media.MediaMetadata.Builder mb) {
        final android.media.session.MediaSession m = msess;
        if (m == null || mb == null) return;
        runOnUiThread(() -> {
            try {
                android.media.MediaMetadata md = mb.build();
                String ly = islandTx;
                if (ly != null) md = new android.media.MediaMetadata.Builder(md).putString(android.media.MediaMetadata.METADATA_KEY_ARTIST, ly)
                    .putString(android.media.MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE, ly).build();
                m.setMetadata(md);
            } catch (Exception e) { /* released */ }
        });
    }
    // covers by address: the next song's is fetched while this one plays (artAhead from the page), so a skip on the lock
    // screen or the notification shows its cover at once
    static final android.util.LruCache<String, android.graphics.Bitmap> ARTS = new android.util.LruCache<>(5);
    static boolean artOk(String u) { return u != null && (u.startsWith("https://i.ytimg.com/") || u.startsWith("https://lh3.googleusercontent.com/") || u.startsWith("https://yt3.googleusercontent.com/")); }
    static android.graphics.Bitmap artGet(String u) {
        android.graphics.Bitmap bm = ARTS.get(u);
        if (bm != null) return bm;
        try {
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(8000);
            bm = android.graphics.BitmapFactory.decodeStream(c.getInputStream());
            c.disconnect();
        } catch (Exception e) { return null; }
        if (bm != null) ARTS.put(u, bm);
        return bm;
    }
    void nowPlaying(String t, String ch, String thumb) {
        islandTx = null;
        PlaybackService.title = t == null ? "" : t; PlaybackService.artist = ch == null ? "" : ch;
        final android.media.MediaMetadata.Builder mb = new android.media.MediaMetadata.Builder()
            .putString(android.media.MediaMetadata.METADATA_KEY_TITLE, PlaybackService.title)
            .putString(android.media.MediaMetadata.METADATA_KEY_ARTIST, PlaybackService.artist);
        final boolean ok = artOk(thumb);
        final android.graphics.Bitmap have = ok ? ARTS.get(thumb) : null;
        // a cover already here (fetched ahead, or the last song's, from the same album) goes in with the title
        if (have != null) { npThumb = thumb; PlaybackService.art = have; mb.putBitmap(android.media.MediaMetadata.METADATA_KEY_ALBUM_ART, have); }
        npMb = mb; npDur = 0; npPos = 0; npAt = android.os.SystemClock.elapsedRealtime();
        pushMeta(mb); runOnUiThread(() -> PlaybackService.update(this));
        LockPlayerActivity.poke();
        if (!ok || have != null) return;
        npThumb = thumb; PlaybackService.art = null;
        DL.execute(() -> {
            android.graphics.Bitmap bm = artGet(thumb);
            if (bm == null || !thumb.equals(npThumb)) return;   // no picture: title and channel still show
            PlaybackService.art = bm;
            mb.putBitmap(android.media.MediaMetadata.METADATA_KEY_ALBUM_ART, bm);
            if (npDur > 0) mb.putLong(android.media.MediaMetadata.METADATA_KEY_DURATION, npDur);
            pushMeta(mb); runOnUiThread(() -> PlaybackService.update(this));
            LockPlayerActivity.poke();
        });
    }
    void sessionState(boolean isPlaying, boolean active) {
        final android.media.session.MediaSession m = msess;
        if (m == null) return;
        runOnUiThread(() -> {
            try {
                long acts = android.media.session.PlaybackState.ACTION_PLAY | android.media.session.PlaybackState.ACTION_PAUSE
                    | android.media.session.PlaybackState.ACTION_PLAY_PAUSE | android.media.session.PlaybackState.ACTION_STOP
                    | android.media.session.PlaybackState.ACTION_SKIP_TO_NEXT | android.media.session.PlaybackState.ACTION_SKIP_TO_PREVIOUS | android.media.session.PlaybackState.ACTION_FAST_FORWARD
                    | android.media.session.PlaybackState.ACTION_REWIND | android.media.session.PlaybackState.ACTION_SEEK_TO;
                long pos = npAt > 0 ? npPos : android.media.session.PlaybackState.PLAYBACK_POSITION_UNKNOWN;
                m.setPlaybackState(new android.media.session.PlaybackState.Builder().setActions(acts)
                    .setState(isPlaying ? android.media.session.PlaybackState.STATE_PLAYING : android.media.session.PlaybackState.STATE_PAUSED,
                        pos, isPlaying ? npSpeed : 0f, npAt > 0 ? npAt : android.os.SystemClock.elapsedRealtime()).build());
                if (m.isActive() != active) m.setActive(active);
            } catch (Exception e) { /* released */ }
        });
    }
    volatile int vw = 16, vh = 9;
    boolean pipExit, resumed, stopped;
    volatile float brightSet = -1f;   // the brightness chosen with the slide in full screen; -1: the phone's own

    android.app.PictureInPictureParams pipParams() {
        android.app.PictureInPictureParams.Builder b = new android.app.PictureInPictureParams.Builder();
        int w = Math.max(1, vw), h = Math.max(1, vh);
        if (w * 100 > h * 239) h = w * 100 / 239;          // Android allows 1:2.39 to 2.39:1
        if (h * 100 > w * 239) w = h * 100 / 239;
        b.setAspectRatio(new android.util.Rational(w, h));
        if (hasVideo) b.setActions(pipActions());
        if (android.os.Build.VERSION.SDK_INT >= 31) {
            b.setAutoEnterEnabled(wantPip());
            b.setSeamlessResizeEnabled(true);
        }
        return b.build();
    }

    final android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
    final Runnable noVideo = () -> {
        if (android.os.Build.VERSION.SDK_INT >= 26 && isInPictureInPictureMode() && !hasVideo) moveTaskToBack(true);
    };

    boolean wantPip() { return playing && hasVideo && autoPip; }

    void updatePip() {
        if (android.os.Build.VERSION.SDK_INT >= 26) try { setPictureInPictureParams(pipParams()); } catch (Exception ignored) { }
    }

    void enterPip() {
        if (android.os.Build.VERSION.SDK_INT >= 26 && hasVideo) try { enterPictureInPictureMode(pipParams()); } catch (Exception ignored) { }
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        // Android 12+ should already have switched to the window on its own (auto-enter); some phone makers skip that, so ask directly
        if (android.os.Build.VERSION.SDK_INT >= 26 && wantPip() && !isInPictureInPictureMode()) enterPip();
    }

    @Override
    public void onPictureInPictureModeChanged(boolean inPip, android.content.res.Configuration cfg) {
        super.onPictureInPictureModeChanged(inPip, cfg);
        if (inPip) { root.setPadding(0, 0, 0, 0); if (orient != null) orient.disable(); }
        else { root.requestApplyInsets(); immersive(nativeFs); setRequestedOrientation(nativeFs ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED); watchOrientation(); }
        pipExit = !inPip;
        wv.evaluateJavascript("window.GT_PIPMODE&&GT_PIPMODE(" + inPip + ")", null);
        // some phones say "stopped" before "the window closed", some after: whichever comes last stops the video
        if (!inPip && stopped) pipClosed();
    }

    // the picture-in-picture window was closed (not expanded back into the app): the video stops with it
    void pipClosed() {
        pipExit = false;
        wv.evaluateJavascript("window.GT_PIPCLOSED?GT_PIPCLOSED():document.querySelectorAll('video,audio').forEach(m=>m.pause())", null);
    }

    @Override
    protected void onStart() { super.onStart(); stopped = false; }

    @Override
    protected void onResume() { super.onResume(); resumed = true; pipExit = false; uprightSince = 0; }

    @Override
    protected void onPause() { super.onPause(); resumed = false; }

    @Override
    protected void onDestroy() {
        if (live == this) live = null;
        Widgets.stopped(this);
        Widgets.appChanged(this);
        for (android.content.BroadcastReceiver r : receivers) { try { unregisterReceiver(r); } catch (Exception e) { /* already gone */ } }
        receivers.clear();
        if (orient != null) orient.disable();
        PlaybackService.stop(this);
        if (msess != null) { try { msess.release(); } catch (Exception e) { /* gone */ } msess = null; }
        super.onDestroy();
    }

    @Override
    protected void onStop() {
        super.onStop();
        stopped = true;
        if (pipExit) pipClosed();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_ADDACC) {   // another Google account next to the first: the pages ask which one to use
            if (res == RESULT_OK) wv.evaluateJavascript("window.GTSignIn&&GTSignIn.all(true,true)", null);
            return;
        }
        if (req == REQ_SIGNIN) {
            if (res == RESULT_OK) account("0", "");   // a fresh sign-in starts as its own first account
            // signed in: every answer kept from before (fetched signed out) is dropped, then the pages hear it
            final boolean ok = SignInActivity.signedIn();
            // every page and frame open hears it (GTSignIn in gt-native.js), signed in or not (Back tapped too early),
            // and each updates its own sign-in row in place; what follows is only for a page without GTSignIn
            final String js = "if(window.GTSignIn)GTSignIn.all(" + ok + ");else " + (ok
                // with the mini player on, the page you signed in from (Settings) lives in a frame behind the video: only that
                // frame starts over, so the video keeps playing small instead of reloading full size
                ? "(()=>{try{Object.keys(sessionStorage).filter(k=>k.startsWith('gtn:')).forEach(k=>sessionStorage.removeItem(k))}catch(e){}"
                  + "const fr=[...document.querySelectorAll('iframe')].map(f=>{try{return f.contentWindow}catch(e){return null}}).filter(w=>{try{return w&&w.location.origin===location.origin}catch(e){return false}});"
                  + "const w=fr.find(x=>x.GT_SIGNIN)||(window.GT_SIGNIN?window:null);"
                  + "if(w)w.GT_SIGNIN(true);else if(fr.length)fr.forEach(x=>x.location.reload());else location.reload()})()"
                : "(()=>{const fr=[...document.querySelectorAll('iframe')].map(f=>{try{return f.contentWindow}catch(e){return null}});const w=fr.find(x=>{try{return x&&x.GT_SIGNIN}catch(e){return false}})||window;w.GT_SIGNIN&&w.GT_SIGNIN(false)})()");
            wv.evaluateJavascript(js, null);
            return;
        }
        if (req == REQ_FILE && fileCb != null) {
            fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (nativeFs) { wv.evaluateJavascript("typeof setFS==='function'?setFS(false):(window.GTNative&&GTNative.fs(false))", null); return; }
        if (custom != null) { wv.getWebChromeClient(); wv.evaluateJavascript("document.exitFullscreen&&document.fullscreenElement&&document.exitFullscreen()", null); return; }
        // the page decides first (close a sheet or panel, shrink the player into the mini player): WebView's own Back
        // skips history entries a page added without a tap, so the pages cannot rely on popstate for this
        wv.evaluateJavascript("(function(){try{var r=window.GT_BACK&&GT_BACK();return typeof r==='string'?r:r?1:0}catch(e){return 0}})()", v -> {
            if ("1".equals(v)) return;
            // the mini player over the page this video was opened from, nothing opened under it since: Back leaves the
            // video and that page together (it used to load the same page again under a fade, and the next Back
            // was needed to really leave)
            String skip = v != null && v.startsWith("\"skip:") && v.endsWith("\"") ? v.substring(6, v.length() - 1) : null;
            // Video's tabs (tabs.html) keep each tab in a frame, and the frames' own steps are history entries of this
            // page too: at its first screen Back leaves the page outright, past all of them
            String leave = v != null && v.startsWith("\"leave:") && v.endsWith("\"") ? v.substring(7, v.length() - 1) : null;
            // a video opened from another (from Feed under the mini player, say) replaces the old one's page, but the
            // pages browsed under the old player stay in history as that page: Back loaded the old video again, like a
            // website. Back skips every Watch entry of another video, to the page before them.
            WebBackForwardList h = wv.copyBackForwardList();
            int i = h.getCurrentIndex(), k = i - 1;
            String cv = h.getCurrentItem() == null ? null : vidOf(h.getCurrentItem().getUrl());
            if (leave != null) while (k >= 0 && onPage(h.getItemAtIndex(k).getUrl(), leave)) k--;
            while (k >= 0) { String u = vidOf(h.getItemAtIndex(k).getUrl()); if (u == null || (skip == null && u.equals(cv))) break; k--; }
            if (skip != null && k >= 0 && samePage(h.getItemAtIndex(k).getUrl(), skip)) k--;
            if (k >= 0) wv.goBackOrForward(k - i);
            else MainActivity.super.onBackPressed();
        });
    }
    // a history entry showing the page that sits under the mini player ("feed.html", "index.html#genres"); a page
    // that was opened without a #part still counts as the same when its own router added one
    static boolean samePage(String url, String page) {
        if (url == null || page == null || !url.startsWith(BASE)) return false;
        String p = url.substring(BASE.length());
        if (p.equals(page)) return true;
        int a = p.indexOf('#'), b = page.indexOf('#');
        return b < 0 && a >= 0 && p.substring(0, a).equals(page);
    }
    // an address of this page, whatever comes after it ("tabs.html#feed.html")
    static boolean onPage(String url, String page) {
        if (url == null || page == null || !url.startsWith(BASE + page)) return false;
        String rest = url.substring((BASE + page).length());
        return rest.isEmpty() || rest.startsWith("#") || rest.startsWith("?");
    }
    // the video of a Watch page's address ("" for one without), null for any other page
    static String vidOf(String url) {
        if (url == null || !url.contains("/watch.html")) return null;
        Matcher m = Pattern.compile("[?&]v=([\\w-]{11})").matcher(url);
        return m.find() ? m.group(1) : "";
    }

    // ---------- the app's own files ----------
    static String mime(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        switch (e) {
            case "html": return "text/html";
            case "js": case "mjs": return "application/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "svg": return "image/svg+xml";
            case "ico": return "image/x-icon";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "vtt": return "text/vtt";
            default: return "application/octet-stream";
        }
    }

    // the app's files, read once and kept in memory: every later page opens without touching storage
    static final java.util.concurrent.ConcurrentHashMap<String, byte[]> FILES = new java.util.concurrent.ConcurrentHashMap<>();

    byte[] file(String path) throws IOException {
        byte[] b = FILES.get(path);
        if (b == null) { b = readAll(getAssets().open("www" + path)); FILES.put(path, b); }
        return b;
    }

    WebResourceResponse asset(String path) throws IOException {
        if (path.equals("/")) path = "/home.html";
        if (path.contains("..")) return json(404, "{}");
        byte[] body;
        try { body = file(path); }
        catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0])); }
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        h.put("Access-Control-Allow-Origin", "*");
        if (path.endsWith(".html")) {
            String html = new String(body, StandardCharsets.UTF_8);
            int i = html.indexOf("<head>");
            // the policy comes first: scripts only from the app itself (and the pages' own inline ones), never from
            // another site, so text from YouTube, Wikipedia or a Watch-together peer can never pull code in
            String tag = "<meta http-equiv=\"Content-Security-Policy\" content=\"" + CSP + "\">"
                + "<script src=\"/gt-slopmodel.js\"></script><script src=\"/gt-slopscore.js\"></script><script src=\"/gt-judge.js\"></script><script src=\"/gt-music.js\"></script><script src=\"/gt-native.js\"></script>";
            html = i >= 0 ? html.substring(0, i + 6) + tag + html.substring(i + 6) : tag + html;
            if (uiScale > 1.01f) html = html.replace("width=device-width, initial-scale=1", vpMeta());
            return new WebResourceResponse("text/html", "utf-8", 200, "OK", h, new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
        }
        return new WebResourceResponse(mime(path), "utf-8", 200, "OK", h, new ByteArrayInputStream(body));
    }

    static volatile float uiScale = 1.06f;
    /** The layout width a page gets, in CSS px, for the screen as it is turned right now. */
    /** The page's size held fixed: without the scale pinned, turning the phone kept the old scale (2.4x in landscape, then 0.5x back upright) */
    String vpMeta() { String k = String.format(java.util.Locale.US, "%.2f", Math.max(1f, uiScale)); return "width=" + vpWidth() + ", initial-scale=" + k + ", minimum-scale=" + k + ", maximum-scale=" + k; }
    int vpWidth() { android.util.DisplayMetrics dm = getResources().getDisplayMetrics(); return Math.round(dm.widthPixels / dm.density / Math.max(1f, uiScale)); }

    static final String CSP = "script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'";

    static WebResourceResponse json(int code, String body) {
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        return new WebResourceResponse("application/json", "utf-8", code, code == 200 ? "OK" : "Error", h, new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
    }

    // A YouTube media file, as one continuous answer built from bounded pieces (as server.py's proxy does):
    // a small first piece for a fast start, then bigger ones, each fetched only when the player reads that far.
    // Keeps the player's Range, so seeking works, and allows the app's page (Web Audio reads the sound in CORS mode).
    static final Pattern RANGE = Pattern.compile("bytes=(\\d+)-(\\d*)");
    // YouTube slows a media file to a crawl (or refuses it) when it is fetched under a different app than the one that
    // asked for the link, so each link is fetched as the client named in it (gt-native.js: VCLIENT, ICLIENT, VRCLIENT)
    static final Pattern CLIENT = Pattern.compile("[?&]c=([A-Z_]+)");
    static String client(String url) { Matcher m = CLIENT.matcher(url); return m.find() ? m.group(1) : ""; }
    static String uaFor(String url) {
        String c = client(url);
        if (c.equals("IOS")) return "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)";
        if (c.equals("ANDROID_VR")) return "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip";
        return "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
    }
    /** The biggest piece asked for at once: the Quest client's links are cut off when asked for more than 512 KB. */
    static long maxPiece(String url) { return client(url).equals("ANDROID_VR") ? 512L << 10 : 8L << 20; }
    static HttpURLConnection piece(String url, long a, long b) throws IOException {
        IOException last = null;
        for (int i = 0; i < 3; i++) {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(5000);
                c.setReadTimeout(10000);
                c.setRequestProperty("User-Agent", uaFor(url));
                c.setRequestProperty("Range", "bytes=" + a + "-" + b);
                c.getResponseCode();
                return c;
            } catch (IOException e) { last = e; try { Thread.sleep(400L * (i + 1)); } catch (InterruptedException x) { break; } }
        }
        throw last == null ? new IOException("no answer") : last;
    }
    // The WebView handles Range itself: it reads the answer as the WHOLE file and skips to the start it asked for.
    // So this stream stands for the whole file: a skip only moves the place (nothing is downloaded), and the first read
    // starts a background downloader there, which fills a queue (up to 16 MB ahead) from bounded pieces with no gap.
    static final ExecutorService DL = Executors.newCachedThreadPool();
    static final byte[] EOF = new byte[0];
    static class Pieces extends InputStream {
        static final int CHUNK = 65536, SLOTS = 256;          // the queue holds up to 16 MB ahead
        final java.util.concurrent.ArrayBlockingQueue<byte[]> q = new java.util.concurrent.ArrayBlockingQueue<>(SLOTS);
        final String url; final long last; HttpURLConnection first; final long firstAt, firstEnd;
        volatile boolean closed; volatile String err; byte[] buf = null; int at = 0; long pos = 0; java.util.concurrent.Future<?> job;
        Pieces(String url, HttpURLConnection first, long firstAt, long firstEnd, long last) { this.url = url; this.first = first; this.firstAt = firstAt; this.firstEnd = firstEnd; this.last = last; }
        void begin() {
            final long from = pos;
            final HttpURLConnection f = first; first = null;
            job = DL.submit(() -> {
                final long cap = maxPiece(url);
                HttpURLConnection c = null; long p = from, size = Math.min(2L << 20, cap), pieceEnd; int fails = 0;
                try {
                    if (f != null && from == firstAt) { c = f; pieceEnd = firstEnd; }
                    else {
                        if (f != null) f.disconnect();
                        if (last >= 0 && from > last) return;
                        pieceEnd = last < 0 ? from + (512L << 10) - 1 : Math.min(last, from + (512L << 10) - 1);
                        c = piece(url, from, pieceEnd);
                    }
                    while (!closed) {
                        try {
                            int code = c.getResponseCode();
                            // an expired or refused link: retrying it cannot help, the page fetches a fresh one
                            if (code >= 400) { err = "YouTube said " + code; break; }
                            InputStream in = c.getInputStream();
                            byte[] b = new byte[CHUNK]; int fill = 0, n;
                            while (!closed && (n = in.read(b, fill, b.length - fill)) > 0) {
                                fill += n; p += n;
                                if (fill == b.length) { q.put(b); b = new byte[CHUNK]; fill = 0; }
                            }
                            if (fill > 0) q.put(java.util.Arrays.copyOf(b, fill));
                            in.close(); c.disconnect(); c = null;
                            fails = 0;
                        } catch (IOException e) {
                            // a dropped connection or a read timeout part-way through a piece (common on mobile data):
                            // ask again from the byte we reached, a few times, instead of ending the video
                            if (closed) break;
                            if (c != null) try { c.disconnect(); } catch (Exception ignored) { }
                            c = null;
                            if (++fails > 4) throw e;
                            Thread.sleep(400L * fails);
                            if (p > pieceEnd) { if (last < 0 || p > last) break; }
                            else { c = piece(url, p, pieceEnd); continue; }
                        }
                        if (closed || last < 0 || p > last) break;
                        // open the next piece only when the queue has room for all of it: a connection left idle
                        // while the queue is full gets dropped by YouTube, and the video then fails when it resumes
                        long want = Math.min(size, last - p + 1);
                        while (!closed && (long) q.remainingCapacity() * CHUNK < want) Thread.sleep(150);
                        if (closed) break;
                        pieceEnd = Math.min(last, p + size - 1);
                        c = piece(url, p, pieceEnd);
                        size = Math.min(size * 2, cap);
                    }
                } catch (InterruptedException e) {
                    // closed by the page
                } catch (Exception e) {
                    err = String.valueOf(e.getMessage());
                } finally {
                    try { if (c != null) c.disconnect(); } catch (Exception e) { }
                    q.offer(EOF);
                }
            });
        }
        @Override public long skip(long n) throws IOException {
            if (job == null) { pos += Math.max(0, n); return Math.max(0, n); }
            long done = 0; byte[] tmp = new byte[8192];
            while (done < n) { int r = read(tmp, 0, (int) Math.min(tmp.length, n - done)); if (r <= 0) break; done += r; }
            return done;
        }
        @Override public int read() throws IOException { byte[] b = new byte[1]; int n = read(b, 0, 1); return n <= 0 ? -1 : b[0] & 0xff; }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (job == null) begin();
            if (buf == null || at >= buf.length) {
                if (buf == EOF) return -1;
                try { buf = q.take(); at = 0; } catch (InterruptedException e) { return -1; }
                if (buf == EOF) { if (err != null) throw new IOException(err); return -1; }
            }
            int n = Math.min(len, buf.length - at);
            System.arraycopy(buf, at, b, off, n); at += n; pos += n;
            return n;
        }
        @Override public int available() { return buf == null || buf == EOF ? 0 : buf.length - at; }
        @Override public void close() { closed = true; if (job != null) job.cancel(true); if (first != null) first.disconnect(); q.clear(); }
    }
    WebResourceResponse plain(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(12000); c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", uaFor(url));
        int code = c.getResponseCode();
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Cache-Control", "no-store");
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        String type = c.getContentType() == null ? "application/octet-stream" : c.getContentType().split(";")[0].trim();
        return new WebResourceResponse(type, null, code, code >= 400 ? "Error" : "OK", h, in == null ? new ByteArrayInputStream(new byte[0]) : in);
    }

    // the song a radio station says it is playing: {address, words}, and the page told each time it changes
    volatile String[] radio = {"", ""};

    void radioSays(String url, String words) {
        if (radio[0].equals(url) && radio[1].equals(words)) return;
        radio = new String[]{url, words};
        runOnUiThread(() -> { try { wv.evaluateJavascript("window.GT_RADIO&&GT_RADIO(" + JSONObject.quote(url) + "," + JSONObject.quote(words) + ")", null); } catch (Exception e) { /* closing */ } });
    }

    // a station's stream with song names in it: after every `every` bytes of sound comes a length byte and that many
    // times 16 bytes of text (StreamTitle='Artist - Song';). The player gets the sound only.
    final class Icy extends java.io.FilterInputStream {
        final String url; final int every; int left; boolean over;
        Icy(InputStream in, String url, int every) { super(in); this.url = url; this.every = every; left = every; }
        void words() throws IOException {
            int n = in.read(); if (n < 0) { over = true; return; }
            n *= 16; left = every;
            if (n == 0) return;
            byte[] b = new byte[n]; int at = 0;
            while (at < n) { int k = in.read(b, at, n - at); if (k < 0) { over = true; return; } at += k; }
            String s;
            try { s = java.nio.charset.StandardCharsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(b)).toString(); }
            catch (java.nio.charset.CharacterCodingException e) { s = new String(b, java.nio.charset.StandardCharsets.ISO_8859_1); }
            int i = s.indexOf("StreamTitle='"); if (i < 0) return;
            int j = s.indexOf("';", i + 13); if (j < 0) j = s.lastIndexOf('\'');
            if (j >= i + 13) radioSays(url, s.substring(i + 13, j).trim());
        }
        @Override public int read() throws IOException { byte[] one = new byte[1]; int n = read(one, 0, 1); return n < 0 ? -1 : one[0] & 255; }
        @Override public int read(byte[] b) throws IOException { return read(b, 0, b.length); }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (len == 0) return 0;
            if (left == 0 && !over) words();
            if (over) return -1;
            int n = in.read(b, off, Math.min(len, left));
            if (n > 0) left -= n;
            return n;
        }
        @Override public long skip(long n) throws IOException { byte[] b = new byte[(int) Math.min(8192, Math.max(0, n))]; int k = read(b, 0, b.length); return Math.max(0, k); }
        @Override public int available() throws IOException { return Math.min(in.available(), left); }
        @Override public boolean markSupported() { return false; }
    }

    // The web player reads an answer's length from what the stream says is available. A station has no length, and with
    // the 0 it said before, older WebViews (124, say) took it for an empty file and never played it. So a live stream
    // says it is very long, and a whole chapter says its real length.
    // It also skips to the place it asked for by itself. A server that answered with that part only (206) is there
    // already: skipping again ran past the end, and jumping inside a chapter never played.
    static final class Sized extends java.io.FilterInputStream {
        long left; boolean there;
        Sized(InputStream in, long size, boolean there) { super(in); left = size; this.there = there; }
        @Override public int read() throws IOException { there = false; int b = in.read(); if (b >= 0) left--; return b; }
        @Override public int read(byte[] b) throws IOException { return read(b, 0, b.length); }
        @Override public int read(byte[] b, int off, int len) throws IOException { there = false; int n = in.read(b, off, len); if (n > 0) left -= n; return n; }
        @Override public long skip(long n) throws IOException { if (there) return Math.max(0, n); long k = in.skip(n); if (k > 0) left -= k; return k; }
        @Override public int available() { return (int) Math.max(0, Math.min(Integer.MAX_VALUE, left)); }
    }

    // a radio station or an audiobook chapter, straight from its own server (Music, GitHub #46): the player needs the
    // CORS header for the sound engine, and the station's own server never sends it. https only, redirects included.
    WebResourceResponse stream(String url, Map<String, String> reqH) throws IOException {
        if (url == null || !url.startsWith("https://")) return json(400, "{}");
        String rg = null; final String asked = url;
        for (Map.Entry<String, String> e : reqH.entrySet()) if (e.getKey().equalsIgnoreCase("Range")) rg = e.getValue();
        HttpURLConnection c = null;
        for (int hop = 0; hop < 6; hop++) {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(12000); c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "genretube");
            c.setRequestProperty("Icy-MetaData", "1");   // the station may name each song inside the stream (Icy takes that back out)
            if (rg != null) c.setRequestProperty("Range", rg);
            int code = c.getResponseCode();
            if (code < 300 || code >= 400) break;
            String loc = c.getHeaderField("Location");
            c.disconnect();
            if (loc == null) return json(502, "{}");
            url = new URL(new URL(url), loc).toString();
            if (!url.startsWith("https://")) return json(400, "{}");
        }
        int code = c.getResponseCode();
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Access-Control-Expose-Headers", "Content-Range, Content-Length, Accept-Ranges");
        h.put("Cache-Control", "no-store");
        for (String k : new String[]{"Content-Range", "Accept-Ranges"}) { String v = c.getHeaderField(k); if (v != null) h.put(k, v); }
        String type = c.getContentType() == null ? "audio/mpeg" : c.getContentType().split(";")[0].trim().toLowerCase(java.util.Locale.ROOT);
        if (type.equals("audio/aacp") || type.equals("audio/x-aac")) type = "audio/aac";
        else if (!type.startsWith("audio/") && !type.startsWith("image/") && !type.equals("application/ogg")) type = "audio/mpeg";   // octet-stream, text/plain from some stations
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        int every = 0; try { every = Integer.parseInt(String.valueOf(c.getHeaderField("icy-metaint")).trim()); } catch (NumberFormatException e) { every = 0; }
        if (code < 400 && in != null && every > 0) in = new Icy(in, asked, every);
        if (code == 206 && in != null) in = new Sized(in, 0, true);   // a part of a file carries its length in Content-Range
        else if (code == 200 && in != null) {
            long size = -1; try { size = Long.parseLong(String.valueOf(c.getHeaderField("Content-Length")).trim()); } catch (NumberFormatException e) { size = -1; }
            in = new Sized(in, size > 0 && every == 0 ? size : Long.MAX_VALUE, false);
        }
        return new WebResourceResponse(type, null, code, code >= 400 ? "Error" : code == 206 ? "Partial Content" : "OK", h, in == null ? new ByteArrayInputStream(new byte[0]) : in);
    }

    WebResourceResponse media(String url, Map<String, String> reqH) throws IOException {
        if (url == null || !url.startsWith("https://")) return json(400, "{}");
        String rg = null;
        for (Map.Entry<String, String> e : reqH.entrySet()) if (e.getKey().equalsIgnoreCase("Range")) rg = e.getValue();
        Matcher m = RANGE.matcher(rg == null ? "" : rg);
        boolean ranged = m.find();
        long start = ranged ? Long.parseLong(m.group(1)) : 0;
        long end = ranged && !m.group(2).isEmpty() ? Long.parseLong(m.group(2)) : -1;
        long firstEnd = start + 256 * 1024 - 1;
        if (end >= 0) firstEnd = Math.min(firstEnd, end);
        HttpURLConnection c = piece(url, start, firstEnd);
        int code = c.getResponseCode();
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Access-Control-Expose-Headers", "Content-Range, Content-Length, Accept-Ranges");
        h.put("Accept-Ranges", "bytes");
        String type = c.getContentType() == null ? "video/mp4" : c.getContentType();
        if (code >= 400) {
            InputStream er = c.getErrorStream();
            return new WebResourceResponse("text/plain", null, code, "Error", h, er == null ? new ByteArrayInputStream(new byte[0]) : er);
        }
        String cr = c.getHeaderField("Content-Range");
        long total = -1;
        if (cr != null && cr.contains("/")) { try { total = Long.parseLong(cr.substring(cr.lastIndexOf('/') + 1).trim()); } catch (NumberFormatException e) { total = -1; } }
        long last = total > 0 ? (end < 0 ? total - 1 : Math.min(end, total - 1)) : -1;
        if (total > 0 && ranged) h.put("Content-Range", "bytes " + start + "-" + last + "/" + total);
        return new WebResourceResponse(type, null, ranged ? 206 : 200, ranged ? "Partial Content" : "OK", h, new Pieces(url, c, start, firstEnd, last));
    }

    // a request the page prepared (GTNative.prep) and now reads at /__http/<id>: the answer streams straight in,
    // with no copy through a JavaScript string (a YouTube page is ~1 MB)
    final java.util.concurrent.ConcurrentHashMap<String, String[]> PREP = new java.util.concurrent.ConcurrentHashMap<>();

    WebResourceResponse relay(String id) {
        String[] r = PREP.remove(id);
        if (r == null) return json(404, "{\"error\":\"no such request\"}");
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Cache-Control", "no-store");
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(r[1]).openConnection();
            c.setConnectTimeout(12000);
            c.setReadTimeout(20000);
            c.setRequestMethod(r[0]);
            boolean auth = false;
            if (r[2] != null && !r[2].isEmpty()) {
                JSONObject hj = new JSONObject(r[2]);
                Iterator<String> it = hj.keys();
                while (it.hasNext()) { String k = it.next(); if ("X-GT-Auth".equalsIgnoreCase(k)) { auth = true; continue; } c.setRequestProperty(k, hj.getString(k)); }
            }
            if (auth) ytAuth(c, r[1]);
            // YouTube's answers are ~10x smaller gzipped (a search: 53 KB instead of 505 KB)
            c.setRequestProperty("Accept-Encoding", "gzip");
            if (r[3] != null && !r[3].isEmpty()) {
                c.setDoOutput(true);
                OutputStream os = c.getOutputStream();
                os.write(r[3].getBytes(StandardCharsets.UTF_8));
                os.close();
            }
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null && "gzip".equalsIgnoreCase(c.getContentEncoding())) in = new java.util.zip.GZIPInputStream(in, 32768);
            if (code < 200 || (code >= 300 && code < 400)) code = 502;
            return new WebResourceResponse("text/plain", "utf-8", code, "OK", h, in == null ? new ByteArrayInputStream(new byte[0]) : in);
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "utf-8", 599, "Failed", h, new ByteArrayInputStream(String.valueOf(e.getMessage()).getBytes(StandardCharsets.UTF_8)));
        }
    }

    // ---------- optional YouTube sign-in (SignInActivity) ----------
    // A request the page marked X-GT-Auth goes out signed in: the session cookies Google set on its sign-in page, and the
    // SAPISIDHASH proof YouTube's own web page sends with them. Only to YouTube itself, and the page's scripts never see them.
    static final int REQ_SIGNIN = 7, REQ_ADDACC = 17;
    // the channel or Google account chosen after signing in (gt-native.js, GTSignIn): its place in the sign-in, and the
    // channel's own id when it isn't the account's first one
    static volatile String acctUser = "0", acctPage = "";
    void account(String user, String page) {
        acctUser = user != null && user.matches("\\d{1,2}") ? user : "0";
        acctPage = page != null && page.matches("\\d{5,30}") ? page : "";
        getSharedPreferences("gt_acct", MODE_PRIVATE).edit().putString("u", acctUser).putString("p", acctPage).apply();
    }

    static String cookieVal(String all, String name) {
        for (String part : all.split(";")) { String p = part.trim(); if (p.startsWith(name + "=")) return p.substring(name.length() + 1); }
        return null;
    }

    static String sha1(String s) {
        try {
            byte[] d = java.security.MessageDigest.getInstance("SHA-1").digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder o = new StringBuilder();
            for (byte x : d) o.append(String.format("%02x", x));
            return o.toString();
        } catch (Exception e) { return ""; }
    }

    static void ytAuth(HttpURLConnection c, String url) {
        String host = Uri.parse(url).getHost();
        // YouTube itself, and YouTube Music (its catalogue and the play reports that fill your YouTube Music history)
        if (host == null || !(host.equals("www.youtube.com") || host.equals("m.youtube.com") || host.equals("music.youtube.com") || host.equals("s.youtube.com"))) return;
        String ck = CookieManager.getInstance().getCookie("https://www.youtube.com");
        if (ck == null || ck.isEmpty()) return;
        String origin = host.equals("www.youtube.com") || host.equals("m.youtube.com") ? "https://www.youtube.com" : "https://music.youtube.com";
        long ts = System.currentTimeMillis() / 1000;
        StringBuilder a = new StringBuilder();
        String[][] ks = {{"SAPISID", "SAPISIDHASH"}, {"__Secure-1PAPISID", "SAPISID1PHASH"}, {"__Secure-3PAPISID", "SAPISID3PHASH"}};
        for (String[] k : ks) {
            String v = cookieVal(ck, k[0]);
            if (v == null) continue;
            if (a.length() > 0) a.append(' ');
            a.append(k[1]).append(' ').append(ts).append('_').append(sha1(ts + " " + v + " " + origin));
        }
        c.setRequestProperty("Cookie", ck);
        if (a.length() > 0) c.setRequestProperty("Authorization", a.toString());
        c.setRequestProperty("X-Origin", origin);
        c.setRequestProperty("Origin", origin);
        c.setRequestProperty("Referer", origin + "/");
        c.setRequestProperty("X-Goog-AuthUser", acctUser);
        if (!acctPage.isEmpty()) c.setRequestProperty("X-Goog-PageId", acctPage);
    }

    static boolean hasHeader(Map<String, String> h, String name) {
        for (String k : h.keySet()) if (k.equalsIgnoreCase(name)) return true;
        return false;
    }

    static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
        in.close();
        return o.toByteArray();
    }

    // ---------- updates: download a newer APK from the releases repo and hand it to Android's installer ----------
    static final String UPD_ACT = "app.genretube.UPDATE";
    boolean updRecv;

    void updJs(String what, String arg) {
        final String js = "window.GT_UPD&&GT_UPD(" + JSONObject.quote(what) + "," + JSONObject.quote(arg == null ? "" : arg) + ")";
        runOnUiThread(() -> wv.evaluateJavascript(js, null));
    }

    // a release asset of the genretube-releases repo, parsed (a prefix check would let ".../../elsewhere" through)
    static final Pattern RELEASE_PATH = Pattern.compile("^/Genretube/genretube/releases/download/[\\w.\\-]+/[\\w.\\-]+\\.apk$");

    static boolean validReleaseUrl(String url) {
        if (url == null) return false;
        Uri u = Uri.parse(url);
        String path = u.getPath();
        return "https".equals(u.getScheme()) && "github.com".equals(u.getHost()) && u.getPort() == -1
                && path != null && !path.contains("..") && RELEASE_PATH.matcher(path).matches();
    }

    // GitHub sends release downloads to its own storage hosts; follow redirects to nowhere else
    static boolean allowedRedirect(String url) {
        Uri u = Uri.parse(url);
        String h = u.getHost() == null ? "" : u.getHost();
        return "https".equals(u.getScheme()) && (h.equals("github.com") || h.endsWith(".githubusercontent.com"));
    }

    boolean isSystemActivity(Intent it) {
        try {
            android.content.pm.ResolveInfo ri = getPackageManager().resolveActivity(it, 0);
            return ri != null && ri.activityInfo != null
                    && (ri.activityInfo.applicationInfo.flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0;
        } catch (Exception e) { return false; }
    }

    // the downloaded APK must be genretube, signed with the same key as this copy (Android would refuse it anyway;
    // this gives a clear message instead of a failed install). Returns null when it is fine.
    String checkUpdateApk(File apk) {
        android.content.pm.PackageManager pm = getPackageManager();
        if (android.os.Build.VERSION.SDK_INT < 28) {
            android.content.pm.PackageInfo a = pm.getPackageArchiveInfo(apk.getPath(), 0);
            return a == null || !getPackageName().equals(a.packageName) ? "the download is not a genretube app" : null;
        }
        try {
            int fl = android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES;
            android.content.pm.PackageInfo a = pm.getPackageArchiveInfo(apk.getPath(), fl);
            if (a == null || !getPackageName().equals(a.packageName)) return "the download is not a genretube app";
            if (a.signingInfo == null) return null;            // could not read it here: the installer still checks
            android.content.pm.PackageInfo me = pm.getPackageInfo(getPackageName(), fl);
            // same key, or a rotated key whose history contains ours (apksigner rotate)
            java.util.List<android.content.pm.Signature> mine = certs(me.signingInfo), theirs = certs(a.signingInfo);
            for (android.content.pm.Signature s : theirs) if (mine.contains(s)) return null;
            return "this update is signed with a different key, so Android can't install it over this copy. Export your library (Settings), uninstall genretube, then install the new version from GitHub";
        } catch (Exception e) {
            return null;
        }
    }

    // a package's current signers plus, after a key rotation, the keys it rotated from
    static java.util.List<android.content.pm.Signature> certs(android.content.pm.SigningInfo si) {
        java.util.List<android.content.pm.Signature> l = new java.util.ArrayList<>(java.util.Arrays.asList(si.getApkContentsSigners()));
        if (!si.hasMultipleSigners() && si.getSigningCertificateHistory() != null) l.addAll(java.util.Arrays.asList(si.getSigningCertificateHistory()));
        return l;
    }

    void installFrom(String url) {
        if (!validReleaseUrl(url)) { updJs("err", "not a genretube release"); return; }
        if (android.os.Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            updJs("perm", null);
            runOnUiThread(() -> startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))));
            return;
        }
        if (!updRecv) {
            android.content.BroadcastReceiver r = new android.content.BroadcastReceiver() {
                @Override
                public void onReceive(android.content.Context c, Intent i) {
                    int st = i.getIntExtra(android.content.pm.PackageInstaller.EXTRA_STATUS, -999);
                    if (st == android.content.pm.PackageInstaller.STATUS_PENDING_USER_ACTION) {
                        Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
                        // only ever open the system's own install prompt
                        if (ask != null && isSystemActivity(ask)) { ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(ask); updJs("ask", null); }
                        else updJs("err", "unexpected install prompt");
                    } else if (st == android.content.pm.PackageInstaller.STATUS_SUCCESS) updJs("done", null);
                    else updJs("err", i.getStringExtra(android.content.pm.PackageInstaller.EXTRA_STATUS_MESSAGE));
                }
            };
            registerPrivate(r, new android.content.IntentFilter(UPD_ACT));
            updRecv = true;
        }
        android.content.pm.PackageInstaller pi = getPackageManager().getPackageInstaller();
        int sid = -1;
        File tmp = new File(getCacheDir(), "update.apk");
        try {
            String cur = url;
            HttpURLConnection c = null;
            for (int hop = 0; hop < 6; hop++) {
                c = (HttpURLConnection) new URL(cur).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setInstanceFollowRedirects(false);
                c.setRequestProperty("User-Agent", "genretube-android");
                int code = c.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String loc = c.getHeaderField("Location");
                    c.disconnect();
                    if (loc == null || loc.isEmpty()) throw new IOException("Empty redirect");
                    cur = new URL(new URL(cur), loc).toString();
                    if (!allowedRedirect(cur)) throw new IOException("the download was sent somewhere other than GitHub");
                    c = null;
                    continue;
                }
                if (code >= 400) throw new IOException("HTTP " + code);
                break;
            }
            if (c == null) throw new IOException("Too many redirects");
            long total = c.getContentLengthLong();
            try (InputStream in = new BufferedInputStream(c.getInputStream(), 1 << 18);
                 OutputStream fout = new BufferedOutputStream(new FileOutputStream(tmp), 1 << 18)) {
                byte[] buf = new byte[1 << 18];
                long got = 0; int n, last = -1, lastMb = -1;
                while ((n = in.read(buf)) > 0) {
                    fout.write(buf, 0, n);
                    got += n;
                    if (total > 0) {
                        int pct = (int) (got * 100 / total);
                        if (pct != last && pct % 2 == 0) { last = pct; updJs("p", String.valueOf(pct)); }
                    } else {
                        int mb = (int) (got >> 20);
                        if (mb != lastMb) { lastMb = mb; updJs("p", "mb:" + mb); }
                    }
                }
            } finally {
                c.disconnect();
            }
            long sz = tmp.length();
            String bad = checkUpdateApk(tmp);
            if (bad != null) throw new IOException(bad);
            android.content.pm.PackageInstaller.SessionParams p = new android.content.pm.PackageInstaller.SessionParams(android.content.pm.PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(getPackageName());
            if (sz > 0) p.setSize(sz);
            sid = pi.createSession(p);
            try (android.content.pm.PackageInstaller.Session s = pi.openSession(sid)) {
                try (InputStream in = new BufferedInputStream(new FileInputStream(tmp), 1 << 18);
                     OutputStream out = s.openWrite("genretube.apk", 0, sz > 0 ? sz : -1)) {
                    byte[] buf = new byte[1 << 18];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    s.fsync(out);
                }
                Intent done = new Intent(UPD_ACT).setPackage(getPackageName());
                int fl = android.app.PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? android.app.PendingIntent.FLAG_MUTABLE : 0);
                s.commit(android.app.PendingIntent.getBroadcast(this, 7, done, fl).getIntentSender());
            }
        } catch (Exception e) {
            if (sid >= 0) try { pi.abandonSession(sid); } catch (Exception ignored) { }
            updJs("err", String.valueOf(e.getMessage()));
        } finally {
            if (tmp.exists()) tmp.delete();
        }
    }

    // ---------- the bridge gt-native.js uses for every YouTube call ----------
    class Bridge {
        @JavascriptInterface
        public void http(final String id, final String method, final String url, final String headers, final String body) {
            pool.execute(() -> {
                int code;
                String text;
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(12000);
                    c.setReadTimeout(20000);
                    c.setRequestMethod(method);
                    boolean auth = false;
                    if (headers != null && !headers.isEmpty()) {
                        JSONObject h = new JSONObject(headers);
                        Iterator<String> it = h.keys();
                        while (it.hasNext()) { String k = it.next(); if ("X-GT-Auth".equalsIgnoreCase(k)) { auth = true; continue; } c.setRequestProperty(k, h.getString(k)); }
                    }
                    if (auth) ytAuth(c, url);
                    if (body != null && !body.isEmpty()) {
                        c.setDoOutput(true);
                        OutputStream os = c.getOutputStream();
                        os.write(body.getBytes(StandardCharsets.UTF_8));
                        os.close();
                    }
                    code = c.getResponseCode();
                    InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    text = in == null ? "" : new String(readAll(in), StandardCharsets.UTF_8);
                } catch (Exception e) {
                    code = 0;
                    text = String.valueOf(e.getMessage());
                }
                final String js = "window.GTN&&GTN._done(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(text) + ")";
                runOnUiThread(() -> wv.evaluateJavascript(js, null));
            });
        }

        // the app's language: the words Android draws itself, from the page's dictionary (lang.js)
        @JavascriptInterface
        public void words(String json) { if (Words.set(MainActivity.this, json)) Widgets.appChanged(MainActivity.this); }

        // downloads (DlService): the page plans one, lists them, removes one
        @JavascriptInterface
        public String dlStart(String json) { return DlService.start(MainActivity.this, json); }
        @JavascriptInterface
        public String dlList() { return DlService.list(MainActivity.this); }
        @JavascriptInterface
        public boolean dlPut(String id, String name, String text) { return DlService.put(MainActivity.this, id, name, text); }
        @JavascriptInterface
        public void dlDelete(String id) { DlService.delete(MainActivity.this, id); }
        @JavascriptInterface
        public String dlFree() { return String.valueOf(getFilesDir().getUsableSpace()); }

        @JavascriptInterface
        public void prep(String id, String method, String url, String headers, String body) {
            PREP.put(id, new String[]{method, url, headers, body});
        }

        // the in-app browser often refuses the web clipboard: copy through Android's own
        @JavascriptInterface
        public float uiScale() { return uiScale; }
        @JavascriptInterface
        public int vpWidth() { return MainActivity.this.vpWidth(); }
        @JavascriptInterface
        public void setUiScale(float f) {
            uiScale = f < 1f ? 1f : Math.min(f, 1.4f);
            getSharedPreferences("gt_ui", MODE_PRIVATE).edit().putFloat("scale", uiScale).apply();
        }

        // Bring your music's Paste button: the copied playlist link, and nothing else that is on the clipboard
        @JavascriptInterface
        public String clipLink() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                ClipData c = cm.getPrimaryClip();
                if (c == null || c.getItemCount() == 0) return "";
                CharSequence s = c.getItemAt(0).coerceToText(MainActivity.this);
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("https?://(?:[\\w-]+\\.)*(?:spotify\\.com|spotify\\.link|spotify\\.app\\.link|spoti\\.fi|youtube\\.com|youtu\\.be)/[^\\s\"'<>]+").matcher(s == null ? "" : s);
                return m.find() ? m.group() : "";
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public boolean copy(String text) {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("genretube", text == null ? "" : text));
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void share(String text) {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, Words.t(MainActivity.this, "Share"))));
        }

        /** YouTube links: true when Android sends youtube.com / youtu.be links here (Android 12+ asks the person to turn this on) */
        @JavascriptInterface
        public boolean linksOn() {
            if (android.os.Build.VERSION.SDK_INT < 31) return true;
            try {
                android.content.pm.verify.domain.DomainVerificationManager dm = getSystemService(android.content.pm.verify.domain.DomainVerificationManager.class);
                android.content.pm.verify.domain.DomainVerificationUserState us = dm.getDomainVerificationUserState(getPackageName());
                if (us == null || !us.isLinkHandlingAllowed()) return false;
                Integer st = us.getHostToStateMap().get("www.youtube.com");
                return st != null && st != android.content.pm.verify.domain.DomainVerificationUserState.DOMAIN_STATE_NONE;
            } catch (Exception e) { return false; }
        }

        /** opens Android's "Open by default" page for this app, where YouTube links can be turned on */
        @JavascriptInterface
        public void openLinks() {
            runOnUiThread(() -> {
                Uri u = Uri.parse("package:" + getPackageName());
                try {
                    if (android.os.Build.VERSION.SDK_INT >= 31) { startActivity(new Intent(android.provider.Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS, u)); return; }
                } catch (Exception ignored) { }
                try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, u)); } catch (Exception ignored) { }
            });
        }

        /** a picture the page drew (lyric card, Replay story) to the share sheet; base64 PNG without a "data:" prefix */
        @JavascriptInterface
        public boolean shareImage(String base64Png, String text) {
            try {
                byte[] png = android.util.Base64.decode(base64Png, android.util.Base64.DEFAULT);
                if (png.length < 8 || png[0] != (byte) 0x89 || png[1] != 'P' || png[2] != 'N' || png[3] != 'G') return false;
                File f = new File(ShareProvider.dir(MainActivity.this), "gt-share.png");
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(png); }
                Uri u = ShareProvider.uri(f.getName());
                Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                i.setClipData(ClipData.newRawUri("", u));   // the preview in the share sheet, and the read grant
                Intent ch = Intent.createChooser(i, Words.t(MainActivity.this, "Share")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(ch));
                return true;
            } catch (Exception e) { return false; }
        }

        /** a short video the page recorded (a lyric card with the words lighting up): base64 MP4 or WebM, to the share sheet */
        @JavascriptInterface
        public boolean shareVideo(String base64, String mime, String text) {
            try {
                boolean mp4 = mime != null && mime.startsWith("video/mp4");
                if (!mp4 && (mime == null || !mime.startsWith("video/webm"))) return false;
                byte[] v = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
                if (v.length < 16 || v.length > 40 * 1024 * 1024) return false;
                File f = new File(ShareProvider.dir(MainActivity.this), mp4 ? "gt-share.mp4" : "gt-share.webm");
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(v); }
                Uri u = ShareProvider.uri(f.getName());
                Intent i = new Intent(Intent.ACTION_SEND).setType(mp4 ? "video/mp4" : "video/webm").putExtra(Intent.EXTRA_STREAM, u)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                i.setClipData(ClipData.newRawUri("", u));
                Intent ch = Intent.createChooser(i, Words.t(MainActivity.this, "Share")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(ch));
                return true;
            } catch (Exception e) { return false; }
        }

        // what the station playing now says is on: {u: its address, t: its words}
        @JavascriptInterface
        public String radioNow() {
            try { return new JSONObject().put("u", radio[0]).put("t", radio[1]).toString(); } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface
        public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public void update(String url) { DL.execute(() -> installFrom(url)); }

        // the "new version" notification: opened from it (asked once per start), and its switch in Settings
        @JavascriptInterface
        public boolean updAsked() { boolean a = updAsk; updAsk = false; return a; }

        @JavascriptInterface
        public boolean updNote() { return UpdateJob.on(MainActivity.this); }

        @JavascriptInterface
        public void setUpdNote(boolean on) {
            UpdateJob.set(MainActivity.this, on);
            if (on) runOnUiThread(() -> askNotify(false));
        }

        @JavascriptInterface
        public void media(boolean isPlaying, boolean video, int w, int h, boolean auto) {
            playing = isPlaying; hasVideo = video; autoPip = auto;
            final boolean keep = isPlaying && video;
            // a paused song keeps its place on the lock screen and the island: dropped for a moment here, Android could take the
            // app for one that is done playing, and end it while another app needed the room
            sessionState(isPlaying, isPlaying || video || (PlaybackService.music && PlaybackService.inst != null));
            // playing (or paused mid-video): keep the playing-now service, so the screen can go off and the lock screen has controls
            PlaybackService.playing = isPlaying;
            if (isPlaying || PlaybackService.inst != null) runOnUiThread(() -> PlaybackService.update(MainActivity.this));
            runOnUiThread(() -> { if (keep) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
            if (w > 0 && h > 0) { vw = w; vh = h; }
            runOnUiThread(() -> {
                updatePip();
                // a picture-in-picture window with no video in it (the page moved on) is an empty black box: close it,
                // after a grace period so the next video in the queue has time to start
                handler.removeCallbacks(noVideo);
                if (!video && android.os.Build.VERSION.SDK_INT >= 26 && isInPictureInPictureMode()) handler.postDelayed(noVideo, 5000);
            });
        }

        // the song was stopped by another app (an ad with sound), not by the person: play on once the phone is quiet again.
        // false: the person played or paused something, so nothing starts by itself
        @JavascriptInterface
        public void waitQuiet(boolean on) {
            runOnUiThread(() -> {
                if (on && PlaybackService.inst != null) QuietWait.start(MainActivity.this, () -> { if (wv != null) wv.evaluateJavascript("window.GT_QUIET&&GT_QUIET()", null); });
                else if (!on) QuietWait.giveUp();
            });
        }

        @JavascriptInterface
        public void fs(boolean on) { runOnUiThread(() -> setNativeFs(on)); }

        // lyrics on the lock screen (LockPlayer): the setting, whether Android allows it, and the system page that does
        @JavascriptInterface
        public boolean lockPlayer() { return LockPlayer.on(MainActivity.this); }
        @JavascriptInterface
        public void setLockPlayer(boolean on) { LockPlayer.set(MainActivity.this, on); }
        @JavascriptInterface
        public boolean lockAllowed() { return LockPlayer.allowed(MainActivity.this); }
        @JavascriptInterface
        public void lockAllow() { runOnUiThread(() -> LockPlayer.openAllow(MainActivity.this)); }
        // the lock screen's look (Today, Depth, Words first...), and the looks to choose from, shown over the app
        @JavascriptInterface
        public String lockLook() { return LockPlayer.prefs(MainActivity.this).getString("look", "poster"); }
        // chosen in the app's own Settings (settings8.js); the lock screen itself has the same in LockPlayerActivity
        @JavascriptInterface
        public void setLockLook(String k) {
            if (k == null || !LockPlayerActivity.LOOKS.contains(k)) return;
            LockPlayer.prefs(MainActivity.this).edit().putString("look", k).apply();
            if ("depth".equals(k)) DepthCut.prepare(getApplicationContext());
        }
        @JavascriptInterface
        public void lockLooks() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(MainActivity.this, LockPlayerActivity.class).putExtra("pick", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public void nowPlaying(String t, String ch, String thumb) { MainActivity.this.nowPlaying(t, ch, thumb); }
        // the next song's cover, fetched while this one plays (kept a few songs)
        @JavascriptInterface
        public void artAhead(String u) { if (artOk(u) && ARTS.get(u) == null) DL.execute(() -> artGet(u)); }

        // home-screen widgets: what plays (on song change, play/pause and queue change), the song's timed lyrics, and
        // whether any widget is on the home screen at all (so the page can skip the work)
        @JavascriptInterface
        public void widget(String json) { Widgets.onPayload(MainActivity.this, json); }
        @JavascriptInterface
        public void widgetLyrics(String json) { Widgets.onLyrics(MainActivity.this, json); }
        @JavascriptInterface
        public boolean widgetsOn() { return Widgets.ISLAND || Widgets.any(getApplicationContext()); }
        // the strip behind the status bar takes the colour at the top of the page (#rrggbb), so the page runs to the very top
        @JavascriptInterface
        public void topTint(String hex) {
            int c; try { c = Color.parseColor(hex); } catch (Exception e) { return; }
            runOnUiThread(() -> tint.to(c, true));
        }

        @JavascriptInterface
        public void progress(double at, double len, float speed, boolean isPlaying, boolean music) {
            if (PlaybackService.music != music) { PlaybackService.music = music; if (PlaybackService.inst != null) runOnUiThread(() -> PlaybackService.update(MainActivity.this)); }
            npPos = (long) Math.max(0, at * 1000); npAt = android.os.SystemClock.elapsedRealtime(); npSpeed = speed > 0 ? speed : 1f;
            long d = len > 0 && !Double.isInfinite(len) && !Double.isNaN(len) ? (long) (len * 1000) : 0;
            final android.media.MediaMetadata.Builder mb = npMb;
            if (d > 0 && d != npDur && mb != null) {
                npDur = d; mb.putLong(android.media.MediaMetadata.METADATA_KEY_DURATION, d);
                pushMeta(mb);
            }
            sessionState(isPlaying, isPlaying || hasVideo || PlaybackService.inst != null);
            if (music) Widgets.onProgress(MainActivity.this, at, len, speed, isPlaying);
        }

        @JavascriptInterface
        public void brightness(float level) {
            final float b = level < 0 ? -1f : Math.max(0.004f, Math.min(1f, level));
            brightSet = b;
            runOnUiThread(() -> {
                android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.screenBrightness = b;
                getWindow().setAttributes(lp);
            });
        }

        // how bright the screen is now, 0 to 1: what was set here, else the phone's own setting. That one goes to 255 on most
        // phones and to 1023, 2047, 4095 or 8191 on some. -1 when the phone doesn't say
        @JavascriptInterface
        public float brightnessNow() {
            float b = brightSet;
            if (b >= 0) return b;
            try {
                int v = android.provider.Settings.System.getInt(getContentResolver(), android.provider.Settings.System.SCREEN_BRIGHTNESS), max = 255;
                int id = android.content.res.Resources.getSystem().getIdentifier("config_screenBrightnessSettingMaximum", "integer", "android");
                if (id != 0) max = Math.max(max, android.content.res.Resources.getSystem().getInteger(id));
                while (v > max) max = max * 2 + 1;
                return Math.max(0f, Math.min(1f, v / (float) max));
            } catch (Exception e) { return -1f; }
        }

        @JavascriptInterface
        public float volume(float level) {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(android.content.Context.AUDIO_SERVICE);
            if (am == null) return 1f;
            int max = Math.max(1, am.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC));
            if (level < 0) return am.getStreamVolume(android.media.AudioManager.STREAM_MUSIC) / (float) max;
            int v = Math.max(0, Math.min(max, Math.round(level * max)));
            am.setStreamVolume(android.media.AudioManager.STREAM_MUSIC, v, 0);
            return v / (float) max;
        }

        @JavascriptInterface
        public void remoteVol(int v) { runOnUiThread(() -> laptopVolume(v)); }

        @JavascriptInterface
        public void pip() { runOnUiThread(MainActivity.this::enterPip); }

        // Settings > Export: a WebView cannot save a blob: link, so the page hands the text here. It goes into
        // Downloads/genretube (Android 10+, no permission needed) or the app's own Downloads folder (older phones).
        // Returns where it went, or "" when it failed.
        @JavascriptInterface
        public String saveText(String name, String text) {
            if (name == null || text == null || !name.matches("^[\\w.\\-]{1,64}\\.(json|gtb)$")) return "";
            try {
                byte[] b = text.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                if (android.os.Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues v = new android.content.ContentValues();
                    v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/json");
                    v.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS + "/genretube");
                    Uri u = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (u == null) return "";
                    try (java.io.OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) return ""; o.write(b); }
                    return "Downloads/genretube/" + name;
                }
                File dir = getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) return "";
                dir.mkdirs();
                File f = new File(dir, name);
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(b); }
                return f.getAbsolutePath();
            } catch (Exception e) {
                return "";
            }
        }

        // "Open in YouTube" when a video will not play here: only a YouTube watch link, opened outside the app
        // (inside, shouldOverrideUrlLoading would bring it straight back to genretube)
        @JavascriptInterface
        public void openExternal(String url) {
            if (url == null || !url.matches("^https://www\\.youtube\\.com/watch\\?v=[\\w-]{11}(&t=\\d+s)?$")) return;
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            runOnUiThread(() -> { try { startActivity(i); } catch (Exception ignored) { } });
        }

        @JavascriptInterface
        public void signIn() { runOnUiThread(() -> startActivityForResult(new Intent(MainActivity.this, SignInActivity.class), REQ_SIGNIN)); }

        @JavascriptInterface
        public void setAccount(String user, String page) { account(user, page); }

        @JavascriptInterface
        public void addAccount() { runOnUiThread(() -> startActivityForResult(new Intent(MainActivity.this, SignInActivity.class).putExtra("add", true), REQ_ADDACC)); }

        @JavascriptInterface
        public boolean signedIn() { return SignInActivity.signedIn(); }

        // signing out forgets every cookie the sign-in left (genretube keeps nothing of its own in cookies)
        @JavascriptInterface
        public void signOut() { account("0", ""); CookieManager cm = CookieManager.getInstance(); cm.removeAllCookies(ok -> cm.flush()); }

        // muted previews in the Feed play only on an unmetered connection (Wi-Fi), unless the person turns that off
        @JavascriptInterface
        public boolean unmetered() {
            try {
                android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
                if (cm == null || cm.getActiveNetwork() == null) return false;
                // Wi-Fi (or a cable) counts, even when Android flags it metered: many phones mark Wi-Fi networks and
                // hotspots metered by default, and the setting reads "On Wi-Fi", so previews never started
                android.net.NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
                if (nc != null && (nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) || nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_ETHERNET))) return true;
                return !cm.isActiveNetworkMetered();
            } catch (Exception e) { return false; }
        }
    }
}
