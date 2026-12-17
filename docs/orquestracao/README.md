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

## Passagem de turno

O objetivo comum é uma beta publicada e validada nos 18 municípios. Trabalha nas sete frentes da fila conforme dependências. Para cada município verifica ponto e parcela reais, interpretação, cálculo ou motivo da suspensão, fontes, ação seguinte e PDF. Mantém ensaios simulados separados dos reais. Uma tarefa concluída não encerra a beta. Preserva a paragem pedida para o objetivo Codex quando restarem 10% ou menos da quota semanal. Verifica no arranque e aproximadamente por hora se disponível. Não extrapoles quotas entre plataformas nem uses a troca para contornar um limite. Não publiques dados de conta.

1. Abre o mesmo repositório, confirma o destino de `origin` e executa `git status -sb`, `node scripts/pdm-turn.mjs status`. Se ocupado, só leitura. Não lances metas ou automações de escrita concorrentes. Se houver alterações ou commits divergentes, preserva-os, identifica o autor e reconcilia com o último turno antes de avançar. Nunca faças reset automático.
2. Com o turno livre e a árvore limpa, usa `git switch main`, `git pull --ff-only origin main`, `node scripts/validate-orchestration.mjs --sessao` e `git log -5 --oneline`. Consulta também PRs abertos e a última evidência das tarefas elegíveis. O resumo é derivado da fila e dos dois históricos. Retoma as dependências em falta e não refaças entregas verificadas.
3. Reserva com `node scripts/pdm-turn.mjs start codex` ou `node scripts/pdm-turn.mjs start claude`. Só avança após confirmação. Guarda o ID local e usa `node scripts/pdm-turn.mjs check ID` antes de editar ou publicar. Trabalha num ramo dedicado e mantém os subagentes no mesmo turno. O script atualiza por avanço direto o ramo técnico vazio `codex/pdm-turno` em origin. Nunca o juntes a main. Uma corrida tem um único vencedor. A reserva é cooperativa, não bloqueia editores que ignorem o protocolo.
4. Em cada entrega sincroniza alterações, testes, decisões, evidência, bloqueios e próximo passo nos ficheiros existentes. Mantém os commits no GitHub. Trabalho parcial vai para um ramo publicado e PR em rascunho com referência e SHA na retoma. Nunca publiques segredos, informação cadastral desnecessária ou ficheiros de sessão. Confirma CI, integração e Pages separadamente.
5. Para transferir, termina as delegações e processos de escrita, guarda o estado, regressa à main atualizada, confirma a árvore limpa, verifica `--sessao` e executa `node scripts/pdm-turn.mjs finish ID` no clone de origem. Confirma `status` livre. Desativa a continuação automática anterior antes de arrancar o outro cliente. Não há migração de sessões, autenticação, permissões nem metas nativas. Só o coordenador ativo liberta o turno.
6. A reserva caduca ao fim de 10 minutos sem sinal de vida. Cada `check ID` renova o sinal (no máximo um registo a cada 3 minutos). Faz `check ID` antes de cada comando demorado e, em esperas de mais de 5 minutos (testes longos, verificações do GitHub), repete-o durante a espera; `status` mostra há quanto tempo foi o último. Se a sessão cair ou atingir um limite de utilização, o outro orquestrador pode reservar com `start` depois desse prazo, e a sessão antiga perde `check` e `finish`. Ao voltar, a sessão antiga fica em leitura até reservar de novo. Para libertar antes do prazo, confirma que o coordenador anterior parou. Recupera o ID pelo sufixo do ficheiro local `pdm-turn-*` no diretório Git do checkout original, sem divulgar o conteúdo. Usa `check`, preserva o trabalho e fecha o turno nesse clone. Sem a chave local, acesso Git ou prova da paragem, mantém leitura e pede recuperação ao responsável. Nunca forces a substituição da reserva.

### Clientes e validação

