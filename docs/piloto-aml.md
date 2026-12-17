# Piloto de pré-viabilidade na AML

## Setúbal

O ponto `[-8.8300833325992, 38.53721645787658]` está a cerca de 119 m da fronteira do objeto CRUS `202405`. A camada apresenta «Espaços Habitacionais a Consolidar — Tipo I» e tem data de origem de 28/01/2025. Na planta C2.1 da 2.ª alteração, uma leitura visual independente do rótulo e da legenda identificou a mesma classe, `EH.1ac`. A leitura incidiu no ponto. A classificação de uma parcela exige cruzar o seu perímetro com a planta eficaz e verificar condicionantes, títulos e a operação. O caso deve manter a suspensão do cálculo automático com a camada CRUS antiga. [Objeto CRUS](https://ogcapi.dgterritorio.gov.pt/collections/crus/items/202405?f=json) · [Planta oficial C2.1](https://www.mun-setubal.pt/wp-content/uploads/2026/10/C2.1-Classificacao-e-Qualificacao-do-Solo.tif) · [Publicação oficial](https://diariodarepublica.pt/dr/detalhe/aviso/24171-2026-1175177087)

A planta tem cartela de junho de 2026 à escala 1:25 000, CRS `EPSG:3763` e SHA-256 `dd3f4b2a013747d39a3fa5a068b08a5314a05f75fa9035329ec4df6e3e50d275`. Ao projetar o ponto para Portugal TM06, a posição aproximada é E `-60768.099 m` e N `-125335.105 m`, coluna `10061` e linha `2994` com origem no canto superior esquerdo e índices de base zero. O rótulo está no recorte `(9801, 2734, 10321, 3254)` e a legenda no recorte `(14480, 1610, 15520, 2510)`.

Como controlo de fronteira, o vértice `[-8.829878715267022, 38.538457411219746]` é partilhado pelos objetos CRUS `201999`, `202132` e `202405`. O caso deve apresentar as classificações candidatas e suspender a estimativa dependente de uma classificação única. Este controlo verifica uma fronteira partilhada. [Consulta CRUS no vértice](https://ogcapi.dgterritorio.gov.pt/collections/crus/items?bbox=-8.829878725267022,38.538457401219746,-8.829878705267022,38.538457421219746&limit=100&f=json)

## Alcochete

A auditoria documental registou falta de metadados nacionais de REN e respostas WMS 404. A incidência no local permanece por confirmar. A comparação da ficha e do PDF precisa de uma geometria e da delimitação oficial eficaz antes de fechar este caso. [Auditoria documental](../data/aml-document-coverage-audit.json)

## Regressão de respostas incompletas

Numa consulta real à API CRUS com `limit=1`, a DGT anunciou 40 resultados, devolveu um e forneceu `next`. A regressão usa respostas de teste que omitem `next` mas indicam um total maior do que o acumulado. Em CRUS ou CAOP por ponto, a ficha deixa a classificação ou o concelho por confirmar. Em consultas paginadas de polígonos e condicionantes, o estado parcial impede uma conclusão automática dependente da cobertura dessa fonte. [Consulta DGT](https://ogcapi.dgterritorio.gov.pt/collections/crus/items?f=json&limit=1&bbox=-8.840,38.530,-8.820,38.550) · [Norma OGC API Features](https://docs.ogc.org/is/17-069r3/17-069r3.html)

Os testes `node scripts/validate-map.mjs` e `node scripts/test-point-browser.mjs` verificam a paginação completa, a perda de resultados mesmo com zero elementos devolvidos, a ausência de contagem, o limite de páginas e o comportamento visível na ficha. A auditoria independente executou as funções reais de análise poligonal e confirmou a suspensão mesmo quando o polígono devolvido cobre toda a área. Também verificou a suspensão quando uma camada relevante devolve zero elementos numa resposta parcial.

A revisão `b5b34b6` passou os testes de referências e PDF e os cálculos geométricos no GitHub Actions. [Referências e PDF](https://github.com/pedroalmeida-del/consulta-de-solo/actions/runs/49631643366) · [Geometria](https://github.com/pedroalmeida-del/consulta-de-solo/actions/runs/49631643633)

## Amostra territorial

Em 15/12/2026, `node scripts/audit-real-sites.mjs` confirmou as 18 amostras CRUS pelos mesmos pontos, com uma resposta completa por município. A prova compara identificador, versão, classe, categoria e designação. A opção `--discover` procura novos candidatos em vez de revalidar os anteriores. [Amostras e fontes](../data/aml-interpretation-review.json).

| Caso | Fonte e identificadores | Resultado na aplicação |
| --- | --- | --- |
| Interior de Setúbal | CRUS 202405 e planta C2.1, acima | A origem cartográfica de 2025 é anterior à republicação de 2026. A ficha remete para a planta eficaz e suspende o cálculo. |
| Fronteira de Setúbal | CRUS 201999, 202132 e 202405 | Três classificações candidatas. A partilha e a ligação do PDF conservam o vértice sem arredondamento. |
| Seixal, longitude −9,136 e latitude 38,583 | CRUS 112095. SIG municipal [REN 46](https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_TERRITORIO_INTER/MapServer/641), [RAN 41](https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_TERRITORIO_INTER/MapServer/643) e [incêndio 224](https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_TERRITORIO_INTER/MapServer/845) | Três incidências no ponto. A data individual das geometrias está por confirmar. |
| Seixal 4233 | CRUS 112141. [Aviso de 8 de abril de 2024](https://www.cm-seixal.pt/sites/default/files/documents/aviso_aditamento_10_2024.pdf#page=1) | O 10/2024 é o segundo aditamento ao alvará 4/1981. A ficha exige identificação coincidente do objeto, processo e alvará. Não atribui ao ponto a área do lote referido no aviso. |
| Seixal 4228 | CRUS 112467. [Objeto 4228](https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_MUNI_INTER/MapServer/957/query?objectIds=4228&outFields=OBJECTID,id_lot,alvara&returnGeometry=false&f=json) | Referência 8/88. A ficha não associa o aviso do outro loteamento. |
| Palmela 1214 | CRUS 235855. [Perímetro](https://geoportal.cm-palmela.pt/arcgis/rest/services/PlantasLocalizacao/MapServer/4/query?objectIds=1214&outFields=objectid,nprocesso,numalvara,alteracoes,plantasintesepdf,plantasintesedwf&returnGeometry=false&f=json) e [índice do alvará 247](https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_247.htm) | Os nomes das plantas apontam para as alterações 3 e 4. Confirmar a planta aprovada e o lote. O nome de ficheiro não determina a vigência. |

### Reprodução

Com Node 22, Chrome, `@turf/turf@7.2.0` e `playwright@1.58.2`, a partir da raiz do projeto, executar os seguintes comandos.

- `node scripts/audit-seixal.mjs --live` verifica as legendas municipais e oito respostas espaciais. Nas camadas 641, 643 e 845 o serviço pode devolver outras categorias com o filtro geral. A seleção usa o valor exato de `TI` da legenda, valida a geometria e confirma a inclusão espacial. O controlo local cobre 51 casos, incluindo respostas incoerentes, pontos e envelopes.
- `node scripts/test-aml-browser.mjs` exercita 18 combinações observadas e duas variantes adicionais de catálogo com geometrias, serviços e imagens simulados. Os números de artigos e diplomas coincidiram na ficha rápida e no relatório em 20 de 20 variantes. O ensaio de Palmela usa 1 000 m² declarados e compara a hipótese de 500 m² com o bloqueio por resposta HTTP 503 da REN. A hipótese serve apenas de controlo aritmético.
- `node scripts/test-pilot-live.mjs` faz passar respostas reais da DGT e das camadas municipais indicadas pelo navegador, através de um intermediário local. As restantes fontes e imagens são simuladas. Regista as respostas por identificador em `test-output/piloto-aml.json` e gera nove PDF de ensaio, incluindo os três casos adicionais de Palmela descritos abaixo. A operação testada é construção nova para habitação com 1 000 m² declarados. Os nove casos ficaram sem estimativa automática. O ensaio não mede acesso direto do navegador aos serviços externos.

### Revisão independente

O revisor `auditoria_aml` reproduziu as três incidências do Seixal com os anéis da geometria municipal, confrontou a documentação e verificou os seis PDF. Detetou que a ligação para a fronteira de Setúbal perdia duas classificações com seis ou sete casas decimais. A reabertura conserva agora as coordenadas completas. A revisão também exigiu rejeitar associações documentais com identificadores contraditórios ou ausentes.

O confronto corrigiu a seleção do [artigo 20.º do Montijo](https://diariodarepublica.pt/dr/detalhe/resolucao-conselho-ministros/15-1997-570305) antes da regra genérica de espaço urbano. Em [Sintra](https://diariodarepublica.pt/dr/detalhe/resolucao-conselho-ministros/7-b-2020-129479947), o artigo 89.º remete os espaços habitacionais 1 e 2 para os artigos 94.º e 114.º. O artigo 115.º é da baixa densidade. Em [Lisboa](https://diariodarepublica.pt/dr/detalhe/declaracao-retificacao/703-2020-145585233), o artigo 4.º contextualiza o cálculo de fachadas.

A referência de [Almada](https://diariodarepublica.pt/dr/detalhe/declaracao/78-2021-168180433) passou para a republicação de 2021 e manteve a ligação original de 1997 no registo. O [Seixal](https://diariodarepublica.pt/dr/detalhe/aviso/2388-2015-66657805) assinala a relação entre os artigos 44.º e 80.º para loteamentos e operações de impacto semelhante nos espaços residenciais urbanizados e remete para a [adaptação de 2025](https://diariodarepublica.pt/dr/detalhe/declaracao/131-2025-934154126). Em [Sesimbra](https://diariodarepublica.pt/dr/detalhe/declaracao/9-2023-206417982), o artigo 115.º complementa o enquadramento geral sem presumir a subcategoria.

A confirmação de artigos e diplomas não valida todos os números, alíneas, alterações posteriores ou condições aplicáveis a cada prédio. A REN de Alcochete continua por confirmar.

## Perímetro de Palmela

O [objeto municipal 1214](https://geoportal.cm-palmela.pt/arcgis/rest/services/PlantasLocalizacao/MapServer/4/query?objectIds=1214&outFields=objectid,nprocesso,numalvara,numlotes,areatotallotes&returnGeometry=true&outSR=4326&f=geojson) corresponde à operação L-30/01, alvará 247, com 198 lotes declarados. O ponto do piloto pertence à classe habitacional do tipo 1. O perímetro completo abrange também a do tipo 3. A [consulta à DGT](https://ogcapi.dgterritorio.gov.pt/collections/crus/items?f=json&limit=500&bbox=-8.914703822641442,38.63860978290327,-8.907213474233886,38.64092497145772) devolveu quatro candidatos da CRUS, com data de origem de 10/08/2026 e depósito 03.15.08/PDM/03/2026/110.

| Interseção em 15/12/2026 | Esfera sobre WGS84, m² | PT-TM06, m² |
| --- | ---: | ---: |
| Perímetro completo | 111 575,31 | 111 672,05 |
| 235855 · Habitacional tipo 1 | 91 320,75 | 91 400,23 |
| 236240 · Habitacional tipo 3 | 20 254,56 | 20 271,80 |
| 235521 · Agrícola de produção | 0,00000146 | 0,01469 |
| 236305 · Equipamentos propostos | 0 | 0 |

O revisor independente `auditoria_perimetro` reproduziu os cortes em JSTS 2.7.1, incluindo a projeção EPSG 3763. A diferença de área decorre do método de medição. As classes habitacionais ocupam aproximadamente 81,85% e 18,15% em ambos os cálculos. A união cobre o perímetro sem sobreposição de área relevante. O resíduo agrícola passa de um para quatro fragmentos. À escala 1/25 000, é preciso confirmar esse limite na planta municipal. O limiar de apresentação de 0,01 m² é técnico e não representa tolerância legal.

`node scripts/test-palmela-area.mjs` importa o GeoJSON no navegador e verifica as duas classes, o aviso residual, o conflito de plantas e a suspensão do cálculo no relatório e na impressão. Usa a resposta real da camada 4 de PlantasLocalizacao no lugar da camada 0 de GestaoUrbanistica e simula as outras fontes, exceto a CRUS. Produz `test-output/palmela-area.json` e `test-output/palmela-perimetro.pdf`. Falta a planta de síntese vigente com identificação de um lote individual para uma avaliação por lote.

O teste separado `node scripts/test-aml-browser.mjs` compara um polígono simulado com uma única classe antes e depois de uma interseção REN de cerca de 0,005 m². Com todas as fontes disponíveis, só o primeiro caso permite estimativa. No segundo, a camada fica visível, o relatório pede confirmação do limite e não afirma ausência de incidências.

## Cobertura vetorial da REN

Em 15/12/2026, `node scripts/audit-ren-aml.mjs` percorreu cinco páginas e conferiu os 416 identificadores da [camada SRUP da DGT](https://ogcapi.dgterritorio.gov.pt/collections/srup_ren_areal/items?f=json&limit=100&skipGeometry=true). O cruzamento por nome e código municipal deu o mesmo resultado. Há registos em 12 municípios da AML. A existência de um registo não demonstra que o território esteja todo coberto. A falta de um registo municipal impede excluir a incidência por uma consulta vazia.

| Sem registo municipal nessa camada | Verificação independente e seguimento |
| --- | --- |
| Alcochete | A [CCDR LVT em 2024](https://www.ccdr-lvt.pt/wp-content/uploads/2024/11/PCA_praia-moinhos_EIA1631_2023.pdf#page=22) referiu a delimitação em curso. Confirmar se houve publicação posterior. |
| Barreiro | O [guia da CCDR LVT](https://cnt.dgterritorio.gov.pt/sites/default/files/Manual-REN_Guia-Metodologico.pdf#page=172) identifica a RCM 116/97. Pedir a carta aplicável e alterações. |
| Montijo | A [avaliação de um projeto em 2026](https://www.ccdr-lvt.pt/wp-content/uploads/2026/03/DIA-quinta-taipadas-sul-en10-1768-2025.pdf#page=19) refere falta de publicação à data. Verificar os atos posteriores e a delimitação oficial. |
| Amadora, Loures, Sesimbra | O [catálogo de metadados](../data/aml-pdm-ren-source-catalog.json) referencia cartas. O catálogo e a camada automática têm âmbitos diferentes. Conferir a versão cartográfica e a incidência por terreno. |

O revisor `auditoria_ren` confirmou a necessidade de suspender os cálculos dependentes e de preservar as fontes municipais complementares. Se a área continuar sem delimitação, verificar os pressupostos do [artigo 42.º do RJREN](https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-lei/2008-34501775-47948175) com a [CCDR LVT](https://www.ccdr-lvt.pt/faqs/faq-ordenamento-territorio/reserva-ecologica-nacional-ren-faq/). As decisões para projetos concretos não se estendem automaticamente a outros prédios.

A ficha rápida e o relatório identificam os seis casos e mantêm os indicadores municipais. Os testes cobrem seleção por ponto e por área, incluindo terreno entre concelhos. O auditor automático falha se mudar a lista de municípios sem registo ou se a paginação perder elementos. Reavaliar as fontes antes de retirar avisos.

### Fontes complementares a verificar

Triagem de 16/12/2026, sem levantamento das reservas de cobertura.

- **Alcochete.** A [planta municipal da REN](https://bo.cm-alcochete.pt/FileUploads/municipio/camara-municipal/documentos/revisao-do-pdm-2026/proposta-regulamento-ordenamento-condicionada-condicionantes/pdma_03_pc_ren.pdf) contém coordenadas em ETRS89 / Portugal TM06. Integra a proposta de revisão de 2026. Não usar como delimitação eficaz.
- **Barreiro.** O [portal municipal](https://www.cm-barreiro.pt/viver/ambiente-planeamento-gestao-territorial-e-equipamentos/planeamento-mobilidade-informacao-geografica-gestao-e-regeneracao-urbana/urbanismo/informacao-geografica/) disponibiliza três plantas. A [Planta de Condicionantes II, folha 1](https://www.cm-barreiro.pt/wp-content/uploads/2025/03/04_Condicionantes2.pdf#page=1) contém legendas da REN e da RAN. O cartucho indica maio de 1993, escala 1/25 000. O diretório de publicação de 2025 não identifica a edição cartográfica. A folha antecede a RCM de 1997 e não basta para confirmar a incidência atual. Para comparar visualmente, abrir a Planta de Condicionantes 2 no [WebPDM](https://geoportal.cm-barreiro.pt/webpdm).
- **Montijo.** A [camada municipal 67](https://mtgeo.mun-montijo.pt/arcgis/rest/services/ORDENAMENTO/PDM/MapServer/67) expõe a referência à planta e ao regulamento do PDM. Confirmar a versão e o estatuto dessa representação antes de a usar como carta de delimitação em vigor. A [camada 266](https://mtgeo.mun-montijo.pt/arcgis/rest/services/ORDENAMENTO/PDM_SIG/MapServer/266) devolveu os mesmos 28 polígonos e atributos, todos com referência ao PDM de 1997. Manter apenas uma fonte na ficha.
- **Loures.** O [serviço municipal de condicionantes de 2025](https://geoweb1.cm-loures.pt/arcgis/rest/services/Publica/PDM_Condicionantes_2025_WMS/MapServer) é consultado no ponto e no perímetro para identificar exclusões, inclusões e reintegrações nas camadas 504, 515 e 516. O ensaio `node scripts/test-loures-ren-live.mjs` consulta E141, C377, I01 e R06 e cria perímetros de controlo no interior, exterior e limite. Conferir os [avisos de 2024](https://diariodarepublica.pt/dr/detalhe/aviso/18051-2024-884941462) e [2025](https://diariodarepublica.pt/dr/detalhe/aviso/30872-2025-989596130) e a [retificação de linhas de água](https://diariodarepublica.pt/dr/detalhe/aviso/6659-2024-857575052). Os movimentos isolados não reconstituem a carta integral. Uma exclusão exige confirmar a finalidade e figura separada das condicionantes.
- **Amadora, Loures e Sesimbra.** Os três pedidos `GetCapabilities` dos serviços WMS do catálogo excederam o tempo de espera de 12 segundos por pedido. Verificar os endereços atuais por consulta direta aos registos SNIG e à CCDR LVT. O tempo de resposta não informa sobre a existência de condicionantes.

## Lotes do alvará 247

Em 15/12/2026, a equipa confrontou os [polígonos individuais de Palmela](https://geoportal.cm-palmela.pt/arcgis/rest/services/GestaoUrbanistica/MapServer/3/query?objectIds=2954,2986,7226&outFields=objectid,n_processo,id_lote,n_lote,area_lote,a_brt_cons&returnGeometry=true&outSR=4326&f=geojson) com o [processo L-30/01](https://geoportal.cm-palmela.pt/arcgis/rest/services/GestaoUrbanistica/MapServer/0/query?objectIds=1214&outFields=objectid,nprocesso,numalvara,alteracoes&returnGeometry=true&outSR=4326&f=geojson). A camada 3 usa L-030/01. Há 198 números de lote e dois registos sem número. A associação especial exige coincidência de processo, objeto, código e número de lote, alvará, alterações e perímetro único. Não generalizar a equivalência entre processos com zeros diferentes.

| Lote e objeto | Alcance dos documentos | Teste na aplicação |
| --- | --- | --- |
| 58 · 2954 | A [3.ª alteração, p. 1](https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_247_alt3.pdf#page=1), com registo de 15/01/2018, criou um polígono de implantação e acrescentou 27,45 m² de construção em cave. | Indicação documental circunscrita ao lote. |
| 69 · 2986 | É o ponto inicial do piloto de Palmela. Os atos 3 e 4 incidem sobre outros lotes. | Sem ligação individual aos atos dos lotes 58 e 198. |
| 198 · 7226 | A [2.ª alteração, p. 1](https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_247_alt2.pdf#page=1) transferiu 36,80 m² de comércio para comércio e serviços. A [4.ª alteração, p. 1](https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_247_alt4.pdf#page=1), registada em 12/12/2019, transferiu mais 73 m², com referência à fração O, loja 14. | Um ponto interior recebe o aviso de divergência. O ponto no limite exterior, mesmo com resposta única, não recebe atribuição individual. |

O revisor `auditoria_lote` confirmou que os lotes 58 e 198 ficam dentro do perímetro 1214 em PT-TM06 e que as áreas cartográficas divergem das documentais. As duas plantas [alt3](https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/pdf/ps_L-30_01_alt3.pdf#page=1) e [alt4](https://geoportal.cm-palmela.pt/docs/loteamento_alvara_planta/ps_L-30_01_alt4.pdf#page=1) ainda mostram, no lote 198, 2 300 e 1 700 m² por uso. A 4.ª alteração indica 2 190,20 e 1 809,80 m². Os [metadados municipais](https://geoportal.cm-palmela.pt/docs/Metadados/METADADOS_Lotes_Alvaras.pdf#page=1) não individualizam a versão aprovada por polígono. A versão consolidada fica pendente de [confirmação municipal](https://www.cm-palmela.pt/viver/noticias/2025/noticia/alvaras-de-loteamento-consulte-no-menu-balcao-unico).

`node scripts/test-palmela-area.mjs` repete a importação do perímetro e dos três lotes com a amostra de três geometrias reais da camada 3. Só a seleção individual recebe o aviso próprio. O teste por ponto e o teste de mapa cobrem o vértice, a fronteira de um buraco, o exterior, duplicados e identificadores contraditórios. A seleção cartográfica não identifica a fração nem comprova a área predial. Os zeros simultâneos do SIG nas áreas de lote e construção não são utilizados como parâmetros confirmados.

## Ligação direta do navegador

Em 15/12/2026, a página pública serviu a versão `e96494e` do projeto. No ponto de controlo interior do lote 198, o Chrome devolveu o tipo habitacional 3 da CRUS e assinalou 15 fontes com limitações. Não atribuiu lote, alteração ou capacidade automática. A consulta direta ao domínio do SIG municipal apresentou uma página de bloqueio e o navegador não conseguiu ler as respostas. O teste com dados oficiais reproduzidos localmente mede a interpretação dos dados disponíveis. Não demonstra a disponibilidade do serviço num navegador.

Com `node scripts/test-aml-browser.mjs`, o navegador simula a falha sem contactar os serviços bloqueados. Verifica o aviso, a lista de camadas e a ligação documental no ponto, no perímetro e na impressão. Uma nova consulta com os serviços simulados repostos recupera o cenário de controlo. O revisor independente `auditoria_lote` verificou a lógica de suspensão e a separação entre falha e ausência de resultados.

A ficha indica as camadas municipais sem confirmação. Para falhas de informação dos lotes de Palmela disponibiliza as [instruções da Câmara para consultar os alvarás](https://www.cm-palmela.pt/viver/noticias/2025/noticia/alvaras-de-loteamento-consulte-no-menu-balcao-unico). Não se republicaram polígonos do SIG nem se introduziram intermediários de terceiros. O acesso direto àquelas camadas no ambiente observado continua pendente.

### Lisboa · estacionamento da folha 7

O [art. 74.º, n.os 1 e 3](https://diariodarepublica.pt/dr/detalhe/declaracao-retificacao/703-2020-145585233) define D como o território municipal fora de A, B e C. O ponto orienta a consulta. O lote ou parcela exige a verificação da área maioritária e dos regimes específicos.

Fonte municipal: [Câmara Municipal de Lisboa, Planta de Ordenamento 07](https://www.lisboa.pt/temas/urbanismo/plano-diretor-municipal/pdm-em-vigor), formato vetorial, ficheiros 1106_PO_07_ZONES e 1106_LC. Os metadados de ambos assinalam «Sem restrições». A data dos registos não certifica vigência. Conferir com a [planta de 2020](https://www.lisboa.pt/fileadmin/portal/temas/urbanismo/planeamento_urbano/PDM/PDM_planta_ordenamento_acessibilidades_transportes.pdf), sobretudo junto aos limites. O recorte visual não decide a zona.

Fonte do segundo limite: [Direção-Geral do Território (DGT), CAOP 2025](https://ogcapi.dgterritorio.gov.pt/collections/municipios?f=json), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). O gerador cruza os limites, une polígonos por zona e converte para WGS84. Só se consulta a área comum. Não extrapolar para fora dela.

Reprodução em [lisboa-folha7.py](../scripts/lisboa-folha7.py). O resultado é conferido por SHA-256 na aplicação. Executar `node scripts/test-lisboa-folha7.mjs` e `node scripts/test-aml-browser.mjs`. Os 6 m de cautela e a margem de um ponto percentual acima de 50% são salvaguardas técnicas. Só se destaca um mínimo de cenário quando uma única zona cobre o perímetro e a sua envolvente de 6 m e não há bloqueio de planos.

Revisão do Claude em 17/12/2026: os vetores foram sobrepostos à [imagem oficial da folha 7 no SNIT](https://snit-sgt.dgterritorio.gov.pt/SNIT/Imagens/AcessoSimples_SNIT/PDM1106_1312020_Or_7.jpg) e coincidem nas zonas A, B e C. A planta deixa uma faixa de cerca de 50 m sem trama entre os círculos A e a zona C (cerca de 45 ha no centro histórico), onde o art. 74.º, n.º 1, b), descreve a coroa B. Nessa faixa a ficha deixa de indicar D e mostra «zona por confirmar».

### Setúbal · carta C2.1 de 2026

A [carta vetorial da 2.ª alteração](https://snit-sgt.dgterritorio.gov.pt/SNIT/Ficheiros/AcessoSimples/1512_PO_VET_vqfegknx.zip), depositada no SNIT (DGT), foi comparada com a CRUS de 2025 em todo o concelho. A qualificação só difere em quatro manchas, 8,6 ha no total. A aplicação aplica aí a qualificação de 2026 e deixa de avisar de cartografia antiga no resto de Setúbal. A menos de 6 m do novo limite da mancha verde 202569 pede a carta. Os espaços canal da carta não estão integrados. Reprodução em [setubal-c21-compare.py](../scripts/setubal-c21-compare.py).
