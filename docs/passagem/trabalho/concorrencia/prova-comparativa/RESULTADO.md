# Prova comparativa: a nossa app vs pdms.pt vs UrbanCheck (15 terrenos públicos da prova)

18/12/2026, 00:05 · Terrenos: os 15 da `selecao.json` (lotes de 1 200 m² da prova, um por concelho; nenhum caso de cliente). A nossa app: main 8290691, corrida nova (`/tmp`, resultados abaixo). pdms.pt: consulta grátis sem conta (`/api/query`, a mesma que o site usa), duas passagens porque a DGT respondeu 429 na primeira. Respostas brutas em `pdms/` e `pdms2/`. UrbanCheck: API de teste grátis (20 análises) na conta grátis criada pelo PA, com o polígono de cada lote e uso habitacional; resumo em `urbancheck-resumo.json`.

## Resultado por pergunta

| Pergunta | Nossa app | pdms.pt | UrbanCheck | Comentário |
|---|---|---|---|---|
| Classe do solo | 15/15 com a subcategoria | 14/15 na categoria; subcategoria só em ~7 | 15/15 com a subcategoria | O pdms.pt usa a CRUS genérica e falha em Amadora-07 (dá solo rústico florestal do concelho vizinho) |
| Condicionantes | **8/15** (o comparador dá 10, mas 2 «certos» estão errados, ver abaixo) | **~10/15 completos**, 4 parciais, 0 errados | Fraco: deteta REN, incêndio e acessos; a servidão militar de Cascais-01 só como «Info»; Almada-07 sem ela; não vê a ZGP do Aqueduto | **O pdms.pt ganha-nos aqui** |
| Regras (artigos) | 13/15 | Artigos em só 3/15 (2 certos) | Só 3/15 citam o índice, com referência genérica ao PDM e sem número de artigo | No grátis, quase não dá artigos |
| Planos (PP/PU) | 15/15 | Não responde | Lista planos por caixa envolvente: Almada-07 com 2 PP que não abrangem o lote; Amadora-07 com um PU de Sintra | |
| Loteamentos | 15/15 | Não responde | Não responde | |
| Capacidade | **1/15** certo (7 em falta, 7 a rever) | Não responde | Números em 6/15: 1 igual ao nosso (Cascais), 1 parcial (Loures), 1 duvidoso (Setúbal 1 800 m²), 3 errados (Amadora-07 e Sintra-01 com 936 m² de implantação, Montijo-07 72 m² em espaço verde). «Não determinado» nos outros 9 | Nesta amostra a nossa capacidade está pior do que na prova geral (46 %) |
| Estacionamento | 10/15 | Não responde | Só dentro da matriz de tipologias (Setúbal, Loures, Cascais), sem regra municipal citada | |
| Reunião na câmara | 4/15 | Não responde | Não responde | Diferenças sobretudo de critério (decisão pendente na fila) |

## Erros nossos que o pdms.pt apanhou (verificados nas fontes oficiais)

1. **Cascais-01: servidão militar da Bateria de Alcabideche** (DGT `srup_defesa_militar`, fid 62). Cobre 1 199 m², ou seja, 100 % do lote. A nossa ficha diz «Defesa militar — 0 m², sem interseção». A nossa resposta esperada também não a tinha.
2. **Almada-07: servidão militar da Bataria da Raposeira** (fid 135). Também cobre 100 % do lote, e a nossa ficha diz 0 m².
3. **Amadora-07: zona geral de proteção do Aqueduto das Águas Livres** (Património Cultural, MapServer 2). Cobre 1 148 m² do lote, e a nossa ficha não a mostra.
4. **Lisboa-01: ARU de Lisboa.** O pdms.pt também não a mostra, mas a nossa esperada tem-na e a ficha diz 0 m².

Os casos 1 e 2 são graves: pelas nossas regras, a servidão militar **suspende** o cenário. A ficha está a dar capacidade num terreno que a devia suspender. Causa provável: a cópia própria das servidões da DGT, ou o filtro da camada de defesa militar, não inclui estes polígonos. É preciso corrigir **antes da beta** e rever as respostas esperadas destes três terrenos.

## O que o pdms.pt faz bem e nós não

- Consulta **sítios arqueológicos a 50 m**, as **ZGP/ZEP do Património Cultural** em todo o lado e as **áreas SGIFR** (faixas de gestão de combustível).
- Mostra o **ruído** (Lden/Ln) e a **classe sísmica** em Lisboa. É informação, não condicionante, mas é útil.
- Diz «fonte temporariamente indisponível» quando a DGT falha, em vez de «não incide». É a mesma regra dos nossos três estados.

## O que nós fazemos e o pdms.pt não (grátis)

Subcategoria e UOPG, artigos, planos de pormenor e de urbanização, loteamentos, capacidade, estacionamento e reunião. Mas a capacidade só está certa em 1 dos 15, por isso hoje é sobretudo potencial.

## UrbanCheck (corrido pela API de teste)

- **Classe do solo:** tão boa como a nossa (subcategoria nos 15), mas o resumo de Amadora-07 diz «Parcela em Sintra» e usa o PDM de 1994 do concelho errado.
- **Capacidade:** dá mais números do que nós, mas metade dos números está errada ou é duvidosa. Calcula implantação pelo «envelope» de afastamentos mesmo em espaço verde (Amadora-07, Sintra-01, Montijo-07). Quando não sabe, diz «não determinado» e não «0 m²», o que é honesto. Nos espaços verdes, a nossa esperada diz 0 m² para uso privado e nenhum dos dois o diz.
- **Servidão militar:** também não suspende (Cascais-01 aparece como «Info», Almada-07 nem aparece). O nosso erro não é único, mas continua grave.
- **O que tem de bom:** uma **matriz de tipologias** (isolada, banda, etc. × pisos) com área bruta e útil, fogos e lugares, que é parecida com o simulador que planeámos; usa frente e profundidade; diz quanto da parcela cada condicionante cobre; marca condicionantes como «Bloqueante» ou «Info».
- **Conclusão:** nenhum dos dois resolve bem a capacidade nestes 15 terrenos. O UrbanCheck arrisca mais e erra mais; nós calamo-nos demasiado. A meta certa é a nossa precisão com mais respostas condicionais («depende da envolvente: com N pisos, X m²»).

A chave de teste foi revogada no fim (ver o thread).

## Prumos

O plano grátis só dá a classe e 2 camadas, com 10 cliques por dia e sem capacidade. Não foi corrido, por não acrescentar ao pdms.pt.

## Experiência de utilização (notas para a nossa ficha)

- **pdms.pt:** sem conta; aceita morada, coordenadas ou ligação de anúncio; as camadas aparecem à medida que chegam; resultado numa página. É simples, mas não diz o que se pode construir.
- **UrbanCheck:** exige conta antes de mostrar qualquer coisa. Mostra logo «Neste ponto: Solo urbano · Espaço Habitacional» ao marcar o ponto, o que é bom para a confiança imediata. O desenho do terreno é obrigatório. Tem um formulário opcional (área, frente, profundidade, uso, ruína, pré-existência, curso de água, poste, acesso) que dá contexto ao cálculo. Ideias a copiar: a resposta imediata no ponto; a frente e a profundidade como dados; as perguntas sobre o que existe no terreno.
- **Prumos:** muitos módulos (Explorar, Prédio, Monitorizar, Sala, Mercado, Simulação, Marketplace…). É poderoso, mas pesado para quem só quer saber o que pode construir. Confirma que não vale a pena copiar a amplitude.
