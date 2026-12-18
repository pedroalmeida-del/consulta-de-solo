# Cartografia própria: nota de integração única · 2026-12-17
(substitui as notas por bloco em `notas/`, que ficam como histórico dos números)

## O que está pronto
- `dados-espelho/loures` (13 camadas) e `dados-espelho/seixal` (28 camadas da ficha), cada camada em `<slug>/{calc,vis}/<nivel>_<tx>_<ty>.geojson` + `<slug>/index.json` (lista de tiles) + `manifest.json` por concelho (fonte, entidade, licença, nº, área, bbox, campos, sha256, data, padrão `mirror`). Manifesto de 12–25 KB (2–3 KB gzip); o índice de cada camada só é lido se a camada for consultada.
- `calc`: geometria original do serviço (coordenadas a 1e-7° ≈ 1 cm) para classe, condicionantes, áreas, interseções. `vis`: ~1,5 m, só para desenhar.
- Quadrícula adaptativa: tiles de 0,04° subdivididos (até 4 níveis) enquanto >100 KB gzip. Resultado: calc máx 96 KB (Loures) / 95 KB (Seixal), mediana 9 / 37 KB; vis máx 78 / 40 KB. Totais gzip: Loures calc 4,7 MB + vis 1,5 MB; Seixal calc 23,6 MB + vis 3,8 MB.
- Regressão 12/12 em ambos; validação por camada (campos, nº, área, extensão ±2 %, geometrias válidas) testada com desvio injetado.
- Scripts em `pipeline/`: `mirror_arcgis.py`, `regressao.py`, `mirror_sources_{loures,seixal,sintra,sesimbra}.json`, `atualizar-cartografia.yml`.

## Exatidão
8 perímetros reais de Loures (6–40 ha, até 12 classes, 5 camadas): diferença máxima de área por classe face ao serviço oficial 0,35 m² (em 400 000 m²). Aviso "junto à fronteira" quando a distância do ponto/perímetro a um limite em `calc` for <5 m (precisão das plantas de origem).

## Modo de consulta: corrida (decisão baseada em medição)
Pedir em paralelo cópia própria e serviço oficial, mostrar a primeira resposta completa e confirmar quando a outra chega; divergência (áreas >0,1 % ou contagens diferentes) fica registada e a ficha mostra "a confirmar". Para ponto/perímetro com áreas, a ficha final usa sempre `calc` (precisão); o oficial só serve de resposta rápida/de verificação. Medições Loures (mediana de 3, 5 camadas; rede do oficial simulada com 2 RTT + largura de banda do perfil, a própria com estrangulamento CDP; CPU 4× no móvel):
| perfil | consulta | oficial | própria | **corrida (1.ª resposta)** |
|---|---|---|---|---|
| desktop | ponto / perímetro | 437 / 577 ms | 92 / 168 ms | **87 / 175 ms** |
| móvel 4G (12 Mbps, 70 ms) | ponto / perímetro | 530 / 747 | 285 / 810 | **296 / 688** |
| móvel 4G lento (1,6 Mbps, 150 ms) | ponto / perímetro | 694 / 1147 | 1185 / 1379 | **710 / 1175** |
A corrida iguala sempre o melhor dos dois (sem detetar dispositivo nem rede) e, se um falhar (Sintra, Sesimbra), o outro responde. Em todas as corridas as duas fontes concordaram. Escolha adaptativa (navigator.connection/RTT medido) daria o mesmo resultado quando acerta, mas erra em redes instáveis e não cobre falhas; custo da corrida: tráfego extra de ~50–100 KB por consulta. Resposta ao PA: sim, desktop e telemóvel "funcionam de forma diferente", mas decidido pela corrida, não pelo aparelho.
Cuidado: com cache do browser, a 2.ª consulta na mesma zona é praticamente instantânea (tiles estáticos). Limites: só medido em Loures; Seixal ainda por medir no browser (usar `piloto-loures/bench_browser.mjs` + `bench_server.mjs`); o oficial foi simulado, não medido num telemóvel real.

