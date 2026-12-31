package com.adblocker.vpn

import android.content.Context
import android.content.SharedPreferences
import java.io.IOException

object DnsBlocklist {
    private const val PREFS_NAME = "adblocker_prefs"
    private const val KEY_BLOCKED = "custom_blocked"
    private const val KEY_ALLOWED = "custom_allowed"
    private const val ASSET_NAME = "default_blocklist.txt"

    private val FALLBACK_BLOCKED: Set<String> = hashSetOf(
        "doubleclick.net",
        "googlesyndication.com",
        "googleadservices.com",
        "adservice.google.com",
        "ads.google.com",
        "adnxs.com",
        "adsrvr.org",
        "criteo.com",
        "taboola.com",
    )

    private val lock = Any()

    @Volatile
    private var initialized = false

    @Volatile
    private var defaultBlocked: Set<String> = FALLBACK_BLOCKED

    private val customBlocked = HashSet<String>()
    private val allowed = HashSet<String>()
    private var prefs: SharedPreferences? = null

    fun init(context: Context) {
        if (initialized) return
        synchronized(lock) {
            if (initialized) return
            val appContext = context.applicationContext
            defaultBlocked = loadDefaults(appContext)
            val preferences = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            customBlocked.clear()
            customBlocked.addAll(normalizeSet(preferences.getStringSet(KEY_BLOCKED, emptySet())))
            allowed.clear()
            allowed.addAll(normalizeSet(preferences.getStringSet(KEY_ALLOWED, emptySet())))
            prefs = preferences
            initialized = true
        }
    }

    fun isBlocked(rawDomain: String): Boolean {
        val domain = normalize(rawDomain)
        if (domain.isEmpty()) return false
        synchronized(lock) {
            if (matchesParent(domain, allowed)) return false
            return matchesParent(domain, defaultBlocked) || matchesParent(domain, customBlocked)
        }
    }

    fun setCustomLists(blocked: Collection<String>, allowedDomains: Collection<String>) {
        val normalizedBlocked = normalizeSet(blocked)
        val normalizedAllowed = normalizeSet(allowedDomains)
        synchronized(lock) {
            customBlocked.clear()
            customBlocked.addAll(normalizedBlocked)
            allowed.clear()
            allowed.addAll(normalizedAllowed)
            prefs?.edit()
                ?.putStringSet(KEY_BLOCKED, HashSet(normalizedBlocked))
                ?.putStringSet(KEY_ALLOWED, HashSet(normalizedAllowed))
                ?.apply()
        }
    }

    fun getCustomBlocked(): List<String> = synchronized(lock) { customBlocked.sorted() }

    fun getCustomAllowed(): List<String> = synchronized(lock) { allowed.sorted() }

    private fun loadDefaults(context: Context): Set<String> {
        return try {
            val loaded = context.assets.open(ASSET_NAME).bufferedReader().useLines { lines ->
                val result = HashSet<String>()
                lines.forEach { line ->
                    val domain = normalize(line)
                    if (domain.isNotEmpty() && !domain.startsWith("#")) result.add(domain)
                }
                result
            }
            if (loaded.isEmpty()) FALLBACK_BLOCKED else loaded
        } catch (_: IOException) {
            FALLBACK_BLOCKED
        }
    }

    private fun normalizeSet(values: Collection<String>?): HashSet<String> {
        val result = HashSet<String>()
        values?.forEach { value ->
            val domain = normalize(value)
            if (domain.isNotEmpty()) result.add(domain)
        }
        return result
    }

    private fun matchesParent(domain: String, set: Set<String>): Boolean {
        if (domain in set) return true
        var index = domain.indexOf('.')
        while (index != -1) {
            if (domain.substring(index + 1) in set) return true
            index = domain.indexOf('.', index + 1)
        }
        return false
    }

    private fun normalize(rawDomain: String): String =
        rawDomain.trim().lowercase().trim('.')
}
