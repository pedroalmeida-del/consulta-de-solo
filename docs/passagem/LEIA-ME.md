# Passagem do projeto «Consulta de Solo» (PDM Portugal)

Escrito a 18/12/2026 para que outra IA (outra conta Claude, o Codex ou outro agente) pegue neste projeto **só a partir deste repositório público**. Tudo o que precisas para retomar está aqui ou aponta daqui. Lê por esta ordem:

1. **Este ficheiro**: objetivo, regras do PA e como trabalhar.
2. [PRIMEIRA-HORA.md](PRIMEIRA-HORA.md): o que ler, que comandos correr e como confirmar que os testes passam (testado num clone limpo).
3. [ESTADO.md](ESTADO.md): ponto de retoma, resultados das provas, o que falta. **Atualiza-o em cada PR.**
4. [CRITERIOS-BETA.md](CRITERIOS-BETA.md): critérios objetivos e números para dar a beta como concluída (meta do PA: 90 % em todas as perguntas e concelhos).
5. [FILA-RESUMO.md](FILA-RESUMO.md): lista de trabalho ordenada e ligada à fila.
6. [DECISOES-E-ARMADILHAS.md](DECISOES-E-ARMADILHAS.md): decisões permanentes do PA, erros já cometidos, truques técnicos.
7. [COMPATIBILIDADE.md](COMPATIBILIDADE.md): turno de escrita (como funciona de facto), modelos, agentes e caminhos.
8. [SERVICOS-EXTERNOS.md](SERVICOS-EXTERNOS.md): serviços que a app usa, os que bloqueiam o contentor e as alternativas.
9. [MAOS-DO-PA.md](MAOS-DO-PA.md): o que só o PA pode fazer (registo de lacunas).
10. [MAPA-FICHEIROS.md](MAPA-FICHEIROS.md): o trabalho de apoio copiado para [trabalho/](trabalho/), o que ficou de fora e como regenerar.
11. Depois, os ficheiros operacionais que já existiam: [AGENTS.md](../../AGENTS.md), [docs/orquestracao/README.md](../orquestracao/README.md), [fila.json](../orquestracao/fila.json) (a fila, com critérios), [aplicacao.jsonl](../orquestracao/aplicacao.jsonl) (diário de decisões; os últimos eventos são o ponto de retoma) e os registos de lacunas em [docs/](..).

«PA» é o dono do projeto (Pedro Almeida). Escreve em português europeu, de forma simples. Responde-lhe sempre em português europeu.

## O que é a app

**Consulta de Solo** é uma ferramenta de pré-viabilidade imobiliária para os **18 municípios da Área Metropolitana de Lisboa (AML)**: Alcochete, Almada, Amadora, Barreiro, Cascais, Lisboa, Loures, Mafra, Moita, Montijo, Odivelas, Oeiras, Palmela, Seixal, Sesimbra, Setúbal, Sintra e Vila Franca de Xira. O Porto está em espera até o PA dizer.

- Site público: <https://pedroalmeida-del.github.io/consulta-de-solo/> (GitHub Pages, a partir de `main`).
- Pilha: um `index.html` grande (≈1 MB; Leaflet, VectorGrid, turf, proj4), dados em `data/` (JSON, GeoJSON, textos legais), scripts `scripts/*.mjs|py`, GitHub Actions (`.github/workflows/`). Não há servidor: tudo corre no navegador e em serviços públicos (CRUS/DGT, SNIT, APA, ICNF, serviços municipais) mais cópias próprias em `data/cartografia/`.
- «PDM» = Plano Diretor Municipal. A app diz a classe do solo do PDM e vai muito além: regras, condicionantes, planos, loteamentos, capacidade, estacionamento e se é preciso reunião na câmara.

## Objetivo

Concluir uma **beta profissional e rigorosamente validada** para os 18 concelhos. Não é aumentar código ou documentação.

**A ficha** (no ecrã e no PDF) tem de ser simples, dinâmica e sem informação redundante e dizer:

- o que se pode construir, quantos m² e quantos fogos;
- que condicionantes existem;
- que documentação pedir e a quem;
- se é preciso reunião na câmara.

Quando falta um dado, a ficha diz **que documento falta e a quem pedi-lo**. Nunca deduz «não há» pela ausência de resposta.

**Beta validada** = as **7 respostas** (classe do solo, regras, condicionantes, planos, loteamentos, capacidade, estacionamento) testadas com **terrenos reais nos 18 concelhos**, mais a resposta «reunião na câmara?». A medida é a prova descrita em [ESTADO.md](ESTADO.md).

**Visão do PA (17-18/12/2026):** uma **ferramenta de decisão imobiliária** que faz em cinco minutos grande parte da preparação de uma reunião na câmara. Não substitui a câmara: leva o utilizador à reunião a saber exatamente o que falta confirmar. O utilizador vê o potencial do terreno, experimenta alternativas (simulador: tipologias, área por fogo, pisos, caves, lugares → área bruta de construção, fogos, lugares, fator limitativo) e percebe o que limita o investimento. Privilegiar regras executáveis (com base de cálculo, condições e exceções), fator limitativo, cedências, cenários e perguntas adaptativas. Semáforo sem falsa certeza (quatro estados, nunca um «viável» verde). Fundamentos legais recolhidos num botão («Porquê?»). **Nunca afirmar superioridade sobre concorrentes sem prova com terrenos reais.**

## Regras de trabalho (permanentes)

