package app.genretube;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

/**
 * The words Android draws itself (notifications, the lock screen, widgets, the share sheet's title), in the app's language.
 * The page hands over the few it needs from its own dictionary (app/lang.js, GTNative.words); in English, or before the
 * app was opened once, the English in the code shows. {} in a phrase is a name or a number.
 */
final class Words {
    private static final String PREFS = "gt_words";
    private static volatile JSONObject map;

    private Words() { }

    private static JSONObject map(Context c) {
        JSONObject m = map;
        if (m != null || c == null) return m;
        try { m = new JSONObject(c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("m", "{}")); } catch (Exception e) { m = new JSONObject(); }
        map = m;
        return m;
    }

    static String t(Context c, String en) {
        JSONObject m = map(c);
        String s = m == null ? "" : m.optString(en, "");
        return s.isEmpty() ? en : s;
    }

    static String f(Context c, String en, String v) { return t(c, en).replace("{}", v == null ? "" : v); }

    /** true when the words changed */
    static boolean set(Context c, String json) {
        if (json == null || json.length() > 20000) return false;
        SharedPreferences p = c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (json.equals(p.getString("m", "{}"))) return false;
        try { map = new JSONObject(json); } catch (Exception e) { return false; }
        p.edit().putString("m", json).apply();
        return true;
    }
}
