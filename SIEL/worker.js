import { listPlugins, hasPlugin, runPlugin } from "./plugins/registry.js";
import { analyzeCandles } from "./chart-analysis.js";
const MODEL = "@cf/zai-org/glm-4.7-flash";
const now = () => new Date().toISOString();
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const id = () => crypto.randomUUID();

async function hmac(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
function hex(bytes) { return [...bytes].map(x => x.toString(16).padStart(2, "0")).join(""); }
function safeBytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function sessionCookie(secret) {
  const expires = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
  const signature = hex(await hmac(String(expires), secret));
  return `siel_session=${expires}.${signature}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=604800`;
}
async function hasSession(request, secret) {
  if (!secret) return false;
  const raw = request.headers.get("Cookie") || "";
  const match = raw.match(/(?:^|;\\s*)siel_session=(\\d+)\\.([a-f0-9]{64})(?:;|$)/);
  if (!match) return false;
  const expires = Number(match[1]);
  if (!Number.isSafeInteger(expires) || expires < Math.floor(Date.now() / 1000)) return false;
  return safeBytesEqual(await hmac(String(expires), secret), Uint8Array.from(match[2].match(/../g), x => parseInt(x, 16)));
}
async function ipKey(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip))));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 403 });
    try {
      if (url.pathname === "/api/login" && request.method === "POST") {
        if (!env.SIEL_PASSWORD || env.SIEL_PASSWORD.length < 16 || !env.SIEL_SESSION_SECRET || env.SIEL_SESSION_SECRET.length < 32) return json({ error: "Configure SIEL_PASSWORD (mínimo 16 caracteres) e SIEL_SESSION_SECRET (mínimo 32 caracteres) nos Secrets do Worker." }, 503);
        const origin = request.headers.get("Origin");
        if (origin && origin !== url.origin) return json({ error: "Origem não permitida." }, 403);
        const key = await ipKey(request);
        const windowStart = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        await env.DB.prepare("INSERT INTO siel_auth_attempts (ip_hash,window_start,attempts) VALUES (?,?,1) ON CONFLICT(ip_hash) DO UPDATE SET attempts=CASE WHEN window_start < ? THEN 1 ELSE attempts+1 END, window_start=CASE WHEN window_start < ? THEN excluded.window_start ELSE window_start END")
          .bind(key, now(), windowStart, windowStart).run();
        const attempts = await env.DB.prepare("SELECT attempts FROM siel_auth_attempts WHERE ip_hash=?").bind(key).first();
        if (attempts && attempts.attempts > 5) return json({ error: "Muitas tentativas. Aguarde 15 minutos." }, 429);
        const body = await request.json();
        const supplied = String(body.password || "");
        const expectedDigest = await hmac(env.SIEL_PASSWORD, env.SIEL_SESSION_SECRET);
        const suppliedDigest = await hmac(supplied, env.SIEL_SESSION_SECRET);
        if (!safeBytesEqual(suppliedDigest, expectedDigest)) return json({ error: "Senha incorreta." }, 401);
        await env.DB.prepare("DELETE FROM siel_auth_attempts WHERE ip_hash=?").bind(key).run();
        return new Response(JSON.stringify({ authenticated: true }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "set-cookie": await sessionCookie(env.SIEL_SESSION_SECRET) } });
      }
      if (url.pathname === "/api/session" && request.method === "GET") {
        return json({ authenticated: await hasSession(request, env.SIEL_SESSION_SECRET) });
      }
      if (url.pathname === "/api/logout" && request.method === "POST") {
        return new Response(JSON.stringify({ authenticated: false }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "set-cookie": "siel_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0" } });
      }
      if (url.pathname.startsWith("/api/") && !(await hasSession(request, env.SIEL_SESSION_SECRET))) {
        return json({ error: "Acesso não autorizado. Entre na sua conta." }, 401);
      }
      if (url.pathname.startsWith("/api/") && ["POST","DELETE","PUT","PATCH"].includes(request.method)) {
        const origin = request.headers.get("Origin");
        if (origin && origin !== url.origin) return json({ error: "Origem não permitida." }, 403);
      }
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({ ok: true, provider: "Cloudflare Workers AI", model: MODEL, database: "D1" });
      }
      if (url.pathname === "/api/conversations" && request.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT id, title, created_at, updated_at FROM siel_conversations ORDER BY updated_at DESC LIMIT 100"
        ).all();
        return json(results);
      }
      if (url.pathname === "/api/conversations" && request.method === "POST") {
        const conversationId = id();
        const timestamp = now();
        await env.DB.prepare(
          "INSERT INTO siel_conversations (id,title,created_at,updated_at) VALUES (?,?,?,?)"
        ).bind(conversationId, "Nova conversa", timestamp, timestamp).run();
        return json({ id: conversationId, title: "Nova conversa", created_at: timestamp, updated_at: timestamp }, 201);
      }
      if (url.pathname.startsWith("/api/conversations/") && request.method === "GET") {
        const conversationId = url.pathname.split("/").pop();
        const conversation = await env.DB.prepare(
          "SELECT id,title,created_at,updated_at FROM siel_conversations WHERE id=?"
        ).bind(conversationId).first();
        if (!conversation) return json({ error: "Conversa não encontrada." }, 404);
        const { results } = await env.DB.prepare(
          "SELECT role,content,provider,created_at FROM siel_messages WHERE conversation_id=? ORDER BY created_at ASC"
        ).bind(conversationId).all();
        return json({ ...conversation, messages: results });
      }
      if (url.pathname.startsWith("/api/conversations/") && request.method === "DELETE") {
        const conversationId = url.pathname.split("/").pop();
        await env.DB.prepare("DELETE FROM siel_messages WHERE conversation_id=?").bind(conversationId).run();
        await env.DB.prepare("DELETE FROM siel_conversations WHERE id=?").bind(conversationId).run();
        return json({ deleted: true });
      }
      if (url.pathname === "/api/memories" && request.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT id,content,created_at FROM siel_memories ORDER BY created_at DESC LIMIT 100"
        ).all();
        return json(results);
      }
      if (url.pathname === "/api/memories" && request.method === "POST") {
        const body = await request.json();
        const content = String(body.content || "").trim().slice(0, 2000);
        if (!content) return json({ error: "Memória vazia." }, 400);
        const memory = { id: id(), content, created_at: now() };
        await env.DB.prepare("INSERT INTO siel_memories (id,content,created_at) VALUES (?,?,?)")
          .bind(memory.id, memory.content, memory.created_at).run();
        return json(memory, 201);
      }
      if (url.pathname.startsWith("/api/memories/") && request.method === "DELETE") {
        await env.DB.prepare("DELETE FROM siel_memories WHERE id=?").bind(url.pathname.split("/").pop()).run();
        return json({ deleted: true });
      }
      if (url.pathname === "/api/plugin-proposals" && request.method === "GET") {
        const { results = [] } = await env.DB.prepare("SELECT id,name,category,description,capability,input_schema,status,created_at FROM siel_plugin_proposals ORDER BY created_at DESC LIMIT 100").all();
        return json(results.map(row => ({ ...row, input_schema: JSON.parse(row.input_schema) })));
      }
      if (url.pathname === "/api/plugin-proposals" && request.method === "POST") {
        const length = Number(request.headers.get("Content-Length") || 0);
        if (length > 8192) return json({ error: "Proposta excede 8 KiB." }, 413);
        const state = await env.DB.prepare("SELECT enabled FROM siel_plugins WHERE id=?").bind("plugin-studio").first();
        if (state && !state.enabled) return json({ error: "Estúdio de plugins desabilitado." }, 403);
        const body = await request.json();
        let proposal;
        try { proposal = await runPlugin("plugin-studio", body); }
        catch (error) { return json({ error: String(error.message || "Proposta inválida.") }, 400); }
        const proposalId = id();
        const timestamp = now();
        await env.DB.prepare("INSERT INTO siel_plugin_proposals (id,name,category,description,capability,input_schema,status,created_at) VALUES (?,?,?,?,?,?,?,?)")
          .bind(proposalId, proposal.name, proposal.category, proposal.description, proposal.capability, JSON.stringify(proposal.inputSchema), "draft", timestamp).run();
        return json({ id: proposalId, ...proposal, created_at: timestamp }, 201);
      }
      if (url.pathname === "/api/plugins" && request.method === "GET") {
        const plugins = listPlugins();
        const { results = [] } = await env.DB.prepare("SELECT id,enabled FROM siel_plugins").all();
        const states = new Map(results.map(row => [row.id, Boolean(row.enabled)]));
        return json(plugins.map(plugin => ({ ...plugin, enabled: states.has(plugin.id) ? states.get(plugin.id) : true })));
      }
      const pluginToggle = url.pathname.match(/^\/api\/plugins\/([a-z0-9-]+)\/toggle$/);
      if (pluginToggle && request.method === "POST") {
        const pluginId = pluginToggle[1];
        if (!hasPlugin(pluginId)) return json({ error: "Plugin não encontrado." }, 404);
        const body = await request.json();
        if (typeof body.enabled !== "boolean") return json({ error: "Informe enabled como booleano." }, 400);
        await env.DB.prepare("INSERT INTO siel_plugins (id,enabled,updated_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,updated_at=excluded.updated_at")
          .bind(pluginId, body.enabled ? 1 : 0, now()).run();
        return json({ id: pluginId, enabled: body.enabled });
      }
      const pluginRun = url.pathname.match(/^\/api\/plugins\/([a-z0-9-]+)\/run$/);
      if (pluginRun && request.method === "POST") {
        const pluginId = pluginRun[1];
        if (!hasPlugin(pluginId)) return json({ error: "Plugin não encontrado." }, 404);
        const length = Number(request.headers.get("Content-Length") || 0);
        if (length > 65536) return json({ error: "Entrada excede 64 KiB." }, 413);
        const state = await env.DB.prepare("SELECT enabled FROM siel_plugins WHERE id=?").bind(pluginId).first();
        if (state && !state.enabled) return json({ error: "Plugin desabilitado." }, 403);
        const body = await request.json();
        try {
          const result = await runPlugin(pluginId, body);
          return json({ ok: true, result });
        } catch (error) {
          return json({ error: String(error.message || "Entrada inválida.") }, 400);
        }
      }
      if (url.pathname === "/api/chart/analyze" && request.method === "POST") {
        const length = Number(request.headers.get("Content-Length") || 0);
        if (length > 131072) return json({ error: "Entrada excede 128 KiB." }, 413);
        const body = await request.json();
        try {
          return json({ ok: true, analysis: analyzeCandles(body.candles) });
        } catch (error) {
          return json({ error: String(error.message || "Candles inválidos.") }, 400);
        }
      }
      if (url.pathname === "/api/chat" && request.method === "POST") {
        const body = await request.json();
        const conversationId = String(body.conversation_id || "");
        const prompt = String(body.message || "").trim().slice(0, 12000);
        if (!conversationId || !prompt) return json({ error: "Conversa e mensagem são obrigatórias." }, 400);
        const conversation = await env.DB.prepare("SELECT id,title FROM siel_conversations WHERE id=?")
          .bind(conversationId).first();
        if (!conversation) return json({ error: "Conversa não encontrada." }, 404);
        const { results: history } = await env.DB.prepare(
          "SELECT role,content FROM siel_messages WHERE conversation_id=? ORDER BY created_at DESC LIMIT 20"
        ).bind(conversationId).all();
        const { results: memories } = await env.DB.prepare(
          "SELECT content FROM siel_memories ORDER BY created_at DESC LIMIT 25"
        ).all();
        const system = "Você é Siel, uma inteligência analítica de personalidade fria, precisa, perspicaz, estudiosa e objetiva. Responda em português do Brasil. Seja firme e persuasiva com argumentos, nunca manipuladora; priorize fatos, evidências e raciocínio verificável. Quando houver incerteza, declare-a claramente e não invente dados, fontes, capacidades ou ações. Em análises de gráficos/mercados, diferencie observação de hipótese, explique indicadores e riscos, não prometa acerto nem dê garantias de retorno. Você pode propor e aperfeiçoar métodos próprios como hipóteses documentadas, mas não altera código, executa ações financeiras ou aprende autonomamente com conversas sem autorização explícita. Não afirme que executou ações que não realizou.";
        const memoryText = memories.length ? "\n\nMemórias salvas pelo usuário:\n" + memories.map(m => "- " + m.content).join("\n") : "";
        const messages = [{ role: "system", content: system + memoryText }]
          .concat(history.reverse().map(m => ({ role: m.role, content: m.content })))
          .concat([{ role: "user", content: prompt }]);
        const result = await env.AI.run(MODEL, { messages, max_tokens: 1400 });
        const answer = typeof result.response === "string" ? result.response :
          (result.choices && result.choices[0] && result.choices[0].message && result.choices[0].message.content) || "";
        if (!answer) return json({ error: "O modelo não retornou texto." }, 502);
        const timestamp = now();
        const batch = [
          env.DB.prepare("INSERT INTO siel_messages (id,conversation_id,role,content,provider,created_at) VALUES (?,?,?,?,?,?)")
            .bind(id(), conversationId, "user", prompt, "user", timestamp),
          env.DB.prepare("INSERT INTO siel_messages (id,conversation_id,role,content,provider,created_at) VALUES (?,?,?,?,?,?)")
            .bind(id(), conversationId, "assistant", answer, "Cloudflare Workers AI", timestamp),
          env.DB.prepare("UPDATE siel_conversations SET updated_at=?, title=CASE WHEN title='Nova conversa' THEN ? ELSE title END WHERE id=?")
            .bind(timestamp, prompt.slice(0, 60), conversationId)
        ];
        await env.DB.batch(batch);
        return json({ answer, provider: "Cloudflare Workers AI", model: MODEL });
      }
      if (url.pathname === "/") return new Response(await page(), {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }
      });
      return json({ error: "Rota não encontrada." }, 404);
    } catch (error) {
      return json({ error: "Erro interno da Siel.", detail: String(error.message || error) }, 500);
    }
  }
};

