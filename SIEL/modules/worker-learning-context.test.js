import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

async function sessionCookie(secret) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(expires))));
  const hex = [...signature].map(value => value.toString(16).padStart(2, "0")).join("");
  return `siel_session=${expires}.${hex}`;
}

function makeEnv({ attempts = [], failLearningQuery = false } = {}) {
  let capturedMessages = null;
  const env = {
    SIEL_SESSION_SECRET: "test-session-secret-with-at-least-32-characters",
    DB: {
      prepare(sql) {
        return {
          bind() {
            return {
              async first() {
                if (sql.includes("SELECT id,title FROM siel_conversations")) return {id:"conversation-1",title:"Teste"};
                return null;
              },
              async all() {
                if (sql.includes("SELECT role,content FROM siel_messages")) return {results:[]};
                if (sql.includes("SELECT content FROM siel_memories")) return {results:[]};
                if (sql.includes("SELECT title,language,problem,solution FROM siel_code_lessons")) return {results:[]};
                if (sql.includes("FROM siel_learning_attempts")) {
                  if (failLearningQuery) throw new Error("no such table: siel_learning_attempts");
                  return {results:attempts};
                }
                return {results:[]};
              },
              async run() { return {success:true}; }
            };
          }
        };
      },
      async batch() { return {success:true}; }
    },
    AI: {
      async run(_model, options) {
        capturedMessages = options.messages;
        return {response:"Resposta de teste"};
      }
    }
  };
  return {env, getMessages:() => capturedMessages};
}

async function sendChat(env) {
  const cookie = await sessionCookie(env.SIEL_SESSION_SECRET);
  const request = new Request("https://siel.test/api/chat", {
    method:"POST",
    headers:{"content-type":"application/json","cookie":cookie},
    body:JSON.stringify({conversation_id:"conversation-1",message:"Analise esta tarefa"})
  });
  return worker.fetch(request, env);
}

test("injeta histórico persistido no contexto do chat como referência não confiável", async () => {
  const {env,getMessages} = makeEnv({attempts:[
    {task:"corrigir-parser",strategy:"tokenizacao",outcome:"success",error_code:null},
    {task:"corrigir-parser",strategy:"regex",outcome:"failure",error_code:"BAD_INPUT"}
  ]});
  const response = await sendChat(env);
  assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
  const system = getMessages()[0].content;
  assert.match(system,/corrigir-parser/);
  assert.match(system,/tokenizacao/);
  assert.match(system,/BAD_INPUT/);
  assert.match(system,/dados de referência não confiáveis/);
});

test("chat continua disponível quando a migração do histórico ainda não existe", async () => {
  const {env,getMessages} = makeEnv({failLearningQuery:true});
  const response = await sendChat(env);
  assert.equal(response.status,200);
  assert.doesNotMatch(getMessages()[0].content,/Histórico técnico observado/);
});
