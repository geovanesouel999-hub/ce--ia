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
