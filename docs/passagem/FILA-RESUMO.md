# Fila resumida e ordenada

[fila.json](../orquestracao/fila.json) é o registo formal (critérios de aceitação, estado). Acumulou instruções antigas e várias tarefas já feitas na prática, e **não foi reescrita de uma só vez** (o campo `proximo_passo` da PDM-023 tem ~35 KB de história). Este resumo é a lista de trabalho **atual**, ordenada por ganho para os [critérios da beta](CRITERIOS-BETA.md), com a ligação à tarefa da fila. Quando concluíres um item, atualiza **aqui** e na fila (acrescenta texto no fim, não re-serializar). A primeira entrega útil do próximo orquestrador pode ser limpar a fila com base neste resumo, tarefa a tarefa.

Estado das tarefas da fila a 18/12: concluídas PDM-001 a 006, 009, 011 a 013, 015. Bloqueadas por fontes: PDM-007, 010 (Palmela), 020 (verificação do Claude Code pelo Codex; obsoleta, pode fechar-se). Em curso: 008, 014, 016, 017, 018, 019, 026, 027. Abertas mas **parcialmente feitas**: PDM-022 (documentação integrada na maior parte), PDM-023 (cartografia própria integrada; é aí que vive o histórico), PDM-024 (ficha dinâmica, feita em grande parte nos PR 162-176).

## Ordem de trabalho (A = critério da beta que desbloqueia)

| # | Item | Fila | Critério | Notas |
|---|---|---|---|---|
| 1 | **Reunião na câmara**: regras gerais para PP/PU que prevalece, centro histórico, regra sem índice, REN em rústico, ZOEC-II de Loures, critérios `plano_obrigatorio`, `capacidade_pela_envolvente`, `estacionamento_excecao`, `pdm_estudo`, `reserva_solo`; ligar o JSON `trabalho/reuniao-camara/aml-reuniao-camara-rules.json` | PDM-019, PDM-023 | 10 | Ponto mais fraco da prova cega (43/131). Corrigir **por regra geral**, nunca por terreno. Auditoria obrigatória. |
| 2 | **Zero números falsos**: loures-p1, odivelas-p4 (cega); os 2 «errado» de capacidade e 1 de estacionamento (dev); ler a olho todos os «a_rever» | PDM-019 | 2, 6, 7 | Antes de qualquer funcionalidade. |
| 3 | **Condicionantes** (39 a rever): frases repetidas, sítios arqueológicos a 50 m, faixas de gestão de combustível municipais, ARU de Lisboa (lisboa-01 «0 m²»), ZOEC-II | PDM-017, PDM-026 | 8, 12 | Camadas do património já entram; falta cópia própria. |
| 4 | **Capacidade** (≈27 casos): Barreiro (carta de 1994 «anterior ao diploma»: decidir com auditor), Montijo (verde composto, medidas preventivas do aeroporto, RCM 30/2026), VFX indústria (carta 2009 vs Decl. 106/2024), PP que mandam | PDM-019 | 6 | Setúbal: regressões setubal-01 e setubal-perimetro dos PR 170-173. |
| 5 | **Estacionamento**: Odivelas (Anexo VII já lido no PR 179; confirmar), Lisboa zonas A-D e Anexos XI/XII, Montijo em loteamento (intervalo), Sesimbra e Barreiro por zona, Portaria 75/2024 (Moita, Loures), Amadora «por fogo e/ou 120 m²», moradias e lugares à superfície; os 40 «sem critério» da prova | PDM-014 | 7 | Tabela única já em `data/aml-estacionamento.json`. Conferir outros usos da Amadora contra a Decl. 85/2003. |
| 6 | **Regras**: 21 casos com artigo em falta; regras das UOPG (Barreiro, Almada, Mafra níveis, Setúbal art. 123.º n.º 8); regras das UOPG por integrar em `trabalho/regras-uopg-executaveis/` | PDM-019, PDM-023 | 5 | Mudar `data/aml-pdm-parameter-rules.json` ⇒ atualizar `lpRuleIndex` (ver armadilhas). |
| 7 | **Loteamentos**: reauditar e integrar os 658 registos do DR como «proposta publicada, confirmar»; georreferenciar plantas; alvarás visíveis em Seixal, Setúbal, Odivelas | PDM-018, PDM-028, PDM-025 | 9 | `trabalho/loteamentos-dr/`. |
| 8 | **Vigência e legislação**: auditar `data/legal-sections` contra o texto republicado nos 18 concelhos; medidas preventivas (Almada caducaram a 16/10/2026; Cacém); aviso «PDM em revisão» e página de cobertura 18 × 7 | PDM-027 | 5, 13 | `scripts/vigiar-legislacao.mjs`. |
| 9 | **Interface (pendentes)**: pesquisa/camadas no telemóvel, área e subzona no cabeçalho da página 2, PDF em duas páginas, quatro nomes de estado (auditar), análise por prédio do cadastro, versionar o gerador da grelha LiDAR | PDM-016, PDM-024 | 12, 13 | Depois dos critérios 2 a 8 (decisão do PA a 18/12: a interface já passou à frente uma vez). |
| 10 | **Caminho de licenciamento** (art. 4.º RJUE, DL 108/2026) | PDM-024 | — | Só com auditoria jurídica independente. |
| 11 | **Prova final**: congelar, prova cega nova (≥ 5 por concelho), relatório, avisar o PA | PDM-016 | todos | Não gerar fichas PDF finais (cancelado pelo PA). |

## Depois da beta (não começar antes)
Minuta de PIP e do pedido à câmara; comparação de terrenos; alertas de alteração do PDM; valor residual e estudo económico; entrada por anúncio; código de verificação do PDF; subscrição 10/20 €; área implantável desenhada; perequação; base de conhecimento de processos reais; ortofotografias históricas; envolvente em mais PDM; análise de alvarás (PDM-025).

## Manutenção da fila
- Prioridades só P1/P2; critérios observáveis antes de delegar; nunca fechar sem prova reproduzível.
- Lacunas que só o PA desbloqueia: registo ([MAOS-DO-PA.md](MAOS-DO-PA.md)); o resto fica aqui e na fila.
