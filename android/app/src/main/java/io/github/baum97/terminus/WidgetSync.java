package io.github.baum97.terminus;

import android.app.job.JobParameters;
import android.app.job.JobService;

/**
 * Android meldet sich hier, wenn sich Kalender oder Tasks.org geändert haben (gebündelt, mit kurzer Verzögerung).
 * Dann einmal neu zeichnen und die Beobachtung wieder anmelden. Kein Dauerlauf, kein Wecken.
 */
public class WidgetSync extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            try {
                Widgets.refresh(this);
            } finally {
                Widgets.watch(this);
                jobFinished(params, false);
            }
        }, "terminus-widgets").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
