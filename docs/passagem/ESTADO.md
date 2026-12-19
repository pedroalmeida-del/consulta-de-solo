# Estado do projeto (ponto de retoma)

> **Última atualização: 19/12/2026 ~03:50 UTC · `main` em `6c0a3ad` (PR 184) + PR do PDF compacto e do topo do mapa (este ponto de retoma); meta do PA: 90 % em todos.**
> **Regra: cada PR que muda o estado do projeto atualiza este ficheiro** (linha acima, resultados das provas e a lista «O que falta») **e acrescenta um evento a `aplicacao.jsonl`**. Se a data acima for anterior ao último PR de `git log`, o ponto de retoma está desatualizado: corrige-o antes de avançar.

**PDF compacto e topo do mapa (19/12, PR deste ponto):** pedidos do PA da madrugada de 19/12. O PDF passa por `lpReportCompact` (só no PDF): logótipo, linha única de localização, envolvente e relevo no quadro do topo, condicionantes numa linha, sem frases genéricas; 8 de 11 terrenos da especificação ficam em 2 páginas (Loures-01, Seixal Fernão Ferro, Setúbal-pa e Sintra-07 ainda em 3). No mapa: envolvente e relevo em linhas curtas no enquadramento, sem lista de artigos, subzona municipal com ligação ao artigo (`data/subzonas/artigos.json`), camadas do terreno antes da resposta, incidências sem entidades repetidas. **Falta do PDF:** C8, C3 (Porquê?), F1, F9, F11 (incêndio numa linha por família), F12, A10 no PDF.

**Números falsos de Setúbal (19/12, PR 184):** a impermeabilização máxima deixou de contar como implantação no motor. Nos espaços centrais e habitacionais consolidados de Setúbal a faixa marginal fica sem teto e só o interior da parcela tem número (índice do art. 120.º, n.º 4, ou 123.º, n.º 9), com o selo «Depende de uma condição». setubal-p2 e p6 já não mostram número falso. Ordem seguinte (PA, 19/12 02:10): capacidade condicional com as 679 UOPG e os PP/PU (ramo `claude/capacidade-condicional`); reunião, condicionantes e estacionamento; nova prova cega com terrenos novos.

**Textos da app (19/12, PR 183):** aplicada a primeira parte da especificação de textos de 19/12 (pasta do projeto ecra/textos-2026-12-19/ESPECIFICACAO.md), a pedido do PA («mete já no site»): selo e frase iguais no mapa, Ficha PDF e PDF («Não admite habitação nova», «Alvará de loteamento a confirmar», «Possível alvará de loteamento», «Zona inundável (20/100 anos)», «Solo rústico · …», «Depende da Câmara (núcleo ou consolidada)»); estacionamento de habitação não aparece quando a habitação nova não é admitida; «Sem teto pela regra» no lugar de «Capacidade máxima não determinada» (comparadores da prova atualizados); rodapé único; quadro de caves trocado por avisos; textos curtos da reunião, das condicionantes e do simulador; próximo passo sem «Verificar» (aeronáutica, incêndio de classe baixa), com alvará e reunião necessária à frente no PDF; o mapa só o troca por proibição de uso ou alvará (mantém passos mais concretos, como alterações da REN). Auditoria Opus: 4 correções obrigatórias feitas (pareceres «só», próximo passo, motivo de Almada, alvará por confirmar). **Falta (segunda publicação):** PDF em 2 páginas (C11: verificações pendentes, fontes complementares, tabela por condicionante, parágrafo de parâmetros), linha-espelho C8, detalhe C3, F12 «Não consultado», F17 união «0 m²», cheias agrupadas no PDF (A10), aviso das caves de Setúbal no simulador (F9), conflito UOPG 12 no selo (F1), uma linha de incêndio por família no PDF (F11), «art.» antes dos números, artigos citados no aviso de cheias. **Capacidade condicional** guardada no ramo `claude/capacidade-condicional` (carta anterior ao PDM, servidão militar e zonas de parecer da ANAC passam a mostrar cenário com ressalva); continuar a partir daí.

