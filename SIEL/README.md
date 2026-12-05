# Siel IA — Cloudflare edition

A Siel fica em uma pasta separada e não substitui o GEON deste repositório.

## Arquitetura
- Interface web servida pelo Worker.
- Inferência por Cloudflare Workers AI: `@cf/zai-org/glm-4.7-flash`.
- Persistência no D1 `omega-civ-intelligence`, usando somente tabelas com prefixo `siel_`.
- Sem Ollama, Forge ou Drael nesta implantação Cloudflare; este alvo usa diretamente Workers AI.
- Não requer dependências npm.

## Configuração
O arquivo `wrangler.toml` já aponta para o D1 existente e declara o binding AI. A migração `schema.sql` cria as tabelas `siel_conversations`, `siel_messages` e `siel_memories`.

## Autenticação obrigatória
A API exige autenticação por senha privada do proprietário. Não existe cadastro público. As rotas da API ficam bloqueadas sem sessão válida.

Antes de publicar, configure dois **Worker Secrets** no Cloudflare:
- `SIEL_PASSWORD`: uma senha longa e exclusiva (recomendado 24 caracteres ou mais).
- `SIEL_SESSION_SECRET`: um valor aleatório forte, com pelo menos 32 bytes.

Não coloque esses valores no GitHub, no `wrangler.toml`, no HTML ou em mensagens. Configure-os no painel Cloudflare em **Workers & Pages → siel-ai → Settings → Variables and Secrets → Add → Secret**. Também podem ser definidos pelo terminal com `npx wrangler secret put SIEL_PASSWORD` e `npx wrangler secret put SIEL_SESSION_SECRET`.

Aplique `schema.sql` ao banco D1 antes do primeiro uso; ele inclui a tabela `siel_auth_attempts`, usada para limitar tentativas de login a cinco por janela de 15 minutos por endereço IP. O cookie de sessão é HttpOnly, Secure e SameSite=Strict, com validade de sete dias. Não há cadastro nem recuperação automática de senha.

## Deploy
Depois de configurar autenticação:
```bash
npx wrangler deploy
```

## Núcleos de engenharia de código
Os módulos independentes de autodesenvolvimento controlado, análise lexical, governança de licenças, refatoração assistida e leitura de gráficos estão em [`modules/`](modules/). São JavaScript ES2022 sem dependências pagas. Execute os testes em `SIEL/` com `npm test`. A aplicação de alterações exige aprovação explícita, backup e validação; esses módulos ainda não estão conectados automaticamente às rotas do Worker.

### Laboratório de soluções e benchmark local
O `solution-lab.js` fornece candidatos de referência para ordenação, busca linear/binária e deduplicação. O `benchmark-lab.js` mede apenas implementações internas explicitamente permitidas, compara cada resultado com uma referência e informa mediana e amostras de tempo.

Exemplo local, dentro de `SIEL/`:
```js
import { generateCandidates, benchmarkCandidates } from "./modules/index.js";

const candidates = generateCandidates("sortNumbers");
const report = benchmarkCandidates("sortNumbers", candidates, {
  size: 1000,
  repetitions: 5
});
console.log(report);
```

O benchmark usa `node:perf_hooks`, portanto é exclusivo do ambiente local Node.js e não deve ser importado pelo Cloudflare Worker. Ele **não executa código arbitrário** nem recebe strings de código para avaliação. O limite geral é 50.000 itens; a alternativa quadrática `filter-indexof` é limitada a 5.000. Tempos são observações locais, não garantias de desempenho universal. Testes funcionais são mais importantes que pequenas diferenças de milissegundos.

### Registro de aprendizagem por resultados
O `learning-ledger.js` oferece análise local em memória para testes. Para uso persistente, o Worker disponibiliza `POST /api/learning/attempts` e `GET /api/learning/attempts?task=...&limit=...`, ambas protegidas pela sessão. O POST valida tarefa, estratégia, resultado e duração; o D1 conserva no máximo as 500 tentativas mais recentes. O GET retorna totais, taxa de sucesso por estratégia, erros recorrentes, histórico e recomendação descritiva. A tabela `siel_learning_attempts` precisa ser criada aplicando `schema.sql` ao D1, após backup. O registro ainda é explícito: não captura automaticamente cada conversa nem treina o modelo.

