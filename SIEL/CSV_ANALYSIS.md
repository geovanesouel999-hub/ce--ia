# Siel — análise de séries CSV

A rota `POST /api/analyze/series` executa análise estatística determinística no próprio Worker. Não chama um modelo de IA nem um provedor externo.

## Autenticação

A rota exige uma sessão Siel válida. Faça login primeiro em `/`; o navegador mantém o cookie `siel_session`.

## Requisição

```http
POST /api/analyze/series
Content-Type: application/json
```

```json
{
  "csv": "Data;Vendas;Custos\n2026-01;120;80\n2026-02;135;83\n2026-03;110;82"
}
```

O delimitador é detectado automaticamente. Para forçar um, envie `delimiter` com `,`, `;`, tab ou `|`.

## Resultado

A resposta contém:
- quantidade de linhas e colunas e indicação de cabeçalho;
- identificação de colunas numéricas;
- mínimo, máximo, média, mediana e desvio padrão populacional;
- primeiro e último valores, variação percentual e tendência linear;
- pico, vale e possíveis outliers pelo critério de 1,5 × IQR;
- prévia dos primeiros 12 pontos para visualização posterior.

## Limites e comportamento

- CSV de até 100 KB, no máximo 1.000 linhas de dados e 30 colunas.
- Aceita campos entre aspas, delimitadores dentro de campos citados e decimal com vírgula.
- Colunas com menos de dois valores numéricos válidos não entram na análise.
- Valores ausentes são ignorados nos cálculos; a contagem é informada.
- A tendência é calculada pela regressão linear sobre a ordem das linhas, não sobre intervalos de tempo reais.
- A variação percentual fica nula quando o primeiro valor é zero.
- Outliers são sinalizados, não removidos nem corrigidos.
- O resultado é estatístico e não representa previsão ou recomendação financeira.

## Exemplo com cURL

```bash
curl -X POST "https://SEU-WORKER/api/analyze/series" \
  -H "Content-Type: application/json" \
  -H "Cookie: siel_session=..." \
  --data-binary @payload.json
```

Não publique cookies de sessão nem inclua dados pessoais ou confidenciais em CSVs enviados.
