# Siel — laboratório seguro de código

A rota autenticada `POST /api/lab/validate` faz uma pré-verificação de trechos JavaScript, JSON, HTML e CSS.

## Requisição

```json
{"language":"javascript","code":"const answer = 42;"}
```

Idiomas aceitos: `javascript`, `json`, `html`, `css`. Limite de 20 KB por trecho.

## Garantias e limites

- Exige sessão válida e aplica rate limit.
- Os trechos nunca são executados, avaliados ou implantados pelo Worker.
- `eval()`, `new Function()`, importação dinâmica, WebAssembly e acessos a processos são bloqueados.
- JSON é validado pelo parser nativo `JSON.parse`.
- Para JavaScript, HTML e CSS, o resultado é somente pré-verificação de política e tamanho; não é parser completo nem certificação de segurança.
- HTML com script incorporado recebe aviso.
- A validação sintática real de JavaScript dos arquivos versionados continua no GitHub Actions com `node --check`, não em código arbitrário enviado à API.

Nenhum código gerado pelo modelo é aplicado automaticamente. Revise alterações, rode testes e use branch/PR antes de integrar.
