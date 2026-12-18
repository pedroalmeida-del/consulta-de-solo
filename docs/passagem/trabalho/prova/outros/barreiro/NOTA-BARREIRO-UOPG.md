# Barreiro por unidade (UOPG) · 177 fichas conferidas (2026-12-17)

## Resultado
`barreiro-uopg-validadas.json` tem as **177 fichas do Anexo I** do regulamento do PDM do Barreiro (Deliberação n.º 1648/2024, DR 2.ª série n.º 248, 23-12-2024, pp. 45–159), todas conferidas.

Método: reextração independente do PDF oficial (`reextrair_fichas.py`, texto com `pdftotext -layout`) e comparação campo a campo com o rascunho de 16/12 (`regras/municipios/barreiro.json`, `comparar.py`). Campos comparados: nome, freguesia, categoria, área total, quadro de fogos e F/ha (1981, 1991, limite) e todos os parâmetros numéricos (ib, p, Db, Dlq, F, Sb, Slq, Ceq, Ccom, COF, CESTH, CESTPU).

| | Fichas |
|---|---:|
| Coincidem nas duas extrações | 169 |
| Divergências revistas à mão no PDF | 8 (6 erros do rascunho, 2 erros do meu leitor) |
| Com parâmetros completos de ocupação | 43 habitação + 2 industriais |
| Só texto de gestão (sem números) | 132 |

## Erros do rascunho corrigidos
- UOPG 15 Campo do Luso: faltavam ib 0,6, Db 40 F/ha, Dlq 63 F/ha, Sb 1,17 ha, Slq 0,75 ha; falta também o teto de 19 fogos da renovação junto à passagem desnivelada.
- UOPG 14 Cordoaria do Nicola: o teto de 134 fogos da frente norte estava omitido (134 + 112 = 246, o limite da unidade).
- UOPG 31 (Sb 10,60 ha), 32 (Slq 2,80 ha), 44 (Catv 7 m²/F), 59 (comércio no piso térreo 8 m²/F máx.).
- UOPG 101 Quinta das Rebelas e 122 Loteamento Industrial de Palhais: faltavam a superfície loteável (8,90 ha e 3 ha) e a percentagem de ocupação do lote (50 % e 35 %).
- UOPG 155 Alto da Malhada: a parcela do loteamento já iniciado tem regra própria (70 F/ha, máximo seis pisos), agora em `subareas`.

## O que a app pode fazer com isto
- Mostrar, para um terreno no Barreiro, a ficha da UOPG com limite de fogos, índices, pisos e gestão (PP ou loteamento) e o artigo exato. Formato pronto: `unidades[]` com `parametros`, `quadro`, `subareas`, `alturas_texto`, `gestao`, `artigo`.
- **Mapa das unidades (novo):** `barreiro-uopg.geojson` tem **167 das 177 UOPG** em polígono (WGS84), vetorizadas da *Planta de Identificação das UOPG* publicada pela câmara ([PDF vetorial, 2025](https://www.cm-barreiro.pt/wp-content/uploads/2025/03/02_Planta_identificacao_UOPGs.pdf)). Método: os limites e os números são traços vetoriais no PDF; os números foram lidos por reconhecimento das formas dos algarismos (13 formas, 177 rótulos, todos de 1 a 177 encontrados); a georreferência usa a quadrícula impressa (Datum Lisboa, Hayford-Gauss militar, EPSG:20790, quadrícula de 1 km). Geometria derivada: `geometria_derivada: true`.
- **Validação independente:** (1) área do polígono contra a área da ficha: 161 dentro de 5 % ou do erro do traço (perímetro × 5 m), 6 «prováveis» entre 5 % e 13 %; (2) categoria da ficha contra a CRUS da DGT: em 160 de 167 a categoria da ficha cobre mais de metade do polígono. As 7 exceções (UOPG 8, 59, 62, 91, 104, 144, 167) ficam marcadas pelo campo `crus_categoria_ficha_pct` = 0 e devem mostrar aviso.
- **Por resolver (10):** UOPG 1, 2, 9, 10 (frente ribeirinha, limite aberto sobre o rio), 47, 52, 76 (0,3 ha, rótulo fora do polígono), 90, 108 e 109 (sem traço entre as duas). Nestes a ficha pede a unidade ao utilizador.
- Precisão: a planta é 1:25 000 reduzida; o traço tem cerca de 8 m no terreno. Perto de um limite (menos de 10 m), mostrar as duas unidades.
- Scripts: `glyph.py` (algarismos), `vec2.py` (poligonização e georreferência), `combine.py` (escolha e validação por área), `export.py` (GeoJSON e cruzamento com a CRUS). Rótulos lidos em `rotulos-planta.json`.
- Integração sugerida: o mesmo leitor de subzonas da cartografia própria (`camada: uopg`, `subzona: "UOPG n"`) liga o ponto à ficha em `barreiro-uopg-validadas.json` pelo campo `uopg` = `ordem_publicacao`. Nas 10 por resolver e nas 7 com categoria divergente, a ficha mostra a lista das unidades vizinhas e pede confirmação na planta.
- O regime urbanizável é de 1994 (art. 199.º do RJIGT): a validade das fichas de expansão continua «por confirmar» no rascunho e não foi tratada aqui.

## Limites desta conferência
- A numeração por ordem de publicação fica confirmada: o polígono com o rótulo *n* da planta tem a área da ficha *n* em 161 casos.
- O texto de alturas e gestão foi copiado, não interpretado. Não li planos de pormenor nem alvarás referidos.

## Registo de lacunas
Nenhuma linha nova: a planta pública resolveu o essencial. As 10 unidades por resolver ficam na fila interna (tentar o geoportal `geoportal.cm-barreiro.pt`, que tem certificado inválido e é uma aplicação JavaScript, para obter o vetor oficial).