- [AGENTS.md](../../AGENTS.md) é a fonte comum. [CLAUDE.md](../../CLAUDE.md) importa-a. Edita os perfis apenas em [.codex/agents](../../.codex/agents/). Executa `node scripts/agent-profiles.mjs --write` e revê o diff de [.claude/agents](../../.claude/agents/). Os nomes Claude substituem sublinhados por hífen. O gerador rejeita campos TOML não mapeados. Ao retirar ou renomear perfis, revê e remove explicitamente os derivados obsoletos. Não copies regras para memórias pessoais.
- Codex usa a configuração do projeto se confiável. Confirma modelos, esforço e concorrência efetivamente expostos. Claude Code usa perfis nativos sem modelo fixo. Em cada chamada Agent escolhe o alias disponível e, se suportado, o esforço. Usa `haiku` para extração simples, `sonnet` para execução geral, `opus` para conflitos e `fable` para problemas difíceis que justifiquem esse custo. Escala ou muda de método perante insuficiência. Seleciona entre `low`, `medium`, `high`, `xhigh`, `max` só quando compatíveis com o modelo, versão, plano e políticas. Se a chamada não permitir escolha, usa a herança apenas se adequada e regista o que ficou por confirmar. Não confundas modelo solicitado com modelo executado.
- No Claude confirma `/memory`, `/agents`, `/model` e `/effort`, incluindo sobreposições pessoais e empresariais. Não uses APIs pagas, créditos adicionais, modelos ou ferramentas de custo incerto. Se Fable exigir créditos, exclui-o. Para validar sem alterar a aplicação, pede ao perfil de auditoria o marcador nativo e depois uma leitura da próxima tarefa. Confirma modelo e esforço efetivos no cliente. O auditor Claude tem ferramentas de leitura e pesquisa. Se a revisão exigir executar código, usa um revisor independente com ambiente autorizado e isolado. Sem revisão crítica válida, mantém a conclusão em aberto.
- Requisitos comuns para retomar e testar a passagem com `node scripts/test-pdm-turn.mjs` em dois clones temporários locais — Git e Node 22. Os registos vazios de coordenação usam a identidade técnica PDM Turno apenas no comando que os cria. Para commits do projeto confirma a identidade autorizada, sem alterar a configuração global. O turno real exige acesso de leitura e escrita ao mesmo origin. PRs, CI e Pages requerem conector GitHub, CLI autenticada ou interface web. A aplicação usa as dependências do projeto, Chrome/Chromium e fontes externas conforme o teste. Verifica acessos à rede e permissões locais. Não instales ferramentas, atives faturação ou alargues permissões silenciosamente.
- Referências oficiais — [agentes Claude](https://code.claude.com/docs/en/sub-agents), [modelos e esforço](https://code.claude.com/docs/en/model-config), [importação](https://code.claude.com/docs/en/memory) e [agentes Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents).

## Escolha de inteligência

Antes de atribuir, repetir ou escalar, consulta a última evidência e as tarefas em execução. Decide se o trabalho é necessário, se um script já o resolve e se a alternativa mais simples entrega a mesma cobertura e precisão. Escolhe a capacidade mínima **suficiente** para uma conclusão completa. Uma solução que perde documentos, exceções ou rigor sai cara.

| Situação | Como trabalhar |
| --- | --- |
| Verificação objetiva, recolha ou cálculo repetível | Reutilizar código local, GIS e testes. Automatizar só quando houver vantagem concreta. |
| Leitura simples, integração corrente | Trabalhar diretamente ou usar modelo económico se a precisão for equivalente. |
| Entregas independentes com ganho de tempo | Distribuir em paralelo a execução documental, cartográfica e técnica. Escolher modelo e esforço por entrega. O orquestrador integra, resolve conflitos e mantém a fila a avançar. |
| Risco elevado, conflito de versões ou inferência complexa | Usar desde logo raciocínio robusto e auditoria independente. Confirmar fontes primárias, unidades, exceções e limites. |
| Resultado insuficiente com evidência disponível | Mudar a hipótese ou o método antes de repetir. Escalar até `max`, `ultra` ou `persistent` se suportado e justificado pelo trabalho restante. Fixar critério de paragem. |

O cliente pode expor perfis genéricos. Nesse caso transmite o essencial de [cada especialidade](../../.codex/agents/). Indica ID, resultado pretendido, fontes disponíveis, método já tentado, ficheiros editáveis e limites. Dimensiona a equipa pela independência, recursos e capacidade efetiva da sessão. Não reserves vagas sem trabalho. Liberta-os quando a entrega terminar. Um autor por ficheiro. Uma pessoa ou agente independente revê a conclusão crítica em leitura, por método próprio. Agrupa a revisão das conclusões críticas de uma mesma entrega. Repete-a se houver nova evidência, alteração material ou falha. Para alterações correntes, executa os testes proporcionais ao risco e reutiliza resultados ainda válidos. Um agente mais potente não resolve por si uma fonte inacessível.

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
