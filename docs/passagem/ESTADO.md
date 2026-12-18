# Estado do projeto (ponto de retoma)

> **Última atualização: 18/12/2026 ~22:30 UTC · `main` em `cccf087` (PR 180); meta do PA: 90 % em todos. A passagem foi publicada no PR 178 e completada neste PR.**
> **Regra: cada PR que muda o estado do projeto atualiza este ficheiro** (linha acima, resultados das provas e a lista «O que falta») **e acrescenta um evento a `aplicacao.jsonl`**. Se a data acima for anterior ao último PR de `git log`, o ponto de retoma está desatualizado: corrige-o antes de avançar.

**Ponto de retoma imediato** (18/12 ~22:00 UTC): o thread de desenvolvimento (Opus 5.5) fechou o lote «reunião por regras gerais, envolvente VFX/Mafra, taxas, cedências de Setúbal» (PR 177) e o seguinte (PR 179: envolvente de Lisboa 42.º n.º 7 e Cascais 63.º, ZOEP/ZOEC de Loures suspendem o teto, Odivelas Anexo VII e T3/T4 com 2 lugares, cenários condicionais de Setúbal; prova local 131 em 844/1048, sem regressões nos 34 casos tocados) e vai continuar. Próximos itens por ordem: [FILA-RESUMO.md](FILA-RESUMO.md). Critérios para dar a beta como concluída: [CRITERIOS-BETA.md](CRITERIOS-BETA.md).

Fonte de verdade operacional: [fila.json](../orquestracao/fila.json) e [aplicacao.jsonl](../orquestracao/aplicacao.jsonl). Este ficheiro é o resumo para quem chega de fora. Se divergir da fila, a fila manda; confirma com `git log`.

## Onde estamos

- **Código em `main`**: PR até **#177** (commit `d1daa24`, publicado no GitHub Pages). Os PR relevantes de 17-18/12: 153 (hierarquia dos instrumentos e 165 PP/PU), 155-158 (ficha final, proibições, `areaMax`), 159-161 (motor único `lpMotor`, regras auditadas), 162-166 (novo ecrã de duas páginas, ficha PDF com simulador, escolha Ponto/Prédio/Desenhar), 167-173 (envolvente pelo LiDAR, caves, Seixal UOPG 62/66), 174-175 (interface revista, REN vetorial de Loures), 176 (simulador com T0 e estacionamento por tipologia, «Mais fogos»), 177 (reunião por regras gerais, taxas, cedências de Setúbal, envolvente VFX e Mafra).
- **Em curso à data**: um thread de desenvolvimento em Opus 5.5 tinha o turno de escrita. Confirma `node scripts/pdm-turn.mjs status` antes de qualquer edição.
- **Motor único** (`lpMotor` no `index.html`, bloco `LP_MOTOR_START/END`; testes `node scripts/test-motor.mjs`): teto, provável, zonas, banda, lugares, programa. As páginas da app lêem uma ficha gerada em silêncio (`lpBuildReport`); a ficha **não pede nada ao utilizador**: calcula tudo com valores «assumido» e perguntas opcionais.
- **Dados**: regras em `data/aml-pdm-parameter-rules.json` (cenário, proibição, envolvente por regra), `data/aml-estacionamento.json` e `aml-simulador-pressupostos.json` (tabela única dos 18 concelhos), `data/aml-taxas.json`, `data/aml-planos-parametros.json` e limites de 165 PP/PU, `data/cartografia/` (cópia própria de 53 camadas ArcGIS, SRUP, ICNF, LiDAR 50 m de alturas e declive), `data/legislacao/` (vigência dos 256 artigos e vigilância diária do DR), `data/palmela-lotes-parametros.json` (4568 lotes), textos legais em `data/legal-sections/`.
- **Gap register**: [20 bloqueios ativos](../registo-lacunas.csv) (REN vetorial de Alcochete, Amadora, Barreiro, Montijo e Sesimbra; plantas e subzonas de Sesimbra e Amadora; alvarás de Palmela e Seixal; loteamentos sem inventário em 14 concelhos; LiDAR da DGT; taxas de Lisboa e Oeiras) e [histórico](../registo-lacunas-historico.csv).

## Resultados das provas

### Prova de desenvolvimento: 131 terrenos reais públicos (1048 respostas)

Corrida a 18/12 (PR 174): **844 de 1048 certas (≈80 %)**. Por pergunta (corrida do PR 167, 842/1048): capacidade 104/131 (79 %), classe 130 (99 %), condicionantes 89 (68 %), estacionamento 90 (69 %), loteamentos 105 (80 %), planos 128 (98 %), regras 107 (82 %), reunião 89 (68 %). Os «sem critério» (40 em estacionamento, 19 em loteamentos) e os «a rever» (condicionantes 39, reunião 35, capacidade 13) precisam de leitura humana. Relatórios por corrida em [trabalho/prova/motor/](trabalho/prova/motor/). Linha de base inicial (17/12): 696/1048. Meta atual do PA: 90 % em todas as perguntas e concelhos ([CRITERIOS-BETA.md](CRITERIOS-BETA.md)).

Atenção: o comparador é heurístico (texto). Confirma a olho os «errado» e «a_rever». As respostas esperadas foram escritas por modelos a partir do DR/SNIT e auditadas por Opus; algumas foram revistas com justificação no próprio ficheiro (`reuniao_camara_revisao`, `capacidade.partes`).

### Prova cega (167 terrenos, lote 1 de 36 + lote 2 de 131)

