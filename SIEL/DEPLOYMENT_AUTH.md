# Siel — configuração de autenticação

A versão com login exige dois **Secrets** no Worker `siel-ai`. Não use variáveis públicas, não coloque esses valores no GitHub e não os envie em conversas.

## Secrets obrigatórios

No Cloudflare Dashboard, abra **Workers & Pages → siel-ai → Settings → Variables and Secrets** e adicione:

- `SIEL_PASSWORD`: senha privada de acesso, com pelo menos 16 caracteres.
- `SIEL_SESSION_SECRET`: segredo aleatório independente, com pelo menos 32 caracteres.

Use valores diferentes. Guarde-os em um gerenciador de senhas. Não reutilize a senha de outros serviços.

## Comportamento

- `GET /api/session` verifica a sessão.
- `POST /api/login` valida a senha e emite cookie HMAC assinado.
- `POST /api/logout` encerra a sessão no navegador e registra a assinatura revogada no KV até o vencimento do cookie, impedindo reutilização do cookie antigo.
- Cookie: HttpOnly, Secure, SameSite=Strict, validade de 7 dias.
- A verificação de sessão consulta `SIEL_KV` para rejeitar tokens revogados; mantenha o binding KV configurado.
- Todas as demais rotas `/api/*` exigem sessão válida. `/health` continua público para monitoramento.
- O PIN do laboratório continua sendo uma segunda autorização específica para propostas de autodesenvolvimento.

## Publicação

Não publique esta versão enquanto os dois Secrets não estiverem configurados. A lista de Secrets consultada no Worker não mostrou esses dois nomes. Depois de configurá-los, valide o login e o logout antes de considerar a versão pronta.
