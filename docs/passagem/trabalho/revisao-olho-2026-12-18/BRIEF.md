# Revisão a olho das provas (versão publicada, PR 179) · critério único

O comparador automático lê texto e erra nos dois sentidos. Tu julgas, terreno a terreno, como um técnico de urbanismo que recebe a ficha. Só lês ficheiros; não abres a app, não corres a prova e não alteras nada além do teu CSV de saída.

## Fontes (por conjunto)
| conjunto | esperado auditado | ficha da app |
|---|---|---|
| dev (131) | `/mnt/project-files/prova/terrenos/esperado/<concelho>.json` (lista `lotes`) | `/mnt/project-files/prova/motor/corrida-2026-12-18-pr179/capturas/<id>.json` |
| lote1 (36) | `/mnt/project-files/prova/independente/esperado/<concelho>.json` | `/mnt/project-files/prova/independente/corrida-2026-12-18-pr179/capturas/<id>.json` |
| lote2 (131) | `/mnt/project-files/prova/independente/lote2/esperado/<concelho>.json` | `/mnt/project-files/prova/independente/lote2/corrida-2026-12-18-pr179/capturas/<id>.json` |

Na captura, lê `analise` e `ficha` (o texto que o utilizador vê) e, se precisares, `analise_completa`. Não leias capturas inteiras com o Read: usa um pequeno script `python3 -I` que imprime só `analise`, `ficha` e o lote esperado de cada id (poupa contexto). Se o esperado tiver `reuniao_camara_revisao` ou `capacidade.partes`, valem esses. O campo `auditoria` só serve para saberes o que foi corrigido.

## Critério único (igual para todas as perguntas)
- **certo**: um técnico aceitaria a resposta sem correção: mesmo conteúdo, número, rácio ou nível. Diferenças só de redação, arredondamento de 1 fogo ou ≤5 % nos m² contam como certo. Se o esperado diz «não determinável» e a ficha diz o mesmo e nomeia o documento em falta, é certo.
- **parcial**: não afirma nada falso, mas falta um elemento relevante (subcategoria, artigo, uma condicionante relevante, um rácio de um uso, o cenário condicional), ou cala-se / diz «por confirmar» onde o esperado dá resposta firme.
- **errado**: afirma algo falso (classe errada, incidência falsa, nega condicionante existente, rácio errado, plano inexistente, nível de reunião oposto: «não» contra «sim» ou vice-versa).
- **numero_falso** (só capacidade): dá m² ou fogos onde o esperado diz 0 / proibição / não determinável sem número, ou um número mais de 20 % acima do correto.
- **sem_criterio**: o esperado não tem resposta para a pergunta.
- Reunião: mesmo nível = certo; «recomendada» contra «sim/necessária» (ou «por confirmar» contra «não») = parcial; «não» contra «sim» = errado. Julga contra o esperado atual (o critério da reunião vai mudar; regista só o que vês).
- Se achares que o esperado está errado (fonte que conheces mostra o contrário), julga contra o esperado mas acrescenta a causa `esperado_duvidoso`.

## Perguntas
classe, regras, condicionantes, planos, loteamentos, capacidade, estacionamento, reuniao.

## Causas (obrigatório quando não for certo; código fixo, pode haver vários)
`pergunta:codigo` separados por `;`. Códigos:
regra_em_falta (artigo/regra da zona não aparece), regra_errada, subcategoria_em_falta, plano_prevalece_ignorado, plano_falso, uopg_sem_regra, condicionante_em_falta, condicionante_falsa, condicionante_efeito_errado, camada_falhou (a ficha diz consulta incompleta), cenario_em_falta (cala-se quando há regra com número), cenario_diferente, envolvente, multizona, proibicao_em_falta, estac_racio_errado, estac_uso_em_falta, estac_em_falta, alvara_em_falta, loteamento_falso, reuniao_sobe_por_condicionante, reuniao_sobe_por_documento, reuniao_falta_plano, reuniao_falta_interpretacao, esperado_duvidoso, outro.

## Saída
CSV `/mnt/project-files/prova/revisao-olho-2026-12-18/<GRUPO>.csv` com cabeçalho:
`conjunto,id,concelho,classe,regras,condicionantes,planos,loteamentos,capacidade,estacionamento,reuniao,causas,nota`
(nota ≤ 200 caracteres com o erro mais grave). Uma linha por terreno do teu grupo. Valida o CSV com python (número de linhas, valores permitidos). Responde só com a contagem por pergunta (certo/parcial/errado/numero_falso/sem_criterio) e as 5 causas mais frequentes.
