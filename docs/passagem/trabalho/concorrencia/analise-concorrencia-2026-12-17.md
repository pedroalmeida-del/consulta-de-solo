# Análise da concorrência — Consulta de Solo

17/12/2026 · Fontes: só informação pública (sites, páginas de preços, notícias). Sem registos, demos nem contactos. Os preços e números são os que as próprias empresas publicam e não foram testados por nós.

## 1. Resumo em 6 pontos

1. **O mercado encheu-se em 2026.** Pelo menos 9 plataformas portuguesas fazem «o que posso construir aqui». Quase todas cobrem o país inteiro, mas de forma rasa: classe do solo, REN/RAN e os artigos do PDM. Poucas calculam a capacidade e nenhuma mostra provas públicas de acerto.
2. **Temos uma vantagem potencial de profundidade na AML, ainda por demonstrar.** Integrámos regras dos 18 PDM, subcategorias, UOPG, 165 planos de pormenor e de urbanização, loteamentos, estacionamento e caves. Mais dados não querem dizer melhores respostas: com 46 % de acerto na capacidade, não podemos afirmar que interpretamos melhor do que ninguém. Só uma prova com os mesmos terrenos reais o pode mostrar.
3. **A nossa fraqueza é a fiabilidade do número principal.** Na prova de hoje acertamos 46 % na capacidade, 58 % no estacionamento e 48 % na reunião. Os concorrentes resolvem isto escondendo o número quando não está verificado («Não determinado»), e alguns devolvem o dinheiro se um artigo citado estiver errado. **Antes de copiar funcionalidades, temos de fechar a prova.**
4. **Há 6 ideias que não tínhamos e que valem a pena antes da beta.** São baratas: o caminho de licenciamento pelo novo RJUE, o texto literal do artigo junto a cada valor, uma frase-resposta no topo, o aviso «PDM em revisão», os sítios arqueológicos e as faixas de gestão de combustível, e uma página pública de cobertura.
5. **Das 5 funcionalidades que o PA listou, 4 entram antes da beta, pelo menos em parte.** São a capacidade cruzada, um simulador dinâmico simples (revisto a 17/12, ver o FILA-PROPOSTA.md), os alvarás onde já temos dados e a experiência rápida. O estudo económico vem depois da beta, e só como calculadora com valores do utilizador.
6. **Não vale a pena copiar** o 3D com sombras, o «score de viabilidade», o chat de IA no mapa, o marketplace de drones nem a proteção civil. São caros e não respondem às 7 perguntas.

## 2. As 7 plataformas indicadas

