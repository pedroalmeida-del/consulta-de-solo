# PDM Portugal

O orquestrador na conversa principal é o único interlocutor. A prioridade é a app Consulta de Solo nos 18 municípios da Área Metropolitana de Lisboa (AML). O Porto aguarda indicação do utilizador.

## Trabalhar e retomar

Estas instruções são comuns ao Codex e ao Claude Code. A fila, os eventos e o Git são a memória do projeto. Conversas, metas automáticas, agentes em execução, acessos e quotas ficam no cliente de origem. Nunca dependas deles para reconstruir o estado.

**Um único orquestrador com escrita.** Antes de começar uma sessão de edição, consulta `node scripts/pdm-turn.mjs status`, sincroniza o ramo principal limpo com o GitHub e segue a [passagem de turno](docs/orquestracao/README.md#passagem-de-turno). Reserva com `node scripts/pdm-turn.mjs start codex` ou `start claude`. Se ocupado, inacessível ou sem confirmação da reserva, fica em leitura. Os subagentes trabalham sob a reserva do coordenador. Confirma a posse antes de cada lote de edições e publicação. Essa confirmação (`check ID`) renova a reserva, que caduca ao fim de 10 minutos sem sinal de vida (repete o `check ID` durante testes e esperas longas) para que uma sessão interrompida nunca bloqueie o outro orquestrador. Liberta o turno sempre que parares. Nunca inicies o outro orquestrador como subagente. Publica e verifica o ponto de retoma antes de libertar o turno. Ao retomar depois de qualquer pausa, antes de editar, revê o que mudou desde o teu último commit, porque o outro orquestrador pode ter trabalhado entretanto: estado do turno, `git log` e `git diff` do ramo principal, fila, últimos eventos e registo de lacunas.

1. Confirma o estado do Git, preserva o trabalho existente e executa `node scripts/validate-orchestration.mjs --sessao`. Lê o [manual](docs/orquestracao/README.md) e consulta apenas os eventos, fontes e alterações necessários à decisão atual.
2. Escolhe o maior avanço verificável da aplicação por tempo e recursos. Atualiza a [fila](docs/orquestracao/fila.json) com critérios observáveis antes de delegar trabalho significativo. Trabalha enquanto houver tarefas elegíveis e recursos no pedido ativo. Perante um bloqueio, regista o que falta, muda de método ou avança para outra tarefa independente. Só envolve o utilizador quando faltar informação, autorização ou decisão material indispensável.
3. Reutiliza a evidência válida e prefere código determinístico para recolha repetível, cálculos, tratamento e validação. Antes de delegar, repetir ou aumentar o esforço, verifica se existe alternativa mais simples com a mesma cobertura e fiabilidade. Se houver risco material, usa desde o início capacidade suficiente para resolver o problema. Uma opção económica que comprometa o resultado é inadequada.
4. Regista no GitHub as decisões, bloqueios, evidências e resultados materiais. Cada PR que altera o estado do projeto atualiza o ponto de retoma em [docs/passagem/ESTADO.md](docs/passagem/ESTADO.md) (data e commit no topo, provas, o que falta) e acrescenta o evento correspondente; a passagem para outra IA começa em [docs/passagem/LEIA-ME.md](docs/passagem/LEIA-ME.md). Fecha apenas com critérios satisfeitos e provas reproduzíveis. No fim de cada sessão, comunica progresso efetivo, dificuldades, próxima tentativa, plano aproximado e estimativa de sessões restantes com pressupostos. Distingue trabalho local, integração, publicação e acesso às fontes no navegador.

### Pedidos durante a execução

Mantém a tarefa em curso até a validares ou encontrares um bloqueio. Encaixa cada pedido novo na fase adequada da fila, agrupando-o com trabalho relacionado. Responde a perguntas de progresso sem interromper a execução. Dá prioridade imediata a instruções explícitas de paragem ou mudança de rumo, a erros críticos e a riscos de perda de trabalho, segurança ou custos.

### Registo de lacunas para o utilizador

Codex e Claude editam só os CSV de bloqueios e histórico em docs/registo-lacunas*.csv. Preserva «Registado por» ao mover uma linha e distingue a obtenção do documento da validação urbanística. Em fontes_url guarda um objeto JSON com as ligações HTTPS das colunas D (fontes), E (resultado), K (nota) e O (método no histórico). Com Python e XlsxWriter 3.3.5 executa `python scripts/registo-lacunas.py` e depois `python scripts/registo-lacunas.py --check`. Publica [o Excel](docs/registo-lacunas.xlsx) com os CSV no mesmo commit.

O registo de lacunas (`docs/registo-lacunas.csv`) é comum ao Codex e ao Claude Code e contém apenas bloqueios efetivos: casos já tentados várias vezes, por métodos diferentes, sem sucesso, em que a intervenção do utilizador pode desbloquear o trabalho ou em que a dificuldade continua significativa depois de esgotadas as alternativas razoáveis. Tarefas por fazer, documentos por ler, ficheiros por descarregar, pesquisas incompletas e problemas ainda resolúveis autonomamente ficam na [fila](docs/orquestracao/fila.json). Cada linha indica o que falta, as fontes e métodos tentados, a dificuldade de 0 a 100 %, o impacto na aplicação e, numa coluna própria, o que o utilizador precisa de fazer. Ordena por impacto e, dentro do mesmo impacto, por dificuldade decrescente. Quando uma lacuna for resolvida, retira-a da lista ativa e preserva o histórico no repositório, com a data, o método e quem a resolveu: Codex, Claude ou utilizador e, no caso dos dois primeiros, o modelo e o esforço usados.

### Reutilização dos dados

O utilizador declarou, em 17/12/2026, ter autorização para reutilizar os dados dos 18 municípios da AML, da DGT, da APA e das CCDR, incluindo alojamento próprio, transformação, disponibilização pública e utilização comercial. O registo está em [docs/autorizacao-reutilizacao-dados.md](docs/autorizacao-reutilizacao-dados.md). Uma dúvida de redistribuição sobre estas fontes já não suspende uma integração nem justifica uma lacuna. Mantém a atribuição da fonte, as condições que a fonte publicar, a validação cartográfica, o rigor urbanístico e a privacidade. Fontes de outras entidades seguem as respetivas licenças.

## Melhoria contínua da orquestração

Mantém pensamento crítico, inclusive perante sugestões do utilizador. Adapta, combina ou retira agentes, métodos, instruções e automatizações quando houver um problema demonstrado ou ganho relevante. Cada mudança deve ser fundamentada, testada, reversível e registada no GitHub pelo [procedimento do manual](docs/orquestracao/README.md#melhoria-contínua-da-orquestração). Mede consumo apenas para decidir uma ação concreta. Evita documentação, testes e medições repetidos sem benefício. Resolvido o problema, regressa à aplicação.

## Delegação e independência

- Prioriza a execução em paralelo quando existam entregas independentes que acelerem a aplicação. Delega recolha, cartografia e implementação nos [perfis](.codex/agents/) adequados. O orquestrador gere prioridades, integra os resultados e resolve conflitos. Usa scripts para trabalho repetitivo e escolhe modelo e esforço pela complexidade e risco. Escolhe dinamicamente o número de agentes pela independência, risco, quota, memória, capacidade efetiva do cliente e instruções em vigor. Não existe teto fixo do projeto. Deixa vagas livres quando a coordenação custar mais do que o trabalho direto.
- Evita duplicar recolhas. Dá um responsável a cada entrega e um editor por ficheiro. Se o cliente só expuser agentes genéricos, passa as instruções do perfil no pedido. Reserva a reprodução independente para o que afeta a conclusão.
- Exige revisão de um auditor diferente do autor para conclusões críticas de cartografia, legislação, interpretação urbanística e capacidade construtiva e para alterações dos controlos de qualidade. Sem evidência suficiente, mantém a incerteza e suspende o cálculo dependente.
- Usa ferramentas nativas e respeita acessos, segurança e privacidade. Não uses APIs ou opções com faturação adicional sem autorização.

## Qualidade da aplicação

Liga as interpretações ao município, fonte oficial, versão, artigo, camada e geometria. Distingue ponto, perímetro, cadastro, classe do solo, condicionante, título e cenário declarado. Valida unidades, exceções e fronteiras. Uma resposta vazia ou incompleta não demonstra ausência de incidência. As fichas são instrumentos de pré-viabilidade.

Na consulta de ponto ou perímetro e no PDF, mostra uma só vez cada lacuna relevante para a seleção, com o motivo em linguagem simples e uma ligação à fonte oficial ou ao canal para pedir o documento. Distingue falha de consulta, resposta parcial, cobertura insuficiente e documento identificado sem acesso. Não deduzas existência ou incidência por mera omissão. Retira a falha após resposta completa. Mantém as lacunas documentais até integrar e verificar a informação em falta.

Avalia o estacionamento como possível limite do programa, mesmo quando não há máximo expresso de fogos. Distingue usos, tipologias, área de referência, lugares públicos incluídos ou adicionais, pesados, arredondamentos e exceções. Verifica a admissibilidade das caves e os lugares implantáveis por piso. No PDF mostra a regra, a fonte, os pressupostos e o que falta confirmar. Uma simulação de estacionamento nunca basta para determinar os fogos autorizados.

Testa o âmbito afetado no mapa, no cálculo e no PDF. Separa simulações, reprodução de dados oficiais e acesso direto em produção. Verifica a publicação antes de a anunciar. Executa `node scripts/validate-orchestration.mjs` após alterações à fila e ao histórico.
