package com.lifenumber.app

import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  /**
   * 把系统栏（状态栏、手势条、刘海）的内边距换算成 CSS 像素，写进页面根元素的 CSS 变量。
   *
   * 应用是 edge-to-edge 的，网页会一直画到屏幕最上沿，顶栏的返回 / 设置按钮会压在状态栏下面点不到。
   * 新版 WebView 能自己读 env(safe-area-inset-*)，老版本读不到，这里把真实内边距补进同名变量
   * （内联样式优先级高于样式表），页面两种情况都用同一套变量排版。
   */
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)

    val density = resources.displayMetrics.density
    var top = 0f
    var bottom = 0f

    fun publish() {
      val script =
        "document.documentElement.style.setProperty('--safe-area-top','${top}px');" +
          "document.documentElement.style.setProperty('--safe-area-bottom','${bottom}px');"
      webView.post { webView.evaluateJavascript(script) { } }
    }

    ViewCompat.setOnApplyWindowInsetsListener(window.decorView) { _, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      top = bars.top / density
      bottom = bars.bottom / density
      publish()
      insets
    }
    ViewCompat.requestApplyInsets(window.decorView)

    // 首次注入可能赶在页面解析之前落空，隔一小段时间再补几次
    listOf(300L, 800L, 1500L).forEach { delay ->
      webView.postDelayed({ publish() }, delay)
    }
  }
}
