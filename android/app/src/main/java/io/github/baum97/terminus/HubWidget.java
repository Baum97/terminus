package io.github.baum97.terminus;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.util.List;

/**
 * Terminus-Widget mit Tabs: Termine, Aufgaben, Karten. Oben Datum und Überblick, daneben
 * „Zettel fotografieren“ und „Neu“ (passend zum gewählten Tab). Jedes Widget merkt sich seinen Tab.
 */
public class HubWidget extends AppWidgetProvider {

    static final String ACTION_TAB = "io.github.baum97.terminus.HUB_TAB";
    static final int EVENTS = 0, TASKS = 1, CARDS = 2;

    private static final int[] TAB = { R.id.hub_tab0, R.id.hub_tab1, R.id.hub_tab2 };
    private static final int[] TAB_ICON = { R.id.hub_tab0_icon, R.id.hub_tab1_icon, R.id.hub_tab2_icon };
    private static final int[] TAB_OFF = { R.id.hub_tab0_off, R.id.hub_tab1_off, R.id.hub_tab2_off };
    private static final int[] TAB_ON = { R.id.hub_tab0_on, R.id.hub_tab1_on, R.id.hub_tab2_on };
    private static final int[] ICON_OFF = { R.drawable.ic_w_calendar_soft, R.drawable.ic_w_task_soft, R.drawable.ic_w_wallet_soft };
    private static final int[] ICON_ON = { R.drawable.ic_w_calendar_onpen, R.drawable.ic_w_task_onpen, R.drawable.ic_w_wallet_onpen };
    private static final String[] NAMES = { "Termine", "Aufgaben", "Karten" };
    private static final String[] KINDS = { WidgetService.EVENTS, WidgetService.TASKS, WidgetService.CARDS };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        List<WidgetData.Ev> evs = WidgetData.events(context, 2, 60);
        for (int id : ids) manager.updateAppWidget(id, build(context, id, evs));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.hub_list);
        Widgets.watch(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        manager.updateAppWidget(id, build(context, id, null));
    }

    @Override
    public void onEnabled(Context context) {
        Widgets.watch(context);
    }

    @Override
    public void onDisabled(Context context) {
        Widgets.watch(context);
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        android.content.SharedPreferences.Editor e = context.getSharedPreferences(WidgetData.PREFS, Context.MODE_PRIVATE).edit();
        for (int id : ids) e.remove("tab_" + id);
        e.apply();
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (!ACTION_TAB.equals(intent.getAction())) return;
        int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        int tab = intent.getIntExtra("tab", EVENTS);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return;
        context.getSharedPreferences(WidgetData.PREFS, Context.MODE_PRIVATE).edit().putInt("tab_" + id, tab).apply();
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        m.updateAppWidget(id, build(context, id, null));
        m.notifyAppWidgetViewDataChanged(id, R.id.hub_list);
    }

    static int tab(Context ctx, int id) {
        int t = ctx.getSharedPreferences(WidgetData.PREFS, Context.MODE_PRIVATE).getInt("tab_" + id, EVENTS);
        return t < 0 || t > 2 ? EVENTS : t;
    }

    static RemoteViews build(Context ctx, int id, List<WidgetData.Ev> evs) {
        int tab = tab(ctx, id);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_hub);
        if (evs == null) evs = WidgetData.events(ctx, 2, 60);
        String k = "hub/" + id + "/";

        // Kopf: Datum und kurzer Überblick; Tippen öffnet Terminus. Schmal: kürzer, ohne Symbole in den Tabs
        boolean narrow = width(ctx, id) < 290;
        v.setTextViewText(R.id.hub_date, narrow ? WidgetData.headDateShort() : WidgetData.headDate());
        String summary = WidgetData.summary(ctx, evs, narrow);
        v.setTextViewText(R.id.hub_summary, summary);
        v.setViewVisibility(R.id.hub_summary, summary.isEmpty() ? View.GONE : View.VISIBLE);
        v.setOnClickPendingIntent(R.id.hub_head, Widgets.open(ctx, k + "head", "home"));
        v.setContentDescription(R.id.hub_head, WidgetData.headDate() + (summary.isEmpty() ? "" : ". " + summary) + ". Terminus öffnen.");
        v.setOnClickPendingIntent(R.id.hub_cam, Widgets.open(ctx, k + "cam", "camera"));
        v.setOnClickPendingIntent(R.id.hub_add, Widgets.open(ctx, k + "add", "new", "tab", KINDS[tab]));
        v.setContentDescription(R.id.hub_add, tab == EVENTS ? "Termin eintragen" : tab == TASKS ? "Aufgabe hinzufügen" : "Karte in die Wallet legen");

        // Tabs: der gewählte ist gefüllt; schmale Widgets zeigen nur die Wörter
        boolean icons = !narrow;
        for (int i = 0; i < 3; i++) {
            boolean on = i == tab;
            v.setInt(TAB[i], "setBackgroundResource", on ? R.drawable.w_tab_on : R.drawable.w_tab_off);
            v.setImageViewResource(TAB_ICON[i], on ? ICON_ON[i] : ICON_OFF[i]);
            v.setViewVisibility(TAB_ICON[i], icons ? View.VISIBLE : View.GONE);
            v.setViewVisibility(TAB_OFF[i], on ? View.GONE : View.VISIBLE);
            v.setViewVisibility(TAB_ON[i], on ? View.VISIBLE : View.GONE);
            v.setContentDescription(TAB[i], NAMES[i] + (on ? ", ausgewählt" : ", Tab"));
            Intent t = new Intent(ctx, HubWidget.class).setAction(ACTION_TAB)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).putExtra("tab", i);
            t.setData(Widgets.key(k + "tab" + i));
            v.setOnClickPendingIntent(TAB[i], android.app.PendingIntent.getBroadcast(ctx, 0, t,
                android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT));
        }

        // Inhalt des Tabs
        v.setRemoteAdapter(R.id.hub_list, WidgetService.intent(ctx, KINDS[tab], id));
        v.setEmptyView(R.id.hub_list, R.id.w_empty);
        v.setPendingIntentTemplate(R.id.hub_list, tab == TASKS ? Widgets.toggleTemplate(ctx, k + "toggle") : Widgets.openTemplate(ctx, k + "open"));
        if (tab == EVENTS) {
            if (!WidgetData.calendarAllowed(ctx)) {
                Widgets.empty(v, R.drawable.ic_w_calendar_soft, "Kalender freigeben",
                    "Dann siehst du hier deine Termine.", "In Terminus freigeben", Widgets.open(ctx, k + "empty", "calendar"));
            } else {
                Widgets.empty(v, R.drawable.ic_w_calcheck_pen, "Zwei Wochen ohne Termine",
                    "Neues trägst du mit + ein.", null, null);
            }
        } else if (tab == TASKS) {
            WidgetData.TaskList l = WidgetData.taskList(ctx);
            if (!l.known) {
                Widgets.empty(v, R.drawable.ic_w_task_soft, "Noch keine Liste",
                    "Wähle in Terminus unter Aufgaben eine Liste, z. B. Einkauf.", "Listen öffnen", Widgets.open(ctx, k + "empty", "tasks"));
            } else {
                Widgets.empty(v, R.drawable.ic_w_check_pen, "Alles erledigt",
                    "„" + l.name + "“ ist leer.", "Eintrag hinzufügen", Widgets.open(ctx, k + "empty", "new", "tab", WidgetService.TASKS));
            }
        } else {
            Widgets.empty(v, R.drawable.ic_w_ticket_pen, "Noch keine Karten",
                "Leg Tickets, Bordkarten und Kundenkarten in die Wallet – hier sind sie mit einem Tipp da.",
                "Zur Wallet", Widgets.open(ctx, k + "empty", "wallet"));
        }
        return v;
    }

    /** Breite des Widgets in dp (kleinste Angabe des Startbildschirms). */
    static int width(Context ctx, int id) {
        try {
            Bundle o = AppWidgetManager.getInstance(ctx).getAppWidgetOptions(id);
            int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
            return w == 0 ? 320 : w;
        } catch (Exception e) {
            return 320;
        }
    }
}
