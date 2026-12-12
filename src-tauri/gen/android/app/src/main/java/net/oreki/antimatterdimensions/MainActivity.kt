package net.oreki.antimatterdimensions

import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  private var gameWebView: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    gameWebView = webView
  }

  override fun onPause() {
    gameWebView?.evaluateJavascript(
      "if (location.hostname === 'tauri.localhost') dispatchEvent(new Event('oreki-client-pause'));",
      null,
    )
    super.onPause()
  }

  override fun onResume() {
    super.onResume()
    gameWebView?.evaluateJavascript(
      "if (location.hostname === 'tauri.localhost') dispatchEvent(new Event('oreki-client-resume'));",
      null,
    )
  }

  override fun onDestroy() {
    gameWebView = null
    super.onDestroy()
  }
}