## Prioridade por concelho
Corrida em todos. Onde o oficial falha ou não responde (Sintra, Sesimbra, Odivelas) a cópia própria é a única fonte até a Action a espelhar.

## Passos para o thread de desenvolvimento
1. Copiar `pipeline/*` (exceto `derivadas_amadora`, `build_subzonas.py`, `sources.json`, que são das subzonas) para `scripts/cartografia/`; `dados-espelho/<c>` → `data/cartografia/<c>`; `atualizar-cartografia.yml` → `.github/workflows/`. **A Action só passa a existir quando for integrada**; nunca faz merge; falha → issue; versões anteriores = histórico git.
2. Na app: ler `manifest.json` do concelho (cache), `index.json` da camada, calcular o nível e os tiles que tocam ponto/perímetro (`t = 0,04/2^nivel`, chave `<nivel>_<floor(x/t)>_<floor(y/t)>`), juntar partes pelo `_fid`, turf em EPSG:3763 para áreas. Escolher o nível mais fundo existente por região (pode haver tiles de níveis diferentes no mesmo perímetro).
3. Atribuição da fonte e data do manifesto na ficha/PDF ("cópia de <data>, fonte <entidade>").
4. Sintra/Sesimbra: a Action grava `_servicos.json` (índice de camadas) para preencher os IDs em `mirror_sources_*.json`.

## Limites e lacunas
- Odivelas, Sintra e Sesimbra: servidores sem resposta do ambiente de recolha; sem espelho até a Action correr. Não é ainda bloqueio para o registo.
- Setúbal e Cascais: sem serviço municipal usado pela app, nada a espelhar por este pipeline.
- Orçamento: 18 concelhos ≈ 150–250 MB gzip de `calc` + 25–40 MB `vis`; mantém-se só as camadas da ficha. Se o repositório apertar, mover `calc` para release/Pages separado.

---
## Adenda (13:50): Seixal medido, camadas nacionais, DGT
### Seixal no browser (5 camadas; 2 repetições; perímetro ~2 ha; oficial com rede simulada)
| perfil | consulta | oficial | própria | corrida |
|---|---|---|---|---|
| desktop | ponto / perímetro | 599 ms / **10,8 s** | 92 / 491 ms | 91 / 495 ms |
| móvel 4G | ponto / perímetro | 698 ms / **41 s** | 340 ms / 2,2 s | 344 ms / 2,1 s |
| móvel 4G lento | ponto / perímetro | 863 ms / **69 s** | 1,46 s / 3,0 s | 893 ms / (própria 3,0 s) |
No Seixal o serviço oficial devolve geometrias inteiras e enormes para perímetros (11 s só em desktop); a cópia própria em tiles resolve em 0,5 s (desktop). A corrida mantém-se a melhor opção; para perímetros no Seixal a cópia própria ganha sempre. Respostas concordantes em todas as corridas.

### Camadas nacionais espelhadas (recorte AML [-9.55,38.35,-8.55,39.10], mesmo formato calc/vis)
- `dados-espelho/nacional-apa`: POC (6 camadas) + Diretiva Inundações 2.º ciclo (20, 100 fluvial, 100 costeira, 1000 anos): 10,2 MB calc + 2,4 MB vis (gzip), tiles ≤100 KB. `poc-zona-terrestre` (layer 16): o servidor APA dá erro 400 ao devolver a geometria (testado com páginas de 500 a 1 elemento); fica fora, a app continua a usar o serviço para essa camada.
- `dados-espelho/nacional-icnf` (`sigservices.icnf.pt`, FeatureServer/MapServer vetorial, substitui o WMS `si.icnf.pt/wms/bdg` da camada "Áreas protegidas e Natura 2000" por geometria própria): RNAP (12), ZPE (6), SIC (7); ZEC dá erro de contagem no servidor (coberta pelos SIC). **Licença ICNF: a autorização do PA cobre DGT, APA, CCDR e municípios, não o ICNF: confirmar antes de publicar.**
- Fontes novas: `pipeline/mirror_sources_nacional_{apa,icnf}.json` (campo `bbox` global recorta ao AML; o script limpa Z/M e adapta a página se o servidor falhar).

