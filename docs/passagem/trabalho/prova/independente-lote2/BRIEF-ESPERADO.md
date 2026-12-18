# Prova independente · instruções para escrever as respostas esperadas

Objetivo: para cada terreno novo em `/mnt/project-files/prova/independente/lote2/bruto/<concelho>.json` (7 a 8 por concelho, ids `<concelho>-p1`, `-p2`, ...), escrever a resposta esperada às 7 perguntas da ficha a partir das **fontes primárias em vigor**, sem olhar para o que a app responde. Estas respostas vão servir para medir a app; por isso a independência é o mais importante.

## Proibido (independência)
- Não abrir a app (site publicado ou `index.html`), nem capturas da app (`/mnt/project-files/prova/motor/corrida-*`, `linha-de-base-*`).
- Não usar como fonte os dados que a app usa para calcular: `data/aml-pdm-parameter-rules.json`, `data/aml-estacionamento.json`, `/mnt/project-files/estacionamento/*.json`, `/mnt/project-files/regras/uopg/*`. Podem servir só para encontrar o número de um artigo, que depois tem de ser lido no texto oficial.
- Não escrever no repositório `/home/user/consulta-de-solo` (só leitura). Não apagar ficheiros em `/mnt/project-files/`. Escrever só o(s) teu(s) ficheiro(s) de saída.
- Não contactar entidades nem enviar formulários. Só descarregar documentos públicos. Nada pago.

## Fontes permitidas (por ordem)
1. Texto oficial do regulamento do PDM e das alterações em vigor: `/home/user/consulta-de-solo/data/legal-sections/*.json` (texto do DR por artigo), `/mnt/project-files/prova/legal-sections/` (artigos que faltavam), e o PDF do DR quando faltar algo: `curl -sL https://dre.pt/application/conteudo/<id>` ou `files.diariodarepublica.pt`, e atos do SNIT em `https://snit-mais.dgterritorio.gov.pt/SNIT/Diplomas/<ATO>.pdf`; `pdftotext -layout`. Pôr descargas numa pasta nova em `/tmp/<concelho>-dl/`.
2. Os factos geográficos do terreno em `bruto/<concelho>.json` (CRUS da DGT, REN/RAN, cheias APA, ICNF, servidões SRUP, camadas municipais, PP/PU do SNIT com teste de 5 pontos). Lista de PP/PU com ligações aos diplomas: `/mnt/project-files/prova/terrenos/snit-pp-pu-aml.json`.
3. Como ponteiro (confirmar sempre no texto oficial): as respostas esperadas da prova anterior do mesmo concelho em `/mnt/project-files/prova/terrenos/esperado/<concelho>.json` (diploma em vigor, armadilhas, notas gerais) e `/mnt/project-files/regras/municipios/<concelho>.json` (rascunho não auditado). Fichas das UOPG do Barreiro já verificadas: `/mnt/project-files/prova/barreiro/`. Loteamentos do DR: `/mnt/project-files/loteamentos/`.

## Vigência (armadilhas conhecidas)
- Abrir o diploma em vigor, não o texto original: Amadora estacionamento segue a Declaração 85/2003 (2/3 lugares por fogo), não o texto de 1994; Seixal art. 30.º n.º 2 e Anexo I da UOPG 62 alterados pela Declaração 131/2025/2; Palmela: revisão de 10/08/2026 (Aviso 19743/2026/2); Setúbal: republicação de 2026; Sintra: estacionamento confirmar se o RUES (Aviso 15347/2025/2) substitui o regulamento antigo; Montijo estacionamento: art. 77.º do RMUE e arts. 84.º–85.º do PDM; Mafra: Decl. Ret. 418/2023.
- REN «Áreas de exclusão» não é REN. Servidão aeronáutica e perigosidade de incêndio são condicionantes de parecer, não retiram área por si.
- Uma camada vazia não prova ausência: se a fonte não cobre o concelho (ex.: REN sem cobertura vetorial), escrever «REN por confirmar», não «sem REN».

## Formato de saída
Um ficheiro por concelho: `/mnt/project-files/prova/independente/lote2/esperado/<concelho>.json`, com o mesmo esquema de `/mnt/project-files/prova/terrenos/esperado/<concelho>.json` (ver um exemplo antes de escrever):
```
{"municipio": "<slug>", "autor": "<modelo>, 2026-12-18 (prova independente)", "regulamento": {"diploma": "...", "texto": "<ficheiro ou URL>"},
 "notas_gerais": [...],
 "lotes": [{
  "id": "<slug>-p1", "tipo": "<copiar de bruto>", "area_m2": <factos.area_lote_m2>,
  "classe": {"resposta": "Solo urbano · <categoria> · <designação/subzona>", "fonte": "CRUS fid ...; camada ..."},
  "regras": {"resposta": "regras aplicáveis em 1-3 frases", "artigos": ["NN.º", "NN.º a MM.º"]},
  "condicionantes": {"resposta": ["uma linha por condicionante que incide, com efeito"], "sem_incidencia_verificada": ["REN", ...]},
  "planos": {"resposta": "Nenhum PP/PU em vigor no local." | "<nome do plano> (diploma); efeito nos parâmetros", "fonte": "SNIT ..."},
  "loteamentos": {"resposta": "...", "pedir": "documento a pedir e a quem"},
  "capacidade": {"determinavel": "sim|condicional|nao", "resposta": "valor com unidade (ex.: 1 260 m² de área de construção) ou motivo", "calculo": "0,8 × 1575"},
  "estacionamento": {"resposta": "regra para o uso, com rácios", "artigos": ["NN.º"]},
  "reuniao_camara": "sim|não|recomendada (motivo curto)",
  "citacoes": [{"fonte": "diploma ou ficheiro", "artigo": "NN.º n.º X", "trecho": "frase literal curta que suporta a resposta"}],
  "duvidas": ["o que não ficou fechado"]
 }]}
```
Regras do conteúdo:
- **Uso**: habitação, exceto `tipo` «atividades económicas» (indústria/logística) — a app vai ser corrida com esse uso.
- **Classe**: a da CRUS da DGT nos factos (designação do plano), mais a subzona municipal se houver.
- **Artigos**: só os que fixam a regra aplicada ao terreno (uso, índice, altura, estacionamento); números exatos como aparecem no diploma em vigor.
- **Capacidade**: «sim» só se o regulamento der um parâmetro numérico aplicável ao prédio (índice × área do terreno, ou área máxima). «condicional» se o número depende de um dado em falta que a ficha deve dizer (alvará, confirmação de REN, opção do promotor). «nao» se a regra é morfológica/remete para plano/UOPG sem índice ao prédio, ou o uso é proibido (escrever «0 m² de construção nova» quando é proibição clara). Mostrar o cálculo com a área do terreno.
- **Estacionamento**: rácios do diploma em vigor para o uso; dizer se os lugares públicos são incluídos ou adicionais.
- **Reunião**: «sim» quando a capacidade depende de decisão da câmara (UOPG/plano/unidade de execução sem índice, núcleo histórico, REN a confirmar em solo rústico, AUGI sem alvará); «recomendada» para dúvidas relevantes; «não» quando as regras são diretas.
- Cada resposta tem pelo menos uma entrada em `citacoes` com o trecho literal. Se não conseguiste ler o texto oficial, diz isso em `duvidas` e baixa a confiança («nao determinável» em vez de inventar).
- Escreve em português europeu. JSON válido (verifica com `python3 -c "import json;json.load(open(...))"`).

No fim, responde com: ficheiros escritos, por terreno uma linha (classe · capacidade · reunião), e as dúvidas que um auditor deve olhar primeiro.
