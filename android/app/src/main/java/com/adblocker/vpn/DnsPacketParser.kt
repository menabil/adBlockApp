package com.adblocker.vpn

object DnsPacketParser {
    const val DNS_PORT = 53
    private const val IPV4_HEADER_LEN = 20
    private const val UDP_HEADER_LEN = 8
    private const val DNS_HEADER_LEN = 12

    class DnsQuery internal constructor(
        internal val packet: ByteArray,
        val sourceIp: Int,
        val destIp: Int,
        val sourcePort: Int,
        val destPort: Int,
        val transactionId: Int,
        val flags: Int,
        val identification: Int,
        val domain: String,
        val dnsStart: Int,
        val questionEnd: Int,
        val dnsEnd: Int,
    ) {
        fun dnsPayload(): ByteArray = packet.copyOfRange(dnsStart, dnsEnd)
    }

    fun parseQuery(packet: ByteArray, length: Int): DnsQuery? {
        if (length < IPV4_HEADER_LEN + UDP_HEADER_LEN + DNS_HEADER_LEN) return null
        val versionIhl = packet[0].toInt() and 0xFF
        if ((versionIhl ushr 4) != 4) return null
        val ihl = (versionIhl and 0x0F) * 4
        if (ihl < IPV4_HEADER_LEN || length < ihl + UDP_HEADER_LEN + DNS_HEADER_LEN) return null
        if ((packet[9].toInt() and 0xFF) != 17) return null

        val fragment = readU16(packet, 6)
        if ((fragment and 0x3FFF) != 0) return null

        val ipTotalLength = readU16(packet, 2)
        val ipEnd = if (ipTotalLength in (ihl + UDP_HEADER_LEN)..length) ipTotalLength else length

        val sourcePort = readU16(packet, ihl)
        val destPort = readU16(packet, ihl + 2)
        val udpLength = readU16(packet, ihl + 4)
        if (udpLength < UDP_HEADER_LEN) return null
        val dnsStart = ihl + UDP_HEADER_LEN
        val dnsEnd = minOf(ipEnd, ihl + udpLength)
        if (dnsEnd - dnsStart < DNS_HEADER_LEN) return null

        val flags = readU16(packet, dnsStart + 2)
        if ((flags and 0x8000) != 0) return null
        if (readU16(packet, dnsStart + 4) < 1) return null

        var pos = dnsStart + DNS_HEADER_LEN
        val name = StringBuilder()
        var labels = 0
        while (true) {
            if (pos >= dnsEnd) return null
            val labelLen = packet[pos].toInt() and 0xFF
            if (labelLen == 0) {
                pos++
                break
            }
            if ((labelLen and 0xC0) != 0 || labelLen > 63) return null
            pos++
            if (pos + labelLen > dnsEnd) return null
            if (name.isNotEmpty()) name.append('.')
            for (i in 0 until labelLen) {
                name.append((packet[pos + i].toInt() and 0xFF).toChar())
            }
            pos += labelLen
            if (++labels > 127) return null
        }
        if (pos + 4 > dnsEnd) return null

        return DnsQuery(
            packet = packet,
            sourceIp = readU32(packet, 12),
            destIp = readU32(packet, 16),
            sourcePort = sourcePort,
            destPort = destPort,
            transactionId = readU16(packet, dnsStart),
            flags = flags,
            identification = readU16(packet, 4),
            domain = name.toString(),
            dnsStart = dnsStart,
            questionEnd = pos + 4,
            dnsEnd = dnsEnd,
        )
    }

    fun buildNxDomainResponse(query: DnsQuery): ByteArray {
        val questionStart = query.dnsStart + DNS_HEADER_LEN
        val questionLength = query.questionEnd - questionStart
        val dns = ByteArray(DNS_HEADER_LEN + questionLength)
        writeU16(dns, 0, query.transactionId)
        val responseFlags = 0x8000 or 0x0080 or (query.flags and 0x0100) or 0x0003
        writeU16(dns, 2, responseFlags)
        writeU16(dns, 4, 1)
        writeU16(dns, 6, 0)
        writeU16(dns, 8, 0)
        writeU16(dns, 10, 0)
        System.arraycopy(query.packet, questionStart, dns, DNS_HEADER_LEN, questionLength)
        return buildUdpResponse(query, dns, dns.size)!!
    }

    fun buildUdpResponse(query: DnsQuery, dnsPayload: ByteArray, dnsLength: Int): ByteArray? {
        if (dnsLength <= 0 || dnsLength > dnsPayload.size) return null
        val totalLength = IPV4_HEADER_LEN + UDP_HEADER_LEN + dnsLength
        if (totalLength > 0xFFFF) return null
        val packet = ByteArray(totalLength)

        packet[0] = 0x45
        writeU16(packet, 2, totalLength)
        writeU16(packet, 4, query.identification)
        writeU16(packet, 6, 0x4000)
        packet[8] = 64
        packet[9] = 17
        writeU32(packet, 12, query.destIp)
        writeU32(packet, 16, query.sourceIp)
        writeU16(packet, 10, ipv4Checksum(packet))

        val udp = IPV4_HEADER_LEN
        writeU16(packet, udp, query.destPort)
        writeU16(packet, udp + 2, query.sourcePort)
        writeU16(packet, udp + 4, UDP_HEADER_LEN + dnsLength)
        writeU16(packet, udp + 6, 0)
        System.arraycopy(dnsPayload, 0, packet, udp + UDP_HEADER_LEN, dnsLength)
        return packet
    }

    private fun ipv4Checksum(header: ByteArray): Int {
        var sum = 0
        var i = 0
        while (i < IPV4_HEADER_LEN) {
            sum += readU16(header, i)
            i += 2
        }
        while ((sum ushr 16) != 0) {
            sum = (sum and 0xFFFF) + (sum ushr 16)
        }
        return sum.inv() and 0xFFFF
    }

    private fun readU16(data: ByteArray, offset: Int): Int =
        ((data[offset].toInt() and 0xFF) shl 8) or (data[offset + 1].toInt() and 0xFF)

    private fun readU32(data: ByteArray, offset: Int): Int =
        ((data[offset].toInt() and 0xFF) shl 24) or
            ((data[offset + 1].toInt() and 0xFF) shl 16) or
            ((data[offset + 2].toInt() and 0xFF) shl 8) or
            (data[offset + 3].toInt() and 0xFF)

    private fun writeU16(data: ByteArray, offset: Int, value: Int) {
        data[offset] = (value ushr 8).toByte()
        data[offset + 1] = value.toByte()
    }

    private fun writeU32(data: ByteArray, offset: Int, value: Int) {
        data[offset] = (value ushr 24).toByte()
        data[offset + 1] = (value ushr 16).toByte()
        data[offset + 2] = (value ushr 8).toByte()
        data[offset + 3] = value.toByte()
    }
}
