# Protocolo de controle remoto

Transporte: WebSocket JSON em `/ws`. Health check HTTP: `GET /health`.

## Papéis
- `device`: agente instalado no dispositivo-alvo.
- `controller`: interface que envia comandos.

## Mensagens
- `device.register`: `{ "type": "device.register", "deviceName": "Meu dispositivo" }`; servidor responde `device.pair_code`.
- `controller.pair`: `{ "type": "controller.pair", "code": "123456" }`; cria sessão pendente.
- `pair.request`: enviado ao alvo; exige confirmação local.
- `pair.approve`: `{ "type": "pair.approve", "approved": true|false }`; somente o alvo pode responder.
- `command`: controlador autorizado envia comando da allowlist.
- `session.stop`: qualquer participante encerra a sessão.

## Comandos aceitos pelo relay
- `pointer.move`: `{ "x": 0, "y": 0, "relative": true }`; coordenadas finitas limitadas a ±100000.
- `pointer.click`: `{ "button": "left|right|middle" }`.
- `key.press`: tecla de uma allowlist conservadora.
- `text.insert`: texto de 1 a 500 caracteres.
- `clipboard.request`: requer `{ "consent": true }` e confirmação nativa.
- `screen.request`: requer `{ "consent": true }` e confirmação nativa.

O agente deve validar novamente cada payload, limitar frequência, rejeitar atalhos perigosos por padrão e nunca executar shell/comandos recebidos pela rede.

## Limites implementados no relay
- Código de pareamento de uso único, seis dígitos e validade de 120 segundos.
- Uma sessão por dispositivo.
- 60 mensagens por conexão em janela de 10 segundos.
- Payload WebSocket máximo de 16 KiB.
- Sessão só libera comandos após aprovação local do dispositivo.

## Contrato do agente nativo
1. Registrar dispositivo e exibir o código de pareamento.
2. Mostrar a identidade da solicitação e pedir aprovação local.
3. Exibir indicador persistente durante toda a sessão.
4. Executar apenas comandos permitidos e revalidar dados.
5. Pedir consentimento específico para tela/áudio/clipboard.
6. Disponibilizar botão local de encerramento imediato.
7. Após queda, exigir novo pareamento; nunca restaurar sessão silenciosamente.

## Segurança para produção
Use WSS com TLS, autenticação por dispositivo, tokens curtos rotacionáveis, proteção contra brute force, rate limiting por identidade/IP, logs sem conteúdo sensível e firewall. O código de pareamento é apenas bootstrap, não substitui autenticação de produção.
