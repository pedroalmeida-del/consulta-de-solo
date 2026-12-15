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
