package app.genretube;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/* Optional sign-in to YouTube, on Google's own page. genretube never sees the password: Google's page takes it,
   and the session cookies it sets stay in this phone's cookie store. The app uses them only to read your YouTube
   home feed (MainActivity.ytAuth adds them to that one request); the pages' scripts never get them. */
public class SignInActivity extends Activity {
    static final String START = "https://accounts.google.com/ServiceLogin?service=youtube&uilel=3&passive=true&hl=en"
            + "&continue=" + Uri.encode("https://www.youtube.com/signin?action_handle_signin=true&app=m&hl=en&next=https%3A%2F%2Fm.youtube.com%2F");
    // after Google has signed you in, this sets the same session on YouTube
    static final String YT_HANDOFF = "https://www.youtube.com/signin?action_handle_signin=true&app=m&hl=en&next=https%3A%2F%2Fm.youtube.com%2F";
    // a second Google account next to the one already signed in (Settings, Switch account)
    static final String ADD = "https://accounts.google.com/AddSession?service=youtube&uilel=3&hl=en&continue=" + Uri.encode(YT_HANDOFF);
    WebView wv;
    boolean done, handed, add;
    String lastUrl = "";
    long since = System.currentTimeMillis();
    final android.os.Handler tick = new android.os.Handler(android.os.Looper.getMainLooper());

    // signed in to Google itself (the account step is over), whatever country domain Google used
    static boolean googleIn() {
        CookieManager cm = CookieManager.getInstance();
        for (String u : new String[]{"https://accounts.google.com", "https://www.google.com", "https://accounts.google.co.in"}) {
            String ck = cm.getCookie(u);
            if (ck != null && (ck.contains("SID=") || ck.contains("__Secure-1PSID="))) return true;
        }
        return false;
    }

    void finishOk() {
        if (done) return;
        done = true;
        tick.removeCallbacksAndMessages(null);
        // a moment more on YouTube's page: it is still setting the rest of its cookies when the first one appears
        tick.postDelayed(() -> { CookieManager.getInstance().flush(); setResult(RESULT_OK); finish(); }, 1500);
    }

    // checked every second, not only when a page finishes: some of Google's last pages never finish loading
    final Runnable poll = new Runnable() {
        @Override public void run() {
            if (done || wv == null) return;
            if (!add && signedIn()) { finishOk(); return; }
            String u = wv.getUrl() == null ? "" : wv.getUrl();
            String h = Uri.parse(u).getHost() == null ? "" : Uri.parse(u).getHost();
            // adding one: the first is signed in all along, so it is over only once Google has gone on to YouTube
            if (add) {
                if (onYouTube(u)) { finishOk(); return; }
                if (!handed && h.endsWith("google.com") && !h.startsWith("accounts.")) { handed = true; wv.loadUrl(YT_HANDOFF); }
                tick.postDelayed(this, 1000);
                return;
            }
            // Google is done with you (after 2-step, "skip" on its extra prompts) but never went on to YouTube: go there
            boolean onLogin = h.startsWith("accounts.google.") && (u.contains("/signin") || u.contains("/ServiceLogin") || u.contains("/challenge") || u.contains("/v3/"));
            // or it sits on one of its own pages for 6 seconds (the hang after "skip"): go there too
            if (!u.equals(lastUrl)) { lastUrl = u; since = System.currentTimeMillis(); }
            boolean stuck = System.currentTimeMillis() - since > 6000;
            if (!handed && googleIn() && (!onLogin || stuck)) { handed = true; wv.loadUrl(YT_HANDOFF); }
            tick.postDelayed(this, 1000);
        }
    };

    static boolean onYouTube(String u) {
        String h = Uri.parse(u == null ? "" : u).getHost();
        return h != null && (h.equals("youtube.com") || h.endsWith(".youtube.com")) && !h.startsWith("accounts.") && !u.contains("/signin");
    }

    static boolean signedIn() {
        String ck = CookieManager.getInstance().getCookie("https://www.youtube.com");
        return ck != null && (ck.contains("SAPISID=") || ck.contains("__Secure-3PAPISID="));
    }

    int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        add = getIntent().getBooleanExtra("add", false);
        getWindow().setStatusBarColor(Color.BLACK);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.BLACK);
        root.setFitsSystemWindows(true);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(16), dp(8), dp(8), dp(8));
        TextView t = new TextView(this);
        t.setText(Words.t(this, "Sign in to YouTube. Your session stays on this phone."));
        t.setTextColor(0xFFB4B4B4);
        t.setTextSize(13);
        bar.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        Button cancel = new Button(this);
        cancel.setText(Words.t(this, "Cancel"));
        cancel.setAllCaps(false);
        cancel.setTextColor(Color.WHITE);
        cancel.setBackgroundColor(Color.TRANSPARENT);
        cancel.setOnClickListener(v -> { setResult(RESULT_CANCELED); finish(); });
        bar.addView(cancel);
        root.addView(bar);

        wv = new WebView(this);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // Google refuses sign-in from pages it recognises as an app's embedded browser ("; wv"):
        // present the phone's own Chrome user agent, which this WebView is built from
        s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")").replaceAll(" Version/\\d+(\\.\\d+)*", ""));
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true);
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                // every web page stays here: sign-in goes through Google's country domains (accounts.google.co.in) and
                // blocking one left the page hanging. Only app links (intent:, market:) are ignored.
                String sc = req.getUrl().getScheme();
                return !("https".equals(sc) || "http".equals(sc));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (add ? onYouTube(url) : signedIn()) finishOk();
            }
        });
        root.addView(wv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        // someone asking to sign in isn't signed in: a session YouTube no longer takes would otherwise pass for a new one,
        // and this page would close before Google had asked anything
        if (!add && signedIn()) CookieManager.getInstance().removeAllCookies(ok -> { if (wv != null) wv.loadUrl(START); });
        else wv.loadUrl(add ? ADD : START);
        tick.postDelayed(poll, 1000);
    }

    @Override
    public void onBackPressed() {
        if (wv != null && wv.canGoBack()) wv.goBack();
        else { setResult(RESULT_CANCELED); super.onBackPressed(); }
    }

    @Override
    protected void onDestroy() {
        tick.removeCallbacksAndMessages(null);
        if (wv != null) { wv.stopLoading(); wv.destroy(); wv = null; }
        super.onDestroy();
    }
}
