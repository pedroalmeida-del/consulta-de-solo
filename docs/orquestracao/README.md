# Operação do projeto PDM Portugal

## Estado e continuidade

O orquestrador gere os pedidos a partir da conversa principal. No início de uma sessão, lê a fila e os eventos recentes e confirma o estado do Git. O estado que deve passar à sessão seguinte fica no repositório, com ligações a commits, execuções de CI, fontes ou relatórios. Usa identificadores estáveis e regista datas, nunca credenciais ou dados pessoais dispensáveis.

A [fila](fila.json) é o estado atual. As prioridades são `P0` para um bloqueio crítico ou resultado materialmente incorreto, `P1` para trabalho necessário ao próximo marco, e `P2` para melhoria planeada. Os estados são `aberta`, `em_curso`, `bloqueada`, `em_revisao` e `concluida`. Uma tarefa aberta está elegível quando todas as suas dependências constam como concluídas. Entre tarefas elegíveis, usa prioridade, impacto no próximo marco e ordem da fila. Mantém critérios verificáveis, evidências e próximo passo. Para um bloqueio, identifica exatamente a dependência, recurso ou decisão em falta.

O [histórico](historico.jsonl) acrescenta uma linha JSON por evento material. Tipos aceites: `decisao`, `tentativa`, `erro`, `bloqueio`, `evidencia` e `resultado`. Usa a data UTC, o ID da tarefa, o agente e, em chamadas relevantes a subagentes, modelo e esforço. Regista tentativas falhadas com o método e a mudança da tentativa seguinte. Corrige um registo anterior com um novo evento e preserva a sequência. Mantém os dois ficheiros no mesmo commit quando o evento altera o estado da tarefa.

## Escolha de inteligência

Escolhe primeiro a especialidade, depois consulta os modelos e esforços que o cliente disponibiliza no momento. Os nomes abaixo foram confirmados no catálogo da conversa inicial e podem mudar entre clientes e contas.

| Condição | Execução inicial |
| --- | --- |
| Operação determinística e reproduzível | Código convencional, testes, GIS ou ferramenta nativa |
| Inventário, triagem e leitura simples com fontes claras | `gpt-6-luna`, `low` |
| Desenvolvimento e integração de dificuldade intermédia | `gpt-6.2-sol`, `medium` |
| Inspeção visual ou testes de interação | `gpt-6.1-terra`, `medium`, se disponível e adequado |
| Conflito material de fontes, inferência complexa ou risco significativo | `gpt-6.3-astra`, `high`, com auditoria independente nas conclusões críticas |
| Verificação difícil com informação suficiente após mudança de método | Aumenta para `xhigh` se suportado e justificado pelo impacto |

Quando houver um erro ou evidência insuficiente, usa um método diferente. Exemplos incluem ir ao diploma de origem, reproduzir com geometria limpa, testar com outro conjunto de referência ou enviar o resultado a um auditor. Se a alteração de método não resolver e houver evidência suficiente, escolhe um modelo ou esforço superior. Se o que falta for uma fonte ou um direito de acesso, regista o bloqueio. Quando faltarem os modelos acima, seleciona um equivalente do catálogo ou usa o modelo herdado e explicita a escolha. Confirma que o esforço é suportado pelo modelo. Mantém o limite de três agentes e fecha os concluídos quando o cliente contabilizar threads abertas. Uma auditoria crítica deve ser feita por um agente diferente do autor, com as fontes originais e um método de verificação próprio.

## Evidência e fecho

Cada evidência tem uma referência que outra sessão pode abrir ou executar e o resultado observado. Uma tarefa concluída tem todos os critérios satisfeitos, dependências concluídas e pelo menos uma evidência com `verificado: true` associada a cada critério. Para fechar uma tarefa crítica, regista em `auditoria` o agente `auditoria`, a identificação do revisor, a referência e o resultado `aprovado`. O validador verifica a estrutura e a rastreabilidade. O orquestrador verifica o conteúdo da evidência e a independência efetiva do auditor.

Executa `node scripts/validate-orchestration.mjs` antes de publicar alterações à fila e ao histórico. Para passar trabalho a uma sessão limpa, guarda a fila, o histórico e as evidências num ramo disponível. Uma sessão nova deve conseguir identificar um próximo item elegível, as suas dependências e o critério para avançar a partir desses ficheiros.

O Codex local carrega a configuração de projeto num diretório confiado. A ajuda e o catálogo efetivos do cliente prevalecem no teste de disponibilidade. A conversa central e os dados em Git suportam continuidade quando abres ou retomas uma sessão. A execução depende de um pedido ativo ou de uma automação autorizada.

[Agentes do Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [Configuração de projeto](https://learn.chatgpt.com/docs/config-file/config-basic) · [Instruções AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
