package io.github.baum97.terminus;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Neu zeichnen, wenn sich die Anzeige von selbst ändert: ein Termin beginnt oder endet, ein neuer Tag,
 * Uhrzeit oder Zeitzone wurden umgestellt, das Handy ist neu gestartet.
 */
public class WidgetTick extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        PendingResult done = goAsync();
        Context app = context.getApplicationContext();
        new Thread(() -> {
            try {
                Widgets.refresh(app);
                if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) Widgets.watch(app);
            } finally {
                done.finish();
            }
        }, "terminus-widgets").start();
    }
}
