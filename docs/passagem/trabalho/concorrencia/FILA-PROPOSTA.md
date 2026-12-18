# Proposta de reordenação da fila antes da beta

17/12/2026, 23:55 · Thread «Analisar concorrentes e ideias para a app». Nada foi escrito no repositório. O thread de desenvolvimento integra esta proposta em `docs/orquestracao/fila.json`, com os critérios abaixo.

**Princípio:** primeiro a capacidade e a precisão, depois a apresentação. Mais funcionalidades sobre um número que acerta 46 % só tornam o erro mais visível.

## 1. Respostas às questões do PA

### 1.1 Simulador dinâmico simples antes da beta: sim, com condições

**Mudei de opinião.** Analisei o código atual (main 8290691). Grande parte da simulação já existe, mas está espalhada:
- `lpComputeScenario` calcula a ABC por índice, implantação × pisos e teto, os fogos por densidade e os lugares;
- `lpParkingModel` faz o estacionamento por tipologia (T0-T1, T2-T3, T4-T6, >T6), com 1 ou 2 caves e lugares públicos;
- `lpCaveEstimate` calcula os lugares por cave (30, 35 ou 40 m² por lugar);
- há formulários de estacionamento próprios por concelho (Lisboa, Cascais, Setúbal, Moita, Palmela, Alcochete e outros).

O que falta não é a interface. É **uma tabela única das regras de estacionamento dos 18 concelhos** e **um motor único** que sirva a ficha, o PDF e o simulador. Os dois fazem falta de qualquer maneira para a prova, onde o estacionamento acerta 58 %. Por isso, o esforço adicional real do simulador face aos programas fixos é pequeno:

| Peça | Esforço | Precisa dela mesmo sem simulador? |
|---|---|---|
| Tabela única do estacionamento dos 18 (uso, tipologia, área de referência, públicos, pesados, arredondamento, exceções) + auditoria | 1,5 a 2 sessões | Sim (prova do estacionamento) |
| Motor único de capacidade e programa (função pura, testada nos casos da prova) | 1 sessão | Sim (hoje há cálculos duplicados) |
| Interface do simulador (controlos, recálculo imediato, fator limitativo, PDF) | 1 a 1,5 sessões | Não |
| Programas fixos (alternativa) | 0,5 a 1 sessão | — |

**Diferença real: cerca de 1 sessão.** Os programas fixos passam a ser os valores iniciais do simulador, por isso deixam de ser trabalho separado.

**Onde discordo ou acrescento cuidados:**
1. **O simulador só fica ativo onde a regra de capacidade está verificada.** Nos outros terrenos aparece desligado, com o motivo («falta a subcategoria», «plano sem regras na app»). Um simulador vistoso sobre uma regra errada é pior do que nenhum.
2. **Pisos, caves e área por lugar ficam limitados pelo que o plano admite.** O utilizador pode experimentar valores acima, mas a app marca-os a vermelho como «excede o art. X» e não os conta como possíveis. Experimentar alternativas não é contornar a regra.
3. **Falta um pressuposto que o PA não listou: a relação entre a ABC e a área dos fogos** (paredes, acessos, áreas comuns). Sem ele, os fogos ficam sobrestimados. Proponho um valor inicial declarado (por exemplo 80 %), editável e escrito no PDF como pressuposto do utilizador.
4. No PDF, a simulação fica separada da resposta oficial, com o título «Simulação com valores declarados». Isto cumpre a regra do projeto de que uma simulação não determina os fogos autorizados.
5. **A interface só começa quando a capacidade passar 75 % na prova.** As peças de que a prova também precisa (tabela e motor) vêm primeiro.

**É uma vantagem competitiva?** Provavelmente sim. Só o TestFit (EUA) tem algo parecido, e nenhum concorrente português público o faz: o UrbanCheck dá 2 a 3 programas fixos num PDF e a Parci dá 3 envelopes. Mas só será uma vantagem se o número de base estiver certo.

