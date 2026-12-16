# Operação do PDM Portugal

## Estado e continuidade

Ordem de trabalho da beta da AML, revista em 16/12/2026

1. Cartografia e condicionantes (PDM-008, PDM-017).
2. Loteamentos e títulos (PDM-018 e, se desbloqueadas, PDM-007 e PDM-010).
3. Estacionamento e fogos (PDM-014).
4. Capacidade construtiva e comparação de cenários (PDM-019).
5. Interface, utilização em telemóvel e PDF (PDM-016).
6. Auditoria final e entrega nos 18 municípios (PDM-016).

Esta ordem orienta a escolha de trabalho elegível. Mantém a validação de cada alteração, incluindo auditoria independente nas conclusões críticas. Se uma fonte estiver bloqueada, avança primeiro noutra tarefa da mesma fase e depois na seguinte.

Para cada lacuna material regista a referência oficial e o âmbito verificável (município, camada, geometria, processo ou lote). Mantém a mesma explicação curta e a ligação na consulta e no PDF. Recalcula falhas temporárias em cada consulta. Para documentos identificados sem acesso ou com ligação errada, conserva o aviso até obter, validar e integrar o documento. Testa o caso afetado, o vizinho sem incidência e a recuperação da fonte. Prossegue as tarefas independentes.

Quando chegar uma sugestão durante a execução, associa-a à tarefa da fase adequada, acrescentando apenas o critério ou passo que faltar. Cria outro item só se a entrega for independente. Continua o trabalho em curso até à validação ou bloqueio e escolhe então a próxima tarefa por prioridade, dependências e impacto. Um pedido de estado não muda a ordem. Atende logo a correções que invalidem o trabalho atual, riscos críticos, limites de custo e instruções explícitas de paragem ou mudança de prioridade.

A conversa principal coordena o desenvolvimento da aplicação nos 18 municípios da AML. Confirma `git status --short --branch` e executa `node scripts/validate-orchestration.mjs --sessao`. O resumo mostra trabalho elegível, bloqueios, última observação e próximo passo. Para consumir apenas a lista ordenada usa `--proximas`. Consulta eventos pelo ID quando for preciso esclarecer uma decisão.

A [fila](fila.json) conserva o estado e os critérios de aceitação. P0 é uma falha crítica, P1 é necessário para o próximo marco e P2 é melhoria planeada. Ordena por prioridade e depois por impacto, usando a posição na fila como desempate. Uma tarefa em `aberta`, `em_curso` ou `em_revisao` só é elegível com dependências concluídas. Uma tarefa `bloqueada` identifica o impedimento e a alternativa. Procura outro método ou fonte e passa ao próximo item independente. Só retoma a tentativa inicial perante informação nova.

Regista em [aplicacao.jsonl](aplicacao.jsonl) só mudanças relevantes, com data UTC, tarefa, tipo, agente, descrição e referência. Usa `decisao`, `tentativa`, `erro`, `bloqueio`, `evidencia` ou `resultado`. Em delegações relevantes identifica modelo e esforço. Evita transcrições e relatórios repetidos. Liga a prova existente. Preserva o [histórico inicial](historico.jsonl) e corrige por novo evento. Regista no mesmo commit o estado alterado e a sua razão.

## Escolha de inteligência

Antes de atribuir, repetir ou escalar, consulta a última evidência e as tarefas em execução. Decide se o trabalho é necessário, se um script já o resolve e se a alternativa mais simples entrega a mesma cobertura e precisão. Escolhe a capacidade mínima **suficiente** para uma conclusão completa. Uma solução que perde documentos, exceções ou rigor sai cara.

| Situação | Como trabalhar |
| --- | --- |
| Verificação objetiva, recolha ou cálculo repetível | Reutilizar código local, GIS e testes. Automatizar só quando houver vantagem concreta. |
| Leitura simples, integração corrente | Trabalhar diretamente ou usar modelo económico se a precisão for equivalente. |
| Entregas independentes com ganho de tempo | Distribuir em paralelo a execução documental, cartográfica e técnica. Escolher modelo e esforço por entrega. O orquestrador integra, resolve conflitos e mantém a fila a avançar. |
| Risco elevado, conflito de versões ou inferência complexa | Usar desde logo raciocínio robusto e auditoria independente. Confirmar fontes primárias, unidades, exceções e limites. |
| Resultado insuficiente com evidência disponível | Mudar a hipótese ou o método antes de repetir. Escalar até `max`, `ultra` ou `persistent` se suportado e justificado pelo trabalho restante. Fixar critério de paragem. |

