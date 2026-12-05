# Agentes

- `desktop/`: agente Node.js para automação local de mouse e teclado, com aprovação no terminal.
- `android/`: projeto nativo Kotlin com WebSocket WSS, pareamento e aprovação local; executor ainda limitado.

Cada agente deve validar comandos localmente, exigir aprovação por sessão, manter indicação visível e nunca executar shell recebido pela rede. Recursos de tela, áudio e clipboard exigem implementação própria e consentimento nativo; não devem ser simulados.
