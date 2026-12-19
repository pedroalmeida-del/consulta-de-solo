# Auditoria independente · «Reunião na Câmara?» critério v2 · 18/12/2026

Auditor: Claude Opus 5.5 (subagente; não é autor das respostas). Base: ESPECIFICACAO.md, entradas `entrada-{dev,lote1,lote2}.json` (esperado auditado) e respostas dos três redatores. Não foram abertas fichas, capturas nem código da app. Resultado: `esperado-auditado.json` (297 objetos, campo `auditoria`).

## 1. Decisões sobre a especificação

A especificação segue, no essencial, o pedido do PA: condicionantes, pareceres e documentos não sobem o nível, e a proibição clara fica em «Sem necessidade». Encontrei três pontos a corrigir:

- **Linha «Solo urbanizável em regime transitório → Necessária»**: confunde dois factos diferentes. O primeiro é o estatuto do art. 199.º do RJIGT, que é um documento (declaração ou edital municipal com plantas) e um ato da CCDR. O segundo é a dependência de plano, unidade de execução ou programação municipal. Só o segundo justifica «Necessária».
- **Linha «UOPG com teto global sem saldo → Necessária»**: é demasiado larga. Quando o prédio tem regra própria (índice ou tipologia), há resposta. O saldo desconhecido é uma incerteza material que a Câmara esclarece, logo «Recomendada». Fica «Necessária» quando não há regra de prédio e a edificabilidade é distribuída ou fixada pela Câmara (p. ex. Oeiras art. 65.º n.º 3, Barreiro com PP por publicar, permutas).
- **Linha «Edificabilidade definida pela envolvente»**: precisa de um critério de fronteira, dado na alínea (d).

Pontos decididos:

(a) **Medidas preventivas do aeroporto (RCM 30/2026)**: nas zonas 4, 5O, 6A e 6B o efeito é um parecer vinculativo da ANAC (art. 5.º), sem proibição. Pelas entradas, o art. 3.º só proíbe nas zonas 1, 5L, 5M, 5N, 5AA, 5BB e 5CC. Trata-se como parecer externo: não sobe o nível e vai para «documentos». Numa zona de proibição, a resposta é «Sem necessidade», com aviso. As **medidas preventivas municipais em vigor** continuam a dar «Necessária», porque a Câmara decide o que admite e até quando. Se tiverem caducado, não produzem efeito: as de Almada de 2024 caducaram em 10/2026 e as da Amadora de 2017/2020 no fim de 2020.

(b) **Art. 199.º do RJIGT (p. ex. Sesimbra, Edital 35/2025; Almada, Decl. 21/2025/2; Alcochete, Decl. 39/2025/2)**: as áreas excecionadas constam de declarações municipais com plantas (n.os 4 e 5). Depois da Lei 53-A/2025, as entradas indicam que a suspensão depende de decreto da CCDR (n.º 7). A própria CNT reconheceu dúvidas na articulação deste n.º 7 com os restantes números. Decisão:
  - Se o estatuto do prédio não é conhecido, a resposta é «Por confirmar»: pedir a planta à Câmara e a confirmação à CCDR.
  - Se a suspensão estiver confirmada, a resposta é «Necessária», com o aviso de que hoje nenhuma operação é admitida. Só a Câmara pode excecionar ou alterar o plano, e isso decide a viabilidade futura.
  - O estatuto transitório, por si só, nunca dá «Necessária».

(c) **REN/RAN ≥ 50 % do edificável quando a regra municipal também deixa o índice ao juízo da Câmara**: na parte em REN/RAN decide o regime legal (CCDR/ERRAN), e a Câmara não o altera. O juízo municipal conta só para a área livre. Se essa área permite implantar um edifício com resultado material, vale «Recomendada», por precedência, sobre essa área. Se a área livre é residual ou nula, vale «Sem necessidade». Nos 297 casos nenhum ficou na primeira situação: a área livre é residual ou tem regra objetiva (p. ex. sintra-07: 370 m² com Iu 0,8).

(d) **Regra morfológica objetiva vs envolvente apreciada**: a regra é objetiva quando altura e implantação estão fixadas por números (índice, ocupação, profundidade, afastamentos, plano a 45.º, cércea máxima). Nesse caso, um alinhamento pelos confinantes só posiciona a fachada e não altera a área, e a resposta é «Sem necessidade». Exemplos: setubal-02, setubal-p5, setubal-n2, palmela-02 e sintra-p4.

A regra é envolvente apreciada quando a altura ou a implantação (logo a área) dependem da envolvente: confinantes, moda, média, dominância, morfologia, «integração», ou uma cláusula expressa que deixa a Câmara alterar parâmetros (p. ex. Palmela art. 49.º, Amadora art. 33.º «recomendações»). Nesse caso a resposta é «Recomendada». Medir os vizinhos não basta, porque a delimitação da frente e a implantação aceite são leitura municipal no licenciamento.

