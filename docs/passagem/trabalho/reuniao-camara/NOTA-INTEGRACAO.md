# Reunião na câmara e documentos a pedir · nota de integração (17/12/2026)

Autor: Claude Opus 5.5, thread «Definir quando é preciso reunião na câmara». Trabalho fora do repositório; nada enviado a entidades. **Proposta por auditar** antes de entrar na ficha.

## Ficheiros
| Ficheiro | O que é |
|---|---|
| `aml-reuniao-camara-rules.json` | Regras no formato de `data/` (proposta de nome: `data/aml-reuniao-camara-rules.json`). Critérios, níveis, documentos por entidade, base legal, índice de artigos dos 18 PDM com cláusulas que pedem decisão da câmara (`articles`), junção com as regras de `data/aml-pdm-parameter-rules.json` (`pdmRules`, 11 concelhos), artigos lidos à mão e falsos positivos conhecidos. |
| `scripts/avaliar.py` | Implementação de referência dos critérios sobre os factos da prova (`prova/terrenos/bruto`, perímetros). Serve de especificação executável para o `index.html`. |
| `scripts/artigos.py`, `scan.py`, `newP.txt` | Gera `articles` a partir de `data/legal-sections` (+ `prova/legal-sections`). Repetível. |
| `scripts/gerar_json.py` | Monta o JSON final. |
| `comparacao-113-lotes.txt` | Resultado dos critérios contra as respostas escritas à mão nos 113 lotes, com as divergências. |
| `REVISAO-PERIMETROS.md`, `REVISAO-8-LOTES.md` | Correções feitas aos esperados da prova (tarefa 2). |

## Resposta na ficha (um bloco, sem repetir o resto da ficha)
**Reunião na câmara: Sim / Recomendada / Não é preciso** + até 3 motivos curtos + «Documentos a pedir» agrupados por entidade (só os que se aplicam). Textos de cada nível em `levels`. Sem motivos novos: cada motivo aponta para o facto já mostrado noutro bloco (classe, condicionante, plano) com a ligação do artigo.

Princípio: **Sim** quando a ficha não consegue dizer o que se pode construir por uma dúvida que só a câmara esclarece. **Recomendada** quando há resposta mas depende de apreciação da câmara. **Não** quando a regra é fixa, mesmo que dê 0. Pareceres de entidades (IP, ICNF, APA, ANAC, linhas, militar, património) **não sobem o nível**: vão para os documentos. Com o DL 108/2026 (RJUE, em vigor desde 03/08/2026) as consultas ligadas ao uso devem, em regra, ser obtidas antes pelo interessado, por isso a lista de documentos tem utilidade prática.

## Critérios (ids do JSON → onde a app já tem o facto)
| id | nível | facto na app |
|---|---|---|
| dois_municipios | sim | partes da CRUS com município diferente |
| medidas_preventivas | sim | camada/lista de medidas preventivas e suspensões com prazo (Loures Aviso 26073/2026/2; Almada: prorrogação não confirmada, não presumir) |
| plano_obrigatorio | sim | artigo citado com motivo `plano_obrigatorio` e sem PP/PU/UE eficaz |
| divergencia_cartografica | sim | CRUS ≠ camada municipal/ficha UOPG (ex.: Barreiro) |
| subcategoria_desconhecida | sim | regra depende de subespaço/nível que a app não tem |
| condicionante_maioria / _total_urbano | sim | REN/RAN ≥ 50 % da parte urbana (terreno misto: só o excedente que não cabe na parte rústica) |
| zona_inundavel_maioria | sim | cheia 20/100 anos ≥ 50 % em solo urbano |
| augi, alvara_sem_parametros, equipamento | sim | camadas AUGI, alvarás, categoria |
| duas_classes | recomendada | parte menor ≥ 5 % e ≥ 20 m² |
| uopg, pdm_excecao (só rústico), pdm_estudo, capacidade_pela_envolvente, ren_por_confirmar, condicionante_parcial, zona_inundavel, estacionamento_excecao | recomendada | ver `criteria[].quando` |
| limite_classe, ponto_no_limite, condicionante_total (rústico), parecer_entidade | não | aviso ou documento |

Combinação: nível = máximo; falha de fonte não sobe o nível (mantém «por confirmar»).

## Como usar `articles`
Para cada artigo que a ficha já cita (regras do PDM), procurar `articles[municipio].artigos[n]` e aplicar os motivos: `plano_obrigatorio` → sim; `estudo` → recomendada; `excecao` → recomendada só em solo rústico; `envolvente` e `plano_supletivo` → informativos; `parecer` → documento. As marcas são **automáticas (regex)**: 349 artigos marcados, precisão estimada ~70 % na amostra lida. Confirmadas à mão: `validatedArticles`. Falsos positivos já vistos: `knownFalsePositives`. Recomendo mostrar sempre o excerto com o motivo, e corrigir a lista à medida que a prova revelar erros.

