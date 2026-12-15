# Validação da orquestração

Ensaio de 15 de dezembro de 2026 no checkout Windows de `pedroalmeida-del/consulta-de-solo`, com `codex-cli 0.178.0-alpha.5`, sessão autenticada via ChatGPT e Node `22.22.2`. O checkout iniciou a partir de `46b73a5`. O ensaio usou o cliente nativo e ferramentas locais. A configuração de confiança foi aplicada apenas ao diretório do projeto.

## Configuração

O cliente identificou os tipos `documentacao`, `cartografia`, `legislacao`, `interpretacao_urbanistica`, `capacidade_construtiva`, `desenvolvimento`, `design` e `auditoria` na ferramenta de delegação. O teste funcional usou `documentacao` com `gpt-6-luna` e esforço `low`. O filho devolveu `PDM-PERFIL-DOCUMENTACAO`, instrução presente no seu TOML e ausente do pedido do ensaio.

Reprodução com `codex login status` e `codex exec --strict-config --sandbox read-only --json --model gpt-6.2-sol` a partir do checkout confiado. Pede a criação pelo tipo `documentacao`, indica explicitamente modelo e esforço e pede o marcador de perfil sem o escrever no prompt. A primeira execução sem confiança ignorou a configuração local. Depois de aplicar confiança ao projeto, a configuração estrita carregou-a.

## Delegação

O teste CLI persistente usou `codex exec --strict-config --enable multi_agent_v2 --sandbox read-only --json --model gpt-6.2-sol`. Mantendo três subagentes abertos, a quarta tentativa devolveu `collab spawn failed: agent thread limit reached`. O registo JSON mostrou três chamadas `spawn_agent` concluídas e as interações subsequentes. Cada agente devolveu o seu identificador recebido depois da criação, respetivamente `PDM001-DOC-71C`, `PDM001-A-42F` e `PDM001-B-93K`. A execução anterior no modo padrão, após confiar no projeto e iniciar os filhos com contexto novo, também rejeitou a quarta criação. O ensaio efémero com herança de contexto tinha falhado por indisponibilidade do histórico. O modo persistente removeu esse erro.

Na conversa principal, a triagem documental usou `gpt-6-luna` com esforço `low`. A verificação independente passou para `gpt-6.3-astra` com esforço `high` após a primeira avaliação e usou testes de casos-limite. O auditor recebeu `EVID-PDM-847` após a delegação e devolveu-o com os resultados. A verificação cartográfica, com `gpt-6.2-sol` e `medium`, e a retoma de contexto, com `gpt-6-luna` e `low`, também devolveram a referência depois de a receber. O estado nativo mostrou os três subagentes em execução simultânea.

## Continuidade

Um agente novo na conversa principal, iniciado com `fork_turns=none`, leu `AGENTS.md`, o manual, a fila e o histórico através do checkout. Identificou `PDM-001`, o próximo passo então registado e `PDM-002` bloqueada pela dependência ainda por concluir. O teste foi só de leitura.

Um processo CLI novo e sem histórico obteve o mesmo resultado a partir da fila e da última linha do histórico transmitidas pela entrada padrão de `codex exec --strict-config --sandbox read-only --json --model gpt-6-luna -`. O processo CLI invocado por outro processo Windows falhou ao tentar criar a sua própria ferramenta de shell, com `registered Core process has no package identity`, incluindo com o executor alternativo. O processo chamador leu diretamente os dois ficheiros do checkout. A leitura direta pelo agente isolado na conversa principal e a transferência dos mesmos ficheiros para o processo independente passaram.

## Integridade

`node scripts/validate-orchestration.mjs` validou a fila. A reprodução em memória confirmou a rejeição de ciclos, datas impossíveis, dependências abertas em execução ou revisão e fecho sem evidência. A auditoria reproduziu dois casos-limite e as correções foram testadas de novo. `node scripts/validate-map.mjs` passou, incluindo 928 casos de regras e 1 812 casos de designação. O código e os dados da app não fazem parte das alterações.

## Revisão com o caso real de Setúbal

A triagem com Luna/low identificou o objeto CRUS `202405`, o Aviso n.º 24171/2026/2 e a diferença de datas. Os registos documentais também indicavam metadados REN em falta e erro WMS em Alcochete. A informação disponível permitia avançar em Setúbal enquanto a confirmação de incidência REN em Alcochete ficava por fazer. [Auditoria documental](../../data/aml-document-coverage-audit.json)

