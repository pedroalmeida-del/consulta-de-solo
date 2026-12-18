# Parâmetros por lote extraídos de atos do DR (2026-12-18)
Nada escrito no repositório. `dr-parametros-por-lote.json`: 658 registos de 370 atos do DR (de 1122; textos obtidos de novo, os 190 em falta via PDF https://dre.pt/application/conteudo/<id> + pdftotext, e os 217 atos cortados reextraídos com texto até 9000 caracteres; lidos por Sonnet; `saida/out_*.json` são as saídas brutas). Campos: municipio, alvara, lote, tipo_ato, campos{area_lote, area_implantacao, area_construcao, pisos_acima, cave, fogos, uso, lugares_estac, outros}, antes{}, citacao (literal), data_ato, numero_ato, url, vigente, aviso, ponto_possivel.
Cobertura: Cascais 284, Montijo 110, Amadora 104, Moita 46, Setúbal 43, Palmela 13, Mafra 11, Seixal 10, Odivelas 8, Sintra 3, Barreiro 3, VFX 1. 87 registos com fogos, 143 com área de construção; 592 indicam lote.
## Regras para a ficha
- Quase tudo são PROPOSTAS (discussão pública/notificação), `vigente=false`: mostrar «proposta publicada em AAAA, confirmar versão aprovada», nunca como direito.
- `agregado_operacao=true` (lote «todos»/«único»): totais da operação; não mostrar como parâmetros de um lote. `usar_valores_na_ficha_como_lote` já filtra isto.
- Mostrar sempre a `citacao`. Deltas sem valor absoluto ficam em `outros`.
- `ponto_possivel` NÃO validado (centroide OSM; alvarás diferentes partilham coordenadas): não usar para associar ao ponto consultado. Ligar só por concelho + n.º de alvará quando o utilizador o indicar.
## Auditoria (Opus, 40 registos, 27 atos distintos)
34 certos, 5 omissões (3× «+1 fogo/bifamiliar» da Moita 2570/2009 não convertido em fogos=2; estacionamento/cave de Amadora 01/04; um «antes»), 1 impreciso (operação nova tratada como alteração; já coberto pelo agregado). Zero lotes/alvarás trocados, zero propostas tratadas como aprovadas. Limites: amostra só de propostas; textos cortados a 2500 caracteres (atos longos podem ter parâmetros no fim); 190 atos sem texto obtido; gralhas de n.º de alvará na fonte (2570/2009, 312/02, 5/1986) não sinalizadas.
## Palmela
Já feito em `parametros/` (PR 156 integrou). Por fazer lá: alvará 254 (numeração ≠ mapa) e 127 alvarás só em planta de síntese: precisam de desenho/câmara, não há método automático.

## Atualização (18/12, após 2.ª auditoria)
- 2.ª auditoria Opus (35 registos novos, texto completo): 18 certos, 12 só com omissões, 5 com valor errado (fogos de lote com transferência, tipo_ato «aditamento» numa proposta, parcela tomada por lote, uso da cave como uso do lote). Aplicado em código: tipo_ato derivado do sumário (discussão pública/notificação = proposta), `vigente` null nos alvarás originais/aditamentos e false nas propostas, uso «estacionamento» passa a `outros`, parcelas fora de lote (`usar_valores_na_ficha_como_lote`=false), `antes` sempre presente, `alvara_a_confirmar` (gralhas de n.º na fonte), `grupo_duplicado` (mesmo conteúdo em atos diferentes: mostrar uma vez).
- Não reauditado após estas correções. Omissões que ficam: estacionamento/cave e «mais um fogo» sem valor anterior só em `outros`/citação; mostrar sempre `citacao` + ligação ao DR.
- Atos sem parâmetros de lote (Sintra, regulamentos AUGI): ignorados de propósito. Os pontos `ponto_possivel` continuam por validar.