**Ponto de retoma imediato** (19/12 ~01:30 UTC): o thread «Rever a reunião na câmara e medir a prova» (Opus 5.5) implementou o **critério v2 da reunião** pedido pelo PA (consultor imobiliário; 4 estados Necessária / Recomendada / Por confirmar / Sem necessidade identificada; condicionantes, pareceres e documentos nunca sobem o nível; motivo e perguntas à Câmara; «recomendação técnica»), com especificação e 297 respostas esperadas auditadas por Opus ([trabalho/reuniao-camara-v2/](trabalho/reuniao-camara-v2/)). Fez também a **revisão a olho** das duas provas na versão publicada e um **desempate às cegas** (Opus) de todas as divergências de capacidade, regras e reunião ([trabalho/revisao-olho-2026-12-18/](trabalho/revisao-olho-2026-12-18/), [trabalho/desempate-2026-12-19/](trabalho/desempate-2026-12-19/)). Plano por ganho para os 90 %: [PLANO-90.md](trabalho/revisao-olho-2026-12-18/PLANO-90.md). Os terrenos cegos foram lidos neste diagnóstico: a próxima medição limpa precisa de um lote cego novo.

Fonte de verdade operacional: [fila.json](../orquestracao/fila.json) e [aplicacao.jsonl](../orquestracao/aplicacao.jsonl). Este ficheiro é o resumo para quem chega de fora. Se divergir da fila, a fila manda; confirma com `git log`.

## Onde estamos

- **Código em `main`**: PR até **#177** (commit `d1daa24`, publicado no GitHub Pages). Os PR relevantes de 17-18/12: 153 (hierarquia dos instrumentos e 165 PP/PU), 155-158 (ficha final, proibições, `areaMax`), 159-161 (motor único `lpMotor`, regras auditadas), 162-166 (novo ecrã de duas páginas, ficha PDF com simulador, escolha Ponto/Prédio/Desenhar), 167-173 (envolvente pelo LiDAR, caves, Seixal UOPG 62/66), 174-175 (interface revista, REN vetorial de Loures), 176 (simulador com T0 e estacionamento por tipologia, «Mais fogos»), 177 (reunião por regras gerais, taxas, cedências de Setúbal, envolvente VFX e Mafra).
- **Em curso à data**: um thread de desenvolvimento em Opus 5.5 tinha o turno de escrita. Confirma `node scripts/pdm-turn.mjs status` antes de qualquer edição.
- **Motor único** (`lpMotor` no `index.html`, bloco `LP_MOTOR_START/END`; testes `node scripts/test-motor.mjs`): teto, provável, zonas, banda, lugares, programa. As páginas da app lêem uma ficha gerada em silêncio (`lpBuildReport`); a ficha **não pede nada ao utilizador**: calcula tudo com valores «assumido» e perguntas opcionais.
- **Dados**: regras em `data/aml-pdm-parameter-rules.json` (cenário, proibição, envolvente por regra), `data/aml-estacionamento.json` e `aml-simulador-pressupostos.json` (tabela única dos 18 concelhos), `data/aml-taxas.json`, `data/aml-planos-parametros.json` e limites de 165 PP/PU, `data/cartografia/` (cópia própria de 53 camadas ArcGIS, SRUP, ICNF, LiDAR 50 m de alturas e declive), `data/legislacao/` (vigência dos 256 artigos e vigilância diária do DR), `data/palmela-lotes-parametros.json` (4568 lotes), textos legais em `data/legal-sections/`.
- **Gap register**: [20 bloqueios ativos](../registo-lacunas.csv) (REN vetorial de Alcochete, Amadora, Barreiro, Montijo e Sesimbra; plantas e subzonas de Sesimbra e Amadora; alvarás de Palmela e Seixal; loteamentos sem inventário em 14 concelhos; LiDAR da DGT; taxas de Lisboa e Oeiras) e [histórico](../registo-lacunas-historico.csv).

## Medição a olho com desempate (18-19/12, versão publicada PR 179)