- **Um único orquestrador com escrita de cada vez** (Codex ou Claude). Antes de editar: `node scripts/pdm-turn.mjs status`; para escrever: `node scripts/pdm-turn.mjs start claude` (ou `codex`) a partir de `main` limpa e sincronizada, guarda o ID, renova com `check ID` (a reserva caduca aos **10 minutos** sem sinal) e liberta com `finish ID`. A reserva vive num ramo remoto do GitHub (`codex/pdm-turno`) e a chave fica só no `.git` do clone que a pediu: ver [COMPATIBILIDADE.md](COMPATIBILIDADE.md). Se ocupado, só leitura. Detalhe em [AGENTS.md](../../AGENTS.md) e no manual.
- **Ao retomar depois de qualquer pausa**, antes de editar: estado do turno, `git log` e `git diff` de `main`, fila, últimos eventos de `aplicacao.jsonl` e registo de lacunas. O outro orquestrador pode ter trabalhado.
- **Trabalhar sem parar entre passos** enquanto houver tarefas úteis e quota. Perante um bloqueio: procurar alternativa ou passar a outra tarefa independente. Só envolver o PA para informação, autorização ou decisão realmente indispensável.
- **Não contactar nem enviar nada a entidades externas** (câmaras, CCDR, etc.) sem autorização expressa do PA, que por agora **não** a deu. Rascunhos para o PA rever e enviar em nome próprio são aceitáveis.
- **Não gastar dinheiro** nem usar APIs ou ferramentas com faturação adicional.
- **Ser autocrítico e autodidata**: rever o próprio trabalho, aprender o que faltar (legislação, PDM, fontes) e, se o objetivo ou o plano se revelarem errados, ajustá-los e explicar.
- **Auditoria independente** (outro agente/modelo, que abre o diploma **em vigor**, não o texto guardado no repo) para qualquer conclusão crítica de cartografia, legislação, interpretação urbanística, capacidade ou alterações dos controlos de qualidade. Nesta casa as auditorias apanharam sempre erros reais.
- **Registo de lacunas** ([docs/registo-lacunas.csv](../registo-lacunas.csv), Excel gerado e histórico): só bloqueios reais, tentados várias vezes por métodos diferentes, em que o PA pode desbloquear (coluna «o que preciso que faças»). Ordenar por impacto e depois por dificuldade decrescente. O que se resolve sozinho vai para a fila interna, nunca para o registo. Resolvidos passam ao histórico com quem os resolveu e modelo/esforço. Regenerar com `python scripts/registo-lacunas.py` e `--check` (XlsxWriter 3.3.5).
- **Reutilização de dados**: o PA declarou em 17/12/2026 ter autorização para reutilizar dados dos 18 municípios, DGT, APA, CCDR (e, a 17/12, todas as entidades, incluindo ICNF), com alojamento próprio, transformação, publicação e uso comercial: [docs/autorizacao-reutilizacao-dados.md](../autorizacao-reutilizacao-dados.md). Mantém sempre a atribuição da fonte, a validação cartográfica e a privacidade. Ignorar TLS é permitido só em descargas pontuais com validação de conteúdo, nunca no runtime da app.
- **Poupar quota**: scripts e processamento em lote, modelos económicos para recolha, modelo forte só para interpretação de regras e revisão final; poucas tarefas em paralelo; nunca reler o `index.html` inteiro (usar pesquisas curtas, ver as armadilhas).
- **Privacidade**: casos de clientes do PA nunca entram no repositório (público). Esta passagem exclui-os de propósito.
- **Verificar a publicação antes de a anunciar**: depois de um merge, confirmar no site publicado (por exemplo `grep` de uma função nova no `index.html` publicado).

### Modelos, esforço e quota (como se tem feito)

- Interpretação de regras e revisão final: o modelo mais forte disponível (até aqui Fable 5.2, depois Opus 5.5). Recolha documental mecânica e testes: modelo económico (Sonnet). Auditores independentes: Opus.
- O PA está num plano Max e é sensível ao consumo. Regra dele: se a quota de um modelo chegar a ~10 %, mudar de modelo; se as duas chegarem a ~10 %, entregar o que existe. Nunca mais de 2 threads com o modelo mais caro abertos ao mesmo tempo. Um único thread de desenvolvimento (um só turno de escrita); trocá-lo por um novo, com contexto limpo, depois de cada lote grande, deixando o estado em `aplicacao.jsonl` e na fila.
- Contextos de 1M de tokens a reler o `index.html` esgotaram quota: evitar.

### Turno Codex / Claude

Os dois orquestradores partilham o repositório. A reserva está em `.git` do clone de quem a pediu e é lida pelo `pdm-turn.mjs`. Enquanto o outro tem o turno, trabalha fora do repositório nas áreas menos desenvolvidas (documentação, loteamentos, cartografia, validação de casos reais) e entrega por notas de integração. Quando tens o turno, assumes o desenvolvimento, revês criticamente o existente e integras os resultados validados mantendo a compatibilidade entre plataformas. Nunca inicies o outro orquestrador como subagente.

## Como começar

Segue [PRIMEIRA-HORA.md](PRIMEIRA-HORA.md). Em resumo: clone, `pdm-turn status`, `validate-orchestration --sessao`, testes do CI, ler ESTADO e os últimos eventos, reservar o turno, trabalhar num ramo, PR, CI, squash, confirmar o site, **atualizar ESTADO.md e `aplicacao.jsonl`**, libertar o turno.
