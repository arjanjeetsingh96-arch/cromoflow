package com.chronoflow.app

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class BlockOverlayActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val blockedPkg = intent.getStringExtra("blockedPackage") ?: "Distracting app"
        val strictMode = intent.getBooleanExtra("strictMode", false)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#0b1120"))
            setPadding(64, 64, 64, 64)
        }

        root.addView(TextView(this).apply {
            text = "FOCUS SHIELD ACTIVE"
            textSize = 14f
            setTextColor(Color.parseColor("#fda4af"))
            gravity = Gravity.CENTER
        })

        root.addView(TextView(this).apply {
            text = "App Blocked"
            textSize = 36f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(0, 20, 0, 12)
        })

        root.addView(TextView(this).apply {
            text = if (strictMode) {
                "$blockedPkg is blocked during your Strict Mode focus session. Stay locked in!"
            } else {
                "$blockedPkg is on your ChronoFlow blocklist."
            }
            textSize = 16f
            setTextColor(Color.parseColor("#cbd5e1"))
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 56)
        })

        val backBtn = Button(this).apply {
            text = "Return to ChronoFlow Focus"
            setBackgroundColor(Color.parseColor("#14b8a6"))
            setTextColor(Color.parseColor("#0b1120"))
            setOnClickListener {
                val main = Intent(this@BlockOverlayActivity, MainActivity::class.java).apply {
                    putExtra("view", "focus")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                }
                startActivity(main)
                finish()
            }
        }
        root.addView(backBtn)
        setContentView(root)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Redirect back to ChronoFlow instead of reopening the blocked app
        val main = Intent(this, MainActivity::class.java).apply {
            putExtra("view", "focus")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        startActivity(main)
        finish()
    }
}
