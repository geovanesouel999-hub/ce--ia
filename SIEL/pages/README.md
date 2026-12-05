# SIEL Web — Cloudflare Pages

Interface web independente da API Worker.

- Projeto Pages: `siel-ia`
- Diretório raiz do Pages: `SIEL/pages`
- Saída estática: `.` (sem etapa de build)
- API: encaminhada por `functions/api/[[path]].js` ao Worker `siel-ai`
- A variável `SIEL_WORKER_URL` deve apontar para o Worker da SIEL.
- A sessão HttpOnly é definida pelo Worker e devolvida pelo proxy sob o mesmo domínio Pages.
- O Worker, Workers AI, D1 e os segredos permanecem no serviço atual.

A implantação automática de produção pela branch `main` deve permanecer desativada; commits de branches/PRs geram somente prévias.


## Publicação de teste
A prévia é criada a partir de branches/PRs. A publicação automática pela branch `main` está desativada para manter a produção existente intacta.

Filtro de gatilho do Pages ampliado para que o Cloudflare gere a prévia da branch de trabalho.

Watch path do Pages configurado conforme o padrão Cloudflare (`*`).
