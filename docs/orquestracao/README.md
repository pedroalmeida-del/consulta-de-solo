# Operação do projeto PDM Portugal

## Estado e continuidade

Lê o [histórico inicial](historico.jsonl) e, a seguir, os [eventos da aplicação](aplicacao.jsonl). Acrescenta novos eventos apenas ao segundo ficheiro. Os dados de consumo da conta ficam fora do repositório. A decisão de âmbito e os resultados do piloto constam dos eventos da aplicação.

O orquestrador gere os pedidos a partir da conversa principal. No início de uma sessão, lê a fila e os eventos recentes e confirma o estado do Git. O estado que deve passar à sessão seguinte fica no repositório, com ligações a commits, execuções de CI, fontes ou relatórios. Usa identificadores estáveis e regista datas, nunca credenciais ou dados pessoais dispensáveis.

A [fila](fila.json) é o estado atual. As prioridades são `P0` para um bloqueio crítico ou resultado materialmente incorreto, `P1` para trabalho necessário ao próximo marco, e `P2` para melhoria planeada. Os estados são `aberta`, `em_curso`, `bloqueada`, `em_revisao` e `concluida`. Uma tarefa aberta está elegível quando todas as suas dependências constam como concluídas. Entre tarefas elegíveis, usa prioridade, impacto no próximo marco e ordem da fila. Mantém critérios verificáveis, evidências e próximo passo. Para um bloqueio, identifica exatamente a dependência, recurso ou decisão em falta.

Acrescenta aos [eventos da aplicação](aplicacao.jsonl) uma linha JSON por evento material. Os tipos são `decisao`, `tentativa`, `erro`, `bloqueio`, `evidencia` e `resultado`. Usa a data UTC, o ID da tarefa, o agente e, em chamadas relevantes a subagentes, modelo e esforço. Regista tentativas falhadas com o método e a mudança da tentativa seguinte. Corrige um registo anterior com um novo evento e preserva a sequência. Mantém os dois ficheiros no mesmo commit quando o evento altera o estado da tarefa.

Executa `node scripts/validate-orchestration.mjs --proximas` para listar trabalho acionável por prioridade e ordem da fila. Perante um bloqueio, regista o que falta e seleciona imediatamente outro item dentro do pedido ativo, sem esperar por um item dependente. Quando a evidência que desbloqueia a tarefa chegar, confirma-a e volta a pôr o item na fila. Se não houver itens autorizados elegíveis, reporta o bloqueio concreto.

Antes de delegar, consulta as threads abertas e o histórico pelo par tarefa/critério. Atribui um único responsável por método e por ficheiro. Passa os resultados já disponíveis para o próximo agente. Uma segunda execução do mesmo método requer uma hipótese nova e evidência que justifique o custo. Reserva a reprodução independente para conclusões críticas.

## Melhoria contínua da orquestração

O orquestrador pode rever autonomamente a forma de trabalhar sempre que os resultados indiquem uma oportunidade de melhorar a aplicação. O objetivo é obter mais progresso verificável por unidade de tempo e de quota, com os mesmos critérios de qualidade. Aproveita a evidência das tarefas em curso e mantém a solução mais simples que cumpra esses critérios.

1. **Identifica o problema.** Usa um caso concreto, como uma fonte mal interpretada, um teste que deixou passar uma regressão, duas recolhas iguais ou uma espera evitável. Regista o resultado de partida e define como reconhecer a melhoria. Compara, por exemplo, erros detetados, tempo até à validação ou chamadas de IA poupadas.
2. **Escolhe a menor alteração útil.** Podes criar, substituir, fundir ou eliminar perfis, alterar instruções, especializações e responsabilidades e redistribuir tarefas. Podes também substituir métodos de recolha, interpretação, validação ou auditoria. Para trabalho repetitivo, reutiliza primeiro o código existente e automatiza os passos determinísticos quando o ganho compensar a manutenção.
3. **Testa e decide.** Compara as duas abordagens no mesmo caso e verifica os critérios de aceitação e os casos de falha afetados. Usa as métricas disponíveis e explicita o que ficou por medir. Se o ganho ficar por demonstrar, simplifica ou reverte. Se a alteração afetar uma conclusão crítica ou os próprios controlos de qualidade, pede a um agente independente do autor que a verifique antes da integração.
4. **Regista e permite a reversão.** Publica cada alteração da estrutura num commit isolado no GitHub. No commit ou PR, indica o problema observado, a hipótese, os testes, os resultados, a decisão e como repor o comportamento anterior. Liga a evidência à tarefa quando aplicável. Para reverter, usa um commit de reversão e repete os testes afetados. Preserva o histórico e o trabalho alheio.

Escolhe a especialidade, o modelo e o esforço por tarefa. Ajusta o paralelismo à independência das entregas e à quota disponível. Usa apenas as vagas necessárias dentro do limite de [configuração do projeto](../../.codex/config.toml) e do cliente. Podes reavaliar o limite configurado pelo mesmo procedimento, respeitando as instruções em vigor. Ao mudar perfis, revê as tarefas atribuídas e as referências nos ficheiros e validadores. Mantém a auditoria independente de quem produziu a conclusão.

