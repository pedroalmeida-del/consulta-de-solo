# Prova cega · lote 2 · 131 terrenos novos + cruzamento com pdms.pt · 18/12/2026

Fora do repositório; nada enviado a entidades; nada pago; UrbanCheck **não** usado. A app **não** foi afinada a estes casos (site publicado, main a684d1e/18-12). Juntos aos 36 do lote 1, são **167 terrenos cegos** (nunca usados no desenvolvimento).

## Como foi feito
1. 131 terrenos (7 a 8 por concelho; tipos rodados: consolidado, urbanizável, rústico, aglomerado/disperso, atividades económicas, dentro de PP/PU, com REN/RAN/cheia). Polígono CRUS nunca usado e centro a ≥500 m dos 131 de desenvolvimento, dos 36 do lote 1 e entre si (`scripts/selecionar2.py`).
2. Esperado por 8 agentes Sonnet só a partir de fontes primárias (BRIEF-ESPERADO.md), **auditado por Opus diferente** (BRIEF-AUDITORIA.md): 18 concelhos, todos os lotes com bloco `auditoria`. Quase todos «corrigidos» (a auditoria mudou muito: REN por planta, PP fora do lote, RCM 30/2026, vigência do PP, rácios).
3. Ficha publicada recolhida com o motor (`motor/`, `corrida-2026-12-18/`; 131/131 sem erro).
4. pdms.pt (API grátis, 1 pedido/1,5 s) nos 167 pontos: `concorrentes/pdms/` (bruto) e `concorrentes/pdms-capturas/` (formato do motor).
5. Comparador automático (`corrida-2026-12-18/relatorio/`) + **revisão a olho** por 7 agentes Sonnet (`revisao/g0..g6.csv`, critério em BRIEF-REVISAO.md). Os números abaixo são a revisão a olho; o comparador automático dá 661/1048 = 63 % (classe 92 %, planos 100 %, loteamentos 90 %, condicionantes 58 %, capacidade 56 %, regras 40 %, estacionamento 37 %, reunião 31 %), mas é triagem por texto e subestima.

## Resultado por pergunta (revisão a olho; «parcial» = certo na essência mas falta uma parte)
| Pergunta | Lote 2 (131): certo · parcial · errado | Lote 1 (36): certo · parcial · errado | pdms.pt lote 2 (certo · parcial · errado · sem resposta) |
|---|---|---|---|
| Classe do solo | 114 · 15 · 2 | 35 · 1 · 0 | 55 · 55 · 0 · 21 |
| Condicionantes | 111 · 20 · 0 | 30 · 6 · 0 | 45 · 55 · 27 · 4 |
| Capacidade | 85 · 44 · **2 número falso** | 16 · 19 · 1 | não responde |
| Estacionamento (sem critério: 17 / 8) | 83 · 31 · 0 | 21 · 3 · 4 | não responde |
| Reunião na câmara | 43 · 47 · **41** | 12 · 15 · 9 | não responde |
| Planos / loteamentos / regras | automático: planos 131/131, loteamentos 118/131, artigos 52/131 | — | planos e loteamentos: não responde; artigos: não dá |

(pdms.pt lote 1: classe 18·15·1·2; condicionantes 8·18·10·0.)

