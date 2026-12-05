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

## PIN do laboratório de evolução

O modo **Autodesenvolvimento** também exige o Secret opcional `SECRET_PIN`. Sem ele, o endpoint de propostas responde que o PIN não está configurado. Cadastre um PIN forte diretamente no Cloudflare como Secret; não o coloque no repositório. O PIN informado na interface é mantido apenas na sessão do navegador.

## Publicação pelo GitHub Actions

O workflow `.github/workflows/siel-deploy.yml` é manual e exige marcar a confirmação de produção. Antes de executá-lo, cadastre no repositório em **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN`: token com permissão de editar Workers Scripts na conta.
- `CLOUDFLARE_ACCOUNT_ID`: identificador da conta Cloudflare.

O workflow valida sintaxe, testes funcionais e bundle antes de publicar. O Wrangler preserva os Secrets existentes quando publica o código; o workflow não envia nem imprime os valores de `SIEL_PASSWORD` ou `SIEL_SESSION_SECRET`. A publicação não é automática em push ou pull request.
