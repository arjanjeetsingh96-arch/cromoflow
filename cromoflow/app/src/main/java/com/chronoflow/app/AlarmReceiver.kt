package com.chronoflow.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val label = intent.getStringExtra("label") ?: "ChronoFlow Alarm"
        val snoozeMin = intent.getIntExtra("snoozeMinutes", 5)

        val serviceIntent = Intent(context, AlarmRingingService::class.java).apply {
            putExtra("label", label)
            putExtra("snoozeMinutes", snoozeMin)
        }
        ContextCompat.startForegroundService(context, serviceIntent)
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            val json = context.getSharedPreferences("chronoflow", Context.MODE_PRIVATE)
                .getString("alarms_json", null) ?: return
            AlarmScheduler.rescheduleAll(context, json)
        }
    }
}
