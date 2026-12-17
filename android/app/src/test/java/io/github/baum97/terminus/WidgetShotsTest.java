package io.github.baum97.terminus;

import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Application;
import android.appwidget.AppWidgetManager;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.pm.ProviderInfo;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.CalendarContract.Instances;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.RemoteViews;
import androidx.test.core.app.ApplicationProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

/**
 * Zeichnet die Startbildschirm-Widgets mit Beispieldaten als Bilder (hell und dunkel, breit und schmal),
 * damit sich das Aussehen ohne Handy prüfen lässt. Bilder: app/build/widget-shots/
 */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 34, qualifiers = "w411dp-h891dp-xhdpi")
public class WidgetShotsTest {

    private Context ctx;
    private final File out = new File("build/widget-shots");

    /** Kalender mit Terminen rund um jetzt. */
    public static class FakeCalendar extends ContentProvider {
        @Override public boolean onCreate() { return true; }
        @Override public String getType(Uri uri) { return null; }
        @Override public Uri insert(Uri uri, ContentValues v) { return null; }
        @Override public int delete(Uri uri, String s, String[] a) { return 0; }
        @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }

        @Override
        public Cursor query(Uri uri, String[] projection, String sel, String[] args, String sort) {
            long now = System.currentTimeMillis();
            Calendar day = Calendar.getInstance();
            day.set(Calendar.HOUR_OF_DAY, 0);
            day.set(Calendar.MINUTE, 0);
            day.set(Calendar.SECOND, 0);
            day.set(Calendar.MILLISECOND, 0);
            long today = day.getTimeInMillis();
            long h = 3_600_000L;
            Calendar utc = Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"));
            utc.clear();
            utc.set(day.get(Calendar.YEAR), day.get(Calendar.MONTH), day.get(Calendar.DAY_OF_MONTH));
            long utcToday = utc.getTimeInMillis();
            Object[][] rows = {
                { 1L, "Zahnarzt Ben", now - 20 * 60_000L, now + 25 * 60_000L, 0, "Praxis Dr. Ahrens", 0xFF2F43CF, "Familie" },
                { 2L, "Fußballtraining", now + 3 * h, now + 4 * h + 30 * 60_000L, 0, "Sportplatz Nord", 0xFF18784D, "Mia" },
                { 3L, "Wandertag Klasse 3b", utcToday + 24 * h, utcToday + 48 * h, 1, "", 0xFFC9372D, "Schule" },
                { 4L, "Elternabend", today + 24 * h + 19 * h, today + 24 * h + 21 * h, 0, "Grundschule am Park, Aula", 0xFFB06000, "Schule" },
                { 5L, "Oma Geburtstag", utcToday + 72 * h, utcToday + 96 * h, 1, "", 0xFF8E44AD, "Geburtstage" },
                { 6L, "Steuerberater", today + 96 * h + 10 * h, today + 96 * h + 11 * h, 0, "", 0xFF2F43CF, "Arbeit" },
            };
            Map<String, Integer> col = new HashMap<>();
            String[] names = { Instances.EVENT_ID, Instances.TITLE, Instances.BEGIN, Instances.END, Instances.ALL_DAY,
                Instances.EVENT_LOCATION, Instances.DISPLAY_COLOR, Instances.CALENDAR_DISPLAY_NAME };
            for (int i = 0; i < names.length; i++) col.put(names[i], i);
            MatrixCursor c = new MatrixCursor(projection);
            for (Object[] r : rows) {
                Object[] o = new Object[projection.length];
                for (int i = 0; i < projection.length; i++) o[i] = col.containsKey(projection[i]) ? r[col.get(projection[i])] : null;
                c.addRow(o);
            }
            return c;
        }
    }

    @Before
    public void setUp() throws Exception {
        ctx = ApplicationProvider.getApplicationContext();
        out.mkdirs();
    }

    private void withData(boolean calendar, boolean list, boolean wallet) throws Exception {
        if (calendar) {
            shadowOf((Application) ctx).grantPermissions(Manifest.permission.READ_CALENDAR);
            ProviderInfo info = new ProviderInfo();
            info.authority = "com.android.calendar";
            Robolectric.buildContentProvider(FakeCalendar.class).create(info);
        }
        String today = WidgetData.todayIso();
        if (list) {
            JSONArray items = new JSONArray()
                .put(new JSONObject().put("id", "1").put("text", "Milch").put("done", false))
                .put(new JSONObject().put("id", "2").put("text", "Brot vom Bäcker").put("done", false).put("dueIso", today))
                .put(new JSONObject().put("id", "3").put("text", "Wocheneinkauf").put("done", false).put("prog", "1/4").put("rep", "wöchentlich").put("dueIso", WidgetData.plusDays(today, 3)))
                .put(new JSONObject().put("id", "4").put("text", "Pfandflaschen wegbringen").put("done", false).put("dueIso", WidgetData.plusDays(today, -2)))
                .put(new JSONObject().put("id", "5").put("text", "Geschenkpapier für Omas Geburtstag und Schleifenband").put("done", false))
                .put(new JSONObject().put("id", "6").put("text", "Eier").put("done", true))
                .put(new JSONObject().put("id", "7").put("text", "Kaffee").put("done", true));
            JSONObject st = new JSONObject().put("name", "Einkauf").put("source", "l").put("listId", "l:1").put("items", items);
            ctx.getSharedPreferences(ListWidget.PREFS, Context.MODE_PRIVATE).edit().putString("state", st.toString()).commit();
        }
        if (wallet) {
            WidgetData.saveWallet(ctx, new JSONArray()
                .put(new JSONObject().put("id", "a").put("title", "ICE 578 Hamburg → Berlin").put("kind", "ticket").put("date", today).put("appLabel", "DB Navigator"))
                .put(new JSONObject().put("id", "b").put("title", "Konzert Elbphilharmonie").put("kind", "event").put("date", WidgetData.plusDays(today, 1)))
                .put(new JSONObject().put("id", "c").put("title", "Flug LH 2034 nach München").put("kind", "flug").put("date", WidgetData.plusDays(today, 9)))
                .put(new JSONObject().put("id", "d").put("title", "Bibliotheksausweis").put("kind", "karte"))
                .put(new JSONObject().put("id", "e").put("title", "Alte Fahrkarte").put("kind", "ticket").put("date", WidgetData.plusDays(today, -3))));
        }
    }

    private int newWidget(Class<? extends android.appwidget.AppWidgetProvider> provider, int widthDp) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        int id = shadowOf(m).createWidget(provider, R.layout.widget_hub);
        Bundle o = new Bundle();
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, widthDp);
        m.updateAppWidgetOptions(id, o);
        return id;
    }

    /** Rahmen anwenden, die Liste durch ihre Zeilen ersetzen, auf Hintergrund zeichnen und speichern. */
    private void shot(String name, RemoteViews frame, int listId, List<RemoteViews> rows, int wDp, int hDp) throws Exception {
        float d = ctx.getResources().getDisplayMetrics().density;
        FrameLayout host = new FrameLayout(ctx);
        View v = frame.apply(ctx, host);
        ListView lv = v.findViewById(listId);
        ViewGroup parent = (ViewGroup) lv.getParent();
        int idx = parent.indexOfChild(lv);
        LinearLayout col = new LinearLayout(ctx);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(0, 0, 0, (int) (6 * d));
        for (RemoteViews r : rows) col.addView(r.apply(ctx, col));
        parent.removeView(lv);
        parent.addView(col, idx, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        v.findViewById(R.id.w_empty).setVisibility(rows.isEmpty() ? View.VISIBLE : View.GONE);
        host.addView(v, new FrameLayout.LayoutParams((int) (wDp * d), (int) (hDp * d)));
        int w = (int) (wDp * d), h = (int) (hDp * d), pad = (int) (20 * d);
        host.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        host.layout(0, 0, w, h);
        Bitmap bmp = Bitmap.createBitmap(w + 2 * pad, h + 2 * pad, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        boolean night = (ctx.getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        c.drawColor(night ? Color.rgb(28, 32, 44) : Color.rgb(196, 206, 222));
        c.translate(pad, pad);
        host.draw(c);
        File f = new File(out, name + ".png");
        try (FileOutputStream fo = new FileOutputStream(f)) {
            bmp.compress(Bitmap.CompressFormat.PNG, 100, fo);
        }
        assertTrue(f.length() > 0);
    }

    private void all(String suffix) throws Exception {
        int hub = newWidget(HubWidget.class, 340);
        for (int tab = 0; tab < 3; tab++) {
            ctx.getSharedPreferences(WidgetData.PREFS, Context.MODE_PRIVATE).edit().putInt("tab_" + hub, tab).commit();
            String kind = tab == 0 ? WidgetService.EVENTS : tab == 1 ? WidgetService.TASKS : WidgetService.CARDS;
            shot("hub-" + kind + suffix, HubWidget.build(ctx, hub, null), R.id.hub_list, WidgetService.rows(ctx, kind), 340, 330);
        }
        // Hoch: alle Zeilenarten auf einmal (ganztägig, mehrere Tage, Erledigt)
        ctx.getSharedPreferences(WidgetData.PREFS, Context.MODE_PRIVATE).edit().putInt("tab_" + hub, 0).commit();
        shot("hub-events-hoch" + suffix, HubWidget.build(ctx, hub, null), R.id.hub_list, WidgetService.rows(ctx, WidgetService.EVENTS), 340, 640);
        ctx.getSharedPreferences(WidgetData.PREFS, Context.MODE_PRIVATE).edit().putInt("tab_" + hub, 1).commit();
        shot("hub-tasks-hoch" + suffix, HubWidget.build(ctx, hub, null), R.id.hub_list, WidgetService.rows(ctx, WidgetService.TASKS), 340, 640);
        int narrow = newWidget(HubWidget.class, 250);
        shot("hub-schmal" + suffix, HubWidget.build(ctx, narrow, null), R.id.hub_list, WidgetService.rows(ctx, WidgetService.EVENTS), 250, 300);
        int today = newWidget(TerminusWidget.class, 340);
        shot("heute" + suffix, TerminusWidget.build(ctx, today), R.id.today_list, WidgetService.rows(ctx, WidgetService.TODAY), 340, 190);
        int list = newWidget(ListWidget.class, 260);
        shot("liste" + suffix, ListWidget.build(ctx, list), R.id.list_list, WidgetService.rows(ctx, WidgetService.TASKS), 260, 330);
    }

    @Test
    public void hell() throws Exception {
        withData(true, true, true);
        all("");
    }

    @Test
    @Config(qualifiers = "+night")
    public void dunkel() throws Exception {
        withData(true, true, true);
        all("-dunkel");
    }

    @Test
    public void leer() throws Exception {
        withData(false, false, false);
        int hub = newWidget(HubWidget.class, 340);
        List<RemoteViews> none = new ArrayList<>();
        for (int tab = 0; tab < 3; tab++) {
            ctx.getSharedPreferences(WidgetData.PREFS, Context.MODE_PRIVATE).edit().putInt("tab_" + hub, tab).commit();
            shot("leer-hub-" + tab, HubWidget.build(ctx, hub, null), R.id.hub_list, none, 340, 330);
        }
        shot("leer-heute", TerminusWidget.build(ctx, newWidget(TerminusWidget.class, 340)), R.id.today_list, none, 340, 190);
        shot("leer-liste", ListWidget.build(ctx, newWidget(ListWidget.class, 260)), R.id.list_list, none, 260, 330);
        assertTrue(RuntimeEnvironment.getApplication() != null);
    }
}
