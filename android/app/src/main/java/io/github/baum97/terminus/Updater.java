package io.github.baum97.terminus;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import com.getcapacitor.JSObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;

/**
 * Update aus der App: lädt die neue APK aus den GitHub-Releases von Terminus, prüft sie und
 * installiert sie über den Paketinstaller von Android. Ab Android 12 ohne weitere Nachfrage
 * (Terminus aktualisiert sich selbst), davor mit einem Tipp auf „Aktualisieren“.
 * Einmalig nötig: die Erlaubnis „Unbekannte Apps installieren“ für Terminus.
 */
final class Updater {
    private Updater() {}

    // Nur Dateien aus den eigenen Releases (siehe www/js/config.js, repo)
    static final String REPO = "Baum97/terminus";
    static final String ACTION_STATUS = "io.github.baum97.terminus.UPDATE_STATUS";
    static final String PREFS = "terminus";
    private static final long MAX_BYTES = 150L * 1024 * 1024;

    interface Listener {
        void onStatus(JSObject status);
    }

    static volatile Listener listener;
    private static volatile boolean running;

    static void emit(String state, String message, int percent) {
        JSObject s = new JSObject();
        s.put("state", state);
        if (message != null) s.put("message", message);
        if (percent >= 0) s.put("percent", percent);
        Listener l = listener;
        if (l != null) l.onStatus(s);
    }

    static boolean allowed(Context ctx) {
        return Build.VERSION.SDK_INT < 26 || ctx.getPackageManager().canRequestPackageInstalls();
    }

    static boolean validUrl(String url) {
        return url != null && url.startsWith("https://github.com/" + REPO + "/releases/download/") && url.endsWith(".apk") && !url.contains("..");
    }

    /** Startet Laden und Installieren im Hintergrund. false, wenn schon ein Update läuft. */
    static synchronized boolean start(Context ctx, String url) {
        if (running) return false;
        running = true;
        Context app = ctx.getApplicationContext();
        new Thread(() -> {
            File apk = new File(app.getCacheDir(), "update.apk");
            try {
                download(url, apk);
                emit("check", null, -1);
                verify(app, apk);
                emit("install", null, -1);
                install(app, apk);
            } catch (Exception e) {
                apk.delete();
                emit("error", e.getMessage() != null ? e.getMessage() : "Das Update hat nicht geklappt.", -1);
            } finally {
                running = false;
            }
        }, "terminus-update").start();
        return true;
    }

    private static void download(String url, File target) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(20_000);
        c.setReadTimeout(30_000);
        c.setRequestProperty("Accept", "application/octet-stream");
        try {
            int code = c.getResponseCode();
            if (code != 200) throw new IOException("Download nicht möglich (GitHub antwortet " + code + ").");
            long total = c.getContentLengthLong();
            if (total > MAX_BYTES) throw new IOException("Die Datei ist unerwartet groß.");
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(target)) {
                byte[] buf = new byte[64 * 1024];
                long done = 0;
                int last = -1;
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    done += n;
                    if (done > MAX_BYTES) throw new IOException("Die Datei ist unerwartet groß.");
                    int pct = total > 0 ? (int) (done * 100 / total) : -1;
                    if (pct != last && (pct < 0 || pct % 2 == 0)) {
                        last = pct;
                        emit("download", null, pct);
                    }
                }
            }
        } catch (java.net.UnknownHostException | java.net.SocketTimeoutException e) {
            throw new IOException("Keine Verbindung zu GitHub. Später noch einmal versuchen.");
        } finally {
            c.disconnect();
        }
    }

    // Nur Terminus selbst, nur neuer, nur mit demselben Schlüssel (das prüft Android ohnehin; hier gibt es eine klare Meldung)
    @SuppressWarnings("deprecation")
    private static void verify(Context ctx, File apk) throws IOException {
        PackageManager pm = ctx.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo neu = pm.getPackageArchiveInfo(apk.getPath(), flags);
        if (neu == null) throw new IOException("Die geladene Datei ist keine gültige App.");
        if (!ctx.getPackageName().equals(neu.packageName)) throw new IOException("Die geladene Datei ist nicht Terminus.");
        PackageInfo alt;
        try {
            alt = pm.getPackageInfo(ctx.getPackageName(), flags);
        } catch (PackageManager.NameNotFoundException e) {
            throw new IOException("Terminus ist nicht installiert.");
        }
        long neuCode = Build.VERSION.SDK_INT >= 28 ? neu.getLongVersionCode() : neu.versionCode;
        long altCode = Build.VERSION.SDK_INT >= 28 ? alt.getLongVersionCode() : alt.versionCode;
        if (neuCode <= altCode) throw new IOException("Diese Version ist schon installiert.");
        Signature[] a = signers(alt);
        Signature[] b = signers(neu);
        if (a != null && b != null && !Arrays.equals(a, b)) {
            throw new IOException("Die neue Version ist mit einem anderen Schlüssel signiert. Terminus einmal deinstallieren und die neue Version neu installieren (vorher Sicherung erstellen).");
        }
    }

    @SuppressWarnings("deprecation")
    private static Signature[] signers(PackageInfo p) {
        if (Build.VERSION.SDK_INT >= 28) return p.signingInfo == null ? null : p.signingInfo.getApkContentsSigners();
        return p.signatures;
    }

    private static void install(Context ctx, File apk) throws IOException {
        PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(ctx.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("terminus.apk", 0, apk.length())) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            }
            // Merker: nach dem Neustart einmal „Terminus ist aktualisiert“ melden
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("update_pending", true).apply();
            Intent status = new Intent(ctx, UpdateReceiver.class).setAction(ACTION_STATUS);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            session.commit(PendingIntent.getBroadcast(ctx, 3, status, flags).getIntentSender());
        } catch (IOException | RuntimeException e) {
            installer.abandonSession(id);
            throw e instanceof IOException ? (IOException) e : new IOException("Android hat die Installation abgelehnt.");
        } finally {
            apk.delete();
        }
    }
}