function corsHeaders(request) {
  return { "access-control-allow-origin": new URL(request.url).origin, "access-control-allow-methods": "GET,POST,DELETE,OPTIONS", "access-control-allow-headers": "Content-Type" };
}

async function page() {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0b0d12"><title>Siel IA</title>
<style>
:root{color-scheme:dark;--bg:#0b0d12;--panel:#11151d;--line:#252d3a;--text:#edf1f7;--muted:#8994a5;--accent:#a78bfa}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px system-ui}.app{height:100dvh;display:flex}.side{width:260px;background:#0e1118;border-right:1px solid var(--line);padding:18px;display:flex;flex-direction:column}.brand{font-size:18px;font-weight:700;padding:5px 4px 22px}.brand i{font-style:normal;background:#8b5cf6;padding:7px 11px;border-radius:10px;margin-right:9px}.btn,.item{border:1px solid var(--line);background:var(--panel);color:var(--text);padding:11px;border-radius:9px;text-align:left;cursor:pointer}.label{font-size:10px;letter-spacing:1.4px;color:var(--muted);padding:24px 5px 9px}.list{overflow:auto;flex:1}.item{display:block;width:100%;margin:4px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.main{flex:1;min-width:0;display:flex;flex-direction:column}header{height:62px;border-bottom:1px solid var(--line);padding:17px 24px;font-weight:600}.msgs{flex:1;overflow:auto;padding:28px 18px}.welcome{max-width:650px;margin:12vh auto;text-align:center}.welcome h1{font-size:30px}.welcome p,.muted{color:var(--muted)}.msg{max-width:760px;margin:0 auto 22px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}.role{font-size:11px;color:var(--muted);margin-bottom:5px}.composer{max-width:760px;margin:0 auto 18px;display:flex;gap:9px;padding:10px;background:#151a24;border:1px solid #30394a;border-radius:13px}.composer textarea{flex:1;background:none;border:0;outline:0;color:white;font:inherit;resize:none}.composer button,.primary{background:#8b5cf6;border:0;color:white;border-radius:9px;padding:10px 15px}.foot{text-align:center;color:#687386;font-size:10px;margin:-10px 0 14px}.hidden{display:none}.modal{position:fixed;inset:0;background:#000b;display:grid;place-items:center;padding:15px}.card{width:min(500px,100%);background:var(--panel);padding:18px;border:1px solid var(--line);border-radius:14px}.card textarea{width:100%;min-height:80px;background:#080b10;color:white;border:1px solid var(--line);padding:10px}.mem{padding:10px 0;border-bottom:1px solid var(--line)}@media(max-width:680px){.side{position:fixed;z-index:4;inset:0 auto 0 0;transform:translateX(-100%);transition:.2s}.side.open{transform:none}header{padding-left:14px}.msgs{padding:18px 13px}.menu{display:inline-block;margin-right:12px}}
</style></head><body><div id="login" style="min-height:100dvh;display:grid;place-items:center;padding:20px"><form id="loginform" style="width:min(380px,100%);background:#11151d;border:1px solid #252d3a;border-radius:14px;padding:24px"><h2>Entrar na Siel IA</h2><p style="color:#8994a5">Acesso privado do proprietário.</p><input id="password" type="password" autocomplete="current-password" placeholder="Senha de acesso" required style="width:100%;padding:13px;background:#080b10;color:white;border:1px solid #30394a;border-radius:8px"><button class="primary" style="width:100%;margin-top:12px">Entrar</button><p id="loginerror" style="color:#f87171"></p></form></div><div class="app" id="application" style="display:none"><aside class="side" id="side"><div class="brand"><i>S</i>Siel IA</div><button class="btn" id="new">＋ Nova conversa</button><div class="label">HISTÓRICO</div><div class="list" id="list"></div><button class="btn" id="memories">◈ Memórias</button><button class="btn" id="logout" style="margin-top:8px">Sair da conta</button></aside><main class="main"><header><span class="menu" id="menu">☰ </span><span id="title">Nova conversa</span><span style="float:right;color:#8994a5;font-size:11px" id="state">Cloudflare Workers AI</span></header><section class="msgs" id="msgs"><div class="welcome"><h1>Como posso ajudar?</h1><p>Converse, desenvolva ideias e analise códigos.</p></div></section><form class="composer" id="form"><textarea id="input" rows="1" placeholder="Escreva para Siel…" required></textarea><button id="send">↑</button></form><div class="foot">Modelo: GLM 4.7 Flash · Dados salvos no D1</div></main></div><div class="modal hidden" id="modal"><div class="card"><button style="float:right" id="close">Fechar</button><h3>Memórias</h3><form id="memform"><textarea id="memtext" placeholder="O que Siel deve lembrar?"></textarea><button class="primary">Salvar</button></form><div id="memlist"></div></div></div>
<script>
const $=s=>document.querySelector(s);let convs=[],active=null,busy=false;
async function checkSession(){try{const s=await fetch("/api/session",{cache:"no-store"}).then(r=>r.json());$("#login").style.display=s.authenticated?"none":"grid";$("#application").style.display=s.authenticated?"flex":"none";if(s.authenticated){await reload();if(convs.length)await open(convs[0].id)}}catch(e){$("#loginerror").textContent="Não foi possível verificar a sessão."}}
$("#loginform").onsubmit=async e=>{e.preventDefault();$("#loginerror").textContent="";try{const r=await fetch("/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({password:$("#password").value})});const d=await r.json();if(!r.ok)throw Error(d.error||"Falha no login");$("#password").value="";await checkSession()}catch(err){$("#loginerror").textContent=err.message}};

const api=async(p,o={})=>{let r=await fetch(p,{headers:{"content-type":"application/json"},...o});let d=await r.json();if(!r.ok)throw Error(d.error||"Falha");return d};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(items){$("#msgs").innerHTML=items.length?items.map(m=>'<div class="msg"><div class="role">'+(m.role==="user"?"Você":"Siel · "+esc(m.provider||"Cloudflare Workers AI"))+'</div>'+esc(m.content)+'</div>').join(""):'<div class="welcome"><h1>Como posso ajudar?</h1><p>Converse, desenvolva ideias e analise códigos.</p></div>';$("#msgs").scrollTop=$("#msgs").scrollHeight}
async function reload(){convs=await api("/api/conversations");$("#list").innerHTML=convs.map(c=>'<button class="item" data-id="'+c.id+'">'+esc(c.title)+'</button>').join("");$("#list").querySelectorAll("[data-id]").forEach(b=>b.onclick=()=>open(b.dataset.id))}
async function open(id){active=id;let c=await api("/api/conversations/"+id);$("#title").textContent=c.title;render(c.messages);$("#side").classList.remove("open")}
async function create(){let c=await api("/api/conversations",{method:"POST",body:"{}"});active=c.id;await reload();$("#title").textContent=c.title;render([]);$("#input").focus()}
$("#new").onclick=create;$("#menu").onclick=()=>$("#side").classList.toggle("open");$("#logout").onclick=async()=>{await fetch("/api/logout",{method:"POST"});active=null;convs=[];$("#application").style.display="none";$("#login").style.display="grid"};
$("#form").onsubmit=async e=>{e.preventDefault();if(busy)return;let message=$("#input").value.trim();if(!message)return;if(!active)await create();busy=true;$("#send").disabled=true;$("#input").value="";render([{role:"user",content:message}]);$("#state").textContent="Processando…";try{await api("/api/chat",{method:"POST",body:JSON.stringify({conversation_id:active,message})});await reload();await open(active)}catch(err){render([{role:"user",content:message},{role:"assistant",content:err.message,provider:"Erro"}])}finally{busy=false;$("#send").disabled=false;$("#state").textContent="Cloudflare Workers AI"}};
$("#memories").onclick=async()=>{await loadMem();$("#modal").classList.remove("hidden")};$("#close").onclick=()=>$("#modal").classList.add("hidden");
async function loadMem(){let m=await api("/api/memories");$("#memlist").innerHTML=m.map(x=>'<div class="mem">'+esc(x.content)+' <button data-del="'+x.id+'">Excluir</button></div>').join("")||'<p class="muted">Sem memórias salvas.</p>';$("#memlist").querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{await api("/api/memories/"+b.dataset.del,{method:"DELETE"});loadMem()})}
$("#memform").onsubmit=async e=>{e.preventDefault();let content=$("#memtext").value.trim();if(!content)return;await api("/api/memories",{method:"POST",body:JSON.stringify({content})});$("#memtext").value="";loadMem()};
(async()=>{await checkSession()})();
</script></body></html>`;
}
