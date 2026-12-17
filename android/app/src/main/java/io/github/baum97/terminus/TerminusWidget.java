package io.github.baum97.terminus;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;

/** Heute-Widget: links das Datum, rechts die nächsten Termine der kommenden Woche (scrollbar). */
public class TerminusWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context, id));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.today_list);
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

    /** Nach jeder Änderung durch Terminus aufrufen, damit alle Widgets sofort stimmen. */
    static void refresh(Context context) {
        Widgets.refresh(context);
    }

    static RemoteViews build(Context ctx, int id) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_today);
        String k = "today/" + id + "/";
        Date now = new Date();
        String weekday = new SimpleDateFormat("EEEE", WidgetData.DE).format(now);
        String month = new SimpleDateFormat("MMMM", WidgetData.DE).format(now);
        String day = new SimpleDateFormat("d", WidgetData.DE).format(now);
        v.setTextViewText(R.id.today_weekday, weekday);
        v.setTextViewText(R.id.today_day, day);
        v.setTextViewText(R.id.today_month, month);
        v.setOnClickPendingIntent(R.id.today_date, Widgets.open(ctx, k + "date", "day", "date", WidgetData.todayIso()));
        v.setContentDescription(R.id.today_date, weekday + ", " + day + ". " + month + ". Kalender öffnen.");
        v.setOnClickPendingIntent(R.id.today_add, Widgets.open(ctx, k + "add", "new", "tab", WidgetService.EVENTS));

        v.setRemoteAdapter(R.id.today_list, WidgetService.intent(ctx, WidgetService.TODAY, id));
        v.setEmptyView(R.id.today_list, R.id.w_empty);
        v.setPendingIntentTemplate(R.id.today_list, Widgets.openTemplate(ctx, k + "open"));
        if (!WidgetData.calendarAllowed(ctx)) {
            Widgets.empty(v, R.drawable.ic_w_calendar_soft, "Kalender freigeben", null, "Freigeben", Widgets.open(ctx, k + "empty", "calendar"));
        } else {
            Widgets.empty(v, R.drawable.ic_w_calcheck_pen, "Die Woche ist frei", "Mit + trägst du etwas ein.", null, null);
        }
        // Wenig Höhe: ohne Symbol
        v.setViewVisibility(R.id.w_empty_tile, android.view.View.GONE);
        return v;
    }
}
