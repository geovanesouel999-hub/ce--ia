# Protocolo de controle remoto

Transporte: WebSocket JSON em `/ws`.

## Papéis
- `device`: agente instalado no dispositivo-alvo.
- `controller`: interface que envia comandos.

## Mensagens
- `device.register`: `{type, deviceName}`; servidor responde `device.pair_code`.
- `controller.pair`: `{type, code}`; cria sessão pendente.
- `pair.request`: enviado ao alvo; exige confirmação local.
- `pair.approve`: `{type, approved: true|false}`; somente o alvo pode responder.
- `command`: controlador autorizado envia um comando da allowlist.
- `session.stop`: encerra a sessão.

## Comandos aceitos pelo relay
- `pointer.move`: coordenadas relativas/absolutas definidas pelo agente.
- `pointer.click`: botão left/right/middle.
- `key.press`: tecla validada pelo agente.
- `text.insert`: texto limitado e tratado como entrada, nunca como shell.
- `clipboard.request`, `screen.request`: solicitações que exigem consentimento e APIs nativas.

O agente deve validar novamente cada payload, limitar frequência, rejeitar teclas de atalho perigosas por padrão e nunca executar comandos de shell recebidos pela rede.

## Contrato de agente
O agente nativo deve implementar:
1. Registro e recebimento de código.
2. Tela local de aprovação e indicador persistente de sessão.
3. Execução apenas de comandos permitidos.
4. Confirmação de permissões para captura de tela/áudio e compartilhamento da área de transferência.
5. Botão local para encerrar imediatamente.
6. Reconexão com novo pareamento após queda; nunca restaurar sessão silenciosamente.

## Segurança para produção
Use WSS com TLS, autenticação por dispositivo, tokens curtos rotacionáveis, proteção contra brute force, rate limiting por identidade/IP, logs sem conteúdo sensível e firewall. O código de pareamento é apenas uma etapa de bootstrap, não substitui autenticação de produção.
