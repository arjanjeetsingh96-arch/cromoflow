package com.chronoflow.app

import android.app.AppOpsManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Process
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject

class FocusShieldService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var blockedKeywords: Set<String> = emptySet()
    private var strictMode: Boolean = false
    private var running: Boolean = false
    private var lastForegroundPkg: String? = null
    private var lastBlockedLaunchAt: Long = 0L

    private val pollRunnable = object : Runnable {
        override fun run() {
            if (!running) return
            if (hasUsageAccess(this@FocusShieldService)) {
                val fgPkg = getForegroundPackage()
                if (fgPkg != null && fgPkg != packageName && !isProtectedSystemPackage(fgPkg) && isBlockedPackage(fgPkg)) {
                    val now = System.currentTimeMillis()
                    if (now - lastBlockedLaunchAt > 1500L) {
                        lastBlockedLaunchAt = now
                        val shieldIntent = Intent(this@FocusShieldService, BlockOverlayActivity::class.java).apply {
                            addFlags(
                                Intent.FLAG_ACTIVITY_NEW_TASK or
                                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                                    Intent.FLAG_ACTIVITY_SINGLE_TOP
                            )
                            putExtra("blockedPackage", fgPkg)
                            putExtra("strictMode", strictMode)
                        }
                        if (Settings.canDrawOverlays(this@FocusShieldService)) {
                            try {
                                startActivity(shieldIntent)
                            } catch (_: Exception) {
                                postBlockedNotification(fgPkg)
                            }
                        } else {
                            // Android 10+ blocks background Activity launches without Overlay permission.
                            postBlockedNotification(fgPkg)
                        }
                    }
                }
            }
            handler.postDelayed(this, 1000L)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val jsonStr = intent?.getStringExtra("blocker_json")
            ?: getSharedPreferences("chronoflow", MODE_PRIVATE).getString("blocker_json", null)
        if (jsonStr != null) {
            try {
                val obj = JSONObject(jsonStr)
                strictMode = obj.optBoolean("strictMode", false)
                val arr = obj.optJSONArray("items")
                val set = mutableSetOf<String>()
                if (arr != null) {
                    for (i in 0 until arr.length()) {
                        val item = arr.optJSONObject(i) ?: continue
                        if (!item.optBoolean("enabled", true)) continue
                        val target = item.optString("target", "").lowercase()
                            .removePrefix("https://")
                            .removePrefix("http://")
                            .removePrefix("www.")
                            .substringBefore("/")
                            .removeSuffix(".com")
                            .removeSuffix(".org")
                            .removeSuffix(".net")
                            .removeSuffix(".exe")
                            .trim()
                        if (target.isNotEmpty()) set.add(target)
                    }
                }
                blockedKeywords = set
            } catch (_: Exception) {
                // Keep previous config if malformed JSON arrives
            }
        }

        startForegroundShieldNotification()
        if (!running) {
            running = true
            handler.post(pollRunnable)
        }
        return START_STICKY
    }

    private fun startForegroundShieldNotification() {
        val channelId = "chronoflow_shield_channel"
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(
            NotificationChannel(channelId, "Focus Shield", NotificationManager.IMPORTANCE_LOW)
        )
        val notif = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setContentTitle("Focus Shield Active")
            .setContentText("Monitoring ${blockedKeywords.size} distracting items")
            .setOngoing(true)
            .build()
        startForeground(3001, notif)
    }

    private fun postBlockedNotification(pkg: String) {
        val channelId = "chronoflow_shield_alert_channel"
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(
            NotificationChannel(channelId, "Focus Shield Alerts", NotificationManager.IMPORTANCE_HIGH)
        )
        val notif = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setContentTitle("Distraction Blocked")
            .setContentText("Close $pkg and return to ChronoFlow! (Enable 'Display over other apps' for full lock screen.)")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()
        nm.notify(3002, notif)
    }

    private fun getForegroundPackage(): String? {
        return try {
            val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val end = System.currentTimeMillis()
            // Look back 60s so staying inside a blocked app doesn't lose state after 5s.
            val start = end - 60_000L
            val events = usm.queryEvents(start, end)
            val event = UsageEvents.Event()
            var latestPkg: String? = null
            var latestTime = 0L
            while (events.hasNextEvent()) {
                events.getNextEvent(event)
                val isResumed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    event.eventType == UsageEvents.Event.ACTIVITY_RESUMED
                } else {
                    @Suppress("DEPRECATION")
                    event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
                }
                if (isResumed && event.timeStamp >= latestTime && !event.packageName.isNullOrEmpty()) {
                    latestTime = event.timeStamp
                    latestPkg = event.packageName
                }
            }
            if (latestPkg != null) {
                lastForegroundPkg = latestPkg
            }
            lastForegroundPkg
        } catch (_: SecurityException) {
            null
        }
    }

    private fun isProtectedSystemPackage(pkg: String): Boolean {
        val lower = pkg.lowercase()
        return lower == "com.android.settings" ||
            lower == "com.android.systemui" ||
            lower == "com.android.dialer" ||
            lower == "com.google.android.dialer" ||
            lower.contains("launcher")
    }

    private fun isBlockedPackage(pkg: String): Boolean {
        val lower = pkg.lowercase()
        // 1. Exact match via known app package map (prevents short keywords like "x" matching system apps!)
        val mapped = KNOWN_PACKAGES[lower]
        if (mapped != null && blockedKeywords.contains(mapped)) {
            return true
        }
        // 2. Exact full package match (for custom package names like com.example.game)
        if (blockedKeywords.contains(lower)) {
            return true
        }
        // 3. Safe substring match ONLY for longer keywords (>= 4 chars) to avoid false positives
        return blockedKeywords.any { kw ->
            kw.length >= 4 && lower.contains(kw)
        }
    }

    override fun onDestroy() {
        running = false
        handler.removeCallbacks(pollRunnable)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private val KNOWN_PACKAGES = mapOf(
            "com.google.android.youtube" to "youtube",
            "com.instagram.android" to "instagram",
            "com.zhiliaoapp.musically" to "tiktok",
            "com.ss.android.ugc.trill" to "tiktok",
            "com.twitter.android" to "x",
            "com.reddit.frontpage" to "reddit",
            "com.netflix.mediaclient" to "netflix",
            "com.discord" to "discord",
            "com.valvesoftware.android.steam.community" to "steam",
            "org.telegram.messenger" to "telegram",
            "com.facebook.katana" to "facebook",
            "com.whatsapp" to "whatsapp",
            "com.snapchat.android" to "snapchat",
            "tv.twitch.android.app" to "twitch",
            "com.spotify.music" to "spotify"
        )

        fun hasUsageAccess(ctx: Context): Boolean {
            val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                appOps.unsafeCheckOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    ctx.packageName
                )
            } else {
                @Suppress("DEPRECATION")
                appOps.checkOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    ctx.packageName
                )
            }
            return mode == AppOpsManager.MODE_ALLOWED
        }

        fun applyConfig(ctx: Context, blockerJson: String) {
            val enabled = try {
                JSONObject(blockerJson).optBoolean("enabled", false)
            } catch (_: Exception) {
                false
            }
            val intent = Intent(ctx, FocusShieldService::class.java).apply {
                putExtra("blocker_json", blockerJson)
            }
            if (enabled) {
                ContextCompat.startForegroundService(ctx, intent)
            } else {
                ctx.stopService(intent)
            }
        }
    }
}
