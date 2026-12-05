// SIEL Plugin Runtime v1 — módulos locais, explícitos e sem eval/importação dinâmica.
const plugins = [
  { id:"code-review", name:"Revisor de código", version:"1.0.0", category:"programacao", description:"Analisa código estático em busca de padrões comuns de erro e risco.", permissions:["local-computation"], input:"{ code: string }" },
  { id:"chart-analysis", name:"Leitor de gráficos", version:"1.0.0", category:"graficos", description:"Resume candles OHLCV e calcula variação, médias e amplitude.", permissions:["local-computation"], input:"{ candles: [{ open, high, low, close, volume? }] }" },
  { id:"crypto-math", name:"Matemática cripto", version:"1.0.0", category:"cripto", description:"Calcula retorno, preço médio, exposição e resultado hipotético.", permissions:["local-computation"], input:"{ entry, current, quantity }" },
  { id:"automation-planner", name:"Planejador de automação", version:"1.0.0", category:"automacao", description:"Converte uma tarefa em etapas, validações e pontos de aprovação.", permissions:["local-computation"], input:"{ task: string }" },
  { id:"remote-security", name:"Segurança de controle remoto", version:"1.0.0", category:"controle-remoto", description:"Gera checklist de autorização e segurança para acesso remoto; não controla dispositivos.", permissions:["local-computation"], input:"{ target?: string }" },
  { id:"memory-organizer", name:"Organizador de conhecimento", version:"1.0.0", category:"memoria", description:"Estrutura notas em tópicos, decisões e ações.", permissions:["local-computation"], input:"{ text: string }" },
  { id:"plugin-studio", name:"Estúdio de plugins", version:"1.0.0", category:"desenvolvimento", description:"Transforma requisitos em uma especificação segura para revisão; não gera nem executa código.", permissions:["local-computation"], input:"{ name, category, description, capability, inputSchema }" }
];
const clampText = (v, n=12000) => String(v ?? "").trim().slice(0,n);
const num = (v, name) => { const n=Number(v); if(!Number.isFinite(n)) throw new Error(name+" precisa ser um número finito."); return n; };
export function listPlugins() { return plugins.map(({id,name,version,category,description,permissions,input})=>({id,name,version,category,description,permissions,input})); }
export function hasPlugin(id) { return plugins.some(p=>p.id===id); }
export async function runPlugin(id, input={}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Entrada inválida.");
  switch(id) {
    case "code-review": {
      const code=clampText(input.code);
      if(!code) throw new Error("Informe o código.");
      const checks=[
        ["eval\\s*\\(","Uso de eval: risco de execução dinâmica."],
        ["new Function","Construtor Function: execução dinâmica."],
        ["innerHTML\\s*=","innerHTML: valide e escape conteúdo não confiável."],
        ["(api[_-]?key|secret|password)\\s*[:=]\\s*['\"][^'\"]{8,}","Possível segredo literal no código."],
        ["\\*\\s*\\/","Verifique comentários de bloco e trechos incompletos."]
      ];
      const findings=checks.filter(([pattern])=>new RegExp(pattern,"i").test(code)).map(([,message])=>message);
      return {plugin:id,characters:code.length,findings,summary:findings.length? "Foram encontrados padrões que merecem revisão.":"Nenhum dos padrões básicos configurados foi detectado.",scope:"Análise estática heurística; não substitui testes nem auditoria."};
    }
    case "chart-analysis": {
      const rows=Array.isArray(input.candles)?input.candles.slice(-500):[];
      if(rows.length<2) throw new Error("Envie pelo menos dois candles.");
      const closes=rows.map((r,i)=>num(r.close,"close["+i+"]"));
      const highs=rows.map((r,i)=>num(r.high,"high["+i+"]"));
      const lows=rows.map((r,i)=>num(r.low,"low["+i+"]"));
      if(rows.some((r,i)=>highs[i]<lows[i] || closes[i]>highs[i] || closes[i]<lows[i])) throw new Error("OHLC inválido: confira máxima, mínima e fechamento.");
      const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
      const first=closes[0],last=closes.at(-1);
      return {plugin:id,candles:rows.length,firstClose:first,lastClose:last,changePercent:first===0?null:(last/first-1)*100,sma20:avg(closes.slice(-20)),sma50:avg(closes.slice(-50)),rangeHigh:Math.max(...highs),rangeLow:Math.min(...lows),interpretation:"Indicadores descritivos, sem previsão ou recomendação de compra/venda."};
    }
    case "crypto-math": {
      const entry=num(input.entry,"entry"),current=num(input.current,"current"),quantity=num(input.quantity,"quantity");
      if(entry<=0||current<0||quantity<0) throw new Error("Preço de entrada deve ser positivo; preço atual e quantidade não podem ser negativos.");
      const invested=entry*quantity,value=current*quantity;
      return {plugin:id,invested,value,pnl:value-invested,returnPercent:invested===0?null:(value/invested-1)*100,disclaimer:"Cálculo bruto hipotético; não inclui taxas, impostos, slippage ou aconselhamento financeiro."};
    }
    case "automation-planner": {
      const task=clampText(input.task,3000);
      if(!task) throw new Error("Descreva a tarefa.");
      return {plugin:id,task,steps:["Definir objetivo e critérios de sucesso","Identificar sistemas e permissões necessárias","Preparar backup ou ponto de reversão","Executar uma etapa por vez com logs","Validar resultado e tratar falhas","Solicitar aprovação antes de ações destrutivas ou externas"],approvalRequiredFor:["exclusão de dados","envio em massa","alterações em produção","pagamentos ou compras"]};
    }
    case "remote-security": {
      const target=clampText(input.target,200)||"dispositivo autorizado";
      return {plugin:id,target,checklist:["Confirmar propriedade ou autorização explícita","Usar canal criptografado e autenticação forte","Limitar acesso ao mínimo necessário","Registrar sessões e comandos","Permitir revogação imediata","Não contornar bloqueios nem acessar terceiros"],capability:"Checklist apenas. Nenhuma conexão ou comando remoto é executado por este plugin."};
    }
    case "plugin-studio": {
      const name=clampText(input.name,60);
      const category=clampText(input.category,32);
      const description=clampText(input.description,240);
      const capability=clampText(input.capability,1000);
      const inputSchema=clampText(input.inputSchema || "{}",1000);
      const categories=["programacao","graficos","cripto","automacao","controle-remoto","memoria","pesquisa","desenvolvimento"];
      if(!name || !description || !capability) throw new Error("Nome, descrição e capacidade desejada são obrigatórios.");
      if(!categories.includes(category)) throw new Error("Categoria não permitida.");
      let parsed;
      try { parsed=JSON.parse(inputSchema); } catch { throw new Error("inputSchema deve ser JSON válido."); }
      if(!parsed || typeof parsed!=="object" || Array.isArray(parsed)) throw new Error("inputSchema deve ser um objeto JSON.");
      if(JSON.stringify(parsed).length>1000) throw new Error("Esquema excede 1000 caracteres.");
      return {plugin:id,name,category,description,capability,inputSchema:parsed,permissions:["local-computation"],status:"draft",safety:"Especificação para revisão humana. Não contém código executável, não instala e não ativa plugins automaticamente."};
    }
    case "memory-organizer": {
      const value=clampText(input.text,8000);
      if(!value) throw new Error("Informe as notas.");
      const lines=value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      return {plugin:id,summary:lines.slice(0,20),lineCount:lines.length,actions:lines.filter(x=>/^(ação|fazer|pendente|todo)\s*:/i.test(x)),decisions:lines.filter(x=>/^(decisão|decidido)\s*:/i.test(x)),note:"Organização local do texto fornecido; nada é salvo automaticamente."};
    }
    default: throw new Error("Plugin não encontrado.");
  }
}
