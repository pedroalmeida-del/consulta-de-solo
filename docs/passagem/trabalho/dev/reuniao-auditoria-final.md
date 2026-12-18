# Reunião na Câmara · auditoria final (Opus, 17/12/2026) · o que falta implementar

Feito no PR 158: REN, RAN e cheia medidas sobre o solo urbano edificável (correção 2); área desconhecida pede localização (3); falta de carta da REN em terreno todo urbano fica «Por confirmar» (4); texto do «parecer» corrigido; zonas diferentes não contam se todas forem verdes ou de infraestrutura (9); classe por expressão regular (10).

Por fazer, com a regra proposta pelo auditor (todas usam factos que a app já mostra):
- 1a. Se a verificação do regime falhar por causa do PDM (subzona, nível, envolvente, UOPG, uso por exceção) e não só por condicionantes: mínimo «recomendada». Hoje a razão «Regime específico ou condicionante por resolver» não distingue as duas coisas.
- 1b. Almada, designação «Núcleo histórico e Área consolidada»: «sim» («Falta saber se o terreno está no núcleo histórico ou na área consolidada, arts. 75.º a 85.º»). Caso almada-01.
- 1c. Mafra, solo urbano com parâmetros por nível de núcleo sem o nível identificado: «sim» (art. 46.º). Casos mafra-01, mafra-03. Alternativa sem ruído: tabela núcleo → nível.
- 1d. Oeiras, índice global à UOPG (art. 65.º, n.os 3 e 5), sem PP, PU ou alvará: «sim». Igual no Barreiro quando o índice é da UOPG. Casos oeiras-01, barreiro-08.
- 1e. Valor que só vale sem dominância morfotipológica (Cascais art. 63.º, n.º 2; Setúbal art. 123.º): «recomendada». Casos cascais-01, setubal-01.
- 1f. Solo rústico em que o uso só é admitido por exceção: «recomendada». Casos moita-04, cascais-05. Pode usar o campo `proibicao.salvo`.
- 1g. Plano com vigência ou limite por confirmar: «recomendada». Caso setubal-09.
- 5. UOPG lida do atributo ou da planta (Barreiro) e unidades «sem consulta automática»: «recomendada»; delimitação não consultada impede o «não».
- 6. Zona «Solo Urbano (urbanizável – transitório)» com 5 % ou mais do terreno: «recomendada» (RJIGT, art. 199.º). Casos amadora-03, barreiro-03, barreiro-08.
- 7. Lote de alvará sem parâmetros: a especificação manda «sim» (hoje «recomendada»).
- 8. Equipamento: contar com 50 % ou mais da área; «equipamento» com «infraestrutura» na designação: «recomendada» (lisboa-02).

Veredictos por caso: alcochete-07, almada-07, montijo-07 → «não»; barreiro-07, loures-07 → «não» ou «recomendada» pela UOPG; odivelas-01/02/04/05 → a app tem razão («Por confirmar» por fonte sem resposta).

Proibições por acrescentar (texto do auditor, falta a designação exata da carta): Montijo «espaço verde urbano» (art. 20.º, n.º 2); Lisboa «Espaços verdes de recreio e produção consolidados» (art. 50.º, n.º 6, menos de 2 ha) e «verdes de proteção e conservação» (art. 51.º, n.º 3); Cascais agrícola de nível 2 (art. 51.º-C, n.º 2). Seixal «Espaço Agrícola ou Florestal»: confirmar a redação do art. 30.º depois da Declaração 131/2025. Sesimbra florestal e natural: só por unidade operativa.
