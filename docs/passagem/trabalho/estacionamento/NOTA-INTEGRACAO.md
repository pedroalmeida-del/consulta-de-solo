# Tabela de estacionamento dos 18 concelhos · nota de integração (18/12/2026)

Trabalho fora do repositório (o turno é do thread «Corrigir a ficha até passar a prova»). Nada foi enviado a entidades. Autor: Claude Sonnet 5.5; auditoria independente: Opus (amostra de 8 pontos, 3 erros pequenos já corrigidos).

## Ficheiros
- `estacionamento-aml.json` (≈250 KB): 18 concelhos. Para cada um: `regulamento`, `habitacao` (bandas estruturadas), `outros_usos` (comércio, serviços, indústria, turismo, equipamento), `area_por_lugar_m2`, `arredondamento`, `caves_texto`. Barreiro traz ainda `uopg_barreiro` (41 UOPG com CESTH/CESTPU). Para integrar em `data/` (ex.: `data/aml-estacionamento.json`) basta copiar.
- `pressupostos-simulador.json`: área média do fogo por tipologia, relação fogos/ABC, m² por lugar de cave, fórmula-núcleo do motor, valores por confirmar.
- `construir.py` (regenera o JSON a partir de `regras/municipios`, remissões e UOPG), `testar.py` (23 casos de coerência, todos certos).

## Como ler uma banda de habitação
`criterio` diz como escolher a banda: `tipologia`, `ac_fogo` / `area_media_fogo` (m², limites `area_min_m2`/`area_max_m2`) ou `abc_total` (Alcochete e Oeiras: lugares por m² de ABC, campo `por`). `privados` é número, ou `{A,B,C,D}` em Lisboa. `publico.modo`: `incluido_no_total` (não somar; em Palmela, Seixal, Sesimbra o valor de `privados` é o TOTAL), `adicional_pct_do_total`, `adicional_por_fogo`, `adicional_por_100m2`, `adicional_zonal` (Lisboa), `nao_fixado`. `condicao` guarda quando só se aplica em loteamento. `estado`: `validar_auditoria` por defeito, `provisorio` onde há leitura de risco.

## Cobertura
Todos os 18 têm habitação por escalão com artigo. Moita e Loures usam a Portaria 75/2024 (quadro I); Sintra o RUES 2025 (Anexo III); Setúbal e Odivelas por tipologia e por área média do fogo. Outros usos: numéricos nos concelhos com quadro no PDM; Sintra comércio/serviços/restauração/indústria com dois regimes (`privado_m2_por_lugar` e `uso_livre_m2_por_lugar`; se somam, por confirmar). Equipamentos: quase todos «caso a caso» no regulamento (`estado: sem_numero`).

## Confronto com a prova (erros que o motor apontou)
| Caso | Causa | O que a tabela já traz |
|---|---|---|
| Sintra (5 lotes) | A app cita o PDM art. 36.º/39.º; o que vale é o RUES 2025 | `sintra.regulamento`, bandas e usos do Anexo III |
| Barreiro 03/08/09 | A app dá a regra geral; a ficha da UOPG manda | `uopg_barreiro` (CESTH, CESTPU); indústria 1/100 m² (art. 29.º), pelo menos 30 % fora do lote; UHC 1/fogo e 1/30 m² de atividades (23.º); barreiro-09 depende de a UOPG 12 ser industrial |
| Palmela 02 | Falta mostrar a indústria | art. 51.º, n.º 1: 1,5/100 m² Ac (0,5 público incluído); pesados 1/500 m² Ac |
| Palmela 05/09 (ED2/ED3, solo rústico) | O quadro do 51.º só vale em solo urbano | linha `ambito: rustico`, art. 93.º, n.º 5: estudo específico |
| Montijo 01 | App cita 77.º/78.º RMUE; o esperado cita 84.º/85.º | RMUE art. 77.º, n.os 1-2 (edificação); PDM art. 85.º só em loteamento, leitura PROVISÓRIA com intervalo. O 84.º é cedência (K1, K2), não estacionamento |
| Moita 02 | Falta Portaria | comércio/serviços/indústria da Portaria; art. 55.º, n.º 4 exclui o público só na edificação exclusiva (em loteamento aplica-se) |
| Sesimbra | Faltam artigos 103.º/81.º | H3, H4, H9, H6, H3 Q. Conde: 1,5/fogo total (0,5 público incluído); H5 vila: 1,5 (um terço público «sempre que possível»); H6 vila: mais 350 lugares públicos (81.º, n.º 2); H1, H2, H0, U41, U61: o PDM não fixa |
| VFX 02 | Faltava o quadro 8 | habitação 2/2,5/3 por fogo (≤120, 120-300, >300 m²), +20 % público em loteamento; indústria 1/75 m² (>3000 m² de lote: 1,5), pesados 1/500 m² |
| Amadora 06 | Lote em dois concelhos | só por geometria (app); regra: 43.º e 52.º, já com os valores corrigidos |
| Lisboa 01 | Zona A-D por carta | bandas A-D; sem zona, mostrar o intervalo (A 0,7-1,0 … D 1,0-1,5) |

