# ChronoFlow Native Android App

This Android project wraps the **ChronoFlow** web app inside a native Kotlin shell (`WebView` + `ChronoFlowNative` bridge) so you get **real locked-screen alarms** and **real Android app blocking**:

- **`AlarmScheduler.kt` / `AlarmReceiver.kt` / `AlarmRingingService.kt` / `AlarmRingActivity.kt`** — Uses `AlarmManager.setAlarmClock(...)`, foreground alarm audio stream, vibration, lock-screen full-screen ringing screen, Snooze/Dismiss, and `BOOT_COMPLETED` rescheduling.
- **`FocusShieldService.kt` / `BlockOverlayActivity.kt`** — Monitors foreground apps via `UsageStatsManager` during Focus Shield sessions and immediately covers blocked apps (YouTube, Instagram, TikTok, X, Reddit, Netflix, Discord, Steam, Telegram, or custom entries) with a **Return to ChronoFlow Focus** screen.

## Option 1 — Build the APK via GitHub Actions (No Android Studio needed!)
1. Push this `chronoflow-android` folder to a GitHub repository (including `.github/workflows/build-apk.yml`).
2. Open the **Actions** tab → wait ~3–5 minutes for **Build ChronoFlow Android APK** to complete.
3. Download **`ChronoFlow-debug-apk`** (`app-debug.apk`), transfer to your phone, and install.

## Option 2 — Build the APK in Android Studio (2 minutes)
1. Install **Android Studio** (includes JDK 17 + Android SDK + Gradle).
2. Open this folder: `chronoflow-android`.
3. Web app files are already bundled inside `app/src/main/assets/www/`.
4. Wait for Gradle Sync to finish.
5. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
6. Install the APK on your Android phone.

## Required Android Permissions (grant once on phone)
- **Notifications** — prompted automatically on first launch.
- **Alarms & reminders** (Android 12+) — allows exact wake-up alarms over the lock screen.
- **Usage Access** (*Settings → Apps → Special app access → Usage access → ChronoFlow*) — lets Focus Shield detect when a blocked app is opened.
- **Display over other apps** (*Settings → Apps → Special app access → Display over other apps → ChronoFlow*) — required on Android 10–15 so the full-screen **App Blocked** shield can appear immediately over distracting apps.

All three special permissions have one-tap buttons right inside the **App Blocker** tab when running inside the Android APK.
