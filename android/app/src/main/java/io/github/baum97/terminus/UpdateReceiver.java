package io.github.baum97.terminus;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

/**
 * Rückmeldung des Paketinstallers (Updater) und „Terminus ist aktualisiert“ nach dem Update.
 * Android beendet Terminus beim Installieren; die Benachrichtigung öffnet die neue Version.
 */
public class UpdateReceiver extends BroadcastReceiver {

    private static final String CHANNEL = "update";
    private static final int NOTIFICATION_ID = 7002;

    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            // Nach jedem Update: Widgets sofort im neuen Aussehen zeichnen und die Beobachtung neu anmelden
            try {
                Widgets.refresh(context);
                Widgets.watch(context);
            } catch (Exception ignored) {}
            SharedPreferences p = context.getSharedPreferences(Updater.PREFS, Context.MODE_PRIVATE);
            if (!p.getBoolean("update_pending", false)) return;
            p.edit().remove("update_pending").apply();
            notifyUpdated(context);
            return;
        }
        if (!Updater.ACTION_STATUS.equals(action)) return;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            // Älteres Android (oder Bedingungen nicht erfüllt): Android fragt einmal nach
            Intent confirm = Build.VERSION.SDK_INT >= 33 ? intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class) : intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    context.startActivity(confirm);
                    Updater.emit("confirm", null, -1);
                    return;
                } catch (Exception ignored) {}
            }
            Updater.emit("error", "Android hat die Installation nicht angeboten.", -1);
            return;
        }
        if (status == PackageInstaller.STATUS_SUCCESS) {
            Updater.emit("done", null, -1);
            return;
        }
        context.getSharedPreferences(Updater.PREFS, Context.MODE_PRIVATE).edit().remove("update_pending").apply();
        Updater.emit(status == PackageInstaller.STATUS_FAILURE_ABORTED ? "aborted" : "error", message(status), -1);
    }

    private static String message(int status) {
        switch (status) {
            case PackageInstaller.STATUS_FAILURE_ABORTED:
                return "Update abgebrochen.";
            case PackageInstaller.STATUS_FAILURE_STORAGE:
                return "Zu wenig Speicher für das Update.";
            case PackageInstaller.STATUS_FAILURE_CONFLICT:
            case PackageInstaller.STATUS_FAILURE_INCOMPATIBLE:
                return "Diese Version passt nicht zur installierten (anderer Schlüssel). Terminus einmal deinstallieren und neu installieren, vorher Sicherung erstellen.";
            case PackageInstaller.STATUS_FAILURE_BLOCKED:
                return "Android hat das Update blockiert.";
            default:
                return "Das Update hat nicht geklappt.";
        }
    }

    private static void notifyUpdated(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Updates", NotificationManager.IMPORTANCE_DEFAULT));
        }
        String name = "";
        try {
            name = context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException ignored) {}
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(context, 4, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_shortcut_camera)
            .setContentTitle("Terminus ist aktualisiert")
            .setContentText(name == null || name.isEmpty() ? "Tippen zum Öffnen" : "Version " + name + " · Tippen zum Öffnen")
            .setContentIntent(pi)
            .setAutoCancel(true);
        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, b.build());
        } catch (SecurityException ignored) {}
    }
}
