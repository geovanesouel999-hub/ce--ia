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

## Sistema de plugins
O runtime modular está em `plugins/registry.js`. Ele oferece catálogo autenticado, ativação/desativação persistente no D1 e execução de sete plugins locais, além de propostas de novos plugins. Antes do primeiro uso, aplique também a migração `plugins/schema.sql` ao mesmo banco D1 (ou aplique a seção `siel_plugins` de `schema.sql`). Consulte `plugins/README.md` para rotas, entradas e limites de segurança. Os plugins atuais não executam comandos remotos, não acessam serviços externos e não baixam código.