Quando uma nova funcionalidade do Codex puder resolver uma dificuldade observada, consulta a documentação oficial e confirma a disponibilidade no cliente instalado com um ensaio delimitado. Preserva os controlos de segurança, as permissões e os limites de custo em todos os ensaios e automatizações. Qualquer API ou opção com faturação adicional exige autorização do utilizador.

## Escolha de inteligência

Escolhe primeiro a especialidade, depois consulta os modelos e esforços que o cliente disponibiliza no momento. Os nomes abaixo foram confirmados no catálogo da conversa inicial e podem mudar entre clientes e contas.

| Condição | Execução inicial |
| --- | --- |
| Operação determinística e reproduzível | Código convencional, testes, GIS ou ferramenta nativa |
| Inventário, triagem e leitura simples com fontes claras | `gpt-6-luna`, `low` |
| Desenvolvimento e integração de dificuldade intermédia | `gpt-6.2-sol`, `medium` |
| Inspeção visual ou testes de interação | `gpt-6.1-terra`, `medium`, se disponível e adequado |
| Conflito material de fontes, inferência complexa ou risco significativo | `gpt-6.3-astra`, `high`, com auditoria independente nas conclusões críticas |
| Verificação difícil, com fontes suficientes e método alternativo | `xhigh` ou `max`, com hipótese, limite e condição de paragem explícitos |
| Questão excecional que continua por resolver e tem evidência acessível | Considera `ultra` se disponível, ou o máximo esforço que o cliente efetivamente exponha |
| Trabalho multietapa que precisa de autonomia para prosseguir | `persistent` em Astra compatível, com entregas intermédias, condição de paragem e orçamento observável |

Quando houver um erro ou evidência insuficiente, usa um método diferente. Exemplos incluem ir ao diploma de origem, reproduzir com geometria limpa, testar com outro conjunto de referência ou enviar o resultado a um auditor. Se a alteração de método não resolver e houver evidência suficiente, escolhe um modelo ou esforço superior. Se o que falta for uma fonte ou um direito de acesso, regista o bloqueio. Quando faltarem os modelos acima, seleciona um equivalente do catálogo ou usa o modelo herdado e explicita a escolha. Confirma que o esforço é suportado pelo modelo. Fecha os agentes concluídos quando o cliente contabilizar threads abertas. Uma auditoria crítica deve ser feita por um agente diferente do autor, com as fontes originais e um método de verificação próprio.

## Consumo e quota

Consulta a quota nativa antes e depois de usos excecionais. Regista em privado os valores efetivamente disponíveis e o seu âmbito. A percentagem da conta pode refletir arredondamento e outras sessões. Não atribuas essa diferença a uma tarefa. Os eventos de consumo do histórico inicial continuam a ser lidos para manter a compatibilidade. Não publiques novas métricas, credenciais, saldos ou identificadores de conta no GitHub.

Usa código local e contexto mínimo antes de recorrer a mais agentes. Quando a margem de quota limitar o trabalho, mantém as verificações de código e os itens independentes de menor custo e reavalia as tarefas de esforço elevado. O modo Persistent mantém o seu próprio esforço e pode usar mais quota. Termina quando atingir a condição acordada e escolhe Max para uma única verificação difícil e delimitada.

## Evidência e fecho

Cada evidência tem uma referência que outra sessão pode abrir ou executar e o resultado observado. Uma tarefa concluída tem todos os critérios satisfeitos, dependências concluídas e pelo menos uma evidência com `verificado: true` associada a cada critério. Para fechar uma tarefa crítica, regista em `auditoria` o agente `auditoria`, a identificação do revisor, a referência e o resultado `aprovado`. O validador verifica a estrutura e a rastreabilidade. O orquestrador verifica o conteúdo da evidência e a independência efetiva do auditor.

Executa `node scripts/validate-orchestration.mjs` antes de publicar alterações à fila e ao histórico. Para passar trabalho a uma sessão limpa, publica um commit que contenha a fila, os eventos relevantes, evidências e as alterações reutilizáveis. Inclui no registo do trabalho interrompido o comando ou fonte já tentados, o seu resultado e o próximo passo. Uma sessão nova deve recuperar esses dados pelo ID e pelo commit e confirmar o estado antes de avançar. Os resultados essenciais de um subagente ficam no repositório, para que a retoma não dependa da thread do agente.

O Codex local carrega a configuração de projeto num diretório confiado. A ajuda e o catálogo efetivos do cliente prevalecem no teste de disponibilidade. A conversa central e os dados em Git suportam continuidade quando abres ou retomas uma sessão. A execução depende de um pedido ativo ou de uma automação autorizada.

[Agentes do Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [Configuração de projeto](https://learn.chatgpt.com/docs/config-file/config-basic) · [Instruções AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
