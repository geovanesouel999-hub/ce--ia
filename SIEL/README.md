# Siel — integração Cloudflare Workers AI

Este diretório contém a primeira implementação do backend da Siel. Ele é separado do GEON existente; não altera a identidade nem o runtime do GEON.

## Modelo e custo

- Modelo: `@cf/zai-org/glm-4.7-flash`.
- Usa o binding nativo `env.AI` do Workers AI.
- A implementação não contém fallback para APIs pagas, cartão, billing ou outro provedor.
- Workers AI no plano Free possui uma alocação diária de 10.000 Neurons. Ao esgotar a cota, a Siel retorna erro e não tenta contratar Workers Paid.
- Não habilite Workers Paid nem configure faturamento. A conta precisa permanecer no plano gratuito para manter a meta de R$ 0,00.

## Endpoints

- `GET /health`: verifica a disponibilidade do Worker.
- `POST /api/chat`: recebe `{ "messages": [{ "role": "user" | "assistant", "content": "..." }] }` e retorna `{ "answer": "...", "model": "..." }`.

O histórico é enviado pelo cliente em cada chamada. Esta primeira etapa **não implementa memória persistente no servidor**.

## Configuração no Cloudflare

1. Criar um Worker chamado `siel-ai`.
2. Adicionar o binding Workers AI com o nome `AI`.
3. Definir a variável não secreta `ALLOWED_ORIGINS` com a origem exata do frontend, por exemplo `https://seu-dominio.example`.
4. Manter o Worker no plano Free. Não habilitar Workers Paid.
5. Publicar somente depois de confirmar no painel que a conta não será migrada para um plano pago.

## Segurança

- CORS por allowlist; não usa wildcard.
- Limite de 32 KiB por corpo, 20 mensagens e 6.000 caracteres por mensagem.
- Apenas mensagens `user` e `assistant` são aceitas; o prompt de sistema é fixo no servidor.
- Não executa código enviado pelo usuário.
- Não grava mensagens nem segredos.
- Não existe integração com Drael.sh.

## Testes

Execute `node --test SIEL/cloudflare/worker.test.mjs` com Node.js 22+.