### DGT (AUGI `dgt_augi/FeatureServer/0` e Regime florestal `Regime_florestal/FeatureServer/1562`): BLOQUEADO
`infogeo.dgterritorio.gov.pt` serve um **certificado TLS expirado** (curl: "certificate has expired"; confirmado). Isto explica as fichas de Setúbal "não determinada" e afeta também qualquer browser. Não desativei a verificação TLS para os contornar (nem a Action o deve fazer: a verificação protege a integridade dos dados). Alternativas já procuradas: sem download em dados.gov.pt/ICNF para o regime florestal; AUGI só tem os conjuntos municipais (Cascais CC-BY, Lisboa CC0, que a app já tem), o levantamento DGT 2024 só existe nesse serviço. **Proposta de linha para o registo de lacunas:** "DGT infogeo com certificado expirado: AUGI nacional e Regime florestal sem fonte alternativa. Preciso que: (a) peças à DGT a renovação do certificado (contacto externo, ainda não autorizado), ou (b) aceites descarregar uma vez com verificação TLS desativada, sabendo que não valida a origem (ou fixarmos o certificado atual por hash)". Entretanto, o thread "Tornar a ficha resistente" deve mostrar "serviço da DGT indisponível (certificado)" em vez de "não determinada".

### Ainda sem vetor (WMS apenas): SNIT ARU, SRUP património (`servicos.dgterritorio.pt`), REN, RAN
Só há WMS (imagem); respondem (HTTP 200) mas não dão geometria para cópia. Para REN/RAN/ARU/património há que ir aos zips vetoriais SNIT já catalogados no repositório (`data/aml-snit-reconciliation.json`), tarefa separada.
### Outros serviços municipais
Todos os serviços ArcGIS municipais que a ficha usa já estão cobertos: Loures, Seixal (espelhados), Sintra (preparado para a Action; servidor inacessível daqui), Odivelas (inacessível daqui; sem ficheiro de fontes porque não conhecemos os IDs das camadas: a Action grava o índice). Setúbal/Cascais não têm serviço municipal na app.
### Totais atuais em `dados-espelho/` (bruto): Loures 29 MB, Seixal 102 MB, APA 50 MB, ICNF 5 MB.

### Atualização (decisão do coordenador, 13:50)
- **DGT:** sem contorno de TLS. `pipeline/mirror_sources_nacional_dgt.json` (AUGI id 0, Regime florestal id 1562) é fonte **opcional**: a Action tenta semanalmente com verificação ativa e, se falhar, não abre issue; espelha sozinha quando o certificado for renovado (testado: falha com "certificate has expired", sem alterar nada). Sem linha no registo de lacunas.
- **ICNF preparado mas NÃO publicar até o utilizador confirmar a licença:** ficheiros movidos para `pendente-licenca/` (`mirror_sources_nacional_icnf.json` em `pipeline/pendente-licenca/` e dados em `cartografia/pendente-licenca/nacional-icnf/`). Não copiar para o repositório nem para `scripts/cartografia/` antes disso.

