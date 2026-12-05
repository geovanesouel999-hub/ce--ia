package com.geon.remote

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.widget.*
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var code: TextView
    private lateinit var connect: Button
    private lateinit var relay: RelayClient
    private var sessionActive = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        relay = RelayClient(::handleMessage) { message -> runOnUiThread { status.text = message } }
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 32, 24, 24)
        }
        layout.addView(TextView(this).apply { text = "GEON • Controle remoto Android"; textSize = 22f })
        layout.addView(TextView(this).apply {
            text = "Conecte somente a um relay próprio com TLS (wss://). O controle só funciona após aprovação nesta tela."
            textSize = 14f
        })
        val url = EditText(this).apply {
            hint = "wss://seu-servidor/ws"
            setSingleLine(true)
        }
        layout.addView(url)
        status = TextView(this).apply { text = "Desconectado"; textSize = 16f; setPadding(0, 20, 0, 12) }
        layout.addView(status)
        code = TextView(this).apply { text = "Código: —"; textSize = 28f; gravity = Gravity.CENTER }
        layout.addView(code)
        connect = Button(this).apply {
            text = "Conectar e gerar código"
            setOnClickListener {
                try {
                    relay.connect(url.text.toString(), android.os.Build.MODEL ?: "Android")
                    status.text = "Conectando…"
                } catch (e: Exception) { status.text = e.message ?: "URL inválida" }
            }
        }
        layout.addView(connect)
        layout.addView(Button(this).apply {
            text = "Ativar acessibilidade (opcional)"
            setOnClickListener { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
        })
        layout.addView(Button(this).apply {
            text = "Encerrar sessão e desconectar"
            setOnClickListener {
                relay.stopSession()
                relay.close()
                sessionActive = false
                code.text = "Código: —"
                status.text = "Desconectado pelo usuário."
            }
        })
        layout.addView(TextView(this).apply {
            text = "Permissão de acessibilidade é opcional e deve ser ativada manualmente nas configurações. Não há captura de tela, áudio, clipboard ou execução de comandos do sistema nesta versão."
            textSize = 13f
            setPadding(0, 24, 0, 0)
        })
        setContentView(ScrollView(this).apply { addView(layout) })
    }

    private fun handleMessage(message: JSONObject) {
        runOnUiThread {
            when (message.optString("type")) {
                "device.pair_code" -> {
                    code.text = "Código: ${message.optString("code")}"
                    status.text = "Aguardando controlador. Código expira em 120 segundos."
                }
                "pair.request" -> {
                    AlertDialog.Builder(this)
                        .setTitle("Solicitação de controle remoto")
                        .setMessage("Um controlador deseja acessar este dispositivo. Autorize somente se você iniciou este pareamento.")
                        .setPositiveButton("Aprovar") { _, _ ->
                            relay.approve(true)
                            sessionActive = true
                            status.text = "Sessão ativa. Mantenha este app visível."
                        }
                        .setNegativeButton("Rejeitar") { _, _ -> relay.approve(false) }
                        .setOnCancelListener { relay.approve(false) }
                        .show()
                }
                "session.ready" -> status.text = "Sessão autorizada."
                "session.closed" -> { sessionActive = false; status.text = "Sessão encerrada." }
                "command" -> {
                    val cmd = message.optJSONObject("command") ?: return@runOnUiThread
                    val accepted = RemoteAccessibilityService.execute(cmd)
                    if (!accepted) status.text = "Comando recusado ou não suportado pelo Android."
                }
                "error" -> status.text = "Relay: ${message.optString("error")}"
            }
        }
    }

    override fun onDestroy() {
        if (sessionActive) relay.stopSession()
        relay.close()
        super.onDestroy()
    }
}
