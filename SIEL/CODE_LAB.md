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

## Verificação sintática manual no GitHub Actions

O workflow `.github/workflows/siel-lab-check.yml` pode ser iniciado manualmente em **Actions → SIEL Lab — isolated syntax check → Run workflow**. Aceita JavaScript ou JSON e limita a entrada a 20 KB UTF-8.

- JavaScript: executa somente `node --check`, que analisa sintaxe sem executar o programa.
- JSON: usa somente `JSON.parse` para verificar a estrutura.
- O job tem timeout de 2 minutos e permissão somente de leitura do repositório.
- Não injeta segredos, não faz deploy e não executa o conteúdo enviado.
- HTML e CSS continuam apenas com pré-verificação no endpoint; este workflow ainda não faz parsing completo desses formatos.

O workflow é manual e não foi executado automaticamente nesta alteração. O envio de código ao workflow deve ser feito somente por pessoa autorizada no repositório.