### Atualização final (autorização do PA, 13:47)
- **DGT espelhada** em `dados-espelho/nacional-dgt` com um descarregamento único `mirror_arcgis.py ... --sem-tls` (flag só desta execução; nunca por defeito nem na Action). Manifesto regista `tls_verificado:false` e a nota do certificado expirado, com a data. Validação do conteúdo: AUGI 615 elementos (Seixal 136, Loures 113, Almada 98, Sintra 66, Cascais 62, Odivelas 52, Sesimbra 32, Palmela 18, Barreiro 13, VFX 10, Lisboa 10, Setúbal 4, Amadora 1), extensão dentro da AML, esquema completo (municipio, nome, area_ha, origem "Levantamento de 2024"); coerente com a cobertura parcial já assinalada (Setúbal só 4). Cruzamento: DGT cobre 25 % da área do AUGI local de Cascais (62 vs 131 polígonos): a DGT não substitui as fontes municipais, complementa-as. Regime florestal 38 elementos (Mata Nacional do Escaroupim, Virtudes, Serra da Arrábida…); ponto na Serra da Arrábida dentro, Lisboa e Cascais centro fora. Quando o certificado for renovado, a Action (com TLS ativo) revalida e substitui.
- **ICNF** saiu de `pendente-licenca/`: `dados-espelho/nacional-icnf` e `pipeline/mirror_sources_nacional_icnf.json`, com licença registada ("autorizado pelo utilizador em 2026-12-17, inclui ICNF"). Pode ser integrado.

### Atualização (14:20): REN/RAN, Odivelas, Sintra
- **REN e RAN dos 18 concelhos via OGC API oficial da DGT** (`ogcapi.dgterritorio.gov.pt`, TLS válido, melhor que os zips SNIT): `dados-espelho/nacional-dgt-srup` com `ren-areal` (22 elementos, 12 concelhos), `ren-linear` (9, 7 concelhos), `ran` (16, 16 concelhos). calc 4,5 + 1,4 + 1,8 MB gzip, tiles ≤95 KB. Contagens iguais às do inventário `aml-srup-ren-ran-vectors.json`. Validação cruzada: RAN de Loures DGT 3 066 ha vs RAN municipal espelhada 3 061 ha, 99,7 % de interseção. **Sem vetor REN areal na DGT:** Alcochete, Amadora, Barreiro, Loures, Montijo, Sesimbra (zero não prova ausência: ficha deve dizer "REN: sem vetor oficial, pedir a delimitação"); Loures tem REN municipal espelhada. RAN sem vetor: Amadora e Lisboa. Cada elemento traz o ato (`serv_lei`, `serv_data`) e a ligação ao diploma. Regressão 8/8.
- **Odivelas (serviço municipal inacessível) resolvido pelo SNIT:** `dados-espelho/odivelas` (18 camadas, 3,0 MB calc gzip, das quais 2,4 MB é a perigosidade de incêndio de 32 340 polígonos) a partir dos zips SNIT `1116_PO_SIG_Pub` (ordenamento: uso do solo com classe/categoria/subcategoria/nível, perímetros, UOPG, reservas de solo, património) e `1116_PC_SIG_Pub` (condicionantes de jul. 2024: RAN, REN em 6 camadas, incêndio, cheias, ZGP, sobreiro). Validação: união do uso do solo = 26,5 km² (área do concelho), bbox em Odivelas, regressão 12/12. **Cuidado de versão:** o zip de condicionantes é de 2024 (Aviso 19978/2024); a 2.ª alteração por adaptação (Aviso 3273/2026) tem a planta de cheias noutro zip (`1116PO_17RCI_SI`, não incluído); o zip de ordenamento contém `RAN_Proposta` (1 elemento): para RAN usar a DGT (`nacional-dgt-srup/ran`). Scripts: `pipeline/shp_zip_para_geojson.py` (zip SNIT → GeoJSON), `pipeline/mirror_sources_odivelas.json`, `pipeline/fontes-locais/odivelas/*.geojson` (copiar também para o repositório se a Action for refazer; o zip é descarregado do SNIT em `https://snit-sgt.dgterritorio.gov.pt/SNIT/Ficheiros/AcessoSimples/`).
- **Sintra:** sem alternativa. Só `sig.cm-sintra.pt`/`sig2` (timeout deste ambiente; testados 4 hosts); o SNIT não tem vetor do PDM de Sintra (só PU/PP e REN, esta já coberta pela DGT); a ArcGIS Online "sintra.maps.arcgis.com" é de Mafra. Fica para a Action (outro IP).

