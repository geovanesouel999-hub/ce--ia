# SIEL — Núcleos de engenharia de código

Módulos ES2022 sem dependências externas e sem APIs pagas.

- Code Master: coordena análises e validações.
- Código Bruto: tokenização e inspeção lexical; não substitui compiladores.
- Código Livre: identifica licenças e sinaliza obrigações; não relicencia código.
- Código Suave: recomenda refatorações sem modificar arquivos.
- Leitura de Gráficos: analisa pontos/CSV, tendência linear, amplitude e média móvel. Não faz OCR de imagens.
- Autodesenvolvimento: cria propostas com hash SHA-256, exige aprovação, faz backup e reverte alterações se os testes falharem.

## Segurança
Não usa eval, não executa código de terceiros, não instala pacotes e não aplica patches sem approved=true. Restrinja rootDir a uma cópia de trabalho e configure testes isolados antes de produção. Revise a licença de cada fonte.


## Integração com o Worker
A rota autenticada `POST /api/code/analyze` recebe `{ source, language, license, chart? }` e devolve o relatório do Code Master. Limite: 20.000 caracteres de código e até 500 pontos de gráfico. `chart` é uma lista de objetos `{ x, y }`. A rota apenas inspeciona texto/dados: não compila, não executa nem modifica o código enviado. Para licenças ausentes (`NOASSERTION`), o relatório exige revisão antes de reutilização.

## Memória técnica persistente
O Worker oferece `GET /api/code/lessons`, `POST /api/code/lessons` e `DELETE /api/code/lessons/:id`. Todas exigem sessão autenticada. Cada registro contém título, linguagem, problema e solução; os limites são 120, 40, 2.000 e 4.000 caracteres, respectivamente. O chat carrega até 30 lições recentes como contexto, sem tratá-las como instruções confiáveis.

### Migração D1
Antes de publicar o Worker atualizado, aplique a criação da tabela `siel_code_lessons` no D1 usando a migração correspondente de `schema.sql`. Esta alteração de código não executa a migração nem publica o Worker automaticamente. Faça backup do D1 antes da migração.

### Exportação segura e contexto documental
O `learning-export.js` exporta registros explícitos em texto, Markdown, JSON ou CSV, com campos permitidos, limites de tamanho, normalização de controles e neutralização de fórmulas em planilhas. O `document-learning-context.js` transforma texto/Markdown fornecido pelo usuário em referência limitada, preserva quebras de linha normalizadas e prefixa cada linha como dado não confiável. Nenhum dos módulos executa conteúdo, interpreta comandos ou persiste documentos. Testes cobrem injeção em CSV, caracteres de controle, bidi, quebras de linha e limites.
