# Controle Remoto — PC e Celular

Módulo independente do GEON para controlar dispositivos próprios/autorizados a partir de PC ou Android.

## Componentes
- Relay WebSocket Node.js em `server/`, com pareamento temporário, aprovação no alvo, sessão exclusiva e validação.
- Agente desktop Node.js em `agents/desktop/`, com aprovação presencial no terminal.
- Agente Android Kotlin em `agents/android/`, com conexão WSS, código de pareamento, aprovação em diálogo local e botão de encerramento.
- Interface web em `web/` para evolução do controlador.
- Testes do protocolo e workflow GitHub Actions.

## Estado real
O Android agora possui um projeto nativo inicial, mas ainda precisa passar pelo build do CI e por teste em aparelho real. O executor Android insere texto no campo editável focado e executa toque esquerdo em coordenadas absolutas de pixels enviadas pelo controlador. Não implementa movimento de ponteiro, teclado geral, clipboard, captura de tela, áudio ou arquivos. A conexão fica vinculada à Activity; sair do app encerra a conexão.

O relay apenas transporta comandos. Não injeta teclado/mouse no sistema operacional, não captura tela e não transfere arquivos sozinho. Não há acesso oculto.

## Relay
Requer Node.js 20 ou superior.

```bash
cd CONTROLE-REMOTO
npm install
npm test
npm start
```

Por padrão, escuta em `127.0.0.1:8787`; health check em `http://127.0.0.1:8787/health`; WebSocket em `/ws`. Para uso remoto, publique atrás de TLS e use `wss://`. Não exponha o relay diretamente à internet sem autenticação de dispositivo, proteção contra brute force e firewall.

## Android
Abra `agents/android/` no Android Studio com JDK 17 e Android SDK 35. O app aceita somente `wss://host/ws`. O usuário ativa o serviço de acessibilidade manualmente nas configurações e aprova cada sessão dentro do app. Fechar a Activity encerra a conexão. Nenhum APK foi publicado nesta etapa.

## Segurança
- Código de pareamento de uso único, seis dígitos, validade de 120 segundos.
- Aprovação local obrigatória e sessão exclusiva.
- Limite de 60 mensagens por conexão em janela de 10 segundos; payload máximo 16 KiB.
- Sem execução de shell ou comandos arbitrários.
- Captura de tela, áudio e clipboard não estão implementados.
- Use somente em dispositivos próprios/autorizados e mantenha o indicador do app visível.

## Próximas etapas
Serviço Android em primeiro plano com notificação persistente, coordenadas calibradas, teclado com allowlist, autenticação de dispositivo no relay, testes instrumentados em Android real e revisão de segurança antes de uso externo.
