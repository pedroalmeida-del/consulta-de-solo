# Cadastro predial (DGT) · teste de cobertura na AML (18/12/2026)

**Serviço:** `https://ogcapi.dgterritorio.gov.pt/collections/cadastro/items?f=json&limit=N&bbox=lon0,lat0,lon1,lat1` (OGC API Features, público, sem conta, ~0,6 s por pedido, **CORS aberto para `https://pedroalmeida-del.github.io`**: a app pode consultar em direto; não é preciso cópia local nem ficheiros brutos).

**Campos por parcela:** `nationalcadastralreference` (ex. AAA000227627), `label`, **`areavalue` (área oficial em m²)**, `administrativeunit` (código da freguesia, DICOFRE), `beginlifespanversion`/`endlifespanversion`, geometria MultiPolygon CRS84. Máximo 200 itens por página.

**Cobertura (4 pontos da prova por concelho, caixa ~300 m × 270 m):** há parcelas em **17 dos 18 concelhos** (Alcochete, Almada, Amadora, Barreiro, Cascais, Loures, Mafra, Moita, Montijo, Odivelas, Oeiras, Palmela, Seixal, Sesimbra, Setúbal, Sintra, Vila Franca de Xira). **Lisboa: 0 em 4 pontos** (sem cadastro geométrico). Mesmo nos outros, pontos isolados dão 0 (Montijo 1 de 3, Setúbal 1 de 4): o serviço publica o cadastro geométrico, sobretudo prédios rústicos e núcleos cadastrados; não é cadastro de todo o urbano.
- Metadados: intervalo temporal 2000-2007 (levantamento); versões dos registos até 2023.

**Uso recomendado na ficha**
1. Dado um ponto ou perímetro, pedir `bbox` pequena e fazer interseção com o perímetro. Mostrar «parcela cadastral AAA…, área oficial X m²» só se o ponto cair dentro de uma parcela; se a área do desenho divergir > 10 %, avisar.
2. **Sem parcela ≠ sem prédio**: mostrar «cadastro não disponível nesta zona (Lisboa/urbano)» e a lacuna, sem deduzir nada. O pedido ao serviço falhar é «consulta falhou».
3. Não substitui caderneta predial nem certidão do registo; a área registada pode diferir.
4. Sem cópia local: o serviço aguenta consultas por ponto. Se a DGT limitar, cache por parcela.

## Nota de 18/12 (confrontação com o repo)
O `index.html` já tem tudo o que esta nota propõe: camada `cad` (cadastro/items, «É este o terreno?», área oficial, `lpCadMismatch` com paragem «Confirme a divergência entre a área do cadastro e a do contorno») e a camada base `orto` (Ortofotografia 2025, 25 cm, WMS DGT). **Nada novo a integrar do cadastro.** Só o teste de cobertura é novo: Lisboa sem cadastro geométrico; usar a mensagem «cadastro não disponível nesta zona» e não deduzir ausência de prédio.