**Não afinar a app a estes terrenos.** Servem para medir versões futuras. O repositório é público: os esperados estão incluídos em [trabalho/prova/independente/](trabalho/prova/independente/) e [independente-lote2/](trabalho/prova/independente-lote2/), por isso quem os usar para afinar já não terá uma prova cega; gera um lote novo (scripts `selecionar*.py`) quando precisares de uma prova limpa.

- Lote 1 (site a684d1e): comparador 176/288 (61 %); classe 36/36, planos 36/36, capacidade ~30/36 sem números falsos, estacionamento ~26/28, reunião ~19/36. Depois do PR 177, reunião 16 certas em 36 (era 12).
- Lote 2 (131 novos): classe 114 certas (+15 parciais), condicionantes 111, capacidade 85 certas / 44 parciais / **2 números falsos** (loures-p1, odivelas-p4), estacionamento 83 certas / 31 sem errados, **reunião 43 certas / 47 parciais / 41 erradas (ponto mais fraco)**.
- pdms.pt (concorrente gratuito) nos 167: classe 55 certo/55 parcial/21 sem zona; condicionantes 45/55/27 errado; não responde às outras cinco perguntas. UrbanCheck: ver [concorrencia](trabalho/concorrencia/). Não afirmar superioridade sem terrenos comparáveis.

## O que falta para a beta (ordem aproximada; a lista completa e atualizada está no fim do campo `proximo_passo` da PDM-023 em `fila.json`)

1. **Reunião na câmara** (68 %): plano que prevalece, centro histórico, regra sem índice, REN em rústico, ZOEC-II de Loures por ler, critérios `plano_obrigatorio`, `capacidade_pela_envolvente`, `estacionamento_excecao`, `pdm_estudo`, `reserva_solo`. Regras gerais em `trabalho/reuniao-camara/` e `trabalho/dev/reuniao-auditoria-final.md`.
2. **Capacidade** (≈27 casos): carta do Barreiro de 1994 «anterior ao diploma» esconde o cenário (decidir com auditor), Montijo (verde com designação composta, medidas preventivas do aeroporto, RCM 30/2026), VFX indústria (carta de 2009 anterior à Declaração 106/2024), planos de pormenor que mandam, 2 números falsos da prova cega.
3. **Condicionantes** (39 a rever): interpretação das camadas, frases repetidas, sítios arqueológicos a 50 m, faixas de gestão de combustível municipais, ARU de Lisboa.
4. **Estacionamento**: Odivelas Anexo VII (T4 sem banda), Lisboa zonas A-D (folha 7) e Anexos XI/XII, Montijo em loteamento (Portaria 1182/92 revogada: intervalo), Sesimbra e Barreiro por zona, Portaria 75/2024 (comércio sem público), alternativa «por fogo e/ou 120 m²» da Amadora, moradias e lugares à superfície no simulador. Confirmar os outros usos da Amadora contra a Declaração 85/2003.
5. **Regras** (21 casos com artigo em falta) e **regras das UOPG**: 17 regras executáveis e 679 unidades classificadas ([trabalho/regras-uopg-executaveis/](trabalho/regras-uopg-executaveis/)); Seixal 62 e 66 já integradas, faltam Barreiro (teto de fogos das unidades), Almada (subzonas), Mafra (níveis nas áreas consolidadas), quadro do art. 123.º n.º 8 de Setúbal (imagem), 19 unidades com base desconhecida.
6. **Loteamentos**: 658 registos com parâmetros do Diário da República ([trabalho/loteamentos-dr/](trabalho/loteamentos-dr/)) por reauditar e mostrar sempre como «proposta publicada, confirmar» com ligação ao DR; georreferenciação das plantas (PDM-028); alvarás visíveis em Seixal, Setúbal, Odivelas (PDM-018, PDM-025).
7. **Interface** (pendentes): pesquisa e camadas no telemóvel, área e subzona no cabeçalho da página 2, PDF em duas páginas, quatro nomes de estado novos (exigem auditoria), análise do ponto pelo prédio do cadastro, versionar o gerador da grelha LiDAR de 50 m (cota satura a 510 m).
8. **Legislação e vigência**: verificar nos 18 concelhos se algum `data/legal-sections/*.json` tem o texto original em vez do republicado (caso da Amadora 1994 vs Declaração 85/2003), medidas preventivas (PDM-027), aviso «PDM em revisão ou alteração» e página de cobertura 18 × 7.
9. **Caminho de licenciamento** pelo art. 4.º do RJUE na redação do DL 108/2026 (em vigor desde 1/10/2026, DL 155-B/2026), só depois de auditoria jurídica independente.
10. **Prova final**: repetir os 131 casos (e uma prova cega nova), confirmar tudo a olho nos «a rever» e declarar a beta. (O PA cancelou, a 18/12, as 10-15 fichas PDF finais; só voltar a gerá-las se ele pedir outra vez.)

**Depois da beta** (já acordado com o PA): minuta de PIP e pedido à câmara, comparação de terrenos lado a lado, alertas de alteração do PDM, calculadora do valor residual, estudo económico, entrada por anúncio, código de verificação do PDF, subscrição 10/20 € (PA decide), área implantável desenhada no mapa, perequação, base de conhecimento de processos reais, ortofotografias históricas da DGT.

## Perguntas em aberto que dependem do PA (não perguntar no chat; registar no Excel de lacunas se forem bloqueios)

- Autorização para pedir documentos a câmaras/CCDR: **ainda não dada**.
- Zip de estacionamento de Lisboa (folha 7), bloqueado por Cloudflare no contentor: só o PA o descarrega num navegador normal.
- LiDAR da DGT (modelo digital do terreno) precisa de conta do PA.
- O terreno de Oeiras com mínimos de fogos e a regra G13-G18: caso de cliente, não está neste repositório.
