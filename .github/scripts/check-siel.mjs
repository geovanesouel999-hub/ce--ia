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
  ["API routes are blocked without a valid session", source.includes('startsWith("/api/")&&!(await hasSession(req,env.SIEL_SESSION_SECRET))')],
];

for (const [label, passed] of checks) {
  console.log(`${passed ? "PASS" : "FAIL"} ${label}`);
  assert.ok(passed, label);
}
console.log(`\n${checks.length} checks passed.`);