| Plataforma | O que faz de facto | Cobertura | Preço público | Para quem |
|---|---|---|---|---|
| **Prumos** (prumos.io) | Mapa com PDM, servidões e cadastro; o prédio inteiro em m² e %; potencial = área × índice com o artigo e a página do DR; RAN/REN à parte; área construída medida por LiDAR; **lotes e alvarás lidos do PDF, marcados «por validar»**; 3D com vizinhos, sombras e IFC; mercado (mediana oficial e anúncios, separados); IA que mexe no mapa; prospeção por critérios; simulações (cheias, subida do mar) | **57 concelhos**; na AML tem 15 dos 18 (faltam Alcochete, Barreiro e Montijo) | Grátis limitado; Básico 7 €/mês; Profissional 149 €; Imobiliário 199 €; **Promotor 449 €/utilizador/mês** (−50 % até mar. 2027); relatório avulso 29 € | Arquitetos, promotores, mediadores, câmaras |
| **Parci** (parci.eu) | Zona da carta e artigo do PDM com aviso e data de eficácia; conformidade RJUE, RGEU, SCE e estacionamento («passa, avisa, chumba»); 3 envelopes 3D; **pró-forma com TIR, IMT e selo**; análise a partir de um anúncio do Idealista; relatório com logótipo do gabinete; marketplace de lotes | Diz cobrir 300 de 308 municípios, mais Estónia e Cidade do Cabo; publica a lista dos 8 que não cobre | Grátis 3 análises; memo 49 € (reembolso se o artigo estiver errado); 99 €/mês por empresa com 10 memos; câmaras 4 500 €/ano | Promotores, gabinetes, câmaras |
| **UrbanCheck** (urbancheck.pt) | Diagnóstico grátis (solo, condicionantes medidas, estimativa); **Análise de Edificabilidade em PDF**: resposta numa frase, todos os parâmetros aplicados ao terreno, envelope 3D, **2 a 3 «programas a testar» com fogos e estacionamento**, caminho de licenciamento, cedências, tabela «pedido à câmara», **minuta de PIP em .docx**, anexo com a frase literal de cada artigo, código de verificação público e garantia de 30 dias; API e servidor MCP | PDM indexado nos 278; Análise só em 16 concelhos conferidos; na AML: Cascais, Lisboa, Loures, Mafra, Sintra, Vila Franca de Xira e Seixal (7 dos 18) | Diagnóstico grátis; Análise 29 € + IVA; Due diligence 79 € (em breve); API 59 €/mês com 200 análises | Arquitetos, consultores, investidores |
| **ATLAS** (Segmento Urbano) | Visualizador de camadas para o continente; relatórios Foundation, Insight e Strategy; volumetria 3D; **ATLAS Radar** (alertas de alterações aos planos e à legislação); IA desenvolvida com a Closer | Relatório automático em 17 concelhos (Lisboa, Sintra, Cascais, Setúbal, Mafra e outros); restantes em 3 a 72 horas, feitos à mão | Não publicado | Consultores (parcerias Zome e Realty ONE), arquitetos, promotores. 918 utilizadores e 702 ativos em 6 meses |
| **ViabilizIA** (viabilizia.com) | Semáforo de viabilidade; PDM, REN, RAN e Rede Natura; **caminho pelo novo RJUE** (comunicação prévia, licença, PIP, isenção); localização a partir da caderneta, da certidão ou da planta BUPi; vários prédios em conjunto | Portugal; pensado para turismo rural, ruínas e glamping | Grátis (semáforo); relatório avulso; planos sem preço publicado | Investidores em turismo, alojamento local |
| **Foral Terra** (foral.ai) | Retrato do terreno grátis com fonte e data; relatório de viabilidade; **vigia o terreno e avisa quando o PDM muda**; página pública do imóvel com QR para agências | 308 municípios (dados nacionais) | Retrato grátis; restantes não publicados | Particulares, imobiliárias |
| **pdms.pt** | Classe do solo pela CRUS; 11 camadas de condicionantes; todos os artigos do regulamento da zona; **património classificado, ZEP e sítios arqueológicos a 50 m**; zonas inundáveis ARPSI; entrada por morada, coordenadas ou **ligação do Idealista**; relatório «revisto»; casos tipo («o PDM vai mudar») | 278 concelhos | Consulta grátis; relatório PDF a partir de 30 € | Particulares |

### Outras relevantes

- **TNow** (terrenow.com): prospeção em lote sobre 3,7 milhões de prédios; **selo de coerência** entre a área desenhada, a do cadastro e a da matriz; capacidade estimada; prédios vizinhos que juntos atingem a área mínima. Preço sob consulta. Para fundos, energia e logística.
- **Portal da Propriedade** (Landwise): grátis para proprietários; lê a caderneta; PDM, REN e RAN com %; 3D; anúncio pronto.
- **No estrangeiro**: LandTech (Reino Unido, mais de 5 000 promotores: prospeção, dono do prédio, histórico de licenças, avaliação e financiamento); Archistar (Austrália: viabilidade e verificação automática de projetos para câmaras); TestFit (EUA: implantação gerada, **estacionamento lugar a lugar**, pró-forma ligado ao desenho, ligação MCP). Mostram para onde o mercado caminha: do «o que diz o plano» para «quantos fogos cabem e quanto vale».

