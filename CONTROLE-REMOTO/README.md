# Controle Remoto — PC e Celular

Módulo independente do GEON para controlar dispositivos próprios/autorizados a partir de PC ou Android.

## Estado desta entrega
- Relay WebSocket com pareamento por código temporário.
- Sessões com um controlador e um dispositivo-alvo.
- Validação de mensagens, limites de tamanho e allowlist de comandos.
- Interface web mínima para conectar e enviar comandos de ponteiro/teclado.
- Contrato documentado para agentes nativos Android e Windows/Linux/macOS.

**Importante:** o relay transporta comandos; ele não injeta teclado/mouse no sistema operacional nem captura a tela sozinho. Isso exige um agente nativo com permissões explícitas e implementação específica por plataforma. Nada é instalado ou executado ocultamente.

## Requisitos
Node.js 20 ou superior.

## Executar
```bash
cd CONTROLE-REMOTO
npm install
npm start
```
Por padrão escuta em 127.0.0.1:8787. Para acesso na rede local, configure HOST=0.0.0.0 e use TLS/reverse proxy antes de expor à internet.

## Fluxo
1. Inicie o servidor.
2. O dispositivo-alvo abre conexão com role=device e solicita um código.
3. O controlador conecta com role=controller e informa o código.
4. O dispositivo-alvo confirma fisicamente a sessão.
5. Os comandos permitidos são retransmitidos até o alvo encerrar a sessão.

## Segurança
- Código de pareamento de uso único, expira em 120 segundos.
- Confirmação local obrigatória no dispositivo-alvo.
- Limite de payload e rate limit básico.
- Não encaminhe o servidor pela internet sem HTTPS/WSS, autenticação forte e firewall.
- Não use para acessar dispositivos de terceiros sem autorização.

## Próximas integrações
Implementar os adaptadores nativos em `agents/android` e `agents/desktop`. Android requer serviço em primeiro plano, consentimento do usuário e APIs oficiais de acessibilidade/captura de tela. Desktop requer agente instalado e consentimento local.