### 1.2 Alvarás: até onde chegamos antes da beta sem atrasar o resto

| Concelho / fonte | O que já temos | Antes da beta | Esforço |
|---|---|---|---|
| **Palmela** | 4 568 lotes com parâmetros lidos de 263 alvarás, cadeia de alterações, 3 auditorias. 3 986 «conferido» | **Passar a alimentar o cálculo** nos lotes «conferido» sem alteração por aplicar. Os restantes continuam a ser só mostrados, com «confirmar no alvará» | 0,5 a 1 sessão + amostra de auditoria |
| **Odivelas** (231) e **VFX AUGI** (43) | 274 PDF de alvarás já identificados | Correr o mesmo processo de OCR de Palmela numa **amostra de 20** e decidir pelo resultado. Só avançar se houver polígonos de lote para ligar | 0,5 sessão (Sonnet) para a amostra |
| **Seixal** | 478 polígonos de loteamento com alvará e **aditamentos** no SIG, sem PDF | Mostrar o alvará e os aditamentos. Lacuna: «pedir a planta de síntese» | Baixo |
| **Setúbal** (439), **Odivelas** (300), **Palmela** (537) | Relatórios de compromissos urbanísticos com a página | Mostrar o alvará e a página do relatório | Baixo |
| **DR, 16 concelhos** (567 alvarás) | Texto dos avisos; pontos só ao nível da rua (erro não medido) | Só «há um alvará registado nesta rua: pedir a planta de síntese». Nunca «o terreno está num loteamento» | Baixo |
| Restantes plantas de síntese | Não estão em linha (ficam «patentes» nas câmaras) | Já no registo de lacunas. Depende da autorização do PA para pedir às câmaras | — |

**Conclusão:** antes da beta conseguimos **cálculo com o alvará em Palmela** e **mostrar o alvará, os aditamentos e o documento a pedir** em Seixal, Setúbal, Odivelas e nos concelhos com atos no DR. A leitura lote a lote fora de Palmela só se decide depois da amostra de Odivelas. Se a amostra for boa, entra antes da beta (cerca de 1 sessão a mais). Se não for, fica para depois.

### 1.3 DL 108/2026 e DL 155-B/2026: confirmado no texto do Diário da República

- **Entrada em vigor:** DL 108/2026, art. 13.º, n.º 1, na redação do DL 155-B/2026, art. 2.º: «entra em vigor no dia **1 de outubro de 2026**». **Exceção** (art. 13.º, n.º 2): as alterações ao DL 10/2024 (Simplex) entraram no dia útil seguinte ao da publicação (29/05/2026), ou seja, a 1/06/2026.
- **Aplicação no tempo (art. 12.º):** aplica-se aos procedimentos iniciados depois de 1/10/2026 e aos anteriores que ainda estejam na fase de saneamento e apreciação liminar (art. 11.º do RJUE). Nesse caso, o interessado pode adaptar o pedido. Os prazos de nulidade e de caducidade aplicam-se às situações já constituídas, salvo se pela lei antiga terminassem mais cedo, e contam a partir de 1/10/2026.
- **Outros pontos:** o RGEU só é revogado quando sair o diploma das normas técnicas (art. 25.º). Os modelos e elementos instrutórios foram aprovados pela Portaria 320/2026/1, de 31/07. Há uma Declaração de Retificação n.º 29-A/2026/1, referida por terceiros, que ainda não li. Não encontrei alterações posteriores a julho, mas a pesquisa não é exaustiva.
- **Para a ficha, a regra (RJUE republicado, art. 4.º):**
  - **Comunicação prévia** (n.º 4) quando a obra fica em área de:
    - plano de pormenor que defina alinhamentos, polígono de implantação, altura, pisos, número máximo de fogos, área de construção e usos;
    - unidade de execução com os mesmos elementos;
    - **loteamento** com esses parâmetros;
    - ou **zona urbana consolidada** que respeite os planos, sem ultrapassar a altura mais frequente da frente edificada e sem cedências.
    - Também com **PIP favorável** que contenha os elementos das alíneas a) a f) do n.º 2 do art. 14.º, e nas piscinas.
  - **Licença** nos restantes casos. É sempre licença em imóvel classificado ou em zona de proteção, salvo com PIP favorável (n.º 2, al. d)), e em **área de servidão não prevista** no plano de pormenor, loteamento ou unidade de execução (n.º 2, al. h)).
  - Na comunicação prévia **não se pode optar pela licença** (n.º 6).
  - **O PDM sozinho não leva à comunicação prévia, e o plano de urbanização não é referido.** A ViabilizIA diz o contrário na página inicial. É exatamente o tipo de erro que temos de evitar.
