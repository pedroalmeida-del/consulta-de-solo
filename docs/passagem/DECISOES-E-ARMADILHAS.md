# Decisões permanentes do PA, lições e armadilhas técnicas

## Decisões do PA (por tema; datas de 2026)

**Produto**
- A ficha responde sempre às 7 perguntas nos 18 concelhos ou nomeia o documento que falta (16/12). Simples, direta, dinâmica, sem texto solto e sem repetição; resposta primeiro (m², pisos, fogos + fator limitativo), artigos recolhidos em «Fundamentos»/«Porquê?», fonte como etiqueta pequena, um só próximo passo; igual no PDF (17/12).
- Ecrã principal **sem campo de área manual** (a área fica no PDF), nada repetido, uso só quando muda a resposta, no máximo dois botões (17/12 16:00). Dentro de um lote pergunta-se uma vez «lote / terreno DGT / ponto» e não se pede m².
- **A ficha não pede nada**: usa cadastro DGT ou desenho, envolvente pelo LiDAR onde a regra a usa, pressupostos por defeito do simulador; marca os valores como «assumido»; perguntas adaptativas só opcionais (18/12 01:36). Mostrar sempre a subzona no enquadramento; lista dinâmica das zonas com área/%/barras; pouca poluição mas tudo verificável com ligações à regulamentação; não perder nada útil da versão anterior.
- **Cenários condicionais automáticos e genéricos**, nunca afinados a um terreno: cedência sim/não, sem índice → implantação × pisos do LiDAR «assumido», aviso de alinhamento/afastamentos; nada manual no PDF (18/12).
- **Envolvente (pisos dos vizinhos) só quando o PDM remete para ela**; onde o PDM fixa pisos/índice vale a regra. Apresentada como intervalo (dominante a máximo), rotulada «estimado por LiDAR 2024», nunca como pisos legais.
- **Cave**: 30-40 m² por lugar (35 por defeito; lugar de 12,5-15 m²) **já inclui rampas e acessos**; não descontar a rampa à parte, só avisar se o terreno for demasiado estreito (18/12).
- **Cedências** só onde o PDM ou a UOPG as escrevem; os 70 % de implantação de um caso real não têm fonte e entram só como hipótese editável.
- Estacionamento é um possível limite do programa mesmo sem máximo de fogos; uma simulação de estacionamento nunca basta para determinar os fogos autorizados (AGENTS.md).
- Selo/semáforo sem falsa certeza (quatro estados, sem «viável» verde). Rótulos: «Pode impedir» / «Condiciona» / «Por confirmar». Falha de leitura nunca aparece como ausência.
- Interface primeiro, depois reunião, envolvente, taxas e cedências (18/12 18:18). Alterações de interface publicadas de uma só vez.
- Marca: Laplace Real Estate Intelligence, terracota ~#C57B60, fonte Figtree. Ecrã de 10 €/grátis é só de interface e desliga com `lpEscolhaRelatorio=false` ou `localStorage lp-escolha-relatorio=0`.

**Processo**
- Autorização de reutilização de dados: ver LEIA-ME. Incluindo ICNF; TLS inseguro só em descargas pontuais validadas.
- Pedidos a câmaras/CCDR não autorizados. Tarefas que só o PA pode fazer vão para o Excel de lacunas.
- A reserva do turno caduca aos 10 min sem sinal.
- Nunca mais de 2 threads com o modelo mais caro. Não gastar dinheiro.
- Pesquisa por artigo matricial: não há fonte pública (BUPi só mapa visual); não avançar sem contactar entidades.
- Prova independente: não afinar a app aos casos cegos.
- Cancelado a 18/12: exportar 10-15 fichas PDF finais.

## Lições (erros reais que custaram tempo)

