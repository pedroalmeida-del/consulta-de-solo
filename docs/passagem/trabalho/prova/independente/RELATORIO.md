# Prova independente · 36 terrenos novos · 18/12/2026

Feito fora do repositório (o turno de escrita estava noutro thread). Nada enviado a entidades. A app **não** foi afinada a estes casos: devem continuar fora do conjunto de desenvolvimento para servirem de prova cega nas próximas versões.

## Como foi feito
1. **Escolha** (`scripts/selecionar.py`, CRUS da DGT descarregada por `scripts/baixar_crus.py`): 2 terrenos por concelho, cada um num polígono CRUS que nenhum dos 131 casos nem das provas de 69/70 pontos usou, a ≥ 500 m de qualquer caso anterior, com tamanhos diferentes (600 a 3 500 m²). Tipos: 12 urbano consolidado, 7 urbanizável/expansão, 6 rústico, 4 atividades económicas, 5 com PP/PU, 7 urbano com REN/RAN/cheia (alguns com plano também). Falta o tipo «aglomerado rural»: nenhum polígono novo serviu. Factos em `bruto/`.
2. **Respostas esperadas** (`esperado/`): 6 agentes Sonnet, a partir do texto oficial em vigor (DR, SNIT), com citações literais, proibidos de abrir a app ou os dados de cálculo da app (`BRIEF-ESPERADO.md`).
3. **Auditoria** (`BRIEF-AUDITORIA.md`): 3 auditores Opus diferentes dos autores. 18 terrenos confirmados, 18 corrigidos, nenhum incerto. Bloco `auditoria` em cada lote.
4. **Corrida** no site publicado (main a684d1e, 18/12 ~15:50Z) com a cópia do motor em `motor/` (`node recolher.mjs --saida DIR --workers 4`, `python3 -I comparar.py DIR`). Capturas e relatório automático em `corrida-2026-12-18/`.

## Resultado
| Pergunta | Comparador automático | Leitura a olho (minha) | Notas |
|---|---|---|---|
| Classe do solo | 34/36 (94 %) | 36/36 | os 2 «errados» são do comparador (designação certa) |
| Planos | 36/36 | 36/36 | |
| Loteamentos | 32/36 | 34/36 | Seixal n1/n2 sem menção; 2 eram «não aplicável» |
| Condicionantes | 21/36 | ~33/36 | faltam: faixa ribeirinha do art. 66.º n.º 6 (lisboa-n2), domínio público marítimo (seixal-n2), zona de ruído (vfx-n1) |
| Capacidade | 18/36 | ~30/36 | **nenhum número falso** onde o esperado diz «não»; ~6 casos em que a app se cala e o regulamento dá número |
| Estacionamento | 13/28 com critério | ~26/28 | dos 15 «errados» li 9: 8 têm os rácios certos (o comparador falha por números de artigo/decimais); Loures diverge |
| Reunião na câmara | 12/36 | ~19/36 | 9 «não é preciso» onde devia ser sim/recomendada |
| Regras (artigos) | 10/36 | não revisto caso a caso | muitos artigos em falta são acessórios (definições, art. 199.º RJIGT); cascais-n1 (63.º a 65.º) é a regra principal |

Comparação com a prova de desenvolvimento (131 casos, 825/1048 = 79 %): o comparador dá aqui 176/288 = 61 %; a diferença vem sobretudo da reunião, dos artigos e de estacionamento mal medido. Não há sinal de sobreajuste nas classes, planos e loteamentos; há na capacidade e na reunião.

## Erros principais da app (por ordem de impacto)
1. **Reunião subavaliada quando manda um plano ou a regra é morfológica** (almada-n2 PU Almada Nascente, oeiras-n1 PU Parque C&T, oeiras-n2 PP Quinta da Fonte + PU Cacilhas, cascais-n1 espaço central histórico, sintra-n1 e mafra-n1 sem índice, setubal-n2, vfx-n1 urbanizável, moita-n2 REN em todo o lote rústico): a ficha diz «não é preciso».
2. **Capacidade suprimida por motivos que não impedem o número**: servidão aeronáutica de parecer (vfx-n1); medidas preventivas do novo aeroporto (RCM 30/2026), que na zona do terreno só pedem parecer da ANAC (montijo-n1); AUGI parcial ou «instrumento» genérico (cascais-n2 com 13 % em AUGI, loures-n1); «aditamentos ao alvará» sem alvará identificado e medidas preventivas de Almada já caducadas a 16/10/2026 (almada-n1).
3. **Vigência**: almada-n1 ainda trata as medidas preventivas do Aviso 22754/2024/2 como possíveis («se vigentes»), mas caducaram; Odivelas: o Anexo VII corrigido (Aviso 7497/2025/2) tem rácio para indústria (1/60 m² + 20 % públicos).
4. **Condicionantes por regra e por SARUP**: domínio público marítimo do Seixal (SARUP) e faixa ribeirinha de Lisboa (art. 66.º n.º 6) não aparecem.
5. **Estacionamento de Loures**: a app aplica o RMEU 2025 (art. 83.º suspende o Anexo IV; 1/1,5/2/3 por tipologia + 20 %); o esperado auditado aplica o Anexo IV do PDM (1,5/2,5/3 por área + 30 %). Uma das duas leituras está errada: decidir na legislação.

## O que fica por confirmar nas respostas esperadas
Lisboa zona A–D (folha 7); Montijo nível e zona P/C/R; subunidades dos PU/PP de Oeiras, Almada, Odivelas, Loures e VFX (plantas só em imagem); REN em solo urbano (Mafra-n2, Palmela-n2, Sintra-n2); art. 199.º do RJIGT no solo urbanizável (Seixal, Almada, Sesimbra, VFX); servidão aeronáutica em vfx-n2 (o esperado cita-a, os factos DGT não).

## Para o thread de desenvolvimento
Corrigir pela regra geral (não por caso): (1) critérios da reunião quando há PP/PU que prevalece, núcleo/centro histórico, regra sem índice, REN em todo o lote rústico; (2) não suprimir o cenário por servidões de parecer e por medidas preventivas que não proíbem; (3) data de caducidade das medidas preventivas; (4) Odivelas Anexo VII; (5) Loures RMEU vs Anexo IV depois de decisão jurídica; (6) comparar.py: aceitar artigos em intervalo/«quadro» e decimais escritos de outra forma no estacionamento.
