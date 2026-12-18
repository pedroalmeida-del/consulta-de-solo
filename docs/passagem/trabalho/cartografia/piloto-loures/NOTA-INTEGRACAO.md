# Piloto: cartografia própria (Loures) · 2026-12-17

## Números (30 pontos aleatórios dentro de polígonos de classificação do solo, 8 camadas por ponto: classe, cheias ×2, REN, sobreiro, incêndio, imóveis classificados, RAN)
| | Serviço oficial (ArcGIS, 8 pedidos em paralelo) | Ficheiro próprio (índice em memória) |
|---|---|---|
| Mediana | 0,42 s | 0,0003 s (consulta); carga+índice 0,27 s |
| P90 | 0,83 s | – |
| 1.º pedido (frio) | 7,5 s | – |
| Falhas | 0/240 | 0 |
Respostas: 29/30 pontos com o mesmo nº de elementos por camada; 1 ponto na classe do solo deu 2 (oficial) vs 1 (local): sobreposição na fronteira de dois polígonos, efeito da simplificação (0,00001° ≈ 1 m). Aceitável, mas a função local deve devolver todos os polígonos que tocam o ponto com tolerância de ~2 m e sinalizar "junto à fronteira".

**Conclusão honesta:** Loures respondeu bem a partir deste ambiente (não reproduzi os erros 498/499). O ganho em Loures é sobretudo o 1.º pedido frio e a independência do servidor, não a mediana. O ganho grande é onde o serviço falha: **Sintra (`sig.cm-sintra.pt`) e Sesimbra (`geosesimbra`) estão inacessíveis (timeout) deste contentor**, por isso aí não consigo espelhar daqui. Seixal respondeu em 0,8 s (camada 501 com 24 elementos); falta testar em lote.

## Tamanho
Loures, 13 camadas: 9,0 MB em bruto, 1,57 MB em gzip (GitHub Pages serve gzip). Extrapolação para 18 concelhos (média semelhante, Lisboa/Sintra/Cascais maiores): ~160–250 MB em bruto, ~30–45 MB gzip. Cabe nos limites (ficheiro <100 MB; Pages ~1 GB), mas cada atualização acrescenta histórico git → só abrir PR quando o SHA-256 muda, e manter incêndio rural (4 MB só em Loures) como camada de carga preguiçosa.

## Ficheiros (todos em /mnt/project-files/cartografia/)
- `pipeline/mirror_arcgis.py` + `pipeline/mirror_sources_loures.json`: espelha camadas, escreve `manifest.json` (fonte, entidade, licença, nº de elementos, SHA-256, data). Idempotente (2.ª execução: CHANGED 0). Demora ~28 s para Loures.
- `pipeline/atualizar-cartografia.yml`: Action semanal (segundas) que corre o espelhamento e só abre PR se algo mudar. Custo zero.
- `piloto-loures/*.geojson` + `manifest.json` + `bench_loures.py` (reproduz as medições).

## Para o orquestrador com o turno
1. Copiar `pipeline/mirror_*` para `scripts/cartografia/`, os GeoJSON para `data/cartografia/loures/`, o workflow para `.github/workflows/`.
2. Na app, camadas `type:"arc"` de Loures (index.html ~3196–3206): tentar primeiro o ficheiro local (turf `booleanPointInPolygon` com índice por bbox) e usar o serviço oficial como reserva; indicar "fonte: ficheiro espelhado de <data>" na ficha.
3. Antes de alargar: validar contagem e área face à fonte (já feito pelo `assert len(feats)==n`; falta área).

## Próximos passos
- Alargar por blocos a concelhos com ArcGIS REST público e acessível: Seixal (já em `pipeline/sources.json` para subzonas), Loures (feito), Odivelas, Setúbal, Cascais (ver inventário de serviços em index.html).
- Sintra e Sesimbra: sem acesso daqui. Alternativa: CRUS/SNIT da DGT para classe do solo; condicionantes só do browser do utilizador. Proposta de linha para o registo de lacunas: "Sintra/Sesimbra: serviços municipais inacessíveis do ambiente de recolha; tentado curl em 3 dias/hosts; preciso que corras `mirror_arcgis.py` numa máquina com acesso (ou confirmes se há IP bloqueado)". Ainda não é um bloqueio real (falta tentar de GitHub Actions, que tem outro IP): testar primeiro no workflow.
