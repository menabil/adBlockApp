package com.adblocker.bridge

import android.app.Activity
import android.content.Intent
import android.net.VpnService
import android.os.Build
import com.adblocker.vpn.AdBlockerVpnService
import com.adblocker.vpn.DnsBlocklist
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.UiThreadUtil

class AdBlockerModule(
    private val context: ReactApplicationContext,
) : ReactContextBaseJavaModule(context), ActivityEventListener {

    private var permissionPromise: Promise? = null

    init {
        DnsBlocklist.init(context)
        context.addActivityEventListener(this)
    }

    override fun getName(): String = NAME

    override fun invalidate() {
        context.removeActivityEventListener(this)
        permissionPromise?.let {
            permissionPromise = null
            it.resolve(false)
        }
        super.invalidate()
    }

    @ReactMethod
    fun requestVpnPermission(promise: Promise) {
        val activity = context.currentActivity
        if (activity == null) {
            promise.reject("E_NO_ACTIVITY", "No active activity to request VPN permission")
            return
        }

        val intent = VpnService.prepare(context)
        if (intent == null) {
            promise.resolve(true)
            return
        }

        if (permissionPromise != null) {
            promise.reject("E_PENDING", "VPN permission request already in progress")
            return
        }

        permissionPromise = promise
        UiThreadUtil.runOnUiThread {
            try {
                activity.startActivityForResult(intent, REQUEST_CODE)
            } catch (error: Exception) {
                if (permissionPromise === promise) {
                    permissionPromise = null
                    promise.reject("E_VPN_PERMISSION", "Unable to request VPN permission", error)
                }
            }
        }
    }

    @ReactMethod
    fun startVpn(promise: Promise) {
        try {
            val intent = Intent(context, AdBlockerVpnService::class.java)
                .setAction(AdBlockerVpnService.ACTION_START)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("E_START_VPN", "Unable to start VPN service", error)
        }
    }

    @ReactMethod
    fun stopVpn(promise: Promise) {
        try {
            val intent = Intent(context, AdBlockerVpnService::class.java)
                .setAction(AdBlockerVpnService.ACTION_STOP)
            context.startService(intent)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("E_STOP_VPN", "Unable to stop VPN service", error)
        }
    }

    @ReactMethod
    fun getStatus(promise: Promise) {
        val status = Arguments.createMap().apply {
            putBoolean("isRunning", AdBlockerVpnService.isRunning)
            putDouble("blockedCount", AdBlockerVpnService.blockedCount.get().toDouble())
        }
        promise.resolve(status)
    }

    @ReactMethod
    fun getCustomLists(promise: Promise) {
        try {
            val blocked = Arguments.createArray().apply {
                DnsBlocklist.getCustomBlocked().forEach { pushString(it) }
            }
            val allowed = Arguments.createArray().apply {
                DnsBlocklist.getCustomAllowed().forEach { pushString(it) }
            }
            val result = Arguments.createMap().apply {
                putArray("blocked", blocked)
                putArray("allowed", allowed)
            }
            promise.resolve(result)
        } catch (error: Exception) {
            promise.reject("E_GET_LISTS", "Unable to read custom lists", error)
        }
    }

    @ReactMethod
    fun updateCustomLists(blocked: ReadableArray, allowed: ReadableArray, promise: Promise) {
        try {
            val blockedDomains = (0 until blocked.size()).mapNotNull { blocked.getString(it) }
            val allowedDomains = (0 until allowed.size()).mapNotNull { allowed.getString(it) }
            DnsBlocklist.setCustomLists(blockedDomains, allowedDomains)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("E_UPDATE_LISTS", "Unable to update custom lists", error)
        }
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
    ) {
        if (requestCode != REQUEST_CODE) return
        val promise = permissionPromise ?: return
        permissionPromise = null
        promise.resolve(resultCode == Activity.RESULT_OK)
    }

    override fun onNewIntent(intent: Intent) = Unit

    companion object {
        const val NAME = "AdBlockerModule"
        private const val REQUEST_CODE = 4101
    }
}