% certas depois do desempate às cegas (o desempate deu razão ao esperado em 116 de 151 divergências de capacidade e regras e em 115 de 122 da reunião; 8 esperados corrigidos com o campo `revisao_desempate`):

| Pergunta | Desenvolvimento (113) | Cegos (167) |
|---|---|---|
| Classe | 93 % | 93 % |
| Planos | 96 % | 97 % |
| Loteamentos | 90 % | 93 % |
| Regras | 92 % | 79 % |
| Estacionamento | 92 % | 78 % |
| Condicionantes | 93 % | 78 % |
| Capacidade | 83 % | 66 % |
| Reunião v2 (antes → depois deste PR) | 36 % → 59 % | lote 1 31 % → 67 %; lote 2 39 % → 56 % (medição da penúltima versão; a final corre a seguir) |

## Resultados das provas

### Prova de desenvolvimento: 131 terrenos reais públicos (1048 respostas)

Corrida a 18/12 (PR 174): **844 de 1048 certas (≈80 %)**. Por pergunta (corrida do PR 167, 842/1048): capacidade 104/131 (79 %), classe 130 (99 %), condicionantes 89 (68 %), estacionamento 90 (69 %), loteamentos 105 (80 %), planos 128 (98 %), regras 107 (82 %), reunião 89 (68 %). Os «sem critério» (40 em estacionamento, 19 em loteamentos) e os «a rever» (condicionantes 39, reunião 35, capacidade 13) precisam de leitura humana. Relatórios por corrida em [trabalho/prova/motor/](trabalho/prova/motor/). Linha de base inicial (17/12): 696/1048. Meta atual do PA: 90 % em todas as perguntas e concelhos ([CRITERIOS-BETA.md](CRITERIOS-BETA.md)).

Atenção: o comparador é heurístico (texto). Confirma a olho os «errado» e «a_rever». As respostas esperadas foram escritas por modelos a partir do DR/SNIT e auditadas por Opus; algumas foram revistas com justificação no próprio ficheiro (`reuniao_camara_revisao`, `capacidade.partes`).

### Prova cega (167 terrenos, lote 1 de 36 + lote 2 de 131)

**Não afinar a app a estes terrenos.** Servem para medir versões futuras. O repositório é público: os esperados estão incluídos em [trabalho/prova/independente/](trabalho/prova/independente/) e [independente-lote2/](trabalho/prova/independente-lote2/), por isso quem os usar para afinar já não terá uma prova cega; gera um lote novo (scripts `selecionar*.py`) quando precisares de uma prova limpa.

- Lote 1 (site a684d1e): comparador 176/288 (61 %); classe 36/36, planos 36/36, capacidade ~30/36 sem números falsos, estacionamento ~26/28, reunião ~19/36. Depois do PR 177, reunião 16 certas em 36 (era 12).
- Lote 2 (131 novos): classe 114 certas (+15 parciais), condicionantes 111, capacidade 85 certas / 44 parciais / **2 números falsos** (loures-p1, odivelas-p4), estacionamento 83 certas / 31 sem errados, **reunião 43 certas / 47 parciais / 41 erradas (ponto mais fraco)**.
- pdms.pt (concorrente gratuito) nos 167: classe 55 certo/55 parcial/21 sem zona; condicionantes 45/55/27 errado; não responde às outras cinco perguntas. UrbanCheck: ver [concorrencia](trabalho/concorrencia/). Não afirmar superioridade sem terrenos comparáveis.

## O que falta para a beta (ordem aproximada; a lista completa e atualizada está no fim do campo `proximo_passo` da PDM-023 em `fila.json`)