## 3. Comparação crítica com a nossa app

**Onde podemos ter vantagem (por demonstrar com terrenos reais)**
- **Cobertura dos dados na AML.** Temos dados integrados nos 18 concelhos. O UrbanCheck só tem 7 concelhos da AML conferidos e o Prumos não tem Barreiro, Montijo nem Alcochete. Isto é cobertura, não qualidade: a qualidade das respostas dos concorrentes não foi testada.
- **Honestidade estruturada.** Três estados nas condicionantes (incide, dados incompletos, sem consulta) e lacunas com o documento e a quem pedi-lo. Os outros dizem «sem dados», mas não dizem o que pedir.
- **«É preciso reunião na câmara?»** Ninguém tem esta resposta explícita. O UrbanCheck chega perto com o «próximo passo sugerido».
- **Prova com terrenos reais.** Temos 131 casos com respostas esperadas. Nenhum concorrente publica taxas de acerto, mas as nossas ainda não passam (723 certas em 1048).
- **Hierarquia dos planos e vigência.** A Parci e o UrbanCheck citam o aviso e a data. Não encontrei informação pública sobre se tratam a prevalência do PP ou PU sobre o PDM.

**Onde estamos atrás**
- **Fiabilidade do número.** A capacidade acerta 46 % na prova. Um promotor que veja um número errado não volta.
- **Apresentação.** Os outros abrem com uma frase («Solo urbano. Até cerca de 456 m² em 3 pisos.») e um semáforo. A nossa ficha ainda é longa.
- **Rasto da evidência.** O UrbanCheck põe a frase literal do artigo e a página no anexo e tem um código de verificação. Nós damos o artigo.
- **Caminho de licenciamento.** O novo RJUE (DL 108/2026, em vigor desde 1/10/2026 pelo DL 155-B/2026) muda os casos de comunicação prévia. Três concorrentes já o mostram. Nós quase não o referimos. Atenção: a ViabilizIA diz que basta o PDM, PP ou PU definir os parâmetros. Pelo texto do art. 4.º, n.º 4, do RJUE republicado, isso não chega: é preciso um plano de pormenor, uma unidade de execução ou um loteamento com os elementos enumerados, ou a obra caber na alínea e) (zona urbana consolidada). O PDM sozinho não chega, e o plano de urbanização não é referido.
- **Camadas em falta.** Sítios arqueológicos (Portal do Arqueólogo) e faixas de gestão de combustível. Esta última já foi detetada no caso real de cliente.
- **Entrada.** Não aceitamos ligação de anúncio, artigo matricial nem caderneta.
- **Área construída existente e 3D.** Não temos, nem é prioritário.

## 4. As 5 funcionalidades do PA, uma a uma

