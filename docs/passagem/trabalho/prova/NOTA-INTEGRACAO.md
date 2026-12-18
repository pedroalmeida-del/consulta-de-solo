# Prova com terrenos reais — nota de integração (2026-12-17, Claude Opus 5.5)

Trabalho feito fora do repositório (o turno de escrita estava noutro thread). Nada foi enviado a entidades.

## O que está pronto
| Pasta | Conteúdo |
|---|---|
| `terrenos/bruto/<concelho>.json` | 18 concelhos, lotes reais sintéticos de 30×40 m (sem identificadores cadastrais): contorno, designação CRUS, factos recolhidos (CRUS, REN, RAN, cheias APA, Natura/áreas protegidas, servidões SRUP, PP/PU do SNIT, camadas municipais). |
| `terrenos/esperado/<concelho>.json` | Resposta esperada escrita à mão às 7 perguntas por lote, com artigo e fonte; «não determinável» com motivo; dúvidas marcadas. |
| `terrenos/NOTA-BLOCO1.md`, `NOTA-BLOCOS-2-3.md`, `NOTA-BLOCO4.md` | O que cada bloco vai apanhar na app. |
| `barreiro/` | 177 fichas UOPG verificadas + planta das UOPG georreferenciada (167 unidades). |
| `sobreposicoes/NOTA-24-DUAS-CLASSES.md` | Os 24 pontos «duas classes» estão todos sobre um limite comum (0 m² de sobreposição). |

Totais: **113 lotes** em 18 concelhos (+17 tipos sem lote porque a categoria não existe no PDM). Capacidade esperada: 41 «sim», 29 «condicional», 43 «não determinável». Em 18 lotes a resposta esperada inclui reunião na câmara.

## Como correr a prova (para o thread de desenvolvimento)
1. Para cada lote de `bruto/`, abrir a app com o contorno `lote` (GeoJSON WGS84) e uso habitação.
2. Comparar a ficha com `esperado/` campo a campo: `classe`, `regras.artigos`, `condicionantes.resposta` (cada item deve aparecer uma vez), `planos`, `loteamentos.pedir`, `capacidade.determinavel` + valor, `estacionamento`, `reuniao_camara`.
3. Critério: nenhum número onde o esperado é «nao»; nenhum valor ou artigo errado; cada condicionante esperada presente; «condicional» mostra o dado que falta.
4. Os `factos` de `bruto/` são reproduzíveis com `terrenos/scripts/factos.py` (pede a DGT/APA/ICNF/SNIT em direto).

## Para a fila interna (não são bloqueios)
- Textos legais em falta (VFX, Moita, Sesimbra, Oeiras) completados em `legal-sections/` (ver NOTA-TEXTOS-LEGAIS.md); falta copiá-los para o repo e corrigir o script que os descarta.
- Ficha: lotes em duas classes devem mostrar as partes e não somar; REN «Áreas de exclusão» não é REN.
- Montijo: pedir nível do aglomerado (N1–N5) e zona P/C/R; Almada e NAL: medidas preventivas como condicionante.
- Scripts que paginam a CRUS da DGT têm de pedir por bbox (offset ≥ 1000 devolve 429).

Nenhuma linha nova para o registo de lacunas: tudo o que falta é resolúvel ou já está registado (loteamentos, folha 7 de Lisboa).
