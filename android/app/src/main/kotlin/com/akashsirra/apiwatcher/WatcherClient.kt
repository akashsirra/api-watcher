package com.akashsirra.apiwatcher

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

internal data class Feed(val json: String?, val cached: Boolean, val savedAt: Long)
internal class WatcherClient(context: Context) {
    private val cache = context.getSharedPreferences("watcher_read_cache_v1", Context.MODE_PRIVATE)
    private val base = "https://gbukskuavtjnthblomsz.supabase.co/functions/v1"
    private val paths = mapOf(
        "sources" to "/api-watcher/sources",
        "changes" to "/api-watcher/changes",
        "portfolio" to "/public-status?slug=ash-portfolio",
        "forgeai" to "/public-status?slug=forgeai-web"
    )
    fun load(key: String): Feed {
        val path = paths.getValue(key)
        try {
            val connection = URL(base + path).openConnection() as HttpURLConnection
            try {
                connection.requestMethod = "GET"
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 8000
                connection.readTimeout = 8000
                connection.setRequestProperty("Accept", "application/json")
                if (connection.responseCode != 200) error("HTTP failure")
                val bytes = connection.inputStream.use { input ->
                    val out = java.io.ByteArrayOutputStream()
                    val buf = ByteArray(8192)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        if (out.size() + n > 1_500_000) error("Response too large")
                        out.write(buf, 0, n)
                    }
                    out.toByteArray()
                }
                val raw = bytes.toString(Charsets.UTF_8)
                if (key == "sources" || key == "changes") JSONArray(raw)
                else {
                    val obj = JSONObject(raw)
                    val slug = if (key == "portfolio") "ash-portfolio" else "forgeai-web"
                    require(obj.getJSONObject("monitor").getString("slug") == slug)
                    obj.getJSONObject("stats")
                }
                val now = System.currentTimeMillis()
                cache.edit().putString(key, raw).putLong(key + "_at", now).apply()
                return Feed(raw, false, now)
            } finally { connection.disconnect() }
        } catch (_: Exception) {
            return Feed(cache.getString(key, null), true, cache.getLong(key + "_at", 0))
        }
    }
}
