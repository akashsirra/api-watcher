package com.akashsirra.apiwatcher

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.widget.*
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val bg = Color.rgb(10, 16, 22)
    private val surface = Color.rgb(20, 30, 39)
    private val border = Color.rgb(42, 57, 70)
    private val ink = Color.rgb(237, 246, 250)
    private val muted = Color.rgb(163, 182, 196)
    private val mint = Color.rgb(112, 229, 190)
    private val amber = Color.rgb(255, 196, 115)
    private val red = Color.rgb(255, 140, 145)
    private lateinit var client: WatcherClient
    private val executor = Executors.newFixedThreadPool(4)
    private val keys = listOf("portfolio", "forgeai", "sources", "changes")
    private val feeds = mutableMapOf<String, Feed>()
    private var pending = 0
    private var tab = 0
    private lateinit var content: LinearLayout
    private lateinit var subtitle: TextView
    private lateinit var refresh: Button
    private lateinit var tabs: LinearLayout
    private lateinit var scroll: ScrollView

    private fun dp(n: Int) = (n * resources.displayMetrics.density + 0.5f).toInt()
    private fun shape(fill: Int, radius: Int = 16, stroke: Int? = null) = GradientDrawable().apply {
        setColor(fill); cornerRadius = dp(radius).toFloat()
        if (stroke != null) setStroke(dp(1), stroke)
    }
    private fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    private fun row() = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
    private fun label(s: String, size: Float = 14f, color: Int = ink, bold: Boolean = false) = TextView(this).apply {
        text = s; textSize = size; setTextColor(color); setLineSpacing(dp(2).toFloat(), 1f)
        if (bold) setTypeface(Typeface.DEFAULT, Typeface.BOLD)
    }
    private fun LinearLayout.put(v: View, top: Int = 0) {
        addView(v, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(top) })
    }
    private fun panel(parent: LinearLayout): LinearLayout = column().also {
        it.background = shape(surface, 18, border); it.setPadding(dp(16), dp(16), dp(16), dp(16)); parent.put(it, 12)
    }
    private fun button(s: String, action: () -> Unit) = Button(this).apply {
        text = s; isAllCaps = false; textSize = 13f; setTextColor(ink)
        background = shape(surface, 12, border); minimumHeight = dp(48); minHeight = dp(48)
        setOnClickListener { action() }
    }
    private fun section(s: String, description: String) {
        content.put(label(s, 21f, ink, true), 22)
        content.put(label(description, 13f, muted), 4)
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        client = WatcherClient(applicationContext)
        tab = savedInstanceState?.getInt("tab")?.coerceIn(0, 2) ?: 0
        val root = column().apply { setBackgroundColor(bg) }
        root.setOnApplyWindowInsetsListener { v, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val i = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                v.setPadding(i.left, i.top, i.right, i.bottom)
            } else {
                @Suppress("DEPRECATION")
                v.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop, insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
            }
            insets
        }
        val header = column().apply { setPadding(dp(20), dp(14), dp(20), dp(8)) }
        val h = row()
        val brand = column()
        brand.put(label("WATCHER / SYSTEMS", 11f, mint, true))
        brand.put(label("API Watcher", 30f, ink, true), 2)
        h.addView(brand, LinearLayout.LayoutParams(0, -2, 1f))
        refresh = button("Refresh") { load() }
        refresh.contentDescription = "Refresh monitoring data"
        h.addView(refresh, LinearLayout.LayoutParams(dp(96), dp(48)))
        header.put(h)
        subtitle = label("Connecting to monitoring service", 12f, muted)
        header.put(subtitle, 8)
        tabs = row(); header.put(tabs, 14); root.put(header)
        scroll = ScrollView(this).apply { isFillViewport = true; clipToPadding = false }
        content = column().apply { setPadding(dp(20), dp(0), dp(20), dp(24)) }
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)
        root.requestApplyInsets()
        renderTabs(); render(); load()
    }
    override fun onSaveInstanceState(outState: Bundle) { outState.putInt("tab", tab); super.onSaveInstanceState(outState) }
    override fun onDestroy() { executor.shutdownNow(); super.onDestroy() }

    private fun renderTabs() {
        tabs.removeAllViews()
        listOf("Overview", "APIs", "Changes").forEachIndexed { i, name ->
            val b = button(name) { tab = i; renderTabs(); render(); scroll.scrollTo(0, 0) }
            b.isSelected = tab == i
            if (tab == i) { b.background = shape(mint, 12); b.setTextColor(bg) }
            tabs.addView(b, LinearLayout.LayoutParams(0, dp(48), 1f).apply { if (i > 0) leftMargin = dp(8) })
        }
    }
    private fun load() {
        if (pending != 0) return
        pending = keys.size
        refresh.isEnabled = false; subtitle.text = "Refreshing readings…"
        for (key in keys) executor.execute {
            val data = client.load(key)
            runOnUiThread {
                if (!isFinishing && !isDestroyed) {
                    feeds[key] = data; pending--
                    if (pending == 0) {
                        refresh.isEnabled = true
                        subtitle.text = when {
                            feeds.values.all { it.json == null } -> "Offline • no saved readings"
                            feeds.values.any { it.cached } -> "Some readings unavailable • cached data shown"
                            else -> "Data refreshed • server checks scheduled every 30 min"
                        }
                    } else subtitle.text = "Refreshing readings…"
                    render()
                }
            }
        }
    }
    private fun obj(key: String): JSONObject? = try { feeds[key]?.json?.let { JSONObject(it) } } catch (_: Exception) { null }
    private fun arr(key: String): JSONArray? = try { feeds[key]?.json?.let { JSONArray(it) } } catch (_: Exception) { null }
    private fun date(raw: String?): String {
        if (raw.isNullOrBlank() || raw == "null") return "No reading yet"
        return try { Instant.parse(raw.replace(' ', 'T')).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("MMM d, HH:mm")) } catch (_: Exception) { "Time unavailable" }
    }
    private fun fresh(raw: String?): Boolean = try {
        val age = System.currentTimeMillis() - Instant.parse(raw.orEmpty().replace(' ', 'T')).toEpochMilli()
        age in 0..5_400_000L
    } catch (_: Exception) { false }
    private fun cacheNote(p: LinearLayout, key: String) {
        val f = feeds[key]
        if (f?.cached == true && f.json != null) p.put(label("CACHED • retrieved " + date(Instant.ofEpochMilli(f.savedAt).toString()), 11f, amber, true), 8)
    }
    private fun open(raw: String) {
        try {
            val u = Uri.parse(raw)
            val allowed = setOf("akashsirra.github.io", "forgeai-dun.vercel.app", "platform.openai.com", "docs.stripe.com", "github.blog", "www.twilio.com")
            if (u.scheme != "https" || u.host !in allowed || u.userInfo != null) return
            startActivity(Intent(Intent.ACTION_VIEW, u))
        } catch (_: Exception) { Toast.makeText(this, "Unable to open link", Toast.LENGTH_SHORT).show() }
    }
    private fun monitor(key: String, name: String, url: String) {
        val p = panel(content); val data = obj(key); val m = data?.optJSONObject("monitor"); val s = data?.optJSONObject("stats")
        val at = m?.optString("last_checked_at")
        val current = fresh(at) && feeds[key]?.cached == false
        val status = when {
            m == null -> "UNAVAILABLE"
            !current -> "STALE / PENDING"
            m.optString("last_status") == "up" -> "OPERATIONAL"
            m.optString("last_status") == "down" -> "DOWN"
            else -> "PENDING"
        }
        val tone = when (status) { "OPERATIONAL" -> mint; "DOWN" -> red; else -> amber }
        p.put(label(status, 11f, tone, true))
        p.put(label(name, 21f, ink, true), 5)
        p.put(label(url.removePrefix("https://").trimEnd('/'), 12f, muted), 3)
        val metrics = row()
        val left = column(); val right = column()
        val latency = if (m != null && !m.isNull("last_latency_ms")) m.optInt("last_latency_ms", -1) else -1
        val uptime = if (s != null && !s.isNull("uptime")) s.optDouble("uptime", Double.NaN) else Double.NaN
        left.put(label(if (latency >= 0) "$latency ms" else "—", 28f, ink, true))
        left.put(label("Response time", 12f, muted), 2)
        right.put(label(if (uptime.isFinite()) "${String.format(java.util.Locale.US, "%.1f", uptime)}%" else "—", 28f, ink, true))
        right.put(label("24h sampled uptime", 12f, muted), 2)
        metrics.addView(left, LinearLayout.LayoutParams(0, -2, 1f)); metrics.addView(right, LinearLayout.LayoutParams(0, -2, 1f))
        p.put(metrics, 18)
        p.put(label("${s?.optInt("checks", 0) ?: 0} samples • last check: ${date(at)}", 12f, muted), 12)
        cacheNote(p, key)
        p.put(button("Open website") { open(url) }, 12)
    }
    private fun sourceList() {
        val a = arr("sources")
        if (a == null || a.length() == 0) { panel(content).put(label(if (pending > 0) "Loading API sources…" else "No source readings available", 14f, muted)); return }
        for (i in 0 until a.length()) {
            val s = a.optJSONObject(i) ?: continue
            val p = panel(content); val at = s.optString("checked_at")
            val current = fresh(at) && feeds["sources"]?.cached == false
            p.put(label(if (current) "RECENT CHECK" else "STALE / PENDING", 11f, if (current) mint else amber, true))
            p.put(label(s.optString("name", "API"), 19f, ink, true), 6)
            p.put(label("Last scan: " + date(at), 13f, muted), 6)
            cacheNote(p, "sources")
            p.put(button("Open changelog") { open(s.optString("url")) }, 10)
        }
    }
    private fun render() {
        if (!::content.isInitialized) return
        content.removeAllViews()
        when (tab) {
            0 -> {
                section("Service health", "Live readings from your approved public websites.")
                monitor("portfolio", "Akash Portfolio", "https://akashsirra.github.io/")
                monitor("forgeai", "ForgeAI", "https://forgeai-dun.vercel.app/")
                section("API intelligence", "Changelogs are monitored on the server; refresh reads the latest stored results.")
                val p = panel(content)
                val a = arr("sources")
                val count = a?.length()
                p.put(label(if (count == null) "—" else "$count sources", 24f, ink, true))
                p.put(label("No API availability claim is inferred from a changelog scan.", 12f, muted), 8)
                p.put(button("View API sources") { tab = 1; renderTabs(); render(); scroll.scrollTo(0, 0) }, 12)
            }
            1 -> { section("Monitored APIs", "Last successful changelog scan, not service uptime."); sourceList() }
            2 -> {
                section("Change history", "Latest recorded differences • up to 100 entries. Not every change is breaking.")
                val a = arr("changes")
                if (a == null || a.length() == 0) panel(content).put(label(if (pending > 0) "Loading changes…" else "No change history available", 14f, muted))
                else for (i in 0 until minOf(a.length(), 100)) {
                    val c = a.optJSONObject(i) ?: continue
                    val p = panel(content)
                    val host = Uri.parse(c.optString("url")).host ?: "Source"
                    p.put(label(host, 12f, mint, true))
                    p.put(label(date(c.optString("detected_at")), 12f, muted), 4)
                    p.put(label(c.optString("summary", "Content changed").take(1200), 14f), 10)
                    cacheNote(p, "changes")
                    p.put(button("Review source") { open(c.optString("url")) }, 10)
                }
            }
        }
    }
}