| # | Funcionalidade | Quem tem e como | Veredicto | Quando |
|---|---|---|---|---|
| 1 | **Capacidade cruzando todas as limitações** | UrbanCheck aplica IU, IO, altura, pisos, impermeabilização e afastamentos «em conjunto»; Prumos faz área × índice com RAN e REN à parte; Parci tem conformidade. Não encontrei informação pública de que cruzem também estacionamento, caves, loteamento e UOPG. | **Concordo: é o centro do produto.** O desenho é abrangente, mas falta provar que acerta. O limite que manda tem de aparecer em destaque («o que limita é o estacionamento, não o índice»). | **Antes da beta.** Subir a capacidade de 46 % para pelo menos 85 % na prova |
| 2 | **Simulação dinâmica de fogos, tipologias, estacionamento e caves** | UrbanCheck: 2 a 3 programas fixos, com a área média assumida dita. TestFit (EUA): estacionamento lugar a lugar, interativo. Parci: 3 envelopes. | **Revisto a 17/12: simulador simples antes da beta**, com o mesmo motor da ficha e ativo só onde a regra da capacidade está verificada. Os valores iniciais são os programas fixos. A simulação nunca define os fogos autorizados (regra do projeto). | **Antes da beta**, versão simples |
| 3 | **Interpretação de alvarás e alterações por lote** | Só o Prumos: lê o PDF do alvará (uso, pisos, áreas por lote, com a página) e marca «extraído automaticamente, por validar». Não diz se trata os aditamentos. | **Concordo que é muito valioso.** Dentro de um loteamento, o alvará manda sobre o PDM, e isso muda a resposta. Mas os aditamentos são a parte difícil e ninguém prova que os trata. Fazer como o Prumos: mostrar «por validar» e só entrar no cálculo depois de conferido. | **Parcial antes** (os concelhos onde já temos dados, como Palmela, e os 567 alvarás do DR como ligação); extração lote a lote **depois** |
| 4 | **Estudo económico e valor máximo de aquisição** | Parci: pró-forma com TIR, IMT e imposto do selo. Prumos e UrbanCheck **recusam de propósito** («uma mediana nunca se multiplica por uma área»; «não traz preços nem rentabilidade»). LandTech e TestFit têm-no, com dados de mercado próprios. | **Discordo em parte.** É o que o promotor quer, mas o valor residual depende de preços de venda e custos que não controlamos. Um número mau aqui destrói a confiança na parte urbanística. Fazer só como **calculadora do valor residual com valores do utilizador** (preço de venda, custo, margem), com a mediana do INE por freguesia como referência separada. | **Depois da beta** |
| 5 | **Experiência muito simples e rápida** | Todos: frase-resposta, semáforo, morada/coordenadas/anúncio, PDF de uma página de síntese (UrbanCheck: 4 números, «o que favorece / o que limita», 3 pontos a confirmar). | **Concordo totalmente**, e é o que o PA já pediu à ficha. | **Antes da beta** |

## 5. O que eles têm e nós ainda não tínhamos pensado

1. **Caminho de licenciamento pelo novo RJUE**: comunicação prévia, licença, PIP ou isenção. Liga diretamente à nossa resposta da reunião.
2. **Frase literal do artigo e página** junto de cada valor, em anexo do PDF.
3. **Código de verificação do PDF** e página pública que confirma que o documento não mudou.
4. **Minuta de PIP** (.docx) e tabela «o que perguntar à câmara». É o passo natural a seguir aos nossos documentos a pedir.
5. **Aviso «o PDM vai mudar aqui»**: revisão ou alteração em curso e discussão pública. Já temos o script de vigilância interno, só falta mostrá-lo.
6. **Alertas por terreno guardado** quando o plano muda (Foral, ATLAS Radar).
7. **Distância ao limite de REN e RAN** quando não tocam o terreno, com o aviso de que não é um afastamento legal.
8. **Respostas declaradas pelo cliente** (há construção? acesso?), impressas como «declarado» e com o que muda em cada caso. Encaixa no nosso «cenário declarado».
9. **Selo de coerência de áreas** entre o desenho, o cadastro e a matriz (diferença acima de 10 %).
10. **Entrada por ligação do Idealista, artigo matricial, caderneta ou planta BUPi.**
11. **Prospeção inversa**: «prédios em solo urbano com mais de 1 000 m² e sem RAN». É outro produto, com grande valor para promotores.
12. **Área já construída por LiDAR**, para ampliações e demolições.
13. **Página pública de cobertura**, que diz o que não cobrimos e porquê (a Parci faz disto argumento de venda).
14. **Relatório com o logótipo do gabinete**, e API ou MCP para integrar.

## 6. Prioridades

### Antes da beta (por ganho ÷ esforço)

