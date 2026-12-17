package io.github.baum97.terminus;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Binder;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StrikethroughSpan;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;

/**
 * Zeilen für die scrollbaren Listen der Widgets (Termine, Aufgaben, Karten).
 * Läuft nur, wenn der Startbildschirm die Liste neu braucht; sonst schläft es.
 */
public class WidgetService extends RemoteViewsService {

    static final String EVENTS = "events";
    static final String TODAY = "today";
    static final String TASKS = "tasks";
    static final String CARDS = "cards";

    /** Eigene Adresse je Widget und Inhalt, damit der Startbildschirm die Listen nicht verwechselt. */
    static Intent intent(Context ctx, String kind, int widgetId) {
        return new Intent(ctx, WidgetService.class)
            .putExtra("kind", kind)
            .setData(Uri.parse("terminus-widget://" + kind + "/" + widgetId));
    }

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext(), intent.getStringExtra("kind"));
    }

    static final class Factory implements RemoteViewsFactory {
        private final Context ctx;
        private final String kind;
        private List<RemoteViews> rows = new ArrayList<>();

        Factory(Context ctx, String kind) {
            this.ctx = ctx;
            this.kind = kind == null ? EVENTS : kind;
        }

        @Override public void onCreate() {}
        @Override public void onDestroy() { rows = new ArrayList<>(); }
        @Override public int getCount() { return rows.size(); }
        @Override public RemoteViews getViewAt(int position) { return position < rows.size() ? rows.get(position) : null; }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 6; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }

        @Override
        public void onDataSetChanged() {
            // Abfragen laufen mit den Rechten von Terminus, nicht mit denen des Startbildschirms
            long token = Binder.clearCallingIdentity();
            try {
                rows = rows(ctx, kind);
            } catch (Exception e) {
                rows = new ArrayList<>();
            } finally {
                Binder.restoreCallingIdentity(token);
            }
        }
    }

    static List<RemoteViews> rows(Context ctx, String kind) {
        switch (kind) {
            case TASKS: return taskRows(ctx);
            case CARDS: return cardRows(ctx);
            case TODAY: return eventRows(ctx, 7, 25, true);
            default: return eventRows(ctx, 14, 40, false);
        }
    }

    /* ---------- Termine ---------- */

    static List<RemoteViews> eventRows(Context ctx, int days, int max, boolean compact) {
        List<RemoteViews> out = new ArrayList<>();
        String today = WidgetData.todayIso();
        long now = System.currentTimeMillis();
        long dayStart = WidgetData.startOfToday().getTimeInMillis();
        String last = null;
        for (WidgetData.Ev e : WidgetData.events(ctx, days, max)) {
            if (!e.day.equals(last)) {
                last = e.day;
                out.add(dayRow(ctx, e.day, today, compact));
            }
            out.add(eventRow(ctx, e, today, now, dayStart));
        }
        return out;
    }

    private static RemoteViews dayRow(Context ctx, String day, String today, boolean compact) {
        RemoteViews r = new RemoteViews(ctx.getPackageName(), R.layout.w_row_day);
        String name = WidgetData.dayName(day, today);
        r.setTextViewText(R.id.r_day, name);
        // Neben dem großen Datum (Heute-Widget) wäre der heutige Wochentag doppelt
        boolean near = (name.equals("Heute") && !compact) || name.equals("Morgen");
        r.setTextViewText(R.id.r_day_sub, near ? WidgetData.weekday(day) : "");
        r.setOnClickFillInIntent(R.id.r_root, new Intent().putExtra("what", "day").putExtra("date", day));
        r.setContentDescription(R.id.r_root, name + (near ? ", " + WidgetData.weekday(day) : "") + ". Tippen öffnet den Tag.");
        return r;
    }

    private static RemoteViews eventRow(Context ctx, WidgetData.Ev e, String today, long now, long dayStart) {
        RemoteViews r = new RemoteViews(ctx.getPackageName(), R.layout.w_row_event);
        r.setInt(R.id.r_bar, "setColorFilter", e.color);
        r.setTextViewText(R.id.r_title, e.title);
        String when;
        boolean running = !e.allDay && e.begin <= now && e.end > now;
        if (e.allDay) {
            r.setTextViewText(R.id.r_time, "ganztägig");
            r.setTextViewTextSize(R.id.r_time, TypedValue.COMPLEX_UNIT_SP, 11);
            r.setViewVisibility(R.id.r_end, View.GONE);
            when = "ganztägig";
        } else if (e.begin < dayStart) {
            // Hat vor heute begonnen und läuft noch
            r.setTextViewText(R.id.r_time, "läuft");
            r.setTextViewText(R.id.r_end, endText(e, today));
            when = "läuft noch, " + endText(e, today);
        } else {
            r.setTextViewText(R.id.r_time, WidgetData.time(e.begin));
            r.setTextViewText(R.id.r_end, e.end > e.begin ? endText(e, today) : "");
            r.setViewVisibility(R.id.r_end, e.end > e.begin ? View.VISIBLE : View.GONE);
            when = WidgetData.time(e.begin) + (e.end > e.begin ? " " + endText(e, today) : "");
        }
        r.setViewVisibility(R.id.r_now, running ? View.VISIBLE : View.GONE);
        String sub = !e.location.isEmpty() ? e.location : e.calendar;
        r.setViewVisibility(R.id.r_sub_box, sub.isEmpty() ? View.GONE : View.VISIBLE);
        r.setViewVisibility(R.id.r_pin, e.location.isEmpty() ? View.GONE : View.VISIBLE);
        r.setTextViewText(R.id.r_sub, sub);
        r.setOnClickFillInIntent(R.id.r_root, new Intent().putExtra("what", "event").putExtra("date", e.day)
            .putExtra("eventId", String.valueOf(e.id)).putExtra("begin", String.valueOf(e.begin)));
        r.setContentDescription(R.id.r_root, WidgetData.dayName(e.day, today) + ", " + when + ": " + e.title
            + (running ? ", läuft gerade" : "") + (e.location.isEmpty() ? "" : ", Ort: " + e.location));
        return r;
    }

    private static String endText(WidgetData.Ev e, String today) {
        String endDay = WidgetData.iso(e.end - 1);
        if (endDay.equals(WidgetData.iso(e.begin)) || endDay.equals(today) && e.begin < WidgetData.startOfToday().getTimeInMillis()) {
            return "bis " + WidgetData.time(e.end);
        }
        String d = WidgetData.dayName(endDay, today).replaceFirst(",.*", "");
        return "bis " + (d.equals("Morgen") ? "morgen" : d);
    }

    /* ---------- Aufgaben ---------- */

    private static final int MAX_DONE = 15;

    static List<RemoteViews> taskRows(Context ctx) {
        List<RemoteViews> out = new ArrayList<>();
        WidgetData.TaskList l = WidgetData.taskList(ctx);
        String today = WidgetData.todayIso();
        int done = 0, shownDone = 0;
        for (WidgetData.Task t : l.items) if (t.done) done++;
        boolean header = false;
        for (WidgetData.Task t : l.items) {
            if (t.done) {
                if (shownDone >= MAX_DONE && !t.rolled) continue;
                if (!header) {
                    header = true;
                    RemoteViews h = new RemoteViews(ctx.getPackageName(), R.layout.w_row_day);
                    h.setTextViewText(R.id.r_day, "Erledigt");
                    h.setTextViewText(R.id.r_day_sub, String.valueOf(done));
                    h.setOnClickFillInIntent(R.id.r_root, new Intent().putExtra("noop", true));
                    out.add(h);
                }
                shownDone++;
            }
            out.add(taskRow(ctx, t, l, today));
            if (out.size() >= 70) break;
        }
        return out;
    }

    private static RemoteViews taskRow(Context ctx, WidgetData.Task t, WidgetData.TaskList l, String today) {
        RemoteViews r = new RemoteViews(ctx.getPackageName(), t.done ? R.layout.w_row_task_done : R.layout.w_row_task_open);
        if (t.done) {
            SpannableString s = new SpannableString(t.text);
            s.setSpan(new StrikethroughSpan(), 0, s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            r.setTextViewText(R.id.r_title, s);
        } else {
            r.setTextViewText(R.id.r_title, t.text);
        }
        List<String> meta = new ArrayList<>();
        if (t.rolled) meta.add("wieder dran: " + t.rolledTo);
        else {
            if (!t.prog.isEmpty()) meta.add(t.prog);
            if (!t.rep.isEmpty()) meta.add(t.rep);
        }
        r.setViewVisibility(R.id.r_meta_box, meta.isEmpty() ? View.GONE : View.VISIBLE);
        r.setViewVisibility(R.id.r_rep, t.rep.isEmpty() ? View.GONE : View.VISIBLE);
        r.setTextViewText(R.id.r_meta, android.text.TextUtils.join(" · ", meta));
        String chipText = "";
        if (!t.done) {
            String[] chip = WidgetData.dueChip(t.dueIso, today);
            if (chip != null) {
                int id = chip[0].equals("over") ? R.id.r_due_over : chip[0].equals("today") ? R.id.r_due_today : R.id.r_due_later;
                r.setTextViewText(id, chip[1]);
                r.setViewVisibility(id, View.VISIBLE);
                chipText = chip[0].equals("later") ? ", fällig " + chip[1] : ", " + chip[1] + (chip[0].equals("today") ? " fällig" : "");
            }
        }
        Intent fill = new Intent().putExtra("id", t.id).putExtra("done", t.done).putExtra("source", l.source);
        if (t.dueMs != null) fill.putExtra("due", (long) t.dueMs);
        if (t.rrule != null) fill.putExtra("rrule", t.rrule);
        if (t.notes != null) fill.putExtra("notes", t.notes);
        r.setOnClickFillInIntent(R.id.r_root, fill);
        List<String> spoken = new ArrayList<>();
        if (!t.prog.isEmpty()) spoken.add(t.prog.replace("/", " von ") + " Unterpunkten erledigt");
        if (!t.rep.isEmpty()) spoken.add(t.rep);
        String state = t.rolled ? "abgehakt, " + meta.get(0) + ". Tippen nimmt es zurück."
            : t.done ? "erledigt. Tippen macht es wieder offen." : "offen" + chipText + (spoken.isEmpty() ? "" : ", " + android.text.TextUtils.join(", ", spoken)) + ". Tippen hakt ab.";
        r.setContentDescription(R.id.r_root, t.text + ", " + state);
        return r;
    }

    /* ---------- Karten ---------- */

    static List<RemoteViews> cardRows(Context ctx) {
        List<RemoteViews> out = new ArrayList<>();
        String today = WidgetData.todayIso();
        String tomorrow = WidgetData.plusDays(today, 1);
        for (WidgetData.Card c : WidgetData.cards(ctx)) {
            RemoteViews r = new RemoteViews(ctx.getPackageName(), R.layout.w_row_card);
            r.setImageViewResource(R.id.r_icon, WidgetData.kindIcon(c.kind));
            r.setTextViewText(R.id.r_title, c.title);
            List<String> sub = new ArrayList<>();
            sub.add(WidgetData.kindName(c.kind));
            if (!c.date.isEmpty() && !c.date.equals(today) && !c.date.equals(tomorrow)) sub.add(WidgetData.dayName(c.date, today));
            if (!c.app.isEmpty()) sub.add(c.app);
            r.setTextViewText(R.id.r_sub, android.text.TextUtils.join(" · ", sub));
            r.setViewVisibility(R.id.r_chip_today, c.date.equals(today) ? View.VISIBLE : View.GONE);
            if (c.date.equals(tomorrow)) {
                r.setTextViewText(R.id.r_chip_soon, "Morgen");
                r.setViewVisibility(R.id.r_chip_soon, View.VISIBLE);
            }
            r.setOnClickFillInIntent(R.id.r_root, new Intent().putExtra("what", "ticket").putExtra("id", c.id));
            r.setContentDescription(R.id.r_root, c.title + ", " + android.text.TextUtils.join(", ", sub)
                + (c.date.equals(today) ? ", heute" : c.date.equals(tomorrow) ? ", morgen" : "") + ". Tippen zeigt die Karte groß und hell.");
            out.add(r);
        }
        return out;
    }
}
