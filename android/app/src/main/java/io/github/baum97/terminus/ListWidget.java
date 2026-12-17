package io.github.baum97.terminus;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Startbildschirm-Widget: die gewählte Liste aus Terminus (z. B. Einkauf) zum Abhaken.
 * Geteilte Listen (Tasks.org/OpenTasks) liest das Widget direkt und hakt dort ab, so erscheint auch,
 * was andere eintragen. Lokale Listen legt Terminus hier ab (setListWidget); Häkchen holt die App beim Öffnen ab.
 */
public class ListWidget extends AppWidgetProvider {

    static final String PREFS = "terminus_list_widget";
    static final String ACTION_TOGGLE = "io.github.baum97.terminus.LIST_TOGGLE";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context, id));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.list_list);
        Widgets.watch(context);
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
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (!ACTION_TOGGLE.equals(intent.getAction()) || intent.getStringExtra("id") == null) return;
        PendingResult done = goAsync();
        Context app = context.getApplicationContext();
        new Thread(() -> {
            try {
                toggle(app, intent);
                Widgets.refresh(app);
            } finally {
                done.finish();
            }
        }, "terminus-widgets").start();
    }

    static void refresh(Context context) {
        Widgets.refresh(context);
    }

    static JSONObject state(Context context) {
        try {
            return new JSONObject(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("state", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** Abhaken oder zurücknehmen. Wiederkehrende Aufgaben rücken auf den nächsten Termin, statt erledigt zu werden. */
    static void toggle(Context ctx, Intent in) {
        String id = in.getStringExtra("id");
        boolean wasDone = in.getBooleanExtra("done", false);
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONObject st = state(ctx);
            String[] p = "d".equals(st.optString("source")) ? WidgetData.writableProvider(ctx) : null;
            if (p != null) {
                long tid = Long.parseLong(id);
                JSONObject rolled = WidgetData.rolled(ctx);
                JSONObject r = rolled.optJSONObject(id);
                String rrule = in.getStringExtra("rrule");
                String key = WidgetData.repeatKey(rrule);
                if (r != null) {
                    // Zweiter Tipp: Weiterrücken zurücknehmen
                    Tasks.setDue(ctx, p[0], tid, r.has("due") ? r.getLong("due") : null);
                    if (r.has("notes")) Tasks.setNotes(ctx, p[0], tid, r.getString("notes"));
                    if (r.has("rrule")) Tasks.setRepeat(ctx, p[0], tid, r.getString("rrule"));
                    rolled.remove(id);
                } else if (!wasDone && !key.isEmpty() && in.hasExtra("due")) {
                    long due = in.getLongExtra("due", 0);
                    long next = WidgetData.nextDue(due, key, WidgetData.todayIso());
                    String notes = in.getStringExtra("notes");
                    String reset = WidgetData.resetChecklist(notes);
                    Tasks.setDue(ctx, p[0], tid, next);
                    if (notes != null && !notes.equals(reset)) Tasks.setNotes(ctx, p[0], tid, reset);
                    JSONObject mark = new JSONObject().put("due", due).put("next", next).put("until", System.currentTimeMillis() + 10 * 60_000L).put("rrule", rrule);
                    if (notes != null && !notes.equals(reset)) mark.put("notes", notes);
                    rolled.put(id, mark);
                } else {
                    Tasks.setDone(ctx, p[0], tid, !wasDone);
                }
                WidgetData.saveRolled(ctx, rolled);
                return;
            }
            // Lokale Liste: Stand hier merken, die App übernimmt die Häkchen beim nächsten Öffnen
            JSONArray items = st.optJSONArray("items");
            boolean done = !wasDone;
            for (int i = 0; items != null && i < items.length(); i++) {
                JSONObject it = items.getJSONObject(i);
                if (id.equals(it.optString("id"))) it.put("done", done);
            }
            JSONObject changes = new JSONObject(prefs.getString("changes", "{}"));
            changes.put(id, done);
            prefs.edit().putString("state", st.toString()).putString("changes", changes.toString()).apply();
        } catch (Exception ignored) {}
    }

    static RemoteViews build(Context ctx, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_list);
        String k = "list/" + id + "/";
        WidgetData.TaskList l = WidgetData.taskList(ctx);
        int open = l.open(), done = l.items.size() - open;
        v.setTextViewText(R.id.list_title, l.known ? l.name : "Liste");
        String sub = !l.known ? "Noch keine Liste gewählt"
            : l.items.isEmpty() ? "Leer"
            : open == 0 ? "Alles erledigt"
            : open + " offen" + (done > 0 ? " · " + done + " erledigt" : "");
        v.setTextViewText(R.id.list_sub, sub);
        v.setOnClickPendingIntent(R.id.list_head, Widgets.open(ctx, k + "head", "tasks"));
        v.setContentDescription(R.id.list_head, (l.known ? l.name : "Liste") + ", " + sub + ". In Terminus öffnen.");
        v.setOnClickPendingIntent(R.id.list_add, Widgets.open(ctx, k + "add", "new", "tab", WidgetService.TASKS));

        v.setRemoteAdapter(R.id.list_list, WidgetService.intent(ctx, WidgetService.TASKS, id));
        v.setEmptyView(R.id.list_list, R.id.w_empty);
        v.setPendingIntentTemplate(R.id.list_list, Widgets.toggleTemplate(ctx, k + "toggle"));
        if (!l.known) {
            Widgets.empty(v, R.drawable.ic_w_task_soft, "Noch keine Liste", "Wähle in Terminus unter Aufgaben eine Liste, z. B. Einkauf.",
                "Listen öffnen", Widgets.open(ctx, k + "empty", "tasks"));
        } else {
            Widgets.empty(v, R.drawable.ic_w_check_pen, "Alles erledigt", null, "Eintrag hinzufügen",
                Widgets.open(ctx, k + "empty", "new", "tab", WidgetService.TASKS));
        }
        v.setViewVisibility(R.id.list_add, l.known ? View.VISIBLE : View.GONE);
        return v;
    }
}
