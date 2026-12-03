# Biblioteca de códigos

Coleção inicial organizada para estudo e pesquisa de programação em várias linguagens.

## Conteúdo

- `exemplos/ola-mundo.md`: exemplos originais e curtos em várias linguagens.
- `fontes/catalogo.json`: repositórios públicos de referência, com linguagem, licença declarada pelo GitHub e URL.
- `scripts/coletar.py`: ferramenta local para baixar somente fontes explicitamente catalogadas, após verificar licença e tamanho.

## Limites

Esta pasta não contém milhões de projetos. O GitHub inteiro não pode ser copiado para um único repositório: o volume é muito grande, há limites de API/armazenamento e cada projeto tem seus próprios termos. O catálogo é uma lista inicial, não uma autorização para redistribuir qualquer código.

## Uso do coletor

Requisitos: Python 3.10+ e Git instalado.

```bash
python scripts/coletar.py --destino ./dados-baixados
```

O coletor consulta os metadados atuais no GitHub, aceita somente licenças SPDX permissivas explicitamente permitidas no próprio script, aplica um limite de tamanho, clona com histórico raso e registra a origem/licença. Projetos grandes ou com licença não reconhecida são ignorados.

Não coloque tokens, senhas, chaves de API ou dados privados no repositório. Revise a licença e os avisos de cada projeto antes de redistribuir ou incorporar seus arquivos a outro produto.
