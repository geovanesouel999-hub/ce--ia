# Biblioteca de códigos

Catálogo e ferramenta de coleta de projetos reais de código-fonte em várias linguagens. Não inclui exemplos didáticos.

## Conteúdo

- `fontes/catalogo.json`: repositórios públicos de referência, com linguagem, licença declarada pelo GitHub e URL.
- `scripts/coletar.py`: ferramenta local para baixar somente fontes explicitamente catalogadas, após verificar licença e tamanho.

## Projetos já importados parcialmente

- `projetos/vue-core/`: Vue.js.
- `projetos/nginx/`: NGINX.
- `projetos/apache-airflow/`: Apache Airflow.
- `projetos/svelte/`: Svelte.
- `projetos/ruby/`: Ruby.
- `projetos/superpowers/`: Superpowers.
- `projetos/cursor-plugins/`: plugins `advisor` e `continual-learning` do Cursor.

Cada pasta possui documentação de origem e os avisos/licenças aplicáveis. As importações são parciais, não cópias integrais dos repositórios de origem.

## Inventário verificado

Última verificação da árvore `main`: 261 arquivos-fonte nas pastas de projetos, distribuídos assim: Vue.js (`vue-core` e `vue-core-shared`), 76; NGINX, 40; Apache Airflow, 38; Svelte, 39; Ruby, 40; Superpowers, 6; Cursor Plugins, 22. São importações parciais e não equivalem a cópias completas dos repositórios originais.

## Limites

Esta pasta não contém milhões de projetos. O GitHub inteiro não pode ser copiado para um único repositório: o volume é muito grande, há limites de API/armazenamento e cada projeto tem seus próprios termos. O catálogo é uma lista inicial, não uma autorização para redistribuir qualquer código.

## Uso do coletor

Requisitos: Python 3.10+ e Git instalado.

```bash
python scripts/coletar.py --destino ./dados-baixados
```

O coletor consulta os metadados atuais no GitHub, aceita somente licenças SPDX permissivas explicitamente permitidas no próprio script, aplica um limite de tamanho, clona com histórico raso e registra a origem/licença. Projetos grandes ou com licença não reconhecida são ignorados.

Não coloque tokens, senhas, chaves de API ou dados privados no repositório. Revise a licença e os avisos de cada projeto antes de redistribuir ou incorporar seus arquivos a outro produto.
