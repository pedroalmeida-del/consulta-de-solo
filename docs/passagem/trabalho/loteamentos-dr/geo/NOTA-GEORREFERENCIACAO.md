# Georreferenciação de loteamentos do DR (2026-12-17)
Nada escrito no repositório. Ficheiros em /mnt/project-files/loteamentos/geo/.
- loteamentos-dr-pontos-possiveis.geojson: 294 pontos (Nominatim/OSM, ao nível de rua ou lugar) de 567 alvarás.
- loteamentos-dr-vigencia-timeline.json: por alvará, os atos do DR (data, tipo, n.º, URL) e o último ato.
- geocodificacao-nominatim.json: consulta usada e resposta bruta resumida.

## Resultado (alvarás com ponto / total)
Sintra 86/155, Montijo 50/74, Cascais 46/65, Loures 25/25, Sesimbra 24/32, Setúbal 16/36, Mafra 11/27, Odivelas 11/17, Palmela 10/22, Lisboa 4/9, Oeiras 3/18, Moita 3/14, Seixal 3/4, Amadora 1/54, VFX 1/7, Barreiro 0/8.
Amadora e Barreiro falham porque o DR quase não dá local.

## Nível de confiança
TODOS são «possível correspondência»: é o centro de uma rua ou lugar, não o lote. Erro NÃO medido (de ~100 m a vários km; não há verdade-terreno). Zero «associação confirmada». Não usar para dizer «o ponto está num loteamento»; só «existe alvará na rua/lugar: pedir planta de síntese». Possível homónimo de rua noutra freguesia do concelho.

## Limites e método
- Os avisos do DR são texto sem planta nem coordenadas (só 1 de 932 textos menciona «coordenadas»), por isso a via «georreferenciar a planta» não é possível a partir do DR.
- Vigência: só há cronologia dos atos publicados; caducidade/vigência continua por confirmar.
- Overpass (OSM) e outras vias de correção (cadastro DGT, moradas) não foram testadas; Overpass não respondeu.

## Proposta de linha para o registo de lacunas
Plantas de síntese/limites dos loteamentos de Sintra, Montijo, Cascais, Amadora e restantes (14 concelhos): DR só dá texto; Nominatim só dá rua. Tentado: DR (texto), geocodificação OSM. O que preciso que faças: autorizar pedido às câmaras (ou indicar portais SIG/ZIP) das plantas de síntese. Impacto alto, dificuldade 70 %.

## Verificações adicionais (pedido do coordenador)
1. Documentos loteamento__* já descarregados: 65 ficheiros (62 regulamentos de reconversão de AUGI de Vila Franca de Xira, 2 de Amadora, 1 de Cascais). São regulamentos, não plantas de síntese de alvarás; nenhum traz coordenadas de lotes. Sem ganho.
2. Editais de discussão pública: os avisos do DR e as pesquisas web indicam que a planta de síntese «fica patente» nos serviços municipais, não online (ex.: Setúbal 2012, Montijo 2006, Sintra 2016). O site do Montijo não é acessível a partir daqui. Sem plantas acessíveis.
3. Cruzamento OSM/cadastro: Overpass indisponível (mirrors 500/504); o OGC API da DGT responde mas o cadastro não identifica lotes de alvarás. Em alternativa, comparei o texto do local (lugar/freguesia/urbanização) com o nome devolvido pelo OSM e juntei o campo `coerencia` aos pontos:
   - A (133): rua e lugar/freguesia coincidem com o resultado OSM. Mais plausível, ainda não confirmado.
   - B (50): lugar/freguesia não coincide; possível homónimo, tratar com cautela.
   - C (111): só havia a rua, sem verificação cruzada.
Continua a não haver «associação confirmada».
