# Cartografia própria de subzonas (4 de 7 concelhos) · 2026-12-17

## Resultado
| Concelho | Estado | Fonte oficial | Subzona obtida | Gzip |
|---|---|---|---|---|
| Seixal | FEITO | MapServer público da câmara, camadas 501 (qualificação), 498 (UOPG), 509 (UE), 497 (NUA) | ER1/2/3, EAE1/2/3, EUE1/2/3, EUBD, EN1/2, EV, EAF, EOT, ERG; código UOPG/UE | 177 KB |
| Mafra | FEITO | FeatureServer da câmara, camada 49 "Sistema urbano" (a camada 22 já usada na app NÃO traz o nível) | nível I/II/III do núcleo (+ AE), com CLASS_2015 e CLASS_2024 | 66 KB |
| Almada | FEITO | SNIT/DGT `1503_PO_Dep` → `1503_Del_Orde.shp` (340 polígonos) | densidade baixa/média/alta, área consolidada, núcleo histórico, UNOP (sem número) | 82 KB |
| Alcochete | FEITO | SNIT/DGT `shp_ft4yc756.zip` → `Planta_de_Ordenamento.shp` + `UOP.shp` | UE1–UE6, UC1–3/UCA, UR1–3, UI1–3, UAE1–2, RL1–2, UN, UOP1–5 | 37 KB |
| Montijo | EM FALTA | Vetor da câmara não tem zona P/C/R nem nível I–V; só raster monocromático (Carta da Área Urbana) | – | – |
| Sesimbra | EM FALTA | `geosesimbra.cm-sesimbra.pt` dá 503/timeout a partir daqui; SNIT só tem POC, sem zonas do PDM | – | – |
| Amadora | EM FALTA | `sig.cm-amadora.pt/arcgis` e `geoportal` listam pastas vazias; viewer em frames (msw10) sem REST; SNIT sem vetor | – | – |

Nenhuma geometria é derivada (todas vêm de vetores oficiais, só reprojetadas e simplificadas a 1,5 m). Total 360 KB gzip: cabe no GitHub Pages sem PMTiles (para uns poucos milhares de polígonos GeoJSON basta; PMTiles só compensa se se juntar cartografia ao nível do lote).

## Ficheiros
- `dados/<slug>.geojson` WGS84, 5 casas decimais. Propriedades: `camada` (qualificacao|uopg|ue|nua|nivel_nucleo|uop), `subzona` (código estável, o mesmo das regras em `regras/municipios/*.json`), `rotulo`, mais campos próprios.
- `dados/manifest.json`: por fonte URL, SHA-256, CRS de origem, nº de elementos, data de recolha, licença, `geometria_derivada`.
- `pipeline/sources.json` + `build_subzonas.py` (recolhe, normaliza, simplifica) + `validate_subzonas.py` (geometria válida, dentro do concelho) + `subzonas-lookup.mjs` (ponto→subzona, sem dependências) + `test_lookup.mjs`.
- Reexecutar: `pip install pyshp pyproj shapely && python3 pipeline/build_subzonas.py [slug]` (arcgis vai ao serviço; SNIT lê `--snit-dir` ou o URL do `_resultado.jsonl`). Acrescentar concelho = entrada em sources.json + função `norm_*`.

## Como integrar na app (para o orquestrador com o turno)
1. Copiar `dados/*.geojson` para `data/subzonas/` e `subzonas-lookup.mjs` (ou o equivalente com turf, que a app já tem).
2. Após identificar o ponto/perímetro e o concelho, carregar `data/subzonas/<slug>.geojson` (carga preguiçosa) e chamar `subzonasNoPonto`. Para perímetro: interseção com turf e mostrar todas as subzonas tocadas, com a área de cada.
3. Ligar `subzona` às regras: Seixal ER/EAE/EUE (altura 19/13/8 m, art. 43.º/46.º/54.º), Mafra `nivel_I/II/III` (anexo I, arts. 46.º–51.º), Almada `habitacional_baixa/media/alta` (art. 91.º), Alcochete UE1–UE6 (arts. 40.º–45.º). Quando o resultado for `null`/vazio a ficha deve dizer "subzona não identificada" e pedir a planta, nunca assumir.
4. Sobrepor a camada `uopg`/`ue`/`unop`/`uop` como aviso (regime próprio, plano/unidade de execução).

## Desfasamentos temporais e limites (a tratar na ficha)
- Alcochete: o vetor SNIT tem campo Ano 2011/2024 e remete para o regulamento de 1997; há revisão publicada em 2026 (aviso 10603/2026) cuja planta não está no SNIT. Tratar como "planta anterior à revisão 2026" até confirmar. Os 55 polígonos coincidem em número com o CRUS (55), logo é a mesma base.
- Almada: vetor do ordenamento anterior às medidas preventivas de 2024; as UNOP vêm sem número (14 polígonos), pelo que não se liga ainda o índice de cada UNOP. CRUS tem 286 polígonos, o SNIT 340 (inclui infraestruturas, UNOP, áreas com plano).
- Mafra: nível por núcleo vem da Carta 1.A (adaptação 2023); `alterado_2015_2024` marca os 7 polígonos que mudaram de classe. Núcleos urbanos fora da camada 49 continuam sem nível (art. 51.º).
- Seixal: serviço atual da câmara (conferir com o consolidado de jun. 2025). Os polígonos duplicados por código são urbanizado + urbanizável.
- Licença: não declarada nos serviços; confirmar antes de publicar (dados.gov.pt tem outros concelhos em CC BY 4.0, estes não foi possível confirmar).

