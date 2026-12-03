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

## Chat e integração com aplicativo

- Saúde pública: `GET /health` (também aceita `GET /api/health`).
- Chat: `POST /api/chat`.
- O chat aceita `{ "message": "..." }` ou `{ "messages": [{ "role": "user", "content": "..." }] }`.
- Envie `conversation_id` nas mensagens seguintes para continuar a mesma conversa. A resposta contém `reply`, `answer` e `conversation_id`.
- O acesso à API continua protegido por sessão; faça login em `POST /api/login` e envie o cookie de sessão nas chamadas seguintes.
- Para clientes em outra origem, configure o Worker Secret/Variable `SIEL_ALLOWED_ORIGIN` com a origem exata do aplicativo (por exemplo, `https://app.exemplo.com`). Para mais de uma origem, separe-as por vírgulas. Não use curingas. O navegador deve enviar credenciais/cookies.
- A sessão usa cookie `HttpOnly; Secure; SameSite=None` para permitir a integração cross-origin apenas com a origem explicitamente permitida.

O histórico e as memórias já têm rotas D1 no Worker (`/api/conversations` e `/api/memories`); a persistência depende de o binding D1 e as tabelas de `schema.sql` estarem aplicados no ambiente publicado. O endpoint de saúde não consome chamadas do modelo.

## Testes locais

Na pasta `SIEL`, execute `npm test` com Node.js 20 ou superior.
