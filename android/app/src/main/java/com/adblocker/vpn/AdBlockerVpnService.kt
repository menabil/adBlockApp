package com.adblocker.vpn

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.util.concurrent.atomic.AtomicLong

class AdBlockerVpnService : VpnService() {

    private val lock = Any()
    @Volatile
    private var tunnel: ParcelFileDescriptor? = null
    @Volatile
    private var tunnelThread: Thread? = null
    @Volatile
    private var upstreamSocket: DatagramSocket? = null

    override fun onCreate() {
        super.onCreate()
        DnsBlocklist.init(applicationContext)
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopVpn()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        startAsForeground()
        if (intent?.action == ACTION_START || intent == null) {
            startVpn()
        }
        return START_STICKY
    }

    override fun onRevoke() {
        stopVpn()
        stopSelf()
    }

    override fun onDestroy() {
        stopVpn()
        super.onDestroy()
    }

    private fun startAsForeground() {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun startVpn() {
        synchronized(lock) {
            if (isRunning) return
            val descriptor = try {
                Builder()
                    .setSession(SESSION_NAME)
                    .setMtu(MTU)
                    .addAddress(TUN_ADDRESS, 32)
                    .addDnsServer(DNS_ADDRESS)
                    .addRoute(DNS_ADDRESS, 32)
                    .setBlocking(true)
                    .establish()
            } catch (_: Exception) {
                null
            }

            if (descriptor == null) {
                stopSelf()
                return
            }

            tunnel = descriptor
            blockedCount.set(0)
            isRunning = true
            tunnelThread = Thread({ runTunnel(descriptor) }, "AdBlockerVpn").also { it.start() }
        }
    }

    private fun stopVpn() {
        val threadToStop: Thread?
        val descriptor: ParcelFileDescriptor?
        synchronized(lock) {
            isRunning = false
            descriptor = tunnel
            tunnel = null
            threadToStop = tunnelThread
            tunnelThread = null
        }
        runCatching { upstreamSocket?.close() }
        upstreamSocket = null
        runCatching { descriptor?.close() }
        threadToStop?.interrupt()
    }

    private fun runTunnel(descriptor: ParcelFileDescriptor) {
        val input = FileInputStream(descriptor.fileDescriptor)
        val output = FileOutputStream(descriptor.fileDescriptor)
        val buffer = ByteArray(MAX_PACKET_SIZE)
        val responseBuffer = ByteArray(MAX_PACKET_SIZE)
        val upstream = createUpstreamSocket()
        if (upstream != null) upstreamSocket = upstream
        try {
            while (isRunning) {
                val length = try {
                    input.read(buffer)
                } catch (_: IOException) {
                    break
                }
                if (length <= 0) {
                    if (length < 0) break
                    continue
                }

                val query = try {
                    DnsPacketParser.parseQuery(buffer, length)
                } catch (_: Exception) {
                    null
                } ?: continue
                if (query.destPort != DnsPacketParser.DNS_PORT) continue

                if (DnsBlocklist.isBlocked(query.domain)) {
                    val response = DnsPacketParser.buildNxDomainResponse(query)
                    output.write(response)
                    output.flush()
                    blockedCount.incrementAndGet()
                    continue
                }

                val upstreamDns = forwardDns(query.dnsPayload(), responseBuffer) ?: continue
                val response = DnsPacketParser.buildUdpResponse(query, upstreamDns, upstreamDns.size) ?: continue
                output.write(response)
                output.flush()
            }
        } catch (_: IOException) {
            // Tunnel closed or revoked.
        } finally {
            runCatching { upstream?.close() }
            if (upstreamSocket === upstream) upstreamSocket = null
            runCatching { input.close() }
            runCatching { output.close() }
            if (isRunning) {
                stopVpn()
                stopSelf()
            }
        }
    }

    private fun createUpstreamSocket(): DatagramSocket? {
        val socket = try {
            DatagramSocket()
        } catch (_: Exception) {
            return null
        }
        return try {
            if (!protect(socket)) {
                socket.close()
                null
            } else {
                socket.soTimeout = UPSTREAM_TIMEOUT_MS
                socket
            }
        } catch (_: Exception) {
            runCatching { socket.close() }
            null
        }
    }

    private fun forwardDns(payload: ByteArray, buffer: ByteArray): ByteArray? {
        val socket = upstreamSocket ?: return null
        if (socket.isClosed) return null
        for (server in UPSTREAM_DNS) {
            try {
                val address = InetAddress.getByName(server)
                socket.send(DatagramPacket(payload, payload.size, address, DnsPacketParser.DNS_PORT))
                val response = DatagramPacket(buffer, buffer.size)
                socket.receive(response)
                return buffer.copyOf(response.length)
            } catch (_: Exception) {
                if (socket.isClosed) return null
            }
        }
        return null
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "AdBlocker VPN",
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = "DNS filtering status"
            setShowBadge(false)
        }
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }

    @Suppress("DEPRECATION")
    private fun buildNotification(): Notification {
        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, AdBlockerVpnService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.let {
            PendingIntent.getActivity(
                this,
                2,
                it,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            Notification.Builder(this)
        }
        builder
            .setContentTitle("AdBlocker VPN")
            .setContentText("DNS filtering active")
            .setSmallIcon(android.R.drawable.stat_sys_warning)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setCategory(Notification.CATEGORY_SERVICE)
            .addAction(
                Notification.Action.Builder(
                    android.R.drawable.ic_media_pause,
                    "Stop",
                    stopIntent,
                ).build(),
            )
        if (launchIntent != null) builder.setContentIntent(launchIntent)
        return builder.build()
    }

    companion object {
        const val ACTION_START = "com.adblocker.action.START"
        const val ACTION_STOP = "com.adblocker.action.STOP"

        @Volatile
        var isRunning: Boolean = false
            private set

        val blockedCount = AtomicLong(0)

        private const val CHANNEL_ID = "adblocker_vpn"
        private const val NOTIFICATION_ID = 1001
        private const val SESSION_NAME = "AdBlocker"
        private const val MTU = 1500
        private const val TUN_ADDRESS = "10.111.222.1"
        private const val DNS_ADDRESS = "10.111.222.2"
        private const val MAX_PACKET_SIZE = 32767
        private const val UPSTREAM_TIMEOUT_MS = 2000
        private val UPSTREAM_DNS = arrayOf("1.1.1.1", "8.8.8.8")
    }
}
