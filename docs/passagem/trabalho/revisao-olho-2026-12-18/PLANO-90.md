# O que falta para 90 % em todas as perguntas · plano por ganho (19/12/2026)

Base: revisão a olho da versão publicada (PR 179) nas duas provas, com desempate às cegas (Opus) das divergências de capacidade e regras. O desempate deu razão ao esperado em 116 de 151 divergências, à ficha em 2 (esperados corrigidos) e considerou 29 equivalentes (4 indeterminados). % = certas depois do desempate.

| Pergunta | Desenvolvimento | Cegos | Falta para 90 % nos cegos |
|---|---|---|---|
| Classe | 93 % | 93 % | — |
| Planos | 96 % | 97 % | — |
| Loteamentos | 90 % | 93 % | — |
| Regras | 92 % | 79 % | ~18 terrenos |
| Estacionamento | 92 % | 78 % | ~20 |
| Condicionantes | 93 % | 78 % | ~20 |
| Capacidade | 83 % | 66 % | ~40 |
| Reunião | ver medição v2 | ver medição v2 | — |

## Causas gerais, por ganho (todas regras gerais; nada afinado a terrenos)
1. **Capacidade: «não determinada» onde a regra dá cenário condicional (≈50 cegos).** Aplicar o artigo quando o desempate o confirmou: Lisboa arts. 46.º/60.º/62.º/66.º, Loures 65.º/71.º/74.º, Cascais 77.º/79.º, Sesimbra 41.º/52.º/101.º/109.º, VFX 67.º/74.º, Seixal 42.º n.º 4 («hoje 0»); índice supletivo quando não há dominância (Cascais 65.º/70.º); «a regra não fixa índice» quando o artigo tem índice. Também 0 m² quando a categoria já proíbe o uso (em vez de «confirme a REN»).
2. **Regras e capacidade: plano de pormenor/urbanização que manda (≈20).** Com PP/PU em vigor cujas regras a app tem, mostrar os parâmetros do plano e não os do PDM (Carnaxide, U30 VFX, PNSC em Cascais, PU de Sintra BD1/BD5).
3. **Condicionantes em falta (≈36 cegos).** Servidões militares e aeronáuticas (BA6 Montijo, BA1 Sintra/Amadora, Alverca), ARU de Lisboa (camada existe no espelho), zonas das medidas preventivas do novo aeroporto (RCM 30/2026, por zona), aviso do art. 199.º no solo urbanizável dos PDM antigos, POC-ACE em Cascais.
4. **Estacionamento (≈36).** Não mostrar rácios de habitação onde a habitação nova não é admitida (16); rácios errados por concelho (13: ver causas no CSV).
5. **Regras em falta (≈22).** Artigos por categoria ainda sem regra (Almada 75.º-85.º e UNOP, Barreiro cheias, PNSC Cascais, subcategorias do Seixal ER1-ER3 e núcleos de Mafra).
6. **Falhas de consulta no contentor** (Odivelas e Palmela: PP, PMOT, alvarás; Montijo: valores culturais). Confirmar no navegador normal; se for só o contentor, a prova deve repetir esses casos.
7. **Reunião:** critério v2 implementado (este PR). Pendentes: UOPG pela classificação das 679 unidades (execução prévia → necessária; teto global com regra de prédio → recomendada), cheias com exceção municipal fora de Loures (VFX 102.º, Seixal 16.º), PP/PU com margem de interpretação, operação de impacte relevante e cedências.

## Atenção à prova cega
Os terrenos cegos (lotes 1 e 2) foram lidos para diagnosticar a reunião e a capacidade. Para medir a beta sem viés é preciso um lote cego novo (scripts selecionar*.py), com esperado escrito e auditado antes de ver a ficha.