(e) **Teto global da UOPG sem saldo publicado**:
  - «Recomendada» quando há regra de prédio. Exemplos: barreiro-p2 e barreiro-p4.
  - «Necessária» quando o índice é só da unidade ou a gestão é por PP, UE ou permutas. Exemplos: oeiras-01, oeiras-p1, oeiras-06, barreiro-08, barreiro-n1, barreiro-p5 e barreiro-p7.

(f) **Servidão rodoviária sobre a parte urbana**: é condicionante com regime próprio (Estatuto das Estradas, Lei 34/2015). Leva parecer da IP ou da entidade gestora e desconta-se a faixa. Não sobe o nível. A exceção seria uma via municipal cujo afastamento a Câmara fixa com efeito material, o que não ocorreu na amostra.

Complemento ao pedido do PA («mesmo sem limiar»): mantém-se a regra de **incerteza material ≥ 1,5× cuja diferença depende da Câmara**. Exemplos: o índice sobe com unidade de execução delimitada pela Câmara (mafra-03, mafra-p3, mafra-p6), ou a base de cálculo é interpretada (sintra-06). Quando a diferença depende de um **facto provável por documento**, a resposta é «Por confirmar» e não reunião. São os casos de infraestruturas à data do PDM, frente para via infraestruturada e zona P/C/R ou nível do aglomerado na planta.

## 2. Famílias corrigidas (19 objetos; todos mudaram de nível)

| Família | Casos | Antes → Depois | Razão |
|---|---|---|---|
| Urbanizável transitório sem dependência de plano | dev alcochete-03, lote1 vila-franca-de-xira-n1, lote2 sesimbra-p1, sesimbra-p5 | necessaria → por_confirmar | Loteamento ou construção direta com índice conhecido; art. 199.º = documento (b) |
| Medidas preventivas caducadas | dev almada-03 | necessaria → por_confirmar | MP de 2024 caducadas; urbanizável *programado*; UNOP e art. 199.º são documentos |
| | dev amadora-03 | necessaria → por_confirmar | A «suspensão» do PU eram MP caducadas em 2020; falta o regulamento do PU |
| Exceção com critério factual | dev montijo-04, lote1 montijo-n2 | recomendada → por_confirmar | Frente/infraestruturas (atuais ou de 1997) provam-se por certidão |
| Teto global com regra de prédio | lote2 barreiro-p2 | necessaria → recomendada | (e) |
| Parcela vs loteamento com via de índice direto | lote2 odivelas-p2 | necessaria → recomendada | Há resposta (0,85); só a obra avulsa tem índice fixado pela Câmara |
| Cedências/compensação | lote2 amadora-p1 | necessaria → recomendada | Índice direto da UO; cedências do art. 37.º e numerário são a questão municipal |
| Parâmetros não vinculativos / cláusula de alteração | dev amadora-02, dev palmela-01 | sem_necessidade → recomendada | Art. 33.º «recomendações»; Palmela art. 49.º (coerência com palmela-n1) |
| Unidade de execução com índice superior | dev mafra-03 | sem_necessidade → recomendada | 0,30 → 0,50 com UE delimitada pela Câmara (coerência com mafra-p3/p6) |
| Traçado C de Lisboa em obra isolada | lote1 lisboa-n1 | sem_necessidade → recomendada | Sem índice, implantação pela envolvente (coerência com lisboa-01/p4) |
| Envelope geométrico objetivo | lote1 setubal-n2 | recomendada → sem_necessidade | Coerência com setubal-p5 e setubal-02 (d) |
| Equipamento com uso privado por afetação municipal | dev sesimbra-02, sesimbra-06 | sem_necessidade → necessaria | Coerência com lisboa-02, mafra-02 e oeiras-02 |
| Oeiras sem índice de prédio | dev oeiras-06 | recomendada → necessaria | Coerência com oeiras-01/p1 (e) |

Confirmados: 278. As famílias REN/RAN ≥ 50 %, proibição clara em solo rústico, AUGI sem título, PP/PU/alvará por ler, zona P/C/R do Montijo, envolvente/moda/dominância, dois concelhos e cheias com exceção municipal (Loures ZOEC-II, VFX art. 102.º, Seixal art. 16.º) estão coerentes com a especificação. Os 15 casos sem dados (entrada nula) ficam «Por confirmar», com confiança baixa.

## 3. Contagem final
- Total: sem_necessidade 114 · recomendada 77 · por_confirmar 71 · necessaria 35.
- dev (130): 15 / 26 / 37 / 52 (necessária / recomendada / por confirmar / sem).
- lote1 (36): 4 / 11 / 11 / 10.
- lote2 (131): 16 / 40 / 23 / 52.

## 4. Casos mais duvidosos (confiança baixa ou média)
- moita-07: o Título VI do PDM sobre a cheia de 20 anos não foi lido; ficou «Recomendada».
- palmela-09: direitos adquiridos de lotes de 1989 abaixo do mínimo; ficou «Necessária», mas pode ser «Recomendada».
- barreiro-p2: saldo da UOPG 89.
- sesimbra-06: equipamento em parque natural.
- lisboa-06: PU de Alcântara mais equipamento.