## Leitura
- **Classe, planos, condicionantes: sólidos** e sem inversão grave. Em classe o pdms.pt dá a classe genérica (55 «parciais» = sem subcategoria/UOPG/plano) e em 21 de 131 não devolve zona. Em condicionantes o pdms.pt falha camadas (REN, RAN, aeronáutica, militar, incêndio vêm muitas vezes «FALHA»); os revisores não encontraram nenhuma condicionante relevante que o pdms.pt tivesse e a app não, **exceto** o POC e a servidão militar em sesimbra-p1 e a servidão militar do Montijo (Barreiro p3/p4 só ele mostra nesses dois). O pdms.pt tem a vantagem de dizer «FALHA» em vez de «não incide» (a app também tem três estados).
- **Capacidade: sem números falsos relevantes** (2 em 131: loures-p1 dá 420 m² num lote 100 % em ZOEC-II/ARPSI onde o esperado é «nao»; odivelas-p4 dá 330 m² «se lotear» com REN 100 %). 44 «parciais» são sobretudo a ficha calar-se onde o esperado dá número condicional ou proíbe (moita-p2/p4, mafra-p6, sesimbra-p6, setubal-p7, amadora-p4…). Outros: setubal-p6 simula 2 caves e 48 fogos em zona inundável (esperado: caves proibidas); oeiras-n2 (lote 1) mostra parâmetros do PU de Cacilhas para atividades económicas.
- **Reunião na câmara é o ponto fraco**: 41 «errado» (ficha «Não é preciso» onde o esperado é «sim» ou «recomendada») + 47 «parcial» em 131; só 43 certos. Padrão: PU/PP em vigor (Oeiras p4/p6/p7, Lisboa p2/p7), REN/RAN a 100 % (moita-p1, setubal-p1), centro histórico/regra morfológica sem índice (Mafra, Cascais), servidão militar a 83 % (vfx-p3), Parque Natural (sintra-p6). É o mesmo padrão do lote 1, logo **não é ruído**: regra geral a corrigir, não caso a caso.
- **Estacionamento**: 83 certos, 31 parciais, 0 errados; as falhas são terrenos sob PU/PP onde a ficha usa o PDM (lisboa-p2/p7, oeiras-p6/p7, cascais-p7, seixal-p5) e usos indústria sem rácio numérico (sintra-p4, vfx-p3, mafra-p6).
- **Vigência/fontes**: alcochete-p5 sem classe («CRUS falhou», a ficha diz «Por confirmar», correto mas incompleto); RCM 30/2026 (zona 6A, parecer ANAC) não afirmada em alcochete-p2/p3/p7 (o anexo II dá coordenadas PT-TM06: o auditor reproduziu a zona por cálculo, serve para a app); Odivelas: Aviso 7497/2025/2 e 3273/2026/2 (PGRI) posteriores ao 19978/2024/2.
- **Loures estacionamento (dúvida do lote 1) resolvida pelo auditor**: o RMEU (Aviso 9890/2025/2, art. 83.º n.º 4) suspende o Anexo IV do PDM; a app (RMEU 2025) estava certa e as respostas esperadas de loures-n1/n2 do lote 1 (Anexo IV) estão desatualizadas: os 4 «errados» de estacionamento do lote 1 que vêm daí não contam contra a app.

## Cautelas (não afirmar mais do que isto)
- Revisão por agentes Sonnet com critérios ligeiramente diferentes entre grupos (g1 mais severo em «parcial»); contagens de «parcial» não são comparáveis ao milímetro. Esperados auditados mas com dúvidas abertas (REN do Barreiro/Montijo/Sesimbra por carta antiga, Edital 35/2025 de Sesimbra, quadros de PP em imagem, zonas de estacionamento de Lisboa por distância ao metro).
- **Superioridade sobre o pdms.pt**: nas 3 perguntas que ambos respondem (classe, condicionantes) a app deu mais certos e menos «sem resposta» neste lote, e responde mais 5 perguntas; só se pode dizer isto para o pdms.pt grátis e nestes 167 pontos. Sobre UrbanCheck, Prumos e outros **não há dados novos** (só os 15 da prova comparativa de 17/12; UrbanCheck não corrido aqui).
- Não são números para marketing: o esperado foi escrito por agentes.

## Para o desenvolvimento (regras gerais, não por caso)
1. Reunião: PU/PP que prevalece → «sim»; REN/RAN em todo o lote → «sim»; sem índice/regra morfológica → «recomendada/sim»; servidão militar/Parque Natural/ARPSI relevante → pelo menos «recomendada».
2. Suprimir o cenário (ou dar 0) em ZOEC-II/ARPSI e REN a 100 % em solo urbano; não simular caves em zona inundável (Setúbal art. 15.º-C n.º 4).
3. Estacionamento: usar o rácio do PU/PP quando o plano o fixa; rácio numérico para indústria onde o regulamento o tem (Odivelas Anexo VII corrigido).
4. RCM 30/2026: zona por cálculo em PT-TM06 (anexo II) → parecer ANAC.
5. Capacidade condicional: dar o cenário quando o esperado é «só em loteamento» com índice (moita-p2, setubal-p2/p7, sesimbra-p6).
