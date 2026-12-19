# Revisão a olho · versão publicada (PR 179) · 18/12/2026

Critério único em BRIEF.md. % = certas / avaliadas (sem_criterio fora). Revisores Sonnet; reunião julgada contra o esperado ANTIGO.

## Prova de desenvolvimento (113 lotes)

| pergunta | certo | parcial | errado | nº falso | % certo |
|---|---|---|---|---|---|
| classe | 105 | 8 | 0 | 0 | 93 % |
| regras | 94 | 19 | 0 | 0 | 83 % |
| condicionantes | 105 | 7 | 1 | 0 | 93 % |
| planos | 109 | 3 | 1 | 0 | 96 % |
| loteamentos | 100 | 11 | 0 | 0 | 90 % |
| capacidade | 87 | 26 | 0 | 0 | 77 % |
| estacionamento | 104 | 9 | 0 | 0 | 92 % |
| reuniao | 77 | 36 | 0 | 0 | 68 % |

### Por concelho (% certo, todas as perguntas exceto reunião)

seixal 70 % · almada 76 % · sesimbra 80 % · palmela 86 % · vila-franca-de-xira 86 % · montijo 88 % · odivelas 88 % · barreiro 91 % · setubal 91 % · mafra 92 % · alcochete 93 % · amadora 94 % · lisboa 95 % · cascais 95 % · moita 95 % · oeiras 95 % · loures 100 % · sintra 100 %

### Causas mais frequentes

- capacidade:cenario_em_falta: 16
- regras:regra_em_falta: 15
- reuniao:camada_falhou: 12
- reuniao:reuniao_falta_interpretacao: 11
- loteamentos:alvara_em_falta: 8
- classe:subcategoria_em_falta: 8
- reuniao:reuniao_sobe_por_documento: 6
- condicionantes:condicionante_em_falta: 6
- loteamentos:camada_falhou: 6
- capacidade:proibicao_em_falta: 6
- estacionamento:esperado_duvidoso: 4
- estacionamento:estac_uso_em_falta: 3
- reuniao:envolvente: 3
- regras:subcategoria_em_falta: 3
- estacionamento:estac_em_falta: 2
- planos:plano_falso: 2
- condicionantes:condicionante_falsa: 2
- reuniao:reuniao_sobe_por_condicionante: 2
- capacidade:cenario_diferente: 2
- capacidade:alvara_em_falta: 2
- reuniao:reuniao_falta_plano: 2
- capacidade:outro: 1
- loteamentos:esperado_duvidoso: 1
- planos:esperado_duvidoso: 1
- planos:outro: 1

## Provas cegas (167: lote1 36 + lote2 131)

| pergunta | certo | parcial | errado | nº falso | % certo |
|---|---|---|---|---|---|
| classe | 155 | 11 | 1 | 0 | 93 % |
| regras | 128 | 38 | 1 | 0 | 77 % |
| condicionantes | 130 | 37 | 0 | 0 | 78 % |
| planos | 162 | 5 | 0 | 0 | 97 % |
| loteamentos | 156 | 11 | 0 | 0 | 93 % |
| capacidade | 100 | 65 | 0 | 2 | 60 % |
| estacionamento | 131 | 36 | 0 | 0 | 78 % |
| reuniao | 70 | 82 | 15 | 0 | 42 % |

### Por concelho (% certo, todas as perguntas exceto reunião)

lisboa 70 % · alcochete 74 % · loures 75 % · sesimbra 75 % · odivelas 76 % · montijo 78 % · vila-franca-de-xira 78 % · almada 79 % · seixal 81 % · cascais 83 % · amadora 86 % · barreiro 87 % · mafra 87 % · setubal 87 % · sintra 89 % · palmela 90 % · oeiras 92 % · moita 95 %

### Causas mais frequentes

- capacidade:cenario_em_falta: 51
- reuniao:reuniao_falta_interpretacao: 43
- condicionantes:condicionante_em_falta: 36
- reuniao:outro: 31
- regras:regra_em_falta: 22
- estacionamento:estac_em_falta: 16
- capacidade:proibicao_em_falta: 14
- estacionamento:estac_racio_errado: 13
- classe:subcategoria_em_falta: 10
- reuniao:camada_falhou: 10
- estacionamento:estac_uso_em_falta: 8
- regras:plano_prevalece_ignorado: 7
- reuniao:reuniao_falta_plano: 6
- reuniao:reuniao_sobe_por_documento: 6
- loteamentos:alvara_em_falta: 5
- loteamentos:camada_falhou: 5
- regras:proibicao_em_falta: 4
- regras:subcategoria_em_falta: 4
- capacidade:cenario_diferente: 2
- planos:plano_prevalece_ignorado: 1
- regras:multizona: 1
- planos:plano_falso: 1
- classe:multizona: 1
- condicionantes:esperado_duvidoso: 1
- condicionantes:camada_falhou: 1

