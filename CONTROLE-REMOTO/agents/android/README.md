# Agente Android GEON Remote (base inicial)

Aplicativo Android nativo em Kotlin, mínimo Android 9 (API 28), compile/target SDK 35.

## Construir
Abra esta pasta no Android Studio com JDK 17 e Android SDK 35. O app usa OkHttp WebSocket e não exige serviço externo pago.

## Configuração
1. Publique o relay atrás de TLS e use uma URL `wss://host/ws`. O app rejeita `ws://` sem criptografia.
2. Instale o APK gerado e abra o app.
3. Informe a URL e toque em **Conectar e gerar código**.
4. Digite o código no controlador.
5. Leia a solicitação no próprio Android e aprove ou rejeite.
6. Encerre pelo botão local a qualquer momento.

## Escopo atual
- WebSocket e registro `device.register`.
- Exibição de código temporário e solicitação de aprovação local.
- Encerramento explícito da sessão.
- Acessibilidade opcional configurada manualmente pelo Android.
- Inserção de texto no campo de entrada focado.
- Toque esquerdo em coordenadas absolutas de pixels, dentro da tela.

Para enviar um toque Android, o controlador deve fornecer `pointer.click` com `{ "button": "left", "x": 120, "y": 300 }`. As coordenadas são pixels da tela do dispositivo-alvo; valores fora da tela são recusados. O comando sem coordenadas continua aceito pelo relay para agentes desktop, mas é recusado pelo agente Android.

## Limitações conhecidas
- Movimento de ponteiro, teclas, clipboard, captura de tela, áudio e transferência de arquivos não implementados.
- Esta versão mantém a conexão na Activity; fechar o app encerra a conexão.
- O agente precisa de build e teste em aparelho real antes de uso. Nenhum APK foi validado nesta etapa.
- Para produção: autenticação de dispositivo, proteção contra brute force e serviço foreground com notificação persistente ainda precisam ser implementados.

## Segurança
A acessibilidade só é ativada pelo usuário nas Configurações do Android. Cada sessão exige aprovação local. Nenhuma tela, áudio ou área de transferência é coletada. Não instale nem conecte a relays de terceiros desconhecidos.
