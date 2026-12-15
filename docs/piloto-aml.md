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