1. **Abrir sempre o diploma em vigor.** Os textos em `data/legal-sections/` podem ser o original revogado (Amadora: 1994 vs Declaração 85/2003, estacionamento 2/3 lugares por fogo é o certo). Uma afirmação não verificada («Amadora duplicou») foi transmitida ao PA por engano.
2. **Servidões militares**: a app só consultava os terrenos militares e não as servidões (`militars`), nem o património classificado (`pcImovel`, `pcZgp`, `pcZep`). Corrigido a 18/12. Princípio auditado: servidão militar fica em documentos a pedir e esconde o cenário aritmético, não sobe a reunião sozinha.
3. **REN «Áreas de exclusão» da DGT não são REN**: subtrair. REN/RAN ≥ 50 % do solo edificável tira o teto; cheias **não** bloqueiam (edificação condicionada).
4. **Uso dominante por omissão** abriu cenários em terrenos com 69 % de REN: retirado.
5. **Proibição «0 m²»** só com medidas preventivas puras (nunca com suspensão, normas provisórias, plano ou alvará). Listas com «designadamente» não são fechadas. Categorias de Sesimbra variam por unidade operativa.
6. **Cartas anteriores ao diploma** (Barreiro 1994, VFX 2009, Almada) escondem o cenário até haver decisão.
7. **Pontos junto a um limite** dão falsos «duas classes»: o ponto está exatamente na fronteira (0 m² de sobreposição); regra: ponto no limite → pedir para desenhar o terreno.
8. Auditorias Opus de 1-2 rondas apanham erros graves (registos sem geometria, ramos de compensação trocados, estacionamento de Loures: o RMEU Aviso 9890/2025/2 art. 83.º n.º 4 suspende o Anexo IV e a app estava certa, o esperado é que estava desatualizado).
9. O CI falha às vezes por rede do GitHub: `gh api -X POST repos/OWNER/REPO/actions/runs/RUN_ID/rerun-failed-jobs`.

## Armadilhas técnicas

**Ambiente de testes**
- `npm i --no-save --no-package-lock @turf/turf@7.2.0` e só depois `ln -sfn $(npm root -g)/playwright node_modules/playwright` (o npm apaga o link). `pip install shapely pyproj geopandas pyogrio XlsxWriter==3.3.5`.
- `test-aml-browser.mjs` demora ~2,5 min e não filtra testes. Para lógica nova, testar primeiro em `validate-map.mjs` (executa o `index.html` num `vm`, segundos). As funções do `index.html` estão num IIFE: não se chamam por `page.evaluate`. Erros da consulta do ponto são engolidos («não conseguiu interpretar os dados»): ver a consola «CRUS lookup failed». Para depurar: `console.log("erro-dbg …")` e ler as falhas da consola.
- `test-report-browser` monta uma página parcial: funções novas do relatório não podem depender de outros blocos. Corre-o **e verifica o código de saída** antes de cada commit.
- Os testes de navegador simulam ficheiros locais: um ficheiro de dados novo com mínimo de elementos precisa de mock em `test-aml-browser` e `test-point-browser`. O teste desliga a cópia (404 em `/data/cartografia`).
- Prova real rápida: `python3 -m http.server` na raiz + Playwright com rede real (`#aml-coord` + `requestSubmit`, ler `#lp-point-quick`). Em contentores sem acesso aos serviços algumas camadas falham («Consulta territorial incompleta»).
- Prova de 131 casos: `node recolher.mjs --saida DIR --local <cópia congelada> --workers 3-4` (~30-45 min; processos em segundo plano morrem se o turno acabar) e depois `python3 -I comparar.py DIR`. Fazê-lo a partir de um `git worktree` do commit, não da árvore em edição. Ver [trabalho/prova/motor/NOTA-INTEGRACAO-MOTOR.md](trabalho/prova/motor/NOTA-INTEGRACAO-MOTOR.md).