O cliente pode expor perfis genéricos. Nesse caso transmite o essencial de [cada especialidade](../../.codex/agents/). Indica ID, resultado pretendido, fontes disponíveis, método já tentado, ficheiros editáveis e limites. Usa até três lugares conforme o [limite do projeto](../../.codex/config.toml) e a capacidade disponível. Liberta-os quando a entrega terminar. Um autor por ficheiro. Uma pessoa ou agente independente revê a conclusão crítica em leitura, por método próprio. Agrupa a revisão das conclusões críticas de uma mesma entrega. Repete-a se houver nova evidência, alteração material ou falha. Para alterações correntes, executa os testes proporcionais ao risco e reutiliza resultados ainda válidos. Um agente mais potente não resolve por si uma fonte inacessível.

## Melhoria contínua da orquestração

1. Identifica um problema observado ou oportunidade relevante. Aproveita provas do trabalho corrente. Se não existir ganho esperado, continua a aplicação.
2. Escolhe a menor mudança útil. Podes criar, redefinir, fundir ou eliminar perfis, rever paralelismo e métodos, experimentar funcionalidades documentadas do Codex ou automatizar trabalho repetido. Confirma o suporte no cliente antes de depender de uma funcionalidade.
3. Testa o caso que motivou a mudança, a recuperação e os riscos introduzidos. Reutiliza testes já válidos para o mesmo código e ambiente. Se muda o controlo de qualidade, obtém revisão independente. Uma poupança que reduz o rigor invalida a mudança.
4. Isola a alteração num commit. No GitHub deixa motivação, evidência, limites e como reverter, sem duplicar o relatório. Se o ganho não se confirmar, simplifica ou reverte. Termina a revisão e regressa ao produto.

## Consumo e segurança

Mede apenas quando o resultado puder alterar uma decisão concreta, como ajustar o paralelismo perante um limite. Evita sondagens de rotina. Regista em privado só o necessário e distingue métricas da conta das da tarefa. Não publiques credenciais, dados pessoais dispensáveis ou métricas de conta. Não uses opções com faturação adicional sem autorização. Respeita os controlos de acesso e a licença de cada fonte.

## Evidência e fecho

Confirma os critérios de cada tarefa. Só passa a `concluida` quando as dependências estiverem satisfeitas, cada critério tiver evidência reproduzível com `verificado: true` e houver evento de resultado. Para tarefas críticas regista em `auditoria` o perfil, revisor independente, referência e parecer aprovado. O validador confirma a estrutura. O orquestrador verifica o conteúdo e a independência efetiva.

- Distingue cobertura de referências, vigência jurídica, interseção cartográfica e legitimidade para calcular. Um ensaio com dados reproduzidos não prova disponibilidade em produção.
- Ao estimar fogos, verifica também estacionamento por uso, tipologia ou área, a componente pública e a possibilidade de implantar lugares. Testa uma e duas caves, números fracionários e situações em que a regra ou a localização impedem o cálculo. Não transfiras rácios ou critérios de arredondamento entre municípios.
- Ao alterar diplomas ou o catálogo, revê as diferenças do índice, os excertos e os destinos no Diário da República. Atualiza o relatório com `node scripts/check-legal-coverage.mjs --require-complete`. A recolha externa também admite execução manual. O artefacto é um candidato sujeito a revisão e integração por pedido de alteração no GitHub. Nunca o publiques diretamente.
- Executa os testes relevantes para a alteração. Antes de publicar valida a fila. Verifica o commit integrado e a [página pública](https://pedroalmeida-del.github.io/consulta-de-solo/). Distingue a versão da app da disponibilidade dos serviços municipais.
- Enquanto houver trabalho elegível e recursos no pedido ativo, avança. Pede intervenção apenas por informação, autorização ou decisão material indispensável. Uma retoma depende de uma sessão ativa ou de automação autorizada.
- Comunica ao utilizador em cada sessão o que ficou verificado e publicado, dificuldades, próxima alternativa e plano aproximado. Estima as sessões até um marco definido com base no trabalho por fazer e no ritmo observado. Separa esperas externas e revê o intervalo quando a evidência mudar.

[Agentes do Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [Configuração](https://learn.chatgpt.com/docs/config-file/config-basic) · [Instruções AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
