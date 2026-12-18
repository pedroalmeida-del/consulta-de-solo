# Critérios objetivos para dar a beta como concluída

Meta fixada pelo PA a 18/12/2026: **90 % em todas as perguntas, na prova de desenvolvimento e na cega, e nenhum concelho abaixo de 90 %**; zero números falsos. Objetivo: impedir que a IA seguinte continue indefinidamente a acrescentar funcionalidades. **Só se declara a beta concluída quando todos os critérios abaixo se verificam numa mesma corrida, num commit congelado, e o resultado fica registado em `aplicacao.jsonl` com o relatório.** Depois disso, só correções; o resto vai para «depois da beta» ([ESTADO.md](ESTADO.md)).

## Como se mede
- **Prova de desenvolvimento**: os 131 terrenos de `trabalho/prova/` (1048 respostas), `recolher.mjs` + `comparar.py` (ver [PRIMEIRA-HORA.md](PRIMEIRA-HORA.md)).
- **Prova cega nova**: pelo menos 5 terrenos por concelho (90), escolhidos **depois** de a app estar congelada, com `selecionar2.py`, ≥500 m dos casos de desenvolvimento e dos 167 já publicados (que estão visíveis no repositório). Esperado escrito por um modelo a partir do DR/SNIT e auditado por outro (Opus).
- Os estados «a_rever», «sem_criterio» e «errado» do comparador **são lidos a olho** por um auditor independente e reclassificados antes de contar.

## Critérios (todos obrigatórios)

| # | Critério | Hoje (18/12) | Meta |
|---|---|---|---|
| 1 | **Cobertura**: 7 respostas + reunião em cada um dos 18 concelhos, em terrenos reais | 18/18 concelhos com 7+ terrenos na prova | 18/18 com ≥ 5 terrenos cegos e ≥ 7 de desenvolvimento |
| 2 | **Zero números falsos**: nenhum m², fogos ou lugares errado, nenhuma condicionante omitida como «não há» (cega e desenvolvimento) | cega: 2 falsos (loures-p1, odivelas-p4); dev: 2 «errado» em capacidade, 1 em estacionamento | **0** depois da leitura a olho |
| 3 | Classe do solo | 99 % (dev), 114/131 + 15 parciais (cega) | **≥ 90 %** certo, dev e cega |
| 4 | Planos (PP/PU) e hierarquia | 98 % | **≥ 90 %**, dev e cega |
| 5 | Regras (artigos e parâmetros) | 82 % | **≥ 90 %**, dev e cega |
| 6 | Capacidade | 79 % (dev), 85/131 certo (cega) | **≥ 90 %** certo, dev e cega; 0 falsos; o resto «por confirmar» com o motivo |
| 7 | Estacionamento | 69 % (40 sem critério) | **≥ 90 %** certo, dev e cega; 0 sem critério por falta de tabela |
| 8 | Condicionantes | 68 % (39 a rever) | **≥ 90 %** certo, dev e cega; as «a rever» resolvidas |
| 9 | Loteamentos | 80 % | **≥ 90 %**, dev e cega |
| 10 | **Reunião na câmara** | 68 % (dev), 43/131 certo + 47 parciais (cega) | **≥ 90 %** certo, dev e cega; **«não» quando o esperado é «sim» ≤ 3 %**; um «não» errado é pior do que um «recomendada» a mais |
| 11 | Cada concelho | Lisboa 62 % (pior) | **nenhum concelho abaixo de 90 %** no total das respostas, dev e cega |
| 12 | Falhas de fonte: nunca apresentadas como ausência | PDM-026 em curso | 0 casos na prova; todas as lacunas aparecem uma vez, com motivo e ligação |
| 13 | CI verde em `main`, auditorias independentes feitas às regras críticas, publicação confirmada | — | sim |
| 14 | Lacunas abertas no registo que impeçam uma resposta | 20 (todas dependem do PA) | cada uma aparece na ficha como «documento em falta + a quem pedir» |

Se um critério numérico não for atingível por falta de fonte pública, regista-se a lacuna ([MAOS-DO-PA.md](MAOS-DO-PA.md)), a ficha mostra «por confirmar» e o critério conta como cumprido para aquele caso (não como erro) **só se** a ficha diz o que falta e a quem pedir.

## Regra de paragem
- Atingidos os critérios: congelar o commit, correr a prova cega nova **uma vez**, escrever o relatório, avisar o PA. Não acrescentar funcionalidades.
- Se um critério falhar após 3 ciclos de correção: registar a causa, propor ao PA baixar a meta ou aceitar a lacuna.
- Funcionalidades fora destes critérios (valor residual, comparação de terrenos, subscrição, alertas, etc.) são **depois da beta**.
