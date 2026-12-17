package io.github.baum97.terminus;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.CalendarContract;
import java.util.List;

/**
 * Gemeinsames für alle Startbildschirm-Widgets: neu zeichnen und sparsam aktuell halten.
 *
 * Statt alle 30 Minuten das Handy zu wecken, reagieren die Widgets nur auf echte Änderungen:
 * - Kalender oder Tasks.org ändern sich → Android meldet es gebündelt (WidgetSync, kein Dauerlauf)
 * - ein Termin beginnt oder endet, Mitternacht → ein Wecker, der das Handy nicht aufweckt (WidgetTick)
 * - Terminus selbst ändert etwas → sofort
 */
final class Widgets {
    private Widgets() {}

    static final int JOB_ID = 7101;
    static final String ACTION_TICK = "io.github.baum97.terminus.WIDGET_TICK";

    private static int[] ids(Context ctx, Class<?> provider) {
        try {
            return AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, provider));
        } catch (Exception e) {
            return new int[0];
        }
    }

    static boolean any(Context ctx) {
        return ids(ctx, HubWidget.class).length + ids(ctx, TerminusWidget.class).length + ids(ctx, ListWidget.class).length > 0;
    }

    private static boolean anyCalendar(Context ctx) {
        return ids(ctx, HubWidget.class).length + ids(ctx, TerminusWidget.class).length > 0;
    }

    /** Alle Widgets neu zeichnen (Kopf und Listen). Günstig: ein paar kleine Abfragen. */
    static void refresh(Context ctx) {
        Context app = ctx.getApplicationContext();
        AppWidgetManager m = AppWidgetManager.getInstance(app);
        int[] hub = ids(app, HubWidget.class), today = ids(app, TerminusWidget.class), list = ids(app, ListWidget.class);
        if (hub.length + today.length + list.length == 0) return;
        List<WidgetData.Ev> evs = hub.length + today.length > 0 ? WidgetData.events(app, 2, 60) : null;
        try {
            for (int id : hub) m.updateAppWidget(id, HubWidget.build(app, id, evs));
            for (int id : today) m.updateAppWidget(id, TerminusWidget.build(app, id));
            for (int id : list) m.updateAppWidget(id, ListWidget.build(app, id));
            if (hub.length > 0) m.notifyAppWidgetViewDataChanged(hub, R.id.hub_list);
            if (today.length > 0) m.notifyAppWidgetViewDataChanged(today, R.id.today_list);
            if (list.length > 0) m.notifyAppWidgetViewDataChanged(list, R.id.list_list);
        } catch (Exception ignored) {}
        if (evs != null) tick(app, evs);
    }

    /** Beobachtung von Kalender und Tasks.org anmelden (nur solange es Widgets gibt). */
    static void watch(Context ctx) {
        Context app = ctx.getApplicationContext();
        JobScheduler js = (JobScheduler) app.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        if (!any(app)) {
            js.cancel(JOB_ID);
            tickCancel(app);
            return;
        }
        JobInfo.Builder b = new JobInfo.Builder(JOB_ID, new ComponentName(app, WidgetSync.class));
        int n = 0;
        if (WidgetData.calendarAllowed(app)) {
            b.addTriggerContentUri(new JobInfo.TriggerContentUri(CalendarContract.CONTENT_URI, JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS));
            n++;
        }
        String[] p = Tasks.find(app);
        if (p != null && ids(app, ListWidget.class).length + ids(app, HubWidget.class).length > 0) {
            b.addTriggerContentUri(new JobInfo.TriggerContentUri(Uri.parse("content://" + p[0]), JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS));
            n++;
        }
        if (n == 0) {
            js.cancel(JOB_ID);
            return;
        }
        // Viele Änderungen hintereinander (z. B. beim Abgleich mit DAVx⁵) ergeben ein einziges Neuzeichnen
        b.setTriggerContentUpdateDelay(3_000);
        b.setTriggerContentMaxDelay(20_000);
        try {
            js.schedule(b.build());
        } catch (Exception ignored) {}
    }

    private static PendingIntent tickIntent(Context ctx) {
        Intent i = new Intent(ctx, WidgetTick.class).setAction(ACTION_TICK);
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Nächster Zeitpunkt, an dem sich die Termin-Anzeige von selbst ändert. Weckt das Handy nicht. */
    private static void tick(Context ctx, List<WidgetData.Ev> evs) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        if (!anyCalendar(ctx)) {
            am.cancel(tickIntent(ctx));
            return;
        }
        long at = Math.max(WidgetData.nextChange(evs), System.currentTimeMillis() + 60_000) + 2_000;
        am.set(AlarmManager.RTC, at, tickIntent(ctx));
    }

    private static void tickCancel(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(tickIntent(ctx));
    }

    /* ---------- Sprünge in die App ---------- */

    private static int mutable() {
        return Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
    }

    /** Öffnet Terminus an einer Stelle: what = calendar, tasks, wallet, day, new, camera … */
    static PendingIntent open(Context ctx, String key, String what, String... kv) {
        Intent i = new Intent(ctx, MainActivity.class).setAction(TerminusPlugin.ACTION_WIDGET).setData(key(key)).putExtra("what", what);
        for (int k = 0; k + 1 < kv.length; k += 2) i.putExtra(kv[k], kv[k + 1]);
        return PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Jede Schaltfläche bekommt ihre eigene Adresse, damit Android die Sprünge nicht zusammenlegt. */
    static Uri key(String key) {
        return Uri.parse("terminus-widget://tap/" + key);
    }

    /** Vorlage für Zeilen, die Terminus öffnen; die Zeile ergänzt, wohin. */
    static PendingIntent openTemplate(Context ctx, String key) {
        Intent i = new Intent(ctx, MainActivity.class).setAction(TerminusPlugin.ACTION_WIDGET).setData(key(key));
        return PendingIntent.getActivity(ctx, 0, i, mutable() | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Vorlage für Zeilen zum Abhaken (ohne die App zu öffnen). */
    static PendingIntent toggleTemplate(Context ctx, String key) {
        Intent i = new Intent(ctx, ListWidget.class).setAction(ListWidget.ACTION_TOGGLE).setData(key(key));
        return PendingIntent.getBroadcast(ctx, 0, i, mutable() | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Leerer Zustand: Symbol, Überschrift, Satz und auf Wunsch ein Knopf. */
    static void empty(android.widget.RemoteViews v, int icon, String title, String text, String button, PendingIntent action) {
        v.setImageViewResource(R.id.w_empty_icon, icon);
        v.setTextViewText(R.id.w_empty_title, title);
        v.setTextViewText(R.id.w_empty_text, text);
        v.setViewVisibility(R.id.w_empty_text, text == null || text.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE);
        v.setTextViewText(R.id.w_empty_btn, button == null ? "" : button);
        v.setViewVisibility(R.id.w_empty_btn, button == null ? android.view.View.GONE : android.view.View.VISIBLE);
        if (action != null) v.setOnClickPendingIntent(R.id.w_empty_btn, action);
    }
}