## 2.ª ronda (18/12, auditoria Opus aos 9 concelhos restantes)
- **Amadora: a «correção» que fiz a seguir à auditoria estava errada e foi revertida.** Li a Declaração 85/2003 (DR 2.ª série n.º 52, 03-03-2003, publicada «em aditamento» e que substitui os arts. 43.º-52.º do texto de 1994). Valores em vigor: habitação coletiva 2 lugares/fogo (3 se >150 m² ou T4+); moradia 3 (2 se <150 m²); loteamento +2 lugares exteriores por fogo e/ou 120 m² (52.º, n.º 1); social 2 residentes + 1,5 visitantes; comércio 3,5 (≤500 m²) e 4 por 100 m²; hipermercados 6/100 m² de vendas + 2 pesados/500 m²; serviços 3 e 3,5; indústria 2/200 m² (2/100 m² em lote >3000 m²); salas 3/25 lugares; hotéis 3/5 quartos. Os valores originais da tabela estavam certos. **Porque se enganou a auditoria:** leu o texto de 1994, que está em `data/legal-sections/44-1994-305455.json` e na página «texto integrado» do geoportal da Amadora (mostra o texto antigo com apenas uma nota a remeter para a Declaração). Cuidado: o repositório tem o texto de 1994 como se fosse o regulamento em vigor; o PDM da Amadora deve citar a Declaração 85/2003 para os arts. 43.º-52.º. Os valores em `regras/municipios/amadora.json` e `lpUrbanRates.amadora` estão certos.
- **Bandas «área OU tipologia»** (Almada, Amadora, Mafra, Lisboa): novo campo `combinacao_tipologia_area`: `e` = valem as duas condições, `ou` = basta uma (um T4 de 120 m² cai na banda de 2 lugares). `testar.py` (28 casos) segue esta regra; o motor deve fazer o mesmo.
- Conferidos como certos: Alcochete, Almada, Barreiro (art. 23.º-25.º), Lisboa Anexo X, Mafra, Oeiras, Seixal, VFX (quadro 8). Por conferir: Anexo XI/XII de Lisboa, quadro do art. 111.º de Mafra na versão de 2023, Anexo I das UOPG do Barreiro, alterações a Alcochete e Seixal depois de 2018/2024.
- **Odivelas Anexo VII e acréscimo público do comércio na Portaria 75/2024: continuam por confirmar.** Tentados: DR (página vazia), PDF do regulamento no site da câmara (devolve HTML), pesquisa web (sem texto oficial). Os valores de Odivelas coincidem com `regras/odivelas.json`; para o comércio da Portaria o texto extraído não tem acréscimo (os serviços têm 30 %), por isso fica «não fixado».
- Campo `privados` em Palmela, Seixal e Sesimbra contém o TOTAL (público incluído): ler com `publico.modo`.

## Pendências e riscos (não escondidos)
1. **Montijo, loteamento (alto para o cálculo):** a repartição 0,60/0,40 está certa (quadro do DR 1997), mas os valores-base vêm da Portaria 1182/92, revogada. Três leituras possíveis (`leituras_alternativas`); a app deve mostrar o intervalo.
2. **Odivelas:** Anexo VII não está lido no DR; valores só coerentes com `regras/odivelas.json` (fronteira dos 100 m² ambígua).
3. **Portaria 75/2024, comércio:** o texto extraído não traz acréscimo público; falta conferir o PDF oficial.
4. **Lisboa:** zona A-D depende da folha 7 (já no registo de lacunas); Sesimbra e Montijo tabelas por zona podem faltar subzona CRUS.
5. **Amadora, loteamento:** «1 lugar por fogo e/ou 120 m²» é alternativa por resolver.
6. **Vigência:** Lisboa `por_confirmar`; Sintra falta confirmar alterações ao RUES.
7. Habitação auditada por Opus nos 17 concelhos com texto (Odivelas e Portaria comércio pendentes, ver acima).

## Pressupostos do simulador (ver ficheiro)
Área média do fogo T0 50 · T1 70 · T2 95 · T3 115 · T4 135 · T5 165 · T6 200 m² (derivada das equivalências de Odivelas e da Portaria); fogos = 0,82 × ABC no multifamiliar (0,75-0,88), 1,0 na moradia; cave 30 m² por lugar (25-40), com o valor do regulamento onde existe (Lisboa, Alcochete, Amadora, Odivelas, Seixal, Cascais, Almada); 2 caves no máximo por omissão; caves interditas em zonas inundáveis/ARPSI em vários concelhos. Tudo editável e escrito no PDF como «pressupostos da simulação».

## Para o motor único
Ordem do cálculo: lugares privados pela banda → arredondamento do concelho → público segundo `publico.modo` → lugares possíveis pela cave → fator limitativo (índice, volume, densidade, estacionamento). Uma simulação nunca determina os fogos autorizados.
