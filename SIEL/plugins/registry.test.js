import test from "node:test";
import assert from "node:assert/strict";
import { listPlugins, hasPlugin, runPlugin } from "./registry.js";

test("catálogo contém sete plugins únicos", () => {
  const items=listPlugins();
  assert.equal(items.length,7);
  assert.equal(new Set(items.map(x=>x.id)).size,7);
  assert.equal(hasPlugin("code-review"),true);
  assert.equal(hasPlugin("unknown"),false);
});

test("revisor detecta eval e segredo literal", async () => {
  const result=await runPlugin("code-review",{code:"eval(input); const API_KEY = 'abcdefghijk';"});
  assert.ok(result.findings.length>=2);
});

test("análise de candles calcula variação e médias", async () => {
  const result=await runPlugin("chart-analysis",{candles:[
    {open:10,high:12,low:9,close:10},
    {open:10,high:13,low:10,close:12}
  ]});
  assert.ok(Math.abs(result.changePercent-20)<1e-9);
  assert.equal(result.sma20,11);
});

test("análise rejeita OHLC inconsistente", async () => {
  await assert.rejects(()=>runPlugin("chart-analysis",{candles:[
    {open:10,high:9,low:10,close:10},
    {open:10,high:11,low:9,close:10}
  ]}),/OHLC inválido/);
});

test("matemática cripto calcula PnL", async () => {
  const result=await runPlugin("crypto-math",{entry:100,current:125,quantity:2});
  assert.equal(result.invested,200);
  assert.equal(result.value,250);
  assert.equal(result.pnl,50);
  assert.equal(result.returnPercent,25);
});

test("planejador inclui checkpoints e aprovações", async () => {
  const result=await runPlugin("automation-planner",{task:"Backup e deploy"});
  assert.ok(result.steps.length>=5);
  assert.ok(result.approvalRequiredFor.includes("alterações em produção"));
});

test("controle remoto não executa comandos", async () => {
  const result=await runPlugin("remote-security",{target:"meu PC"});
  assert.match(result.capability,/Nenhuma conexão ou comando remoto/);
});

test("organizador separa ações e decisões", async () => {
  const result=await runPlugin("memory-organizer",{text:"Decisão: usar D1\nAção: criar teste"});
  assert.equal(result.decisions.length,1);
  assert.equal(result.actions.length,1);
});

test("plugin desconhecido e entrada vazia são rejeitados", async () => {
  await assert.rejects(()=>runPlugin("missing",{}),/Plugin não encontrado/);
  await assert.rejects(()=>runPlugin("crypto-math",{entry:"x"}),/número finito/);
});

test("estúdio cria especificação sem código executável", async () => {
  const result=await runPlugin("plugin-studio",{
    name:"Leitor de documentação",
    category:"pesquisa",
    description:"Resume documentação técnica fornecida.",
    capability:"Extrair tópicos e requisitos de texto.",
    inputSchema:JSON.stringify({text:"string"})
  });
  assert.equal(result.status,"draft");
  assert.deepEqual(result.permissions,["local-computation"]);
  assert.match(result.safety,/Não contém código executável/);
  assert.deepEqual(result.inputSchema,{text:"string"});
});

test("estúdio rejeita categoria e esquema inválidos", async () => {
  const base={name:"Plugin",description:"Descrição",capability:"Capacidade"};
  await assert.rejects(()=>runPlugin("plugin-studio",{...base,category:"shell"}),/Categoria não permitida/);
  await assert.rejects(()=>runPlugin("plugin-studio",{...base,category:"pesquisa",inputSchema:"not-json"}),/JSON válido/);
});
