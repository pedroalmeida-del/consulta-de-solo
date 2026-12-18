# Alturas dos edifícios pelo LiDAR da DGT · prova de conceito (18/12/2026)

## Resultado
Altura por edifício = **MDS − MDT** (modelos de 2 m), percentil 75 dentro da planta. Testado em 30 edifícios com `building:levels` no OSM (Avenidas Novas/Lisboa, Sintra, Almada, Oeiras).
- Altura/piso mediana: ~3,9 m (Lisboa, Sintra, Almada). Pisos = round(p75 / 3,5 a 4,0): **±1 piso em 27 de 30 (90 %)**, exato em 13 de 30 com divisor 4,0. O OSM nem sempre conta águas-furtadas e recuados, por isso o erro é em parte da referência.
- Falhas: 1 edifício sem folha indexada (Sintra), 2 em Oeiras com menos de 3 píxeis (edifícios pequenos ou folha com buraco). Edifícios com menos de ~40 m² de planta ficam sem altura fiável (2 m de resolução): usar o MDS/MDT de 50 cm para esses.
- Conclusão: serve para **moda e média de cérceas da envolvente** (Cascais art. 63.º, VFX art. 52.º). Não serve como pisos legais de um edifício isolado; mostrar «cércea estimada» e não «pisos».
- Tabela dos 30 casos: `validacao-30-edificios.csv`.

## Como obter os dados (DGT, gratuito, conta no CDD)
- Catálogo público (sem conta): `https://cdd.dgterritorio.gov.pt/dgt-be/v1/collections/{MDS-2m|MDT-2m|MDS-50cm|MDT-50cm|LAZ}/items?f=json&limit=200`. Paginação **só** pelo link `next` (`token=next:COLEÇÃO:ÚLTIMO_ID`); `bbox`, `offset`, `filter` são ignorados. 91 193 folhas de MDS 2 m; **5 554 intersectam a AML** (≈ 5,5 GB por produto, folhas de 0,8 a 1 MB, ~1 km, ETRS89/PT-TM06, 500×500 px, float32, nodata −999).
- Descarregamento exige sessão no CDD (Keycloak). Com a sessão ativa, `GET asset.data.href` (com cookies) devolve `{url}`: ligação pré-assinada (1 h) para `stor-002.a.acnca.pt:9000`. **O contentor da nuvem não chega à porta 9000 (bloqueada); o navegador da app chega** e o armazenamento tem CORS aberto. Por isso o cálculo corre no navegador da app, sem gravar brutos.
- Os GeoTIFF vêm em dois formatos: em mosaicos de 256 px com LZW, ou em tiras sem compressão. O leitor próprio está em `lidar_browser.js` (sem bibliotecas externas: o navegador autenticado não deve importar código de CDN).
- Outras coleções úteis, vistas em `ogcapi.dgterritorio.gov.pt` (público): `cadastro` (Cadastro Predial, cobertura parcial: teste positivo em Sintra e Almada, vazio em Lisboa/Setúbal), `cos2025v1`, `cosc2025` (uso do solo), `ortos2025-rgb` (25 cm), `altimetria_curvas_nivel`, `crus`, `srup_*`, `municipios` (CAOP2025).

## Para escalar à AML
1. Edificado: OSM só cobre parte; usar edificado municipal onde existir (Seixal, Loures, Palmela) e BGRI/INE para pisos agregados.
2. Em vez de calcular edifício a edifício em toda a AML, mais leve: produto **nDSM (MDS−MDT) a 4 m em uint8 (décimas de metro/2)** por folha, com máscara de edifícios, ou estatística por quarteirão. ~5 554 folhas × ~1 s ≈ 2 a 3 h no navegador. A app consulta só a envolvente (raio 150 m) do ponto.
3. Guardar apenas o derivado em `data/cartografia` e o manifesto (IDs das folhas e URLs do catálogo). Raw nunca é guardado.
## Limites
Edifícios novos posteriores a 2024, vegetação sobre telhados, torres/antenas (usar p75 e não máx.), cavas e rampas. Folhas com datas diferentes (2024/2025).

## Envolvente dos 70 terrenos da prova (18/12, `envolvente-70-terrenos-prova.csv`)
Edifícios OSM a ≤ 150 m do ponto (planta ≥ 40 m²) com altura MDS−MDT p75; pisos estimados = round(h/3,8). 70 terrenos em ~1 min no navegador. 51 terrenos com altura; 18 sem edifícios OSM no raio (zonas rurais ou lacuna do OSM: não concluir «sem edificado»; usar edificado municipal/ortofoto). Lacunas de edifícios medidos (`medidos` < `edificios_osm`) = plantas < 40 m² ou sem folha. Valores baixos (0 m) são edifícios com cobertura sem retorno LiDAR ou em cava: ignorar medianas < 2 m.
Leitura rápida: Lisboa-01 moda 7 pisos, Amadora-03 5, Vila Franca-01 7, Odivelas-02 5, Moita-01 4, Seixal-02 4, resto maioritariamente 1 a 2 pisos.
## Uso na app
A app não pode chamar o CDD (exige sessão). Produto a guardar em `data/cartografia/alturas/`: por folha de 1 km, lista de edifícios (centróide, área, p75) ou nDSM a 4 m. Alternativa imediata sem pré-cálculo total: correr `lidar_browser.js` quando o utilizador pede um terreno novo (precisa de sessão do PA).

