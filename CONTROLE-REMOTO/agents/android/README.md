# Agente Android GEON Remote (base inicial)

Aplicativo Android nativo em Kotlin, mínimo Android 9 (API 28), compile/target SDK 35.

## Construir
Abra esta pasta no Android Studio (JDK 17 e Android SDK 35) e sincronize o Gradle. O app usa OkHttp WebSocket e não exige serviço externo pago.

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
- Executor inicial limitado a inserção de texto no campo focado e gesto de toque central.

## Limitações conhecidas (não declarar como concluído)
- O executor de toque ainda usa o centro da tela; coordenadas absolutas e movimento do ponteiro precisam de protocolo de dimensões/calibração.
- Teclas, clipboard, captura de tela, áudio, transferência de arquivos e execução de shell não são implementados.
- Esta versão mantém a conexão na Activity; fechar o app encerra a conexão. Não é um serviço de controle em segundo plano.
- O agente precisa de build e teste em aparelho real antes de uso. Nenhum APK é fornecido neste commit.
- Para produção: autenticação de dispositivo, proteção contra brute force e serviço foreground com notificação persistente ainda precisam ser implementados.

## Segurança
A acessibilidade só é ativada pelo usuário nas Configurações do Android. Cada sessão exige aprovação local. Nenhuma tela, áudio ou área de transferência é coletada. Não instale nem conecte a relays de terceiros desconhecidos.
