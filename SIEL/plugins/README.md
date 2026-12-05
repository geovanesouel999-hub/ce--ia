# Sistema de Plugins da SIEL

Runtime modular local com catálogo versionado e execução por allowlist. Os plugins não são baixados nem executados dinamicamente. Cada módulo declara nome, versão, categoria, descrição, entrada e permissões.

## API autenticada
- `GET /api/plugins`: lista plugins e estado habilitado.
- `POST /api/plugins/:id/toggle` com `{"enabled":true|false}`: habilita/desabilita no D1.
- `POST /api/plugins/:id/run`: executa um plugin habilitado com JSON validado.

## Plugins incluídos
- `code-review`: análise estática heurística.
- `chart-analysis`: estatísticas OHLCV e médias móveis.
- `crypto-math`: cálculos de exposição e retorno.
- `automation-planner`: plano de automação com checkpoints.
- `remote-security`: checklist de segurança, sem executar controle remoto.
- `memory-organizer`: estrutura notas sem persistência automática.

## Segurança
- Somente IDs registrados em `registry.js` podem executar.
- Sem `eval`, `new Function`, importação dinâmica, instalação de pacote ou execução de shell.
- Entrada JSON limitada a 64 KiB na rota de plugin.
- Plugins recebem apenas os dados enviados na requisição; permissões futuras devem ser revisadas antes de adicionar integrações.
- Integrações externas, GitHub, Cloudflare e dispositivos exigem conectores/adaptadores explícitos, segredos no servidor e escopo mínimo.
- Desabilitar um plugin impede novas execuções; não apaga dados do usuário.

## Estúdio de plugins (propostas)
O plugin `plugin-studio` transforma requisitos em especificações JSON validadas. A API autenticada `POST /api/plugin-proposals` salva propostas com estado `draft`; `GET /api/plugin-proposals` lista as propostas. A migração cria `siel_plugin_proposals` (também disponível em `SIEL/schema.sql`).

**Limite de segurança:** propostas são metadados/esquemas, não código executável. Não existe instalação, ativação ou execução automática de código criado pela IA. Uma implementação futura deve passar por revisão humana, testes, CI e integração por allowlist.
