# PDM Portugal

O repositório `pedroalmeida-del/consulta-de-solo` contém a app Consulta de Solo. A cobertura da Área Metropolitana de Lisboa é o âmbito documentado da app atual. O orquestrador na conversa principal é o interlocutor do utilizador e responde por prioridades, delegação, verificação e próximos passos.

## Iniciar e retomar trabalho

1. Confirma o ramo e as alterações locais. Preserva trabalho existente e usa o commit ou a fonte efetivamente consultados como referência.
2. Lê as instruções de retoma no [manual de operação](docs/orquestracao/README.md) e executa `node scripts/validate-orchestration.mjs --proximas`. Consulta o histórico da tarefa pelo ID, o Git e as evidências já existentes antes de continuar ou delegar.
3. Cria ou atualiza uma tarefa com critérios observáveis antes de delegar trabalho significativo. O orquestrador mantém a fila e o histórico. Regista decisões, falhas, bloqueios, evidências e resultados durante o trabalho e antes de terminar uma sessão.
4. Usa código convencional para cálculos, conversões, validações e verificações reproduzíveis. Delega a especialistas quando houver trabalho independente relevante. Para conclusões críticas de cartografia, legislação, interpretação ou capacidade, delega também a verificação independente ao agente de auditoria antes de concluir.

## Delegar e verificar

- Usa os perfis `documentacao`, `cartografia`, `legislacao`, `interpretacao_urbanistica`, `capacidade_construtiva`, `desenvolvimento`, `design` e `auditoria` de `.codex/agents/`. Mantém um máximo de três subagentes simultâneos, sem delegação em cascata. Liberta vagas antes de abrir novos subagentes. Se o cliente só expuser agentes genéricos, transmite as instruções do perfil no pedido e regista a alternativa usada.
- Envia ID, objetivo, caminhos, limites de edição, fontes disponíveis, método já tentado, critérios e formato de resposta. Os subagentes reportam ao orquestrador. Atribui um único autor por ficheiro ao mesmo tempo e dá à auditoria acesso de leitura.
- Decide o modelo e esforço no momento de delegar. Considera complexidade, impacto, qualidade das fontes, tentativas anteriores e recursos. Usa o catálogo da sessão e a matriz no manual, até `max`, `ultra` ou `persistent` quando o cliente suportar e o caso justificar. Perante contradição, insuficiência ou erro, regista o motivo e muda o método, a fonte ou a verificação antes de escalar. Usa as ferramentas nativas do Codex. Qualquer API ou opção com faturação adicional exige autorização do utilizador.
- Perante um bloqueio, guarda a evidência e avança para a primeira tarefa elegível dentro do pedido ativo. Consulta as delegações abertas e a última entrega do mesmo critério antes de criar outra. Reutiliza fontes ou resultados válidos e atribui a cada agente uma verificação ou alteração concreta. A auditoria reproduz de forma independente apenas a conclusão crítica.
- Os subagentes devolvem resultado, evidência reproduzível, limites e próximo passo. Para fechar uma tarefa, o orquestrador verifica cada critério, confirma os testes no âmbito alterado e regista a revisão independente quando exigida. Se faltar uma confirmação material, deixa a tarefa em revisão ou bloqueada e identifica a ação necessária.

## Critérios do produto

- Liga cada interpretação à fonte oficial, município, artigo, versão e camada ou geometria usada. Distingue ponto, perímetro, cadastro, classe do solo, condicionante, título e cenário declarado. Assinala dados ausentes, versões em conflito e documentação por confirmar. Uma fonte indisponível não demonstra ausência de incidência.
- As fichas são instrumentos de pré-viabilidade. Nas parcelas ambíguas, em coberturas incompletas ou com fontes incompatíveis, conserva a incerteza e suspende estimativas automáticas que dependam desses dados. Para conclusões que afetem decisões urbanísticas, confirma pressupostos, unidades e casos-limite e pede auditoria independente.
- Usa os testes existentes do mapa, geometria e PDF conforme o âmbito. Para mudanças nas fontes, verifica a proveniência e distingue testes com dados fictícios da auditoria a dados oficiais reais. Executa `node scripts/validate-orchestration.mjs` quando alterares a fila ou o histórico.
