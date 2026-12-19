# Desempate às cegas (auditor Opus)

Para cada caso tens o contexto do terreno (concelho, área, tipo, classe, planos, loteamentos) e duas respostas, A e B, à mesma pergunta («capacidade» = quanto se pode construir / se há número; «regras» = regras do PDM aplicáveis). Uma vem de uma ficha automática e outra de um analista; não sabes qual é qual e não deves tentar adivinhar (ignora o estilo e o formato, julga só o conteúdo). Não abras outros ficheiros do projeto além deste caso e das fontes oficiais (DR, SNIT, regulamentos dos PDM; podes usar `/home/user/consulta-de-solo/data/legal-sections/*.json` como cópia de texto legal, confirmando a versão em vigor). Nunca abras /tmp/rv nem pastas `corrida-*`, `capturas`, `revisao*`, `esperado*`.

Decide, lendo o artigo em vigor, quem tem razão:
- `A` ou `B`: essa resposta está certa e a outra tem um erro material (número, regra, condição ou artigo errado; ou omite um elemento que muda a decisão).
- `equivalentes`: ambas aceitáveis para um técnico (diferenças de redação, arredondamento, ou uma dá cenário condicional e a outra diz que depende da mesma condição).
- `nenhuma`: ambas erradas (diz qual é a resposta certa).
- `indeterminado`: a fonte não permite decidir (diz o que falta).

Uma resposta que dá número onde a regra não permite número (proibição, falta de índice, plano/alvará que manda) está errada. Uma resposta que se cala («não determinada») quando a regra dá um cenário condicional claro está incompleta: só é erro material se o cenário mudar a decisão.

Saída: JSON lista `{"caso","veredicto","resposta_correta":"≤200 car.","fonte":"artigo e diploma","confianca":"alta|media|baixa"}`, uma por caso, em `/mnt/project-files/prova/desempate/<PERGUNTA>-veredictos.json`. Valida com python (todos os casos, valores permitidos) e relê ~10 s depois (disco de rede). Lê os casos com python por blocos. Responde só com a contagem por veredicto e 3 notas gerais.

## Pergunta «reuniao» (critério v2)
Lê primeiro `/mnt/project-files/reuniao-camara/v2/ESPECIFICACAO.md` e `/mnt/project-files/reuniao-camara/v2/AUDITORIA.md` (critério do PA e decisões já tomadas). Cada resposta tem um nível (necessaria, recomendada, por_confirmar, sem_necessidade) e o motivo. Decide qual nível é o certo para o terreno, aplicando o critério e lendo o artigo em vigor quando o motivo dependa disso. Um motivo que invoca um facto não verificável (p. ex. «a consulta não respondeu») não é por si errado: julga se esse facto justifica o nível. Acrescenta ao objeto o campo `"nivel_correto"`.