## Grelha da AML (lote concluído 18/12/2026) · `lidar-grelha-50m-aml.json.gz` (5,8 MB)
- **5 554 folhas de 1 km (todas as que intersectam a AML), 0 erros**, MDS 2 m e MDT 2 m (versões 2024). Nenhum bruto guardado; origem: catálogo CDD (`collections/MDS-2m` e `MDT-2m`, IDs `MDS-2m-<código>-<mês>-2024`, em `sd`/`td` de cada folha = manifesto).
- Formato: `{formato, tiles:{<id MDS>:{o:[E,N] canto superior esquerdo PT-TM06, g:base64, sd, td}}}`. `g` = 20×20 células de 50 m (por linhas, de cima para baixo), 4 bytes por célula: `[construído %, p50×4, p90×4, rugosidade×20]` (pixel «construído» = MDS−MDT entre 2,5 e 150 m). Célula de (x,y): col=⌊(x−E)/50⌋, linha=⌊(N−y)/50⌋. Alturas em metros = byte/4; rugosidade (m) = byte/20 (média |Δ altura| entre píxeis vizinhos: baixa = telhado plano, alta = arvoredo ou rua entre prédios).
- Validação em 30 edifícios com pisos OSM: **|p90 da célula − p75 do edifício| mediano = 1,3 m**; o p50 da célula subestima 6 m (mistura pátios/anexos): **usar p90 como cércea da envolvente**, e `construído %` ≥ 30 para dizer «há edificado».
- **Limites**: vegetação alta conta como «construído» (a rugosidade ajuda: > 3 m ≈ arvoredo, mas não foi calibrada; falta NDVI/LAZ); 432 folhas sem células construídas (mar, rios, rural); células na orla de folhas podem ficar incompletas; folhas 2024.
- **Uso na app**: envolvente = células dentro do raio (150 m) do lote; cércea provável = mediana dos p90 das células com construído ≥ 30 % e rugosidade ≤ 3 m; pisos ≈ round(h/3,8) com intervalo ±1. Mostrar «estimada por LiDAR 2024» e nunca como pisos legais. Onde há plantas (OSM/municipal), preferir altura por edifício (`lidar_browser.js`, `heightOf`).
- **Reprodução**: `lidar_browser.js` (leitor GeoTIFF próprio, crawl do catálogo, lote com retoma em IndexedDB, exportação). Exige sessão do CDD (expira ~30 min; o lote retoma sozinho depois de novo início de sessão). Cerca de 25 minutos para a AML inteira.

## Grelha de declive da AML (18/12/2026) · `lidar-declive-50m-aml.json.gz` (6,1 MB)
- Mesmas 5 554 folhas e células (20×20 de 50 m, mesma origem `o`), só do **MDT 2 m**; 0 erros, sem brutos guardados. Reprodução: mesmo `lidar_browser.js` (esta grelha usa a base IndexedDB `LIDARSLOPE`; a função `slopeStats` está no histórico do thread, é uma variante de `cellStats` e repete-se com diferenças finitas centrais).
- 4 bytes por célula: `[declive mediano %, declive p95 %, desnível m × 2 (máx−mín do MDT na célula), cota média m ÷ 2]`. Declive % = 100·√(dz/dx² + dz/dy²) com diferenças centrais a 4 m. Células sem dados = 0.
- Validação por locais conhecidos: Alfama mediano 15 % (ladeira), Parque das Nações 1 % e cota 10 m, Praça do Comércio 2 % e cota 4 m, Palácio da Pena mediano 28 %, p95 83 %, cota 482 m (a Pena está a ~480 m). Coerente.
- **Cautelas:** em zonas urbanas o p95 sobe (38 % no Parque das Nações) porque o MDT «terreno» tem degraus junto a edifícios, muros e cais: **usar o declive mediano e o desnível; o p95 só como aviso**. Resolução 50 m: não substitui topografia do lote. Terreno com mediana > 20 % ou desnível > 5 m na célula: aviso «declive acentuado: confirmar cotas e viabilidade de caves».
- Uso: célula do ponto (e vizinhas dentro do lote) → «declive médio X %, desnível Y m, cota Z m».