## Tentativas falhadas (não repetir)
- Alcochete `munigeo.cm-alcochete.pt` (Geocortex) → serviço de fundo `servergeo.cm-alcochete.pt/.../IGTs_internet` exige token (499). Não se usaram tokens do visualizador; o SNIT resolveu.
- Almada `geoportal.cm-almada.pt` (M.App) sem REST descoberto; SNIT resolveu.
- Sesimbra: hosts `geosesimbra`, `sig`, `geo` `.cm-sesimbra.pt` falham (503/000) a partir deste ambiente; pesquisa web sem resultado. Falta testar no browser de um utilizador ou pedir a planta (não permitido contactar agora).
- Amadora: ArcGIS 10.05 com pasta `WFS_WMS` vazia; nomes de serviço adivinhados não existem.
- Montijo: `PDM` e `PDM_SIG` MapServer só têm as classes da planta de 1997 (urbanizada/urbanizável) sem zona; layer raster 102 é cinzento e ilegível para vetorização fiável.
- Sem GDAL/tippecanoe no contentor; usou-se pyshp+pyproj+shapely.

## Próximos passos baratos
1. Montijo/Sesimbra/Amadora: vetorizar a partir das plantas raster do SNIT (`snit/planta/*.jpg`, `planta_deposito`) só se o utilizador aceitar geometria derivada, marcada `geometria_derivada:true` e validada contra o CRUS (área por classe ±5 %). Alternativa: pedir o vetor às câmaras (precisa de autorização).
2. Estender o mesmo pipeline aos restantes concelhos onde a CRUS também esconde subzonas (verificar Oeiras, Cascais, Setúbal, Palmela por `data/aml-pdm-parameter-rules.json`).
3. Agendar `build_subzonas.py` num workflow semanal que compara SHA-256 e abre PR se mudar.

## Segunda ronda (Montijo, Sesimbra, Amadora, Mafra) · 2026-12-17
- dados.gov.pt (API): para os 3 concelhos só existe a CRUS da DGT; nenhum vetor de subzonas.
- SNIT vetorial (139 zips, catalogados por cabeçalho): Montijo (1507) e Amadora (1115) sem nenhum zip; Sesimbra (1511) só POC. Os rasters existem em `snit/planta`: Montijo `PDM1507_Or_F1/F2`, `Out_F4–F7` (plantas das áreas urbanas, zona P/C/R); Sesimbra `PDM1511_Or_01*`; Amadora `PDM1115_Or.jpg` e `PDM1115_132017_Or.jpg` (UOP 01–06).
- Avaliação dos rasters: digitalizações monocromáticas (2,2 mil px, 1:10 000–1:25 000 comprimidos), com tramas e sem coordenadas/ficheiro de georreferenciação. A zona (P/C/R, Uxx/Hx) só se distingue por letras e tramas; segmentação automática não é fiável. Vectorizar exigiria pontos de controlo manuais (erro esperado 20–50 m, inaceitável junto às fronteiras de zona). NÃO feito; se o utilizador aceitar, só para Amadora (6 UOP grandes) com `geometria_derivada:true` e validação por pontos conhecidos.
- Fallback recomendado na ficha enquanto não houver vetor: mostrar os cenários possíveis (Montijo P/C/R, Sesimbra Uxx/Hx, Amadora UOP 1–6) com o intervalo de resultado e indicar o documento a pedir (planta de ordenamento à escala da área urbana, à câmara).
- Sesimbra `geosesimbra.cm-sesimbra.pt`: nova tentativa, continua 000/503 (repetir mais tarde ou testar no browser de um utilizador).
- Mafra 2015 vs 2024: a CRUS (publicação 2023-03-13) e a republicação do regulamento (Aviso 5280/2023) correspondem à `classe_2024`; usar `classe_2024`/`nivel` como vigente e `classe_2015` só como histórico. A Declaração 37/2026 (carta de riscos) e a Retificação 418/2023 não alteram níveis, segundo indícios por confirmar (README das regras). Os 7 polígonos com `alterado_2015_2024=true` passaram de núcleo para espaço de atividades económicas.

## Amadora: tentativa de vetorização das 6 UOP (FALHOU a validação, não integrar)
- Método: georreferenciação de `PDM1115_Or.jpg` por ajuste afim (ECC) da silhueta do concelho à união dos 82 polígonos CRUS (IoU 0,954; erro de borda estimado 30–60 px ≈ 100–300 m). Depois, polígonos das UOP desenhados à mão sobre a imagem (linhas de rede viária a traço-ponto) e cortados pelo concelho. Scripts em `pipeline/derivadas_amadora/` (geo_am.py → am_uop.py → am_vis.py; precisam de ficheiros temporários /tmp/w, ajustar caminhos).
- Validação por área (regulamento, ha): melhor resultado UOP01 +5 %, 02 −15 %, 03 −3 %, 04 −24 %, 05 +16 %, 06 +29 %. Fronteiras 02/03/04 e 05/06 não são legíveis na trama a preto e branco. Falha o critério (±5–10 %), por isso NÃO se publica `amadora.geojson`. Overfitting às áreas não seria validação independente.
- Se se quiser avançar: pedir a planta vetorial à câmara (precisa de autorização) ou obter 4–6 pontos de controlo reais (ruas/limites conhecidos, com coordenadas) para uma georreferenciação por pontos e traçado fiável; entretanto a ficha mostra as 6 UOP como cenários (índice 0,30–0,80; 25–65 fogos/ha).
- Sesimbra, nova tentativa após a ronda: geosesimbra/sig continuam sem resposta.
