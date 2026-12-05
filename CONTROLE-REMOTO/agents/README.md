# Agentes nativos

- `desktop/`: agente Node.js para automação local de mouse e teclado, com aprovação no terminal.
- `android/`: planejado; deve usar APIs oficiais do Android, consentimento explícito, serviço em primeiro plano e botão visível para encerrar.

Cada agente deve validar comandos localmente, exigir aprovação por sessão e nunca executar shell recebido pela rede.