**Dados e regras**
- **Mudar `data/aml-pdm-parameter-rules.json` exige atualizar `lpRuleIndex`** (sha256 de [meta, regras] por concelho): `node scripts/estado-aml.mjs --write` e depois `git checkout data/aml-access-summary.json data/aml-document-library.json docs/estado-aml.md`. Sem isso as regras do concelho deixam de carregar e o `validate-map` **não** deteta; só os testes de navegador e a prova. Atualizar também as contagens no `validate-map` (cenários, proibições, regras com `envolvente`), `additionalRules` em `data/aml-document-coverage-manifest.json`, `newRuleMatches` em `data/aml-crus-designation-coverage.json` e correr `node scripts/check-legal-coverage.mjs --require-complete` (regenera `data/legal-reference-coverage.json`, que o CI compara).
- Camada nacional nova: juntar o id a `required`, a `lpSecondaryIds` (contagem em `validate-map`) e à lista `active`. `lpSecondaryIds` são as fontes cuja falha dá «Potencial condicionado»; as essenciais (CRUS, REN, RAN, municipais, lineares) suspendem.
- `aplicacao.jsonl`: datas crescentes (os eventos de 17/12 estão à frente da hora real), JSON compacto, uma linha por evento. `fila.json`: acrescentar texto no fim sem re-serializar; prioridades só P1/P2.
- URLs do DR: formato do repo `aviso/14845-2024-872471947` (sem o «-2-»). O DR é uma SPA: HTTP 200 não valida nada. PDFs completos: `https://dre.pt/application/conteudo/<id>`; atos do SNIT: `snit-mais.dgterritorio.gov.pt/SNIT/Diplomas/<ATO>.pdf`; lê com `pdftotext -layout`. Avisos de cm-seixal.pt são imagem (`pdftoppm`).
- OGC da DGT (CRUS): 429 para `offset >= 1000`; paginar por bbox (<900 elementos). O filtro `municipio` é sensível a maiúsculas por coleção. Seixal: as camadas 641/643… são a mesma tabela filtrada por TI. Certificado de infogeo.dgterritorio.gov.pt expirou a 17/12.
- SNIT API pública: `snit-sgt.dgterritorio.gov.pt/api/Instrument/GetInstrumentsAsync` (corpo com `regionsMunicipalities` e `typesSelected:[1,6,7,13,10], allTypesSelected:false`); `status` 1 = vigente.
- O extrator `build-legal-article-index.py` perde artigos que aparecem duas vezes (alteração + republicação): foi a causa das lacunas VFX 102/102-A, Moita, Sesimbra e Oeiras 60.º; textos corrigidos em `trabalho/prova/outros/legal-sections/`.
- Recolha: o contentor padrão bloqueia hosts oficiais; usar um ambiente com rede aberta. Cabeçalho honesto no `curl` (`consulta-de-solo-doc-collector`); user-agent de browser é bloqueado. Registar lacunas como «não encontrado nas fontes consultadas», nunca «não existe»; guardar sha256, data e URL.
- `www.lisboa.pt` (Cloudflare), `oeiras.pt` (517), `ssaigt.dgterritorio.pt` (certificado) e `snit-mais /SRUP/` (401) bloqueiam: não contornar.

**`index.html` (≈1 MB)**
- Não despejar excertos por regex largo: há blocos de coordenadas enormes. Usa `ugrep`/`grep -n` com contexto curto; para regex longos com acentos usa Python `re`. Patches por script Python com `assert s.count(old)==1`. Um único agente a editar o `index.html` de cada vez.
- O Agent bloqueia o turno até acabar: lançar vários agentes na mesma mensagem e só depois trabalhar; dar tarefas pequenas (os de implementação demoram 20-55 min).
- Pontos fictícios dos testes caem em planos reais (por isso os limites dos planos nos testes são trocados por fictícios).
- Depois de cada squash-merge recriar o ramo de trabalho a partir de `main` (ou `--force-with-lease`). Pedir revisão ao autor do próprio PR dá 422 (ignorar). Auto-merge não é permitido: fundir com `PUT pulls/N/merge` depois do CI.
