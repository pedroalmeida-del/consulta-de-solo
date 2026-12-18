# Hierarquia regulamentar e três estados · especificação

Base: /tmp/base/index.html. Linhas aproximadas.

## A. Situação atual

| Coexistência | Hoje | Ordem |
|---|---|---|
| MP/suspensão + qualquer instrumento | `lpReportKind` 5395 classifica como «restriction». `planning` exclui-as (4691). Estado «Potencial condicionado» (6469), igual ao PP. `lpCapacityReason` só as trata na linha genérica 6425. `lpRuleTheoryGate` 7021 não bloqueia e mostra o **cenário do índice do PDM** (PDF 9045, painel 9123). | Não |
| Alvará/lote + PDM | Quadro do lote (9027) e cenários suprimidos (9034–9038). Motivo prioritário (6414). A secção de regras do PDF (8894) mantém os índices do PDM. | Parcial |
| PP ou PU + PDM | «instrument»: cenário suprimido (7021, 7149). Os índices do PDM ficam na secção de regras. `lpRegimeSensitive` 4295 não distingue PP, PU e UE. O texto 7016, «substitui esta regra», é impreciso. | Parcial |
| PP + PU | Sem ordem nem divergência | Não |
| Alvará + PP | O lote prevalece. O PP não é mencionado. | Parcial |
| Alvará de Palmela sem parâmetros | `lpEmptyLotValues` 2119 mostra «parâmetros a zero… confirmar» (9024). Não existe a regra do art. 160.º. | Não |

## B. Regra

A ordem MP → alvará em vigor → PP → PU → PDM é defensável como triagem, com quatro ressalvas:

1. O instrumento que manda só manda nas matérias que regula. O PDM aplica-se ao resto.
2. As servidões (REN, RAN, SRUP) acumulam sempre e ficam fora da cadeia.
3. A MP só abrange as operações e o perímetro do ato e, em regra, respeita os títulos válidos anteriores.
4. A vigência tem de estar confirmada.

| Entrada | Manda · mostrar/suprimir | Divergência / pedir | Base |
|---|---|---|---|
| MP ou suspensão incidente | MP. Suprime os cenários. Estado: «Regime restritivo — admissibilidade por confirmar». | «Medidas preventivas prevalecem sobre {X} durante a vigência.» Pedir: ato, perímetro, prazo, prorrogação. | RJIGT, arts. 126.º, 134.º–144.º e 145.º |
| Alvará com lote confirmado e quadro | Alvará. Quadro do lote, sem índice do PDM. | «O alvará fixa os parâmetros; o {PP/PDM} indica {v}.» Pedir: alvará, aditamentos, planta. | RJUE, arts. 77.º, 27.º e 48.º, 71.º |
| Alvará sem quadro ou lote por confirmar | Alvará (por confirmar). Sem índice do PDM. | Pedir o quadro em vigor. | idem |
| Palmela: alvará sem parâmetros | PDM de 2026, com uma linha | «Alvará sem parâmetros: aplica-se o PDM de 2026.» | Art. 160.º, n.º 2, al. c) (não verificado) |
| PP | PP. Sem índice do PDM. | «O PP prevalece sobre o {PU/PDM} nas matérias que regula.» Pedir: regulamento, planta, confirmação de que não foi revogado pelo PDM revisto. | RJIGT (artigo a confirmar) |
| PU sem PP | PU. Sem índice do PDM. | «O PU prevalece sobre o PDM nas matérias que regula.» | idem |
| Plano em elaboração ou revogado | Nunca manda | «Em elaboração: não vincula; pode haver suspensão de procedimentos.» | RJIGT, art. 145.º |
| Só PDM | PDM, como hoje. Nos concelhos de consulta manual (5947) mantém a ressalva 7022. | — | — |

Textos: «Manda: {X}.», «Vigência por confirmar.», «A app não tem os parâmetros deste instrumento: peça {documento}.»

## C. Implementação

Função pura `lpHierarchy(ctx)` junto de `lpReportDecision`. Devolve `{top, label, suppressPdm, divergence, ask}`.

Dados disponíveis:
- `h.d.id`, `label`, `scope`, `group`, `h.limited`.
- Propriedades `sitproc`, `numalvara`, `area_lote`, `a_brt_cons`.
- `ctx.exactLot`, `pointLot`, `lotOrigin.matched`.
- `lpLotDocument`, `lpEmptyLotValues`, `lpReportIsPermit`, `lpLegalVersion`.
- Expressões regulares: MP `/medidas preventivas|suspens/`, PP `/pormenor|\bpp\b/`, PU `/\bpu\b|planos? de urbaniza/`.

Pontos de ligação:
- Estado e motivo em 6469.
- Primeira linha de `lpCapacityReason`.
- `lpRuleTheoryGate` 7021: `if(suppressPdm) return null`.
- PDF 9027–9045 e 8894: prefixo «Não aplicável enquanto vigorar {X}».
- `lpReportNextAction` usa `ask`.
- Corrigir o texto 7016.

Testes:

| Entrada | Esperado |
|---|---|
| 1. `snSusp` (Sintra) | top=MP, sem cenário, restritivo |
| 2. Montijo `mnal` + alvará | top=MP, com divergência |
| 3. Palmela, alvará 220, lote 41 | top=alvará, quadro do lote, sem índice |
| 4. Lote de Palmela com `area_lote`=0 | top=PDM com a linha do art. 160.º |
| 5. `lotOrigin.matched`=false | top=alvará (por confirmar), sem índice |
| 6. `pcanue` | top=PP |
| 7. Lisboa `lpu` + `lpp` | top=PP, divergência com o PU |
| 8. Só `snppPrep` | top=PDM, linha «em elaboração» |

## D. Três estados

| Grupo | Ponto (4251) / perímetro e PDF (8920, 9149) | Problema e correção |
|---|---|---|
| REN e RAN | «sem vetor oficial» (`lpRenGap`/`lpRanGap`) | Correto |
| Falha, tempo excedido, autenticação, parcial | `lpSourceGaps` 5506. A cópia própria fora da área volta ao oficial (3396, 3522). | Correto |
| Cheias APA (flood*) | «sem resultados» / «Sem incidências» | Fora das ARPSI não há cartografia: deve dizer «sem dados oficiais» |
| AUGI da DGT | idem | Cobertura parcial (5399): deve dizer «sem dados oficiais completos» |
| Património (WMS); rede viária, ferroviária e elétrica (visualOnly 3194–3196); Palmela `pzep`, `paugi`, `pigt`; Loures manualOnly (`loPat`, `loRAN`, `loCheias25`, `loFire`, `loSobro`) | Não consultados, silêncio | Aparece «Nenhuma condicionante» sem cobertura. Acrescentar a linha «Sem consulta automática: …». |

Resumos 4186, 8920 e 9149: passar a «Sem incidência nas camadas com cobertura.» e juntar «Sem dados oficiais: …» a partir de uma tabela `lpNoCoverage[concelho]`.

## E. Riscos e o que ficou por verificar

- Não verifiquei o texto do art. 160.º de Palmela nem a numeração do RJIGT sobre a relação entre planos e sobre as MP. É preciso um auditor jurídico.
- A distinção entre PP e PU depende do rótulo.
- A app não tem a vigência dos PP e PU.
- Mexer na secção 8894 exige testar o PDF.