O agente Astra/Max recuperou a camada CRUS por HTTPS depois de o navegador de pesquisa e o DNS do shell isolado falharem. A resposta em CRS84 devolveu um único objeto, cujo ponto `[-8.8300833325992, 38.53721645787658]` está a cerca de 119 m da fronteira. O agente repetiu a verificação por número de enrolamento e cruzamento horizontal. O controlo num vértice partilhado devolveu três objetos, `201999`, `202132` e `202405`. É um caso reproduzível de ambiguidade na fronteira. [Ponto interior](https://ogcapi.dgterritorio.gov.pt/collections/crus/items?bbox=-8.8300933325992,38.53720645787658,-8.8300733325992,38.53722645787658&limit=100&f=json) · [Controlo de fronteira](https://ogcapi.dgterritorio.gov.pt/collections/crus/items?bbox=-8.829878725267022,38.538457401219746,-8.829878705267022,38.538457421219746&limit=100&f=json)

Astra/Persistent executou duas etapas numa delegação delimitada. Primeiro leu a alteração e a republicação do PDM de Setúbal. Depois testou a composição do filtro de versão e do cenário de operação com seis controlos. A publicação altera o artigo 123.º e a planta C2.1, e a classificação CRUS observada tem data de origem de 28/01/2025. O teste com essa data suspendeu o cálculo nos três tipos de operação ensaiados. O teste fictício com data alinhada manteve o índice de referência restrito às operações previstas no artigo 123.º, n.º 8. Para qualquer conclusão que envolva uma parcela, falta confirmar a C2.1 eficaz, o perímetro, as condicionantes, o título e a operação concreta. [Diário da República](https://diariodarepublica.pt/dr/detalhe/aviso/24171-2026-1175177087) · [Município de Setúbal](https://www.mun-setubal.pt/atividade-municipal/urbanismo/pdm/)

O ensaio verifica a delegação com `persistent` no catálogo desta sessão. A ativação contínua da conversa raiz é um controlo separado do cliente. [Modo Persistent](https://learn.chatgpt.com/docs/long-running-work)

A verificação Astra/Ultra abordou a lacuna cartográfica atual por uma fonte diferente. Localizou a nova C2.1 no portal municipal e confirmou que o TIFF é georreferenciado em ETRS89 / Portugal TM06 (`EPSG:3763`). O ponto CRUS projetado cai no pixel `(10061, 2994)`, com índices começados em zero e origem no canto superior esquerdo. Isso torna viável o confronto direto da planta eficaz com uma geometria conhecida. A incidência no perímetro e a leitura da classe pela legenda continuam a exigir verificação própria. [C2.1 publicada pelo Município](https://www.mun-setubal.pt/wp-content/uploads/2026/10/C2.1-Classificacao-e-Qualificacao-do-Solo.tif)

## Fila, retoma e medição de consumo

A verificação independente executou 21 cenários em memória. A fila suprimiu um P0 bloqueado e o dependente desse item, manteve trabalho independente e respeitou a prioridade e a ordem dentro dela. A auditoria encontrou e verificou a correção de métricas inválidas aceites quando fornecidas junto a métricas válidas. A triagem documental, a consulta geométrica e a interpretação tiveram entregas distintas. A auditoria repetiu os testes da fila e verificou a propagação de dados parciais no código da aplicação.

Um processo CLI sem histórico recebeu a fila acionável e os últimos eventos. Uma primeira chamada expandiu incorretamente as matrizes PowerShell para `System.Object[]`. A segunda enviou cada bloco de linhas como texto e recuperou corretamente o próximo passo, o bloqueio de Alcochete, a alternativa em Setúbal, os esforços e a tarefa independente PDM-002. A correção aplicou-se ao transporte do contexto. O ficheiro completo continua a ser a referência para informação fora do excerto.

A ferramenta de quota reportou 0% nas duas leituras de uma janela de 10 080 minutos. O contador tem âmbito de conta e não permite atribuir gasto a um agente. A emissão `turn.completed` do CLI forneceu contadores por turno para as duas chamadas de retoma. Esses valores estão separados do indicador da conta no histórico. O ensaio usou Codex autenticado via ChatGPT. [Histórico](historico.jsonl) · [Leituras de consumo no Codex](https://learn.chatgpt.com/docs/app-server)