1. **Reunião na câmara** (critério v2 integrado): faltam a classificação das 679 UOPG (execução prévia → necessária; teto global com regra de prédio → recomendada), cheias com exceção municipal fora de Loures (VFX 102.º, Seixal 16.º), PP/PU com margem de interpretação, operação de impacte relevante e cedências; ver [PLANO-90.md](trabalho/revisao-olho-2026-12-18/PLANO-90.md).
2. **Capacidade** (≈27 casos): carta do Barreiro de 1994 «anterior ao diploma» esconde o cenário (decidir com auditor), Montijo (verde com designação composta, medidas preventivas do aeroporto, RCM 30/2026), VFX indústria (carta de 2009 anterior à Declaração 106/2024), planos de pormenor que mandam, 2 números falsos da prova cega.
3. **Condicionantes** (39 a rever): interpretação das camadas, frases repetidas, sítios arqueológicos a 50 m, faixas de gestão de combustível municipais, ARU de Lisboa.
4. **Estacionamento**: Odivelas Anexo VII (T4 sem banda), Lisboa zonas A-D (folha 7) e Anexos XI/XII, Montijo em loteamento (Portaria 1182/92 revogada: intervalo), Sesimbra e Barreiro por zona, Portaria 75/2024 (comércio sem público), alternativa «por fogo e/ou 120 m²» da Amadora, moradias e lugares à superfície no simulador. Confirmar os outros usos da Amadora contra a Declaração 85/2003.
5. **Regras** (21 casos com artigo em falta) e **regras das UOPG**: 17 regras executáveis e 679 unidades classificadas ([trabalho/regras-uopg-executaveis/](trabalho/regras-uopg-executaveis/)); Seixal 62 e 66 já integradas, faltam Barreiro (teto de fogos das unidades), Almada (subzonas), Mafra (níveis nas áreas consolidadas), quadro do art. 123.º n.º 8 de Setúbal (imagem), 19 unidades com base desconhecida.
6. **Loteamentos**: 658 registos com parâmetros do Diário da República ([trabalho/loteamentos-dr/](trabalho/loteamentos-dr/)) por reauditar e mostrar sempre como «proposta publicada, confirmar» com ligação ao DR; georreferenciação das plantas (PDM-028); alvarás visíveis em Seixal, Setúbal, Odivelas (PDM-018, PDM-025).
7. **Interface** (pendentes): pesquisa e camadas no telemóvel, área e subzona no cabeçalho da página 2, PDF em duas páginas, quatro nomes de estado novos (exigem auditoria), análise do ponto pelo prédio do cadastro, versionar o gerador da grelha LiDAR de 50 m (cota satura a 510 m).
8. **Legislação e vigência**: verificar nos 18 concelhos se algum `data/legal-sections/*.json` tem o texto original em vez do republicado (caso da Amadora 1994 vs Declaração 85/2003), medidas preventivas (PDM-027), aviso «PDM em revisão ou alteração» e página de cobertura 18 × 7.
9. **Caminho de licenciamento** pelo art. 4.º do RJUE na redação do DL 108/2026 (em vigor desde 1/10/2026, DL 155-B/2026), só depois de auditoria jurídica independente.
10. **Prova final**: repetir os 131 casos (e uma prova cega nova), confirmar tudo a olho nos «a rever» e declarar a beta. (O PA cancelou, a 18/12, as 10-15 fichas PDF finais; só voltar a gerá-las se ele pedir outra vez.)

**Depois da beta** (já acordado com o PA): minuta de PIP e pedido à câmara, comparação de terrenos lado a lado, alertas de alteração do PDM, calculadora do valor residual, estudo económico, entrada por anúncio, código de verificação do PDF, subscrição 10/20 € (PA decide), área implantável desenhada no mapa, perequação, base de conhecimento de processos reais, ortofotografias históricas da DGT.

## Perguntas em aberto que dependem do PA (não perguntar no chat; registar no Excel de lacunas se forem bloqueios)

- Autorização para pedir documentos a câmaras/CCDR: **ainda não dada**.
- Zip de estacionamento de Lisboa (folha 7), bloqueado por Cloudflare no contentor: só o PA o descarrega num navegador normal.
- LiDAR da DGT (modelo digital do terreno) precisa de conta do PA.
- O terreno de Oeiras com mínimos de fogos e a regra G13-G18: caso de cliente, não está neste repositório.
