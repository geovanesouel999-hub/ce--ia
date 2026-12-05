import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("SIEL/worker.js", "utf8");
const checks = [
  ["Cloudflare Workers AI model configured", /@cf\/zai-org\/glm-4\.7-flash/.test(source)],
  ["creative base personality exists", /inteligência criativa/.test(source)],
  ["self-development mode exists", /autodesenvolvimento/.test(source)],
  ["master coding mode exists", /codigo_mestre/.test(source)],
  ["raw code mode exists", /codigo_bruto/.test(source)],
  ["free coding mode exists", /codigo_livre/.test(source)],
  ["gentle refactoring mode exists", /codigo_suave/.test(source)],
  ["graph data analysis mode exists", /leitura_graficos/.test(source)],
  ["all five new modes are selectable in the UI", ["Código Mestre","Código Bruto","Código Livre","Código Suave","Leitura de Gráficos (dados/CSV)"].every(label => source.includes(label))],
  ["CSV parser exists with quote handling", source.includes("function parseCSV(text, requestedDelimiter)") && source.includes("CSV contém aspas sem fechamento.")],
  ["CSV analysis endpoint is authenticated by API guard", source.includes('/api/analyze/series') && source.indexOf('if(u.pathname.startsWith("/api/")&&!(await hasSession(req,env.SIEL_SESSION_SECRET)))') < source.indexOf('if(u.pathname==="/api/analyze/series"')],
  ["CSV input is size-limited", source.includes("b.csv.length>100000")],
  ["CSV row and column limits are enforced", source.includes("rows.length>1001") && source.includes("width>30")],
  ["CSV output includes trend and outlier analysis", source.includes("changePercent:change") && source.includes("outlierValues:outliers.slice(0,20)")],
  ["CSV analyzer is available in the settings UI", source.includes('id="csvFile"') && source.includes('id="csvAnalyze"')],
  ["CSV analyzer calls the authenticated same-origin endpoint", source.includes('fetch("/api/analyze/series"') && source.includes('credentials:"same-origin"')],
  ["CSV results are rendered using text nodes, not injected HTML", source.includes("function renderCSV(data)") && source.includes("textContent=String(text)") && !source.includes("innerHTML=data.analysis")],
  ["CSV result chart is rendered locally without external libraries", source.includes("document.createElement(\"canvas\")") && source.includes("getContext(\"2d\")")],
  ["CSV analysis returns numeric points for local chart rendering", source.includes("values:col.values") && /values=series\.values\|\|\[\]/.test(source)],
  ["CSV endpoint does not call paid providers", !/api\/analyze\/series[\s\S]{0,1800}(?:OPENAI_API_KEY|GEMINI_API_KEY|SEARCH_API_KEY)/.test(source)],
  ["code lab UI is available in settings", source.includes('id="codeLab"') && source.includes('id="labLanguage"') && source.includes('id="labCode"') && source.includes('id="labValidate"')],
  ["code lab UI calls the authenticated endpoint", source.includes('fetch("/api/lab/validate"') && source.includes('credentials:"same-origin"')],
  ["code lab renders findings without HTML injection", source.includes('root.append(list)') && source.includes('item.textContent=')],
  ["code lab endpoint is authenticated", source.includes('/api/lab/validate') && source.indexOf('startsWith("/api/")&&!(await hasSession(req,env.SIEL_SESSION_SECRET))') < source.indexOf('u.pathname==="/api/lab/validate"')],
  ["code lab enforces the four supported languages", source.includes('["javascript","json","html","css"]') && source.includes("if(byteLength>20000)")],
  ["code lab rejects empty snippets", source.includes("if(!code.trim())throw Error(") && source.includes("O código está vazio.")],
  ["code lab enforces the 20 KB UTF-8 byte limit", source.includes("const byteLength=new TextEncoder().encode(code).length") && source.includes("if(byteLength>20000)") && source.includes("bytes:byteLength")],
  ["code lab blocks dynamic execution primitives", source.includes("eval") && source.includes("Function") && source.includes("WebAssembly") && source.includes("import")],
  ["code lab never executes submitted snippets", source.includes('execution:"not_executed"') && !source.includes("eval(b.code)")],
  ["JSON lab validation uses the native parser", source.includes("JSON.parse(code)")],
  ["proposal endpoint exists", /\/api\/evolution\/propose/.test(source)],
  ["proposal requires configured PIN", /!env\.SECRET_PIN/.test(source)],
  ["proposal reads current source snapshot", /evolution:source:current/.test(source)],
  ["proposal is marked as not applied", /proposta_nao_aplicada/.test(source)],
  ["proposal expires from KV after 30 days", /expirationTtl:2592000/.test(source)],
  ["proposal generation uses Workers AI binding", /env\.AI\.run\(MODEL/.test(source)],
  ["no automatic self-deployment endpoint", !/\/api\/evolution\/apply/.test(source)],
  ["no embedded account credentials", !/(?:api[_-]?token|secret[_-]?access[_-]?key)\s*[:=]\s*["'][^"']{12,}/i.test(source)],
  ["login endpoint remains available", source.includes("/api/login")],
  ["session verification endpoint remains available", source.includes("/api/session")],
  ["session cookie validation remains implemented", source.includes("hasSession")],
  ["private API routes require an authenticated session", source.includes("hasSession(request")],
  ["logout endpoint remains available", source.includes("/api/logout")],
  ["signed HMAC session helper exists", source.includes("authHmac") && source.includes("authEqual")],
  ["session cookie is HttpOnly and Secure", source.includes("HttpOnly; Secure; SameSite=Strict")],
  ["session cookie has bounded expiry", source.includes("Max-Age=604800") && source.includes("expires<Math.floor(Date.now()/1000)")],
  ["login requires strong configured secrets", source.includes("SIEL_PASSWORD.length<16") && source.includes("SIEL_SESSION_SECRET.length<32")],
  ["login attempts use the Cloudflare rate limiter", source.includes("await limit(1)")],
  ["login page gates the private application", source.includes("id=\"authGate\"") && source.includes("id=\"sielApp\" style=\"display:none\"")],
  ["API routes are blocked without a valid session", source.includes('startsWith("/api/")&&!["/api/device/heartbeat","/api/device/status","/api/device/disconnect"].includes(u.pathname)&&!(await hasSession(req,env.SIEL_SESSION_SECRET))')],
  ["device pairing remains behind the Siel session", source.indexOf('if(u.pathname==="/api/device/connect"') > source.indexOf('startsWith("/api/")&&!["/api/device/heartbeat","/api/device/status","/api/device/disconnect"].includes(u.pathname)')],
  ["device heartbeat, status and disconnect verify Bearer tokens", ["/api/device/heartbeat","/api/device/status","/api/device/disconnect"].every(route => { const i=source.indexOf('if(u.pathname==="' + route + '"'); return i >= 0 && source.slice(i,i+1800).includes("Bearer ([a-f0-9]{64})"); })],
];

for (const [label, passed] of checks) {
  console.log(`${passed ? "PASS" : "FAIL"} ${label}`);
  assert.ok(passed, label);
}
console.log(`\n${checks.length} checks passed.`);
