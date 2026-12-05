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


## Análise técnica de cripto (OHLCV)
O módulo `modules/technical-analysis.js` recebe candles estruturados com `open`, `high`, `low`, `close` e `volume`. Calcula RSI de Wilder, EMA rápida/lenta, MACD, ATR e volume relativo ao período anterior. Valida coerência OHLCV, limites de entrada e informa quando faltam dados. Não busca preços, não envia ordens e não transforma indicadores em recomendação financeira.

Exemplo local:
```js
import { analyzeCandles } from "./modules/index.js";

const report = analyzeCandles(candles, {
  rsiPeriod: 14,
  emaFast: 12,
  emaSlow: 26,
  macdSignal: 9,
  atrPeriod: 14,
  volumePeriod: 20
});
console.log(report.indicators);
```

Os candles precisam ser fornecidos pelo chamador. O relatório é descritivo, não considera taxas, slippage ou liquidez e não detecta lacunas temporais sem timestamps e intervalo esperado. Testes automatizados em `npm test`.

### Endpoint autenticado de análise de mercado
`POST /api/market/analyze` recebe `{ "candles": [{ "open": 1, "high": 2, "low": 0.9, "close": 1.5, "volume": 100 }], "options": {} }` e retorna RSI, EMA, MACD, ATR e volume relativo. Exige sessão válida, aceita até 5.000 candles, valida OHLCV e é somente leitura. Não consulta exchange, não envia ordens e não gera recomendação de compra ou venda. Para volume relativo, exige o período-base completo.

### Dados públicos e leitura automática do mercado
`GET /api/market/scan?symbol=BTCUSDT&interval=1h&limit=200` consulta candles públicos da Binance Spot e calcula RSI, EMA, MACD, ATR e volume relativo. A rota exige sessão, aceita símbolos alfanuméricos, intervalos permitidos e até 1.000 candles, com timeout de 8 segundos. Não usa API key, não envia ordens e não acessa saldo. O último candle pode estar em formação; resultados são informativos, não recomendações.

### Comparação de períodos e histórico
- `GET /api/market/compare?symbol=BTCUSDT&intervals=15m,1h,4h,1d&limit=200` compara indicadores em até quatro períodos permitidos.
- `GET /api/market/history?symbol=BTCUSDT&limit=50` consulta o histórico salvo (limite de retenção: 500 análises).
- `GET /api/market/scan` grava automaticamente o resultado no histórico D1.
- Aplicar a migração `migrations/0002_market_analysis.sql` ao banco D1 antes de publicar a versão que grava histórico. O arquivo `schema.sql` também contém a definição completa para instalações novas.

Os endpoints são autenticados. A comparação faz chamadas públicas à Binance e pode falhar temporariamente por indisponibilidade ou limite da exchange. Nenhum endpoint envia ordens.


## Backtesting histórico com controle de risco
O módulo `modules/backtest.js` implementa backtest determinístico de cruzamento de EMA (somente posição comprada), com sinal calculado no fechamento e execução simulada na abertura do candle seguinte. Permite configurar capital inicial, tamanho máximo da posição, taxas em basis points e slippage. Retorna patrimônio, retorno total, comparação buy-and-hold, drawdown máximo, operações, taxa de acerto, fator de lucro e custos.

Exemplo local:
```js
import { backtestEmaCross } from "./modules/index.js";

const report = backtestEmaCross(candles, {
  fastPeriod: 12,
  slowPeriod: 26,
  initialCapital: 10000,
  feeBps: 10,
  slippageBps: 5,
  positionFraction: 1
});
console.log(report.summary);
```

A rota autenticada `POST /api/market/backtest` recebe `{ "candles": [...], "options": {} }` e executa a mesma simulação sem persistir dados. Não acessa saldo, não envia ordens e não conecta a corretoras para negociação. O resultado é hipotético e não prevê desempenho futuro; spread, liquidez, latência e impacto de mercado não são modelados. Use candles históricos completos e inclua custos realistas. Os testes cobrem validação, execução sem look-ahead, taxas, slippage e liquidação ao final da amostra.


### Ambiente de Preview isolado
O arquivo `wrangler.toml` mantém o D1 de produção `omega-civ-intelligence` no binding principal e direciona o binding `DB` dos Previews para o D1 separado `siel-preview-market-lab`. O schema SIEL foi aplicado e verificado nesse banco de teste; o D1 de produção permaneceu sem a tabela nova `siel_market_analysis`. O KV de Preview também usa namespace separado.

Os Previews não herdam automaticamente secrets de produção. Antes de testar login no Preview, configure `SIEL_PASSWORD` e `SIEL_SESSION_SECRET` para esse Preview pelo fluxo de secrets de Workers Previews; nunca grave esses valores no Git. A configuração de Preview é baseada no bloco `[previews]` do Wrangler e requer Wrangler 4.135.0 ou superior. Consulte a documentação oficial de [Workers Previews](https://developers.cloudflare.com/workers/previews/) e [configuração](https://developers.cloudflare.com/workers/previews/configuration/).
