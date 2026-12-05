# Controle Remoto — PC e Celular

Módulo independente do GEON para controlar dispositivos próprios/autorizados a partir de PC ou Android.

## Estado desta entrega
- Relay WebSocket com pareamento de uso único por código temporário.
- Aprovação obrigatória no dispositivo-alvo antes de liberar comandos.
- Sessão exclusiva por dispositivo; encerramento por qualquer participante.
- Validação de comandos por tipo, limites de coordenadas/texto e allowlist de teclas.
- Limite de 60 mensagens por conexão a cada 10 segundos.
- Health check HTTP em `/health`; WebSocket em `/ws`.
- Testes automatizados do protocolo e workflow GitHub Actions.

**Limitação importante:** o relay apenas transporta comandos. Ele não injeta teclado/mouse no sistema operacional, não captura tela e não transfere arquivos sozinho. Isso exige agentes nativos Android e desktop, permissões explícitas e implementação específica por plataforma. Não há acesso oculto.

## Requisitos e execução
Node.js 20 ou superior.

```bash
cd CONTROLE-REMOTO
npm install
npm test
npm start
```

Por padrão, o servidor escuta em `127.0.0.1:8787`. O health check fica em `http://127.0.0.1:8787/health`. Para rede local, configure `HOST=0.0.0.0`; antes de expor à internet, use WSS/TLS, autenticação forte e firewall.

## Fluxo
1. O agente do dispositivo-alvo conecta e envia `device.register`.
2. O relay devolve um código de pareamento de seis dígitos, válido por 120 segundos.
3. O controlador envia `controller.pair` com o código.
4. O dispositivo-alvo mostra a solicitação e exige aprovação local.
5. O relay encaminha somente comandos válidos da allowlist.
6. Qualquer participante pode encerrar a sessão; uma queda exige novo pareamento.

## Segurança
- O código é de uso único e expira em 120 segundos.
- Apenas um controlador pode ocupar o dispositivo em cada sessão.
- Limite de 60 mensagens por conexão em janela de 10 segundos.
- Payload WebSocket máximo de 16 KiB.
- Captura de tela e área de transferência exigem sinal explícito de consentimento no comando e confirmação nativa pelo agente.
- O relay não aceita execução de shell ou comandos arbitrários.
- O agente deve validar novamente todos os dados e exibir indicador persistente de sessão.
- Não exponha o serviço publicamente sem WSS/TLS, autenticação por dispositivo, proteção contra brute force e firewall.

## Próximas integrações
Implementar agentes nativos em `agents/android` e `agents/desktop`. Android requer serviço em primeiro plano, consentimento do usuário e APIs oficiais de acessibilidade/MediaProjection. Desktop requer agente instalado e consentimento local.
