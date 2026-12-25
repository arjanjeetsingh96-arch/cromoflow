package com.chronoflow.app

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AlarmRingActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Ensure ringing alarm wakes and shows over the lock screen on Android 8.1–15+
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
            val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
            km.requestDismissKeyguard(this, null)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            )
        }

        val label = intent.getStringExtra("label") ?: "ChronoFlow Alarm"
        val snoozeMin = intent.getIntExtra("snoozeMinutes", 5)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#0b1120"))
            setPadding(64, 64, 64, 64)
        }

        root.addView(TextView(this).apply {
            text = "ALARM RINGING"
            textSize = 14f
            setTextColor(Color.parseColor("#fcd34d"))
            gravity = Gravity.CENTER
        })

        root.addView(TextView(this).apply {
            text = SimpleDateFormat("hh:mm a", Locale.getDefault()).format(Date())
            textSize = 48f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(0, 24, 0, 16)
        })

        root.addView(TextView(this).apply {
            text = label
            textSize = 22f
            setTextColor(Color.parseColor("#cbd5e1"))
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 72)
        })

        val snoozeBtn = Button(this).apply {
            text = "Snooze $snoozeMin min"
            setBackgroundColor(Color.parseColor("#14b8a6"))
            setTextColor(Color.parseColor("#0b1120"))
            setOnClickListener {
                AlarmScheduler.scheduleSnooze(this@AlarmRingActivity, label, snoozeMin)
                stopAlarmService()
                finish()
            }
        }
        val dismissBtn = Button(this).apply {
            text = "Dismiss Alarm"
            setBackgroundColor(Color.parseColor("#f59e0b"))
            setTextColor(Color.parseColor("#0b1120"))
            setOnClickListener {
                stopAlarmService()
                finish()
            }
        }

        val btnLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { setMargins(0, 16, 0, 16) }

        root.addView(snoozeBtn, btnLp)
        root.addView(dismissBtn, btnLp)
        setContentView(root)
    }

    private fun stopAlarmService() {
        startService(Intent(this, AlarmRingingService::class.java).setAction("STOP_ALARM"))
    }
}
