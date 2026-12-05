package com.geon.remote

import okhttp3.*
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class RelayClient(
    private val onMessage: (JSONObject) -> Unit,
    private val onState: (String) -> Unit
) {
    private val client = OkHttpClient.Builder()
        .pingInterval(20, TimeUnit.SECONDS)
        .connectTimeout(10, TimeUnit.SECONDS)
        .build()
    private var socket: WebSocket? = null

    fun connect(url: String, deviceName: String) {
        val normalized = url.trim()
        require(normalized.startsWith("wss://")) { "Use uma URL wss:// segura." }
        if (!normalized.endsWith("/ws")) throw IllegalArgumentException("A URL deve terminar em /ws.")
        socket?.close(1000, "reconnect")
        socket = client.newWebSocket(Request.Builder().url(normalized).build(), object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                onState("Conectado. Registrando dispositivo…")
                webSocket.send(JSONObject().put("type", "device.register").put("deviceName", deviceName.take(60)).toString())
            }
            override fun onMessage(webSocket: WebSocket, text: String) {
                try { this@RelayClient.onMessage(JSONObject(text)) } catch (_: Exception) { onState("Mensagem inválida recebida.") }
            }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                onState("Falha na conexão: ${t.message ?: "erro de rede"}")
            }
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) { onState("Conexão encerrada.") }
        })
    }

    fun approve(approved: Boolean) {
        socket?.send(JSONObject().put("type", "pair.approve").put("approved", approved).toString())
    }
    fun stopSession() { socket?.send(JSONObject().put("type", "session.stop").toString()) }
    fun close() { socket?.close(1000, "user_stop"); socket = null }
}
