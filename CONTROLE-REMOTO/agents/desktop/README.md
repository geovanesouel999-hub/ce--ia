# Agente nativo de computador (desktop)

Agente Node.js para computadores que você possui ou está autorizado a administrar. Recebe comandos do relay GEON e executa movimento/clique do mouse, tecla simples e inserção de texto por automação local.

## Requisitos
- Node.js 20+
- Permissão do usuário logado para automação de mouse/teclado. macOS pode exigir habilitar Acessibilidade; Linux pode exigir dependências do ambiente gráfico; Wayland pode restringir automação; Windows pode exigir permissões adequadas.
- Relay GEON em execução.

## Instalação e execução
```bash
cd CONTROLE-REMOTO/agents/desktop
npm install
GEON_RELAY_URL=ws://127.0.0.1:8787/ws npm start
```

Em PowerShell:
```powershell
$env:GEON_RELAY_URL="ws://127.0.0.1:8787/ws"
npm start
```

O agente imprime um código de pareamento de uso único. Digite-o no controlador. Quando chegar uma solicitação, aprove localmente digitando `SIM`. Qualquer outra resposta recusa. Mantenha a janela aberta; Ctrl+C encerra a sessão.

## Comandos atualmente implementados
- Movimento relativo/absoluto do ponteiro.
- Clique esquerdo, direito e central.
- Teclas simples de uma allowlist conservadora.
- Inserção de texto limitada a 500 caracteres.

Captura de tela, áudio, área de transferência, transferência de arquivos e execução de programas não estão implementados. O agente rejeita esses comandos. Nenhum comando de shell é aceito.

## Segurança
- Aprovação presencial obrigatória em cada pareamento.
- Sessão não é restaurada automaticamente após queda.
- Use apenas em dispositivos próprios/autorizados.
- Para acesso pela internet, configure WSS/TLS e autenticação forte no relay. Não exponha WebSocket sem proteção.
- A automação local pode interagir com a janela ativa; feche conteúdo sensível antes de autorizar.
