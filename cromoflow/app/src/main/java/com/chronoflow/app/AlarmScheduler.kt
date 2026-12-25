package com.chronoflow.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import java.util.Calendar

object AlarmScheduler {

    private const val MAX_SLOTS = 64

    fun rescheduleAll(ctx: Context, alarmsJson: String) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        // Cancel previously scheduled slots
        for (slot in 0 until MAX_SLOTS) {
            val pi = PendingIntent.getBroadcast(
                ctx,
                slot,
                Intent(ctx, AlarmReceiver::class.java),
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pi != null) {
                am.cancel(pi)
                pi.cancel()
            }
        }

        val arr = try {
            JSONArray(alarmsJson)
        } catch (_: Exception) {
            return
        }

        var slot = 0
        for (i in 0 until arr.length()) {
            if (slot >= MAX_SLOTS) break
            val obj = arr.optJSONObject(i) ?: continue
            if (!obj.optBoolean("enabled", false)) continue

            val time = obj.optString("time", "")
            val parts = time.split(":")
            if (parts.size != 2) continue
            val hh = parts[0].toIntOrNull() ?: continue
            val mm = parts[1].toIntOrNull() ?: continue
            val label = obj.optString("label", "Alarm")
            val snoozeMin = obj.optInt("snoozeMinutes", 5)
            val daysArr = obj.optJSONArray("days")
            val days = mutableListOf<Int>()
            if (daysArr != null) {
                for (d in 0 until daysArr.length()) days.add(daysArr.getInt(d))
            }

            val nextTrigger = computeNextOccurrence(hh, mm, days) ?: continue
            scheduleExact(ctx, am, slot, nextTrigger, label, snoozeMin, obj.optString("id", ""))
            slot++
        }
    }

    fun scheduleSnooze(ctx: Context, label: String, minutes: Int) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val triggerAt = System.currentTimeMillis() + minutes * 60_000L
        scheduleExact(ctx, am, 999, triggerAt, "$label (Snoozed)", minutes, "snooze")
    }

    private fun scheduleExact(
        ctx: Context,
        am: AlarmManager,
        requestCode: Int,
        triggerAtMillis: Long,
        label: String,
        snoozeMinutes: Int,
        alarmId: String
    ) {
        val broadcastIntent = Intent(ctx, AlarmReceiver::class.java).apply {
            putExtra("label", label)
            putExtra("snoozeMinutes", snoozeMinutes)
            putExtra("alarmId", alarmId)
        }
        val op = PendingIntent.getBroadcast(
            ctx,
            requestCode,
            broadcastIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val showIntent = PendingIntent.getActivity(
            ctx,
            requestCode,
            Intent(ctx, MainActivity::class.java).putExtra("view", "alarms"),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val clockInfo = AlarmManager.AlarmClockInfo(triggerAtMillis, showIntent)
        try {
            am.setAlarmClock(clockInfo, op)
        } catch (_: SecurityException) {
            // Exact alarm permission not yet granted on Android 12+
        }
    }

    private fun computeNextOccurrence(hh: Int, mm: Int, repeatDays: List<Int>): Long? {
        val now = Calendar.getInstance()
        for (offset in 0..7) {
            val cal = Calendar.getInstance().apply {
                add(Calendar.DAY_OF_YEAR, offset)
                set(Calendar.HOUR_OF_DAY, hh)
                set(Calendar.MINUTE, mm)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            if (cal.timeInMillis <= now.timeInMillis) continue
            // Calendar.SUNDAY == 1 .. SATURDAY == 7; JS uses 0..6
            val jsDay = cal.get(Calendar.DAY_OF_WEEK) - 1
            if (repeatDays.isEmpty() || repeatDays.contains(jsDay)) {
                return cal.timeInMillis
            }
        }
        return null
    }
}
