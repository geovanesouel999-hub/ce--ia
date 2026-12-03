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

## Segurança antes de publicar
Este Worker ainda não deve ser exposto publicamente sem autenticação. Configure Cloudflare Access (ou autenticação forte equivalente) e valide a identidade no Worker antes de publicar para uso real. Não coloque chaves ou senhas no código do navegador.

## Deploy
Depois de configurar autenticação:
```bash
npx wrangler deploy
```
