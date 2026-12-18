# Bloco 3 (2026-12-17): dotações de estacionamento, medidas preventivas em vigor, ARU

## 1. Estacionamento (`estacionamento-dotacoes-rmue.json`)
Obtidos os PDF originais do DR (campo `URL_PDF` da resposta interna do DR) e lido o texto. Dotações explícitas: **Montijo** (habitação 1 lugar/fogo, 2 se ≥T4; comércio 1,5 a 4,5/100 m²; serviços 1/100 m²; indústria 1/150 m²; equipamentos 1 por 5 de lotação), **Loures** (só comércio > 500 m²: 5/100 m²; resto remete para a Portaria 216-B/2008), **Palmela** (≥1 lugar/fogo «sempre que possível»), **Alcochete** (reabilitação: +1 por unidade acrescida). Cascais e Oeiras remetem para o PDM/loteamento. Os restantes concelhos não têm quadro no RMUE do DR: a dotação vem do PDM. Anexos em imagem (ex. Oeiras anexo VII) não foram lidos.
Importante para a ficha: Montijo e Loures são regras do RMUE (regulamento municipal), não do PDM; distinguir a fonte.

## 2. Medidas preventivas (`medidas-preventivas-em-vigor.json`) — substitui `medidas-preventivas-dr.json` (removido; tinha RCM de alta velocidade fora da AML)
Pesquisa dedicada por concelho. Em vigor com certeza: **Loures** (PP Quinta do Correio Mor, prorrogado em 2026-10) e **Alcochete/Montijo/Palmela** (RCM 30/2026, Novo Aeroporto, até 2028-02). Prazo de 2 anos já terminado e sem prorrogação no DR (confirmar, pode haver prorrogação não publicada ou caducidade): **Almada** (suspende o art. 91.º n.º 1 do PDM: limite de 320 m² por lote em urbanizável de baixa densidade, ligado ao falso «regime restritivo» já identificado), **Seixal** (UOPG 60 Quinta Carlos Costa; Vale de Chícharos), **Setúbal** (Poçoilos/Mitrena), **Sintra** (Cacém). As plantas anexas estão no PDF do DR e não foram vetorizadas.

## 3. ARU
- Geometria obtida: **Lisboa** (cidade inteira, Aviso 8391/2015) em `cartografia/aru/lisboa-aru.geojson` (ArcGIS aberto da CML, CC0).
- Oeiras: existe WFS aberto (`oeirasinterativa.oeiras.pt/.../w_aru/wfs`) mas o host recusa a ligação deste ambiente (bloqueio do próprio site). Tentar de novo noutro ambiente.
- Restantes concelhos: sem camada aberta encontrada (dados.gov.pt, ArcGIS Online, OGC DGT). Os PDF de delimitação já descarregados (Cascais ~30, Amadora, Barreiro) têm descrição e planta em imagem, sem vetor.