Cuidado: Alcochete 41.º/42.º obrigam plano só nas subzonas UE2 e UE3, não em todo o espaço urbanizável de expansão (a regra `alcochete/ue` agrupa-as).

## Calibração com os 113 lotes (respostas à mão de outra sessão)
Depois das duas auditorias: acordo exato **64/113**; «contactar a câmara ou não» 78/113. As respostas à mão são inconsistentes entre si (ex.: REN na maior parte do lote urbano = «sim» em mafra-07 e «não» em cascais-04) e várias «sim» dependem de factos que a prova não guarda (medidas preventivas com prazo, APSS, lote antigo sem parâmetros, subespaço). Não alterei o `reuniao_camara` dos 113 lotes, exceto barreiro-06, odivelas-07 e oeiras-07 (revistos com a auditoria). A lista de divergências está em `comparacao-113-lotes.txt` para decidir caso a caso.

## Auditorias (agente `auditoria`, independente)
- 1.ª ronda: 12 problemas, 3 graves. Corrigidos: as «Áreas de exclusão» da camada REN da DGT eram somadas como REN (Cascais, Odivelas, VFX, Oeiras, odivelas-07); marcas automáticas davam «sim» sem leitura (agora só `validatedArticles`, com condição de subzona); `arts()` lia n.º/quadros/portarias como artigos; cheias com `break`; REN em solo rústico dava «sim»; ARH do Alentejo para o Sado; base legal corrigida (data do DL 108/2026 por confirmar: 03/08 ou 01/10/2026; comunicação prévia; SGIFR só APPS em rústico fora de aglomerados rurais); excertos começam na frase que dispara a marca; Lisboa e Seixal deixaram de dar «sim» indevido.
- 2.ª ronda: corrigidos o limite superior da REN/cheia sem geometria (novo `condicionante_por_localizar`), AUGI de Odivelas (alvará 10/05 por confirmar), reserva de solo de Odivelas (art. 39.º, n.º 4), plano eficaz só com pontos dentro e sem erro, UOPG do Barreiro e das camadas municipais, equipamento vs infraestrutura pela subzona, suspensão registada no SNIT, urbanizável transitório, incêndio sem classe, capacidade 0 fogos em Lisboa e Moita.
- **Por resolver (aviso honesto):** o `reuniao_camara` dos 18 perímetros é gerado pelo próprio motor (`reuniao_origem`), por isso não testa o motor; a prova do motor são os 113 lotes. Sem geometria por parte, a REN/cheias usam limites (mínimo garantido e máximo possível); na app deve usar-se a interseção real com cada parte. `arts()` não tem teste unitário para formatos raros («art.12.º», «Quadro 3, 45.º»).

## Prova (tarefa 2)
- **18 perímetros** revistos à mão (88 alterações): duplicados ICNF/SRUP, camadas que não são condicionantes, áreas acima do terreno, «Áreas de exclusão» retiradas da REN, artigos de planos que não cobrem o perímetro, UOPG errada no Seixal (33, não 66) e EUE 3 = infraestrutura da A33, REN e domínio hídrico municipais no Montijo, AUGI e alvará 10/05 em Odivelas, PP6 + PU Expo em Lisboa, divergência CRUS/UOPG 12 no Barreiro, PP do Passil por confirmar em Alcochete, estacionamento do uso errado em 7 casos, capacidade da parte urbana de Mafra (1479 m², 14 fogos, se a REN não incidir) e 0 fogos em Lisboa e Moita. Original em `esperado_automatico_original`; mudanças em `revisao`.
- **8 lotes em duas zonas**: o número (m² e fogos de habitação) só é «determinável» se valer para todas as partes; os outros usos ficam por parte em `capacidade.partes`. odivelas-07 e oeiras-07 passam a «condicional»; os outros 6 mantêm 0 com a resposta por parte. Reunião: barreiro-06 «recomendada» (REN por confirmar), odivelas-07 «sim» (reserva de solo), oeiras-07 «recomendada». Originais em `capacidade_original` e `reuniao_camara_original`.
- `comparar.py` corre sem erro sobre a linha de base com os esperados novos.

## Fila (para o thread com o turno)
1. Integrar `aml-reuniao-camara-rules.json` em `data/` e o bloco na ficha e no PDF, com interseção real REN/cheias × partes.
2. Ler à mão os artigos marcados dos 18 PDM e alargar `validatedArticles` (trabalho mecânico, modelo económico).
3. Os RMUE não estão em `data/legal-sections`: confirmar se algum prevê atendimento prévio.
4. Confirmar no DR a data de entrada em vigor do DL 108/2026 (DL 155-B/2026) e os artigos do RJIGT e do DL 82/2021 citados.
5. Confirmar o PP do Passil (Alcochete), a georreferência da UOPG 12 (Barreiro) e se o terreno de Odivelas está em lote do alvará 10/05.
6. Decidir as divergências de `comparacao-113-lotes.txt` entre as respostas à mão e os critérios.