- **Na ficha:** «Caminho provável», com o artigo. A alínea e) aparece sempre como «a confirmar», porque a altura da frente edificada não está nos nossos dados. Antes de publicar, é preciso uma auditoria jurídica independente (perfil `legislacao` + auditor diferente).

## 2. Onde discordo do PA, e porquê

1. **Semáforo: sim, mas sem verde de «viável».** Proponho quatro estados:
   - «Compatível com o plano, em princípio»;
   - «Condicionado»;
   - «Não admitido pelo plano»;
   - «Sem dados suficientes», a cinzento.
   Nunca há «compatível» quando uma fonte não respondeu. O estado vem sempre com o motivo numa linha.
2. **Ferramenta de decisão imobiliária: concordo com a visão, não com a ordem.** A confiança na parte urbanística é o que torna a decisão útil. O estudo económico fica para depois da beta, como calculadora com valores do utilizador. O simulador já é o primeiro passo de decisão, e entra antes.
3. **Superioridade: concordo totalmente com o PA.** Corrigi o relatório. Para a podermos afirmar, proponho uma **prova comparativa** (ponto 11 da lista). Precisa de decisão do PA.

## 3. Ordem proposta (antes da beta)

Os IDs são os de `docs/orquestracao/fila.json`. Uma «sessão» é um bloco de trabalho do thread de desenvolvimento, de cerca de 2 a 3 horas.

