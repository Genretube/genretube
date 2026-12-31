package app.genretube;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.media.AudioRecordingConfiguration;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Another app took the sound (an ad with sound in a game, a clip in a feed): the song stops, which is right, but Android
 * never hands the sound back after that kind of stop, so it stayed stopped after the ad was over. The page says when it was
 * stopped by something else than the person (gt-native.js, waitQuiet); from then on this listens until the phone has gone
 * quiet, and asks the page to play on. It gives up after three minutes, when the headphones come off, and when the person
 * plays or pauses something in the meantime (the page says so). Everything here runs on the main thread.
 */
final class QuietWait {
    static final long LIMIT = 3 * 60_000L, LOOK = 700, SETTLE = 1500, UNHEARD = 6000, OLD = 3000, AGAIN = 20_000;
    static final Handler H = new Handler(Looper.getMainLooper());
    /** waiting to play on: the playing-now service keeps the phone awake for it, and its notification stays */
    static volatile boolean waiting;

    private QuietWait() { }

    static Context app;
    static Runnable onQuiet;
    static long from, until, quietAt, lastBack;
    static boolean heard, fresh;
    static int runs;
    // what makes sound or listens, by number, and since when. An ad is a new sound that comes and goes: once it has, a sound
    // that already went on together with the song (a game's own music) doesn't hold it back. With no new sound at all, one
    // of those from before took over (a silent clip given its sound: Android doesn't say which are silent), so all must stop
    static final Map<Integer, Long> players = new HashMap<>(), mics = new HashMap<>();
    static final Set<Integer> before = new HashSet<>(), micsBefore = new HashSet<>();
    static Object playCb, micCb;
    static BroadcastReceiver noisy;

