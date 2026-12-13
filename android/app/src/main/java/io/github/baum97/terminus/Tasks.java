package io.github.baum97.terminus;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

// Listen und Aufgaben über die offene OpenTasks-Schnittstelle. Bereitgestellt von Tasks.org,
// OpenTasks oder jtx Board; DAVx⁵ gleicht sie per CalDAV (VTODO) mit dem Anbieter ab.
final class Tasks {
    private Tasks() {}

    // Anbieter in der Reihenfolge, in der Terminus sie nutzt: Schnittstelle → Berechtigungs-Alias
    static final String[][] PROVIDERS = {
        { "org.tasks.opentasks", "tasksOrg", "Tasks.org" },
        { "org.dmfs.tasks", "tasksDmfs", "OpenTasks" },
    };

    static final int STATUS_NEEDS_ACTION = 0;
    static final int STATUS_COMPLETED = 2;

    static String[] find(Context ctx) {
        for (String[] p : PROVIDERS) {
            if (ctx.getPackageManager().resolveContentProvider(p[0], 0) != null) return p;
        }
        return null;
    }

    private static Uri lists(String authority) {
        return Uri.parse("content://" + authority + "/tasklists");
    }

    private static Uri tasks(String authority) {
        return Uri.parse("content://" + authority + "/tasks");
    }

    static JSArray taskLists(Context ctx, String authority) {
        JSArray out = new JSArray();
        String[] projection = { "_id", "list_name", "list_color", "account_name", "account_type" };
        try (Cursor c = ctx.getContentResolver().query(lists(authority), projection, "visible=1", null, "list_name")) {
            while (c != null && c.moveToNext()) {
                JSObject l = new JSObject();
                l.put("id", String.valueOf(c.getLong(0)));
                l.put("name", c.getString(1));
                l.put("color", String.format("#%06X", 0xFFFFFF & c.getInt(2)));
                l.put("account", c.getString(3));
                l.put("accountType", c.getString(4));
                out.put(l);
            }
        }
        return out;
    }

    static JSArray items(Context ctx, String authority, long listId) {
        try {
            return items(ctx, authority, listId, true);
        } catch (RuntimeException e) {
            // Ältere Anbieter kennen die Spalte für Wiederholungen nicht
            return items(ctx, authority, listId, false);
        }
    }

    private static JSArray items(Context ctx, String authority, long listId, boolean withRule) {
        JSArray out = new JSArray();
        String[] projection = withRule
            ? new String[] { "_id", "title", "status", "due", "description", "rrule" }
            : new String[] { "_id", "title", "status", "due", "description" };
        String where = "list_id=? AND _deleted=0 AND status!=3";
        try (Cursor c = ctx.getContentResolver().query(tasks(authority), projection, where, new String[] { String.valueOf(listId) }, "status ASC, _id ASC")) {
            while (c != null && c.moveToNext()) {
                JSObject t = new JSObject();
                t.put("id", String.valueOf(c.getLong(0)));
                t.put("text", c.getString(1));
                t.put("done", c.getInt(2) == STATUS_COMPLETED);
                if (!c.isNull(3)) t.put("due", c.getLong(3));
                t.put("notes", c.getString(4));
                if (withRule && !c.isNull(5)) t.put("rrule", c.getString(5));
                out.put(t);
            }
        }
        return out;
    }

    // Offene Aufgaben aller Listen, die bis zu diesem Zeitpunkt fällig sind (für den Morgen-Überblick)
    static java.util.List<String[]> dueUntil(Context ctx, String authority, long until) {
        java.util.List<String[]> out = new java.util.ArrayList<>();
        String[] projection = { "title", "due" };
        String where = "_deleted=0 AND status!=2 AND status!=3 AND due IS NOT NULL AND due<?";
        try (Cursor c = ctx.getContentResolver().query(tasks(authority), projection, where, new String[] { String.valueOf(until) }, "due ASC")) {
            while (c != null && c.moveToNext()) out.add(new String[] { c.getString(0), String.valueOf(c.getLong(1)) });
        }
        return out;
    }

    // Unterpunkte stehen als Markdown-Checkliste ("- [ ] Milch") in der Beschreibung
    static long add(Context ctx, String authority, long listId, String title, Long due, String notes) {
        ContentValues v = new ContentValues();
        v.put("list_id", listId);
        v.put("title", title);
        v.put("status", STATUS_NEEDS_ACTION);
        if (notes != null && !notes.isEmpty()) v.put("description", notes);
        if (due != null) {
            v.put("due", due);
            v.put("is_allday", 1);
            v.put("tz", "UTC");
        }
        Uri uri = ctx.getContentResolver().insert(tasks(authority), v);
        return uri == null ? -1 : ContentUris.parseId(uri);
    }

    static void setDone(Context ctx, String authority, long id, boolean done) {
        ContentValues v = new ContentValues();
        v.put("status", done ? STATUS_COMPLETED : STATUS_NEEDS_ACTION);
        v.put("percent_complete", done ? 100 : 0);
        if (done) v.put("completed", System.currentTimeMillis());
        else v.putNull("completed");
        ctx.getContentResolver().update(ContentUris.withAppendedId(tasks(authority), id), v, null, null);
    }

    // Fälligkeit als ganzer Tag (Mitternacht UTC), null entfernt sie
    static void setDue(Context ctx, String authority, long id, Long due) {
        ContentValues v = new ContentValues();
        if (due == null) {
            v.putNull("due");
            v.putNull("rrule");
        } else {
            v.put("due", due);
            v.put("is_allday", 1);
            v.put("tz", "UTC");
        }
        ctx.getContentResolver().update(ContentUris.withAppendedId(tasks(authority), id), v, null, null);
    }

    // Wiederholung als RRULE ("FREQ=WEEKLY"); leer entfernt sie
    static void setRepeat(Context ctx, String authority, long id, String rrule) {
        ContentValues v = new ContentValues();
        if (rrule == null || rrule.isEmpty()) v.putNull("rrule");
        else v.put("rrule", rrule);
        ctx.getContentResolver().update(ContentUris.withAppendedId(tasks(authority), id), v, null, null);
    }

    static void setNotes(Context ctx, String authority, long id, String notes) {
        ContentValues v = new ContentValues();
        if (notes == null || notes.isEmpty()) v.putNull("description");
        else v.put("description", notes);
        ctx.getContentResolver().update(ContentUris.withAppendedId(tasks(authority), id), v, null, null);
    }

    static void delete(Context ctx, String authority, long id) {
        ContentResolver r = ctx.getContentResolver();
        r.delete(ContentUris.withAppendedId(tasks(authority), id), null, null);
    }
}