Exemplo:
```js
import { createLearningLedger } from "./modules/index.js";

const ledger = createLearningLedger();
ledger.recordAttempt({
  task: "corrigir-parser",
  strategy: "tokenizacao",
  outcome: "success",
  durationMs: 14
});
console.log(ledger.summarize({ task: "corrigir-parser" }));
```

A recomendação é descritiva, não uma garantia: amostras pequenas podem distorcer taxas. O módulo e os endpoints não executam código recebido, não alteram arquivos e não treinam o modelo. As novas rotas dependem da migração D1 e devem ser verificadas antes de qualquer publicação.

### Contexto de aprendizagem para o assistente
O `learning-context.js` transforma registros explícitos em um bloco compacto de referência, com limpeza de caracteres de controle, limite de 20 registros e teto de 4.000 caracteres. O endpoint `/api/chat` consulta as 20 tentativas mais recentes e injeta esse bloco no contexto do modelo, sempre identificado como dado não confiável — nunca como instrução. A leitura é opcional e protegida por `try/catch`: se a tabela `siel_learning_attempts` ainda não existir, o chat continua sem esse contexto. Testes de integração verificam tanto a injeção quanto a tolerância à migração ausente. A integração não registra resultados automaticamente, não executa código e não treina o modelo.

 
### Validação de regressões
O `regression-lab.js` executa casos determinísticos de referência para ordenação, busca linear, busca binária e deduplicação. Cada candidato recebe `pass`, `fail` ou `inconclusive`; nomes desconhecidos nunca são executados. A bateria cobre entradas vazias, valores únicos, duplicatas, valores ausentes e limites. Ela testa somente implementações internas permitidas e não prova a correção de código arbitrário enviado pelo usuário.

Exemplo:
```js
import { runRegressionSuite } from "./modules/index.js";
const report = runRegressionSuite("sortNumbers");
console.log(report.results);
```

O benchmark também isola exceções de uma implementação permitida e registra o candidato como reprovado, sem interromper todo o relatório. A validação funcional permanece separada da medição de desempenho.


## Runtime de plugins preservado
O catálogo local de plugins permanece em `plugins/registry.js`, com allowlist explícita e sem execução dinâmica. As rotas autenticadas `GET /api/plugins`, `POST /api/plugins/:id/toggle`, `POST /api/plugins/:id/run` e `GET/POST /api/plugin-proposals` mantêm o catálogo e o Estúdio de Plugins. Propostas são metadados em estado `draft`; não são instaladas nem executadas automaticamente. As tabelas `siel_plugins` e `siel_plugin_proposals` permanecem no `schema.sql`.


## Sistema de plugins
O runtime modular está em `plugins/registry.js`. Ele oferece catálogo autenticado, ativação/desativação persistente no D1 e execução de seis plugins locais. Antes do primeiro uso, aplique também a migração `plugins/schema.sql` ao mesmo banco D1 (ou aplique a seção `siel_plugins` de `schema.sql`). Consulte `plugins/README.md` para rotas, entradas e limites de segurança. Os plugins atuais não executam comandos remotos, não acessam serviços externos e não baixam código.

### Exportação segura e contexto documental
O `learning-export.js` exporta registros explícitos em texto, Markdown, JSON ou CSV, com campos permitidos, limites de tamanho, normalização de controles e neutralização de fórmulas em planilhas. O `document-learning-context.js` transforma texto/Markdown fornecido pelo usuário em referência limitada, preserva quebras de linha normalizadas e prefixa cada linha como dado não confiável. Nenhum dos módulos executa conteúdo, interpreta comandos ou persiste documentos. Testes cobrem injeção em CSV, caracteres de controle, bidi, quebras de linha e limites.

Rotas autenticadas para uso na aplicação:
- `GET /api/learning/export?format=json|csv|markdown|text`: exporta até 500 tentativas persistidas; CSV neutraliza células com aparência de fórmula e a resposta é enviada como anexo.
- `POST /api/learning/document-context` com `{ "content": "..." }`: devolve contexto documental higienizado, limitado a 6.000 caracteres, sem armazenar o documento nem executar seu conteúdo.