    // ---------- while the playing-now service lives: keep track of who makes sound ----------
    static void attach(Context c) {
        app = c.getApplicationContext();
        AudioManager am = am();
        if (am == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 26 && playCb == null) {
                AudioManager.AudioPlaybackCallback cb = new AudioManager.AudioPlaybackCallback() {
                    @Override public void onPlaybackConfigChanged(List<AudioPlaybackConfiguration> l) { notePlayers(l); }
                };
                am.registerAudioPlaybackCallback(cb, H);
                playCb = cb;
                notePlayers(am.getActivePlaybackConfigurations());
            }
            if (Build.VERSION.SDK_INT >= 24 && micCb == null) {
                AudioManager.AudioRecordingCallback cb = new AudioManager.AudioRecordingCallback() {
                    @Override public void onRecordingConfigChanged(List<AudioRecordingConfiguration> l) { noteMics(l); }
                };
                am.registerAudioRecordingCallback(cb, H);
                micCb = cb;
                noteMics(am.getActiveRecordingConfigurations());
            }
        } catch (Exception e) { /* then only what is heard at the time counts */ }
    }

    static void detach() {
        stop();
        AudioManager am = am();
        try { if (Build.VERSION.SDK_INT >= 26 && playCb != null) am.unregisterAudioPlaybackCallback((AudioManager.AudioPlaybackCallback) playCb); } catch (Exception e) { /* gone */ }
        try { if (Build.VERSION.SDK_INT >= 24 && micCb != null) am.unregisterAudioRecordingCallback((AudioManager.AudioRecordingCallback) micCb); } catch (Exception e) { /* gone */ }
        playCb = null; micCb = null;
        players.clear(); mics.clear();
    }

    static AudioManager am() { return app == null ? null : (AudioManager) app.getSystemService(Context.AUDIO_SERVICE); }

    // ---------- the wait ----------
    /** The song was stopped by another app: call back once the phone is quiet again. */
    static void start(Context c, Runnable back) {
        app = c.getApplicationContext();
        long now = SystemClock.elapsedRealtime();
        // stopped again right after playing on, over and over (clip after clip in a feed): wait longer each time, then let it be
        runs = lastBack > 0 && now - lastBack < AGAIN ? runs + 1 : 0;
        if (runs > 2) { stop(); return; }
        onQuiet = back;
        from = now; until = now + LIMIT; quietAt = 0; heard = false; fresh = false;
        before.clear(); micsBefore.clear();
        for (Map.Entry<Integer, Long> e : players.entrySet()) if (now - e.getValue() >= OLD) before.add(e.getKey());
        for (Map.Entry<Integer, Long> e : mics.entrySet()) if (now - e.getValue() >= OLD) micsBefore.add(e.getKey());
        waiting = true;
        if (noisy == null) {
            BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { giveUp(); } };   // headphones out: not out loud
            try { app.registerReceiver(r, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)); noisy = r; } catch (Exception e) { /* without it */ }
        }
        H.removeCallbacks(LOOKER);
        H.postDelayed(LOOKER, LOOK);
        PlaybackService.update(app);
    }

    /** The person played or paused something, or the app goes: nothing plays on by itself any more. */
    static void stop() {
        waiting = false; onQuiet = null;
        H.removeCallbacks(LOOKER);
        if (noisy != null) { try { app.unregisterReceiver(noisy); } catch (Exception e) { /* gone */ } noisy = null; }
    }

    static void giveUp() { boolean was = waiting; stop(); if (was) PlaybackService.update(app); }

    static final Runnable LOOKER = QuietWait::look;

    static void look() {
        if (!waiting) return;
        long now = SystemClock.elapsedRealtime();
        if (now > until) { giveUp(); return; }
        // in the first moments it may only be the song itself, dying away
        if (loud()) { if (fresh || now - from > 2500) heard = true; quietAt = 0; }
        else if (quietAt == 0) quietAt = now;
        // an ad may take the sound seconds before its own begins: until something was heard, a quiet phone says little
        else if (now - quietAt >= (heard ? SETTLE : UNHEARD) << runs) {
            Runnable r = onQuiet;
            stop();
            lastBack = now;
            if (r != null) r.run();
            H.postDelayed(() -> PlaybackService.update(app), 8000);   // awake until the song really plays; then its own state counts
            return;
        }
        H.postDelayed(LOOKER, LOOK);
    }

    static boolean loud() {
        AudioManager am = am();
        if (am == null) return true;
        try {
            if (am.getMode() != AudioManager.MODE_NORMAL) return true;   // ringing, or a call
            if (Build.VERSION.SDK_INT >= 24) {
                noteMics(am.getActiveRecordingConfigurations());
                for (Integer id : mics.keySet()) if (!micsBefore.contains(id)) return true;   // a voice message, the assistant listening
            }
            if (Build.VERSION.SDK_INT < 26) return am.isMusicActive();
            notePlayers(am.getActivePlaybackConfigurations());
            for (Integer id : players.keySet()) if (!before.contains(id)) { fresh = true; return true; }
            return !fresh && !players.isEmpty();
        } catch (Exception e) { return true; }
    }

    // ---------- who makes sound ----------
    static final Pattern PIID = Pattern.compile("piid:(\\d+)");

    static void notePlayers(List<AudioPlaybackConfiguration> l) {
        if (Build.VERSION.SDK_INT < 26 || l == null) return;
        long now = SystemClock.elapsedRealtime();
        Map<Integer, Long> was = new HashMap<>(players);
        players.clear();
        for (AudioPlaybackConfiguration c : l) {
            if (!counts(c.getAudioAttributes())) continue;
            Matcher m = PIID.matcher(String.valueOf(c));
            int id = m.find() ? Integer.parseInt(m.group(1)) : -1;
            Long since = was.get(id);
            players.put(id, since != null && id >= 0 ? since : (Long) now);   // one that can't be told apart never counts as having been there before
        }
    }

    static boolean counts(AudioAttributes a) {
        if (a == null) return true;
        switch (a.getUsage()) {
            case AudioAttributes.USAGE_NOTIFICATION: case AudioAttributes.USAGE_NOTIFICATION_EVENT: case AudioAttributes.USAGE_ASSISTANCE_SONIFICATION:
            case AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY: case AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE: return false;
            default: return true;
        }
    }

    static void noteMics(List<AudioRecordingConfiguration> l) {
        if (Build.VERSION.SDK_INT < 24 || l == null) return;
        long now = SystemClock.elapsedRealtime();
        Map<Integer, Long> was = new HashMap<>(mics);
        mics.clear();
        for (AudioRecordingConfiguration c : l) {
            int src = c.getClientAudioSource();
            if (src != MediaRecorder.AudioSource.DEFAULT && src != MediaRecorder.AudioSource.MIC && src != MediaRecorder.AudioSource.CAMCORDER
                && src != MediaRecorder.AudioSource.VOICE_RECOGNITION && src != MediaRecorder.AudioSource.VOICE_COMMUNICATION && src != MediaRecorder.AudioSource.UNPROCESSED) continue;
            Long since = was.get(c.getClientAudioSessionId());
            mics.put(c.getClientAudioSessionId(), since != null ? since : (Long) now);
        }
    }
}