| # | Tarefa | Fila | Critério observável | Esforço |
|---|---|---|---|---|
| 0 | **Erro grave achado na prova comparativa (18/12):** a servidão militar da DGT (Cascais-01 e Almada-07, 100 % do lote) aparece como «0 m²» e a ZGP do Aqueduto (Amadora-07) não aparece. Corrigir a camada de defesa militar e ligar as ZGP/ZEP do Património Cultural em todos os concelhos; rever as esperadas destes 3 terrenos. Ver `prova-comparativa/RESULTADO.md` | PDM-017 | Os 3 terrenos mostram a servidão e a ZGP; o cenário fica suspenso nos militares | 0,5 a 1 sessão |
| 1 | **Capacidade:** respostas «0 m²» nas categorias proibitivas (~30 lotes), regras sem `cenario`, subzonas conhecidas (Mafra, núcleos) | PDM-019 / PDM-023 | Capacidade ≥ 75 % na prova (hoje 46 %) | 2 sessões |
| 2 | **Tabela única do estacionamento dos 18** + auditoria; corrigir os 15 erros (Barreiro, Palmela, Montijo) | PDM-014 | Estacionamento ≥ 85 % na prova; tabela auditada | 1,5 a 2 sessões |
| 3 | **Motor único de capacidade e programa** (ficha, PDF e simulador usam a mesma função) | PDM-019 | Os casos da prova dão o mesmo resultado na ficha e no PDF; testes unitários | 1 sessão |
| 4 | **Lotes de Palmela no cálculo** (só «conferido» sem alteração por aplicar) | PDM-018 | Lotes de Palmela da prova certos; amostra auditada | 0,5 a 1 sessão |
| 5 | **Regras:** os 48 casos em que falta um artigo esperado (Sesimbra, Montijo, Palmela, Almada, Moita, VFX) | PDM-023 | Regras ≥ 85 % | 1,5 sessões |
| 6 | **Reunião na câmara:** o PA decide qual das referências vale (as respostas à mão ou a especificação auditada) | PDM-023 | Decisão registada; reunião ≥ 80 % | Decisão + 0,5 sessão |
| 7 | **Simulador simples** (tipologias, área média por fogo, pisos, caves, área por lugar, relação ABC/área dos fogos). Recalcula a ABC, os fogos, os lugares necessários e os disponíveis, e mostra o fator limitativo. Desligado onde a regra não está verificada | PDM-024 | Começa só com a capacidade ≥ 75 %; recálculo imediato; testes de limites; PDF com «Simulação com valores declarados» | 1 a 1,5 sessões |
| 8 | **Frase-resposta + semáforo de 4 estados + «o que limita»**; **fundamentos recolhidos num botão «Porquê?»** junto de cada resultado (artigo, número e frase literal; `data/legal-article-index.js` só guarda a primeira frase de cada número, por isso é preciso alargá-lo ao parágrafo que fixa o valor), fechados por defeito | PDM-024 | A ficha cabe num ecrã sem abrir nada; cada valor tem o seu «Porquê?»; nenhum «compatível» com fonte sem resposta | 1,5 sessões |
| 9 | **Camadas em falta:** sítios arqueológicos (Património Cultural, ArcGIS, raio de 50 m) e faixas de gestão de combustível municipais | PDM-017 | Presentes nos 18 concelhos onde existam; três estados aplicados | 1 a 2 sessões |
| 10 | **Caminho de licenciamento** (art. 4.º do RJUE) com auditoria jurídica | nova (PDM-029) | Auditado; alínea e) sempre «a confirmar»; casos de PP, loteamento, ZEP e servidão testados | 1 sessão + auditoria |
| 11 | **Alvarás:** alvará e aditamentos visíveis em Seixal, Setúbal, Odivelas e DR; amostra de OCR em Odivelas e VFX → decidir | PDM-018 / PDM-025 | Lacuna com o documento e a quem pedir; decisão da amostra registada | 1 sessão |
| 12 | Aviso «PDM em revisão ou alteração» (a partir da vigilância existente) e página pública de cobertura 18 × 7 | PDM-027 / nova | Visível na ficha; página publicada | 0,5 sessão |
| 13 | **Correr a prova completa** e, se passar, gerar os 10 a 15 PDF para o PA | PDM-016 | Prova passa; PDF enviados | 1 sessão |

**Total estimado: 14 a 17 sessões.** Pressupostos: um único thread de desenvolvimento, auditorias Opus em paralelo, nenhuma fonte nova bloqueada.

**Opcional, precisa da decisão do PA — prova comparativa:** correr 15 terrenos públicos da nossa prova (nunca casos de clientes) nas versões gratuitas sem registo do pdms.pt, do diagnóstico do UrbanCheck e do plano grátis do Prumos, e comparar com as nossas respostas esperadas. É a única forma de demonstrar qualidade face aos concorrentes. Custo: cerca de 0,5 sessão (navegador). Não implica registo nem pagamento.

## 4. Depois da beta

1. Calculadora do valor residual com valores do utilizador e a mediana do INE como referência separada.
2. Rascunho de PIP e do pedido à câmara.
3. Leitura lote a lote dos alvarás noutros concelhos (depende das plantas de síntese ou da amostra de Odivelas).
4. Entrada por anúncio, artigo matricial ou caderneta; selo de coerência de áreas.
5. Terrenos guardados com alertas; comparação lado a lado.
6. Código de verificação do PDF.
7. Prospeção inversa na AML.
8. Área construída por LiDAR.