## NOTA FINAL (14:40): estado de todos os espelhos
| Origem | Pasta `dados-espelho/` | Camadas | Estado |
|---|---|---|---|
| Loures | `loures` | 13 | feito, medido em browser |
| Seixal | `seixal` | 28 | feito, medido em browser |
| Odivelas (SNIT, serviço municipal inacessível) | `odivelas` | 20 | feito; cheias da 2.ª alteração de 2026 em `cheias-pgri-2026` e `zonas-ameacadas-cheias-ord17`; as de 2024 com sufixo `-2024-historico`. Os ficheiros desta planta (zip `1116PO_17RCI_SI`) estão datados de jul./out. 2024: confirmar se são mesmo os da publicação de 2026 |
| Lisboa | `lisboa` | 4 (PP, PU, AUGI, ARU) | feito; filtrar `ESTADO='Eficaz'` na app como hoje |
| Mafra | `mafra` | 4 (classificação, sistema urbano, POC, PROF) | feito |
| Montijo | `montijo` | 30 (PDM_SIG: REN 266, RAN 267, sobro 268, inundável 261, DPH, cultural, classes urbanas, captações, NAL) | feito; 20 camadas do serviço `ORDENAMENTO/PDM` (planta de 1997) dão erro do próprio servidor (metadados 500) e ficaram de fora |
| Palmela | `palmela` | 11 (PMOT, plantas de localização, loteamentos, lotes, implantação) | feito |
| DGT SRUP (REN, RAN) | `nacional-dgt-srup` | 3 | feito (OGC API) |
| DGT AUGI + regime florestal | `nacional-dgt` | 2 | feito (TLS desligado uma vez, registado) |
| APA POC + inundações | `nacional-apa` | 10 (+1 com erro 400 do servidor) | feito |
| ICNF RNAP, ZPE, SIC | `nacional-icnf` | 3 | feito, licença confirmada pelo PA |
| Sintra | `pipeline/mirror_sources_sintra.json` | 5 IDs | só na Action (servidor inacessível); passo "listar" grava `_servicos.json` para descobrir o ID da classificação do PDM20 |
| Sesimbra | `mirror_sources_sesimbra.json` | 0 (IDs por descobrir) | só na Action |
| Oeiras | `mirror_sources_oeiras.json` | 3 (UE, PU, PP em GeoJSON de dados abertos) | só na Action (a ligação a `oeirasinterativa` é recusada deste ambiente); WFS do PDM 2022 para explorar de lá |
| Almada | — | — | só tem WMS (`dadosabertos.cm-almada.pt`), sem vetor para espelhar; subzonas já em `cartografia/dados/almada.geojson` (SNIT) |
| Cascais | — | — | `data/cascais-augi.geojson` já é local |
Camadas WMS sem vetor (SNIT ARU/património, REN/RAN WMS da DGT, ICNF WMS) deixam de ser necessárias para REN/RAN/áreas protegidas, que passaram a vetor; ARU e património DGT continuam só como WMS (Lisboa e Odivelas têm ARU/imóveis em vetor).
**Tamanho total:** calc+vis em bruto ≈ 300 MB nos 11 conjuntos acima (≈ 65–75 MB em gzip, o que serve o GitHub Pages); cabe nos limites; os maiores são Seixal (102 MB bruto) e APA (50 MB).
**Ferramentas:** `mirror_arcgis.py` (ArcGIS REST, OGC API, GeoJSON local ou por URL, `--sem-tls` só em uso único), `shp_zip_para_geojson.py`, `regressao.py`, `atualizar-cartografia.yml`. Regressões guardadas: loures, seixal, odivelas, nacional-dgt-srup.
**O que fica para a Action (depois de integrada):** Sintra, Sesimbra, Oeiras; e renovar DGT quando o certificado for corrigido. Nada mais há para espelhar a partir deste ambiente.