| Prioridade | Melhoria | Ganho | Esforço |
|---|---|---|---|
| 1 | Fechar a prova: capacidade, estacionamento e reunião (a fila PDM-023 já tem a ordem) | Muito alto | Alto, já em curso |
| 2 | Frase-resposta no topo + semáforo + «o que limita» + 3 pontos a confirmar | Muito alto | Baixo |
| 3 | Caminho de licenciamento pelo novo RJUE (art. 4.º), com auditoria jurídica | Alto | Baixo a médio |
| 4 | Camadas em falta: sítios arqueológicos (Património Cultural, ArcGIS) e faixas de gestão de combustível municipais | Alto (risco de omissão) | Baixo a médio |
| 5 | 2 a 3 programas fixos (fogos, estacionamento e caves por programa) | Alto | Médio (as regras já existem) |
| 6 | Frase literal e página do artigo no anexo do PDF | Médio a alto (confiança) | Médio (depende do texto dos regulamentos) |
| 7 | Aviso «PDM em revisão ou alteração» a partir da vigilância existente | Médio | Baixo |
| 8 | Página pública de cobertura dos 18 × 7 respostas | Médio | Baixo |
| 9 | Alvarás: ligação ao alvará e aos aditamentos conhecidos, valores «por validar» | Alto | Médio |

### Depois da beta

1. Controlos dinâmicos de tipologias e caves (funcionalidade 2, completa).
2. Rascunho de PIP e do pedido à câmara.
3. Calculadora do valor residual com valores do utilizador (funcionalidade 4).
4. Extração lote a lote dos alvarás e aditamentos, com auditoria (funcionalidade 3, completa).
5. Entrada por anúncio, artigo matricial ou caderneta, e selo de coerência de áreas.
6. Terrenos guardados com alertas; comparação de terrenos lado a lado.
7. Código de verificação do PDF.
8. Prospeção inversa na AML (só depois de a capacidade estar fiável).
9. Área construída por LiDAR.

### Não faz sentido copiar

- **3D com sombras, IFC e vizinhos** (Prumos, Parci, ATLAS): caro, não responde às 7 perguntas e dá uma falsa ideia de projeto aprovado.
- **«Score de viabilidade» numérico** (Parci): esconde o motivo. Preferir o semáforo com o limite que manda.
- **Chat de IA no mapa**: caro por pergunta, arrisca inventar e não acrescenta à ficha. A IA serve para a nossa recolha, não para o utilizador.
- **Marketplace de drones, proteção civil, solar, subida do mar, mercado de anúncios**: fora do objetivo.
- **Cobrir o país inteiro já**: os outros são largos e rasos. A nossa vantagem é ser profundos e certos na AML. O Porto só quando o PA decidir.
- **Pró-forma com TIR como resposta da app**: só como calculadora do utilizador, nunca como valor do terreno.

## 7. Notas de método e limites

- A informação vem de páginas públicas consultadas a 17/12/2026: prumos.io (plataforma, preços, concelhos, construtores, arquitetos, imobiliário, novidades), parci.eu (página inicial, preços, blogue), digiton.ai/work/parci, urbancheck.pt (preços, serviços, concelhos, exemplo de análise, verificações, integradores), viabilizia.com, foral.ai e foral.ai/terra, pdms.pt (cobertura, exemplos, municípios, perguntas), terrenow.com, portaldapropriedade.pt, segmentourbano.com (ATLAS), Dinheiro Vivo (21/11/2026), land.tech, archistar.ai e testfit.io.
- Não testámos as plataformas: seria preciso criar conta, e o PA não autorizou registos. A qualidade real das respostas delas é desconhecida.
- DL 108/2026: a entrada em vigor a 1/10/2026 (art. 13.º, n.º 1, na redação do DL 155-B/2026) foi confirmada no texto do DR. A aplicação no tempo está no art. 12.º. Ver o FILA-PROPOSTA.md.
- Estado da nossa app: prova de 17/12/2026, 23:30 (723 certas em 1048: classe e planos 98 %, loteamentos 79 %, condicionantes 63 %, regras 61 %, estacionamento 58 %, reunião 48 %, capacidade 46 %).


_Revisto a 17/12/2026, 23:55: retiradas as afirmações de superioridade não demonstradas; simulador antecipado para antes da beta; RJUE confirmado no texto do DR._
