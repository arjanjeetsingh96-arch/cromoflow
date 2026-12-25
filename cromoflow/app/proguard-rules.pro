# Keep ChronoFlow WebView JS bridge methods intact
-keepattributes JavascriptInterface
-keepclassmembers class com.chronoflow.app.MainActivity$ChronoFlowBridge {
    @android.webkit.JavascriptInterface <methods>;
}
