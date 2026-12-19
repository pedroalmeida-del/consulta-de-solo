# Reescrever a resposta esperada «Reunião na Câmara?» pelo critério v2

Lê primeiro `/mnt/project-files/reuniao-camara/v2/ESPECIFICACAO.md` (critério do PA, 4 estados). Depois, para cada terreno do teu ficheiro de entrada, decide a resposta esperada **só a partir do esperado auditado** (classe, regras, condicionantes, planos, loteamentos, capacidade) e, se precisares, da fonte oficial (DR/SNIT/regulamento). **Não abras nem procures o que a app diz** (pastas `corrida-*`, `capturas`, `revisao*`, `index.html`): o esperado tem de ser independente da ficha.

Pensa como um consultor imobiliário: existe uma questão material que só a Câmara resolve e que muda a viabilidade? Condicionantes, pareceres externos e documentos em falta nunca sobem o nível. Proibição clara → Sem necessidade. Não uses o tamanho do terreno, por si só, como motivo. Quando o esperado diz que falta um documento essencial (planta do plano, alvará, subcategoria, carta da REN), é «por_confirmar», salvo se houver também questão de apreciação municipal (então vale a mais alta).

Saída: JSON `/mnt/project-files/reuniao-camara/v2/<GRUPO>.json`, lista de objetos:
`{"conjunto","id","nivel":"necessaria|recomendada|por_confirmar|sem_necessidade","motivo":"≤250 car., concreto, com artigo quando houver","perguntas":["…"],"documentos":["entidade: documento"],"mudou":true|false (face a reuniao_antiga, com sim→necessaria e nao→sem_necessidade),"confianca":"alta|media|baixa"}`.
Perguntas só em necessaria/recomendada (1-3, concretas). Valida o JSON com python e relê-o ~10 s depois de o escrever (disco de rede). Responde só com a contagem por nível, quantos mudaram e os 3 casos mais duvidosos.
