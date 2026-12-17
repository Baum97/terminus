package io.github.baum97.terminus;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract.Instances;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Daten für die Startbildschirm-Widgets: Termine aus dem Handykalender, die Liste zum Abhaken
 * (Tasks.org live, lokale Listen aus dem Stand der App) und die Karten aus der Wallet.
 * Liest nur, was gerade gebraucht wird; nichts läuft im Hintergrund weiter.
 */
final class WidgetData {
    private WidgetData() {}

    static final String PREFS = "terminus_widgets";
    static final Locale DE = Locale.GERMANY;
    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");

    /* ---------- Termine ---------- */

    static final class Ev {
        long id, begin, end;
        boolean allDay;
        String title, location, calendar, day;
        int color;
    }

    static boolean calendarAllowed(Context ctx) {
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED;
    }

    static Calendar startOfToday() {
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c;
    }

    /** ISO-Datum (lokal) eines Zeitpunkts. */
    static String iso(long ms) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", DE);
        return f.format(new Date(ms));
    }

    static String isoUtc(long ms) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", DE);
        f.setTimeZone(UTC);
        return f.format(new Date(ms));
    }

    static String todayIso() {
        return iso(System.currentTimeMillis());
    }

    static String plusDays(String iso, int n) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", DE);
            f.setTimeZone(UTC);
            Calendar c = Calendar.getInstance(UTC);
            c.setTime(f.parse(iso));
            c.add(Calendar.DAY_OF_MONTH, n);
            return f.format(c.getTime());
        } catch (Exception e) {
            return iso;
        }
    }

    /**
     * Kommende Termine ab jetzt (bereits beendete fallen weg), sortiert nach Tag, ganztägige zuerst.
     * Mehrtägige erscheinen am heutigen Tag, solange sie laufen.
     */
    static List<Ev> events(Context ctx, int days, int max) {
        List<Ev> out = new ArrayList<>();
        if (!calendarAllowed(ctx)) return out;
        long now = System.currentTimeMillis();
        Calendar from = startOfToday();
        Calendar to = (Calendar) from.clone();
        to.add(Calendar.DAY_OF_MONTH, days);
        Uri.Builder b = Instances.CONTENT_URI.buildUpon();
        ContentUris.appendId(b, from.getTimeInMillis());
        ContentUris.appendId(b, to.getTimeInMillis());
        String[] projection = { Instances.EVENT_ID, Instances.TITLE, Instances.BEGIN, Instances.END, Instances.ALL_DAY,
            Instances.EVENT_LOCATION, Instances.DISPLAY_COLOR, Instances.CALENDAR_DISPLAY_NAME };
        String today = iso(now);
        try (Cursor c = ctx.getContentResolver().query(b.build(), projection, Instances.VISIBLE + "=1", null, Instances.BEGIN + " ASC")) {
            while (c != null && c.moveToNext()) {
                Ev e = new Ev();
                e.id = c.getLong(0);
                e.title = c.isNull(1) || c.getString(1).trim().isEmpty() ? "Termin" : c.getString(1).trim();
                e.begin = c.getLong(2);
                e.end = c.getLong(3);
                e.allDay = c.getInt(4) == 1;
                e.location = c.isNull(5) ? "" : c.getString(5).trim();
                e.color = c.isNull(6) ? 0xFF2F43CF : (0xFF000000 | c.getInt(6));
                e.calendar = c.isNull(7) ? "" : c.getString(7);
                if (e.allDay) {
                    // Ganztägig: in UTC gespeichert, Ende exklusiv
                    e.day = isoUtc(e.begin);
                    String last = plusDays(isoUtc(e.end), -1);
                    if (last.compareTo(today) < 0) continue;
                    if (e.day.compareTo(today) < 0) e.day = today;
                } else {
                    if (e.end <= now && e.end > e.begin) continue;
                    if (e.end == e.begin && e.begin < now) continue;
                    e.day = e.begin < from.getTimeInMillis() ? today : iso(e.begin);
                }
                out.add(e);
            }
        } catch (Exception ignored) {}
        out.sort((x, y) -> {
            int d = x.day.compareTo(y.day);
            if (d != 0) return d;
            if (x.allDay != y.allDay) return x.allDay ? -1 : 1;
            return Long.compare(x.begin, y.begin);
        });
        return out.size() > max ? out.subList(0, max) : out;
    }

    /** Wann sich die Termin-Anzeige von selbst ändert: Ende des nächsten laufenden Termins, Beginn des nächsten, Mitternacht. */
    static long nextChange(List<Ev> evs) {
        long now = System.currentTimeMillis();
        Calendar midnight = startOfToday();
        midnight.add(Calendar.DAY_OF_MONTH, 1);
        long next = midnight.getTimeInMillis();
        for (Ev e : evs) {
            if (e.allDay) continue;
            if (e.begin > now) next = Math.min(next, e.begin);
            if (e.end > now) next = Math.min(next, e.end);
        }
        return next;
    }

    /** "Heute", "Morgen" oder "Fr., 18. Dez." */
    static String dayName(String iso, String today) {
        if (iso.equals(today)) return "Heute";
        if (iso.equals(plusDays(today, 1))) return "Morgen";
        try {
            SimpleDateFormat p = new SimpleDateFormat("yyyy-MM-dd", DE);
            return new SimpleDateFormat("EE, d. MMM", DE).format(p.parse(iso)).replace("..", ".");
        } catch (Exception e) {
            return iso;
        }
    }

    /** Wochentag für die Zeile unter "Heute"/"Morgen". */
    static String weekday(String iso) {
        try {
            SimpleDateFormat p = new SimpleDateFormat("yyyy-MM-dd", DE);
            return new SimpleDateFormat("EEEE", DE).format(p.parse(iso));
        } catch (Exception e) {
            return "";
        }
    }

    static String time(long ms) {
        return new SimpleDateFormat("HH:mm", DE).format(new Date(ms));
    }

    /* ---------- Liste zum Abhaken ---------- */

    static final class Task {
        String id, text, dueIso = "", prog = "", rep = "", notes, rrule;
        Long dueMs;
        boolean done, rolled;
        String rolledTo = "";
    }

    static final class TaskList {
        String name = "Liste", source = "l", listId = "";
        boolean known;
        List<Task> items = new ArrayList<>();
        int open() {
            int n = 0;
            for (Task t : items) if (!t.done) n++;
            return n;
        }
    }

    static String[] writableProvider(Context ctx) {
        String[] p = Tasks.find(ctx);
        if (p == null) return null;
        String perm = p[0].equals("org.tasks.opentasks") ? "org.tasks.permission.WRITE_TASKS" : "org.dmfs.permission.WRITE_TASKS";
        return ContextCompat.checkSelfPermission(ctx, perm) == PackageManager.PERMISSION_GRANTED ? p : null;
    }

    private static String[] readableProvider(Context ctx) {
        String[] p = Tasks.find(ctx);
        if (p == null) return null;
        String perm = p[0].equals("org.tasks.opentasks") ? "org.tasks.permission.READ_TASKS" : "org.dmfs.permission.READ_TASKS";
        return ContextCompat.checkSelfPermission(ctx, perm) == PackageManager.PERMISSION_GRANTED ? p : null;
    }

    /** Die in Terminus gewählte Liste. Geteilte Listen (Tasks.org) kommen frisch aus dem Anbieter. */
    static TaskList taskList(Context ctx) {
        TaskList l = new TaskList();
        JSONObject st = ListWidget.state(ctx);
        JSONArray snap = st.optJSONArray("items");
        if (snap == null) return l;
        l.known = true;
        l.name = st.optString("name", "Liste");
        l.source = st.optString("source", "l");
        l.listId = st.optString("listId", "");
        String[] p = "d".equals(l.source) ? readableProvider(ctx) : null;
        if (p != null) {
            try {
                long listId = Long.parseLong(l.listId.replaceFirst("^d:", ""));
                JSONArray live = Tasks.items(ctx, p[0], listId);
                JSONObject rolled = rolled(ctx);
                for (int i = 0; i < live.length(); i++) {
                    JSONObject o = live.getJSONObject(i);
                    Task t = new Task();
                    t.id = o.optString("id");
                    t.text = o.optString("text", "");
                    t.done = o.optBoolean("done");
                    t.notes = o.isNull("notes") ? "" : o.optString("notes", "");
                    t.rrule = o.optString("rrule", "");
                    if (o.has("due") && !o.isNull("due")) {
                        t.dueMs = o.getLong("due");
                        t.dueIso = isoUtc(t.dueMs);
                    }
                    t.prog = progress(t.notes);
                    t.rep = repeatName(t.rrule);
                    JSONObject r = rolled.optJSONObject(t.id);
                    if (r != null) {
                        t.rolled = true;
                        t.done = true;
                        t.rolledTo = dayName(isoUtc(r.optLong("next")), todayIso());
                    }
                    l.items.add(t);
                }
                sortOpenFirst(l.items);
                return l;
            } catch (Exception ignored) {
                l.items.clear();
            }
        }
        for (int i = 0; i < snap.length(); i++) {
            JSONObject o = snap.optJSONObject(i);
            if (o == null) continue;
            Task t = new Task();
            t.id = o.optString("id");
            t.text = o.optString("text", "");
            t.done = o.optBoolean("done");
            t.dueIso = o.optString("dueIso", "");
            t.prog = o.optString("prog", "");
            t.rep = o.optString("rep", "");
            l.items.add(t);
        }
        sortOpenFirst(l.items);
        return l;
    }

    private static void sortOpenFirst(List<Task> items) {
        List<Task> open = new ArrayList<>(), done = new ArrayList<>();
        for (Task t : items) (t.done ? done : open).add(t);
        items.clear();
        items.addAll(open);
        items.addAll(done);
    }

    private static final Pattern CHECK = Pattern.compile("^\\s*(?:[-*+]\\s*)?\\[([ xX])\\]\\s+(.+?)\\s*$|^\\s*([☐☑✓])\\s*(.+?)\\s*$");

    /** "2/5", wenn die Beschreibung eine Checkliste enthält. */
    static String progress(String notes) {
        if (notes == null || notes.isEmpty()) return "";
        int all = 0, done = 0;
        for (String line : notes.split("\\r?\\n")) {
            Matcher m = CHECK.matcher(line);
            if (!m.matches()) continue;
            all++;
            if (m.group(1) != null ? !" ".equals(m.group(1)) : !"☐".equals(m.group(3))) done++;
        }
        return all == 0 ? "" : done + "/" + all;
    }

    /** Alle Unterpunkte wieder offen (für den nächsten Durchgang einer wiederkehrenden Aufgabe). */
    static String resetChecklist(String notes) {
        if (notes == null) return null;
        StringBuilder sb = new StringBuilder();
        for (String line : notes.split("\\r?\\n", -1)) {
            if (sb.length() > 0) sb.append('\n');
            sb.append(line.replaceFirst("^(\\s*(?:[-*+]\\s*)?)\\[[xX]\\]", "$1[ ]").replaceFirst("^(\\s*)[☑✓]", "$1☐"));
        }
        return sb.toString();
    }

    /** Einfache Wiederholungen, wie Terminus sie anlegt: d, w, 2w, m, y; sonst "". */
    static String repeatKey(String rule) {
        if (rule == null || rule.isEmpty()) return "";
        String freq = "", interval = "1";
        for (String part : rule.replaceFirst("(?i)^RRULE:", "").split(";")) {
            String[] kv = part.split("=", 2);
            if (kv.length != 2) continue;
            String k = kv[0].trim().toUpperCase(Locale.ROOT), v = kv[1].trim().toUpperCase(Locale.ROOT);
            if (k.equals("COUNT") || k.equals("UNTIL") || k.equals("BYSETPOS") || (k.equals("BYDAY") && v.contains(","))) return "";
            if (k.equals("FREQ")) freq = v;
            if (k.equals("INTERVAL")) interval = v;
        }
        if (freq.equals("DAILY") && interval.equals("1")) return "d";
        if (freq.equals("WEEKLY") && interval.equals("1")) return "w";
        if (freq.equals("WEEKLY") && interval.equals("2")) return "2w";
        if (freq.equals("MONTHLY") && interval.equals("1")) return "m";
        if (freq.equals("YEARLY") && interval.equals("1")) return "y";
        return "";
    }

    static String repeatName(String rule) {
        switch (repeatKey(rule)) {
            case "d": return "täglich";
            case "w": return "wöchentlich";
            case "2w": return "alle 2 Wochen";
            case "m": return "monatlich";
            case "y": return "jährlich";
            default: return rule == null || rule.isEmpty() ? "" : "wiederkehrend";
        }
    }

    /**
     * Nächste Fälligkeit nach dem Abhaken (wie in der App): ab der alten weiterzählen, bis sie nach heute liegt.
     * Monatlich vom 31. landet in kürzeren Monaten am Monatsende. Ergebnis: Mitternacht UTC.
     */
    static long nextDue(long due, String key, String today) {
        Calendar start = Calendar.getInstance(UTC);
        start.setTimeInMillis(due);
        int y = start.get(Calendar.YEAR), mo = start.get(Calendar.MONTH), d = start.get(Calendar.DAY_OF_MONTH);
        for (int k = 1; k < 5000; k++) {
            Calendar c = Calendar.getInstance(UTC);
            c.clear();
            if (key.equals("m") || key.equals("y")) {
                c.set(y, mo, 1);
                c.add(Calendar.MONTH, key.equals("m") ? k : 12 * k);
                c.set(Calendar.DAY_OF_MONTH, Math.min(d, c.getActualMaximum(Calendar.DAY_OF_MONTH)));
            } else {
                c.set(y, mo, d);
                c.add(Calendar.DAY_OF_MONTH, (key.equals("d") ? 1 : key.equals("w") ? 7 : 14) * k);
            }
            if (isoUtc(c.getTimeInMillis()).compareTo(today) > 0) return c.getTimeInMillis();
        }
        return due;
    }

    /** Aufgaben, die das Widget eben weitergerückt hat: kurz als abgehakt zeigen, ein zweiter Tipp nimmt es zurück. */
    static JSONObject rolled(Context ctx) {
        try {
            JSONObject all = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("rolled", "{}"));
            long now = System.currentTimeMillis();
            JSONArray names = all.names();
            for (int i = 0; names != null && i < names.length(); i++) {
                if (all.getJSONObject(names.getString(i)).optLong("until") < now) all.remove(names.getString(i));
            }
            return all;
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static void saveRolled(Context ctx, JSONObject rolled) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("rolled", rolled.toString()).apply();
    }

    /** "überfällig", "heute", "morgen", "Fr., 18.12." mit Art (over/today/later). */
    static String[] dueChip(String dueIso, String today) {
        if (dueIso == null || dueIso.isEmpty()) return null;
        if (dueIso.compareTo(today) < 0) return new String[] { "over", "überfällig" };
        if (dueIso.equals(today)) return new String[] { "today", "heute" };
        if (dueIso.equals(plusDays(today, 1))) return new String[] { "later", "morgen" };
        try {
            SimpleDateFormat p = new SimpleDateFormat("yyyy-MM-dd", DE);
            return new String[] { "later", new SimpleDateFormat("EE, d.M.", DE).format(p.parse(dueIso)).replace("..", ".") };
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------- Karten (Wallet) ---------- */

    static final class Card {
        String id, title, date = "", kind = "", app = "";
    }

    static void saveWallet(Context ctx, JSONArray items) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("wallet", items.toString()).putBoolean("wallet_known", true).apply();
    }

    static boolean walletKnown(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("wallet_known", false);
    }

    /** Heute und kommende nach Datum, dann die ohne Datum (Ausweise, Kundenkarten). Abgelaufene fallen weg. */
    static List<Card> cards(Context ctx) {
        List<Card> dated = new ArrayList<>(), undated = new ArrayList<>();
        String today = todayIso();
        try {
            JSONArray a = new JSONArray(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("wallet", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                Card c = new Card();
                c.id = o.optString("id");
                c.title = o.optString("title", "Ticket");
                c.date = o.optString("date", "");
                c.kind = o.optString("kind", "");
                c.app = o.optString("appLabel", "");
                if (c.date.isEmpty()) undated.add(c);
                else if (c.date.compareTo(today) >= 0) dated.add(c);
            }
        } catch (Exception ignored) {}
        dated.sort((x, y) -> x.date.compareTo(y.date));
        dated.addAll(undated);
        return dated;
    }

    static String kindName(String kind) {
        switch (kind) {
            case "ticket": return "Fahrkarte";
            case "flug": return "Bordkarte";
            case "event": return "Eintrittskarte";
            case "karte": return "Karte";
            default: return "Dokument";
        }
    }

    static int kindIcon(String kind) {
        switch (kind) {
            case "ticket": return R.drawable.ic_w_train_pen;
            case "flug": return R.drawable.ic_w_plane_pen;
            case "event": return R.drawable.ic_w_ticket_pen;
            case "karte": return R.drawable.ic_w_idcard_pen;
            default: return R.drawable.ic_w_file_pen;
        }
    }

    /* ---------- Kopfzeile ---------- */

    static String headDate() {
        return new SimpleDateFormat("EEEE, d. MMMM", DE).format(new Date());
    }

    /** Für schmale Widgets: "Do., 17. Dez." */
    static String headDateShort() {
        return new SimpleDateFormat("EE, d. MMM", DE).format(new Date()).replace("..", ".");
    }

    /** Kurzer Überblick unter dem Datum, z. B. "2 Termine heute · 3 Aufgaben offen". */
    static String summary(Context ctx, List<Ev> evs) {
        return summary(ctx, evs, false);
    }

    /** compact: "2 Termine · 5 offen" für schmale Widgets. */
    static String summary(Context ctx, List<Ev> evs, boolean compact) {
        String today = todayIso();
        int ev = 0;
        for (Ev e : evs) if (e.day.equals(today)) ev++;
        List<String> parts = new ArrayList<>();
        if (calendarAllowed(ctx)) {
            if (compact) parts.add(ev == 0 ? "Heute frei" : ev == 1 ? "1 Termin" : ev + " Termine");
            else parts.add(ev == 0 ? "Heute keine Termine mehr" : ev == 1 ? "1 Termin heute" : ev + " Termine heute");
        }
        TaskList l = taskList(ctx);
        int open = l.open();
        if (l.known && open > 0) parts.add(compact ? open + " offen" : open == 1 ? "1 Aufgabe offen" : open + " Aufgaben offen");
        return android.text.TextUtils.join(" · ", parts);
    }
}
