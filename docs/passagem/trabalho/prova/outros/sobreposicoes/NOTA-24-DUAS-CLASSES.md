# Os 24 terrenos com «duas classes» no mesmo ponto · diagnóstico (2026-12-17)

## Resultado
Nenhum dos 24 casos é uma sobreposição real. Em todos, o ponto da prova caiu **exatamente no limite comum** entre dois (ou três) polígonos da CRUS:

| Verificação | Resultado |
|---|---|
| Distância do ponto aos polígonos devolvidos | 0,00 m a 2 ou 3 polígonos, nos 24 |
| Área sobreposta entre os polígonos (geometria integral, EPSG:3763) | 0 m² nos 24 (a interseção é só uma linha) |
| Mesma data de publicação e mesmo registo/depósito | 24 de 24 (não há duas versões do PDM nem alteração por aplicar) |
| Mesma classe de solo dos dois lados | 13 de 24 (só muda a categoria ou a designação); 11 mudam de classe |
| Erro de topologia (buracos, polígonos inválidos) | nenhum encontrado nos pares analisados |

Causa provável da amostra: o «ponto interior do maior polígono» foi obtido por um método que, quando o centro geométrico cai fora do polígono, devolve um vértice (como `turf.pointOnFeature`). Um vértice partilhado está, por definição, no limite. A amostra ao acaso (339 pontos, 1 caso) confirma que o fenómeno é raro em uso real, mas acontece sempre que o utilizador clica numa estrema.

Dados: `sobreposicoes-24.json` (resumo por ponto) e `sobreposicoes-24-bruto.json` (atributos completos, distâncias e áreas no lote de 1000 m²). Script reproduzível: `over2.py` (ao lado).

## Regra proposta para a app
1. **Ponto no limite** (vários polígonos, área sobreposta nula, mesma versão): em vez de «Limite ou sobreposição», escrever «O ponto está no limite entre *A* e *B*. Desenhe o terreno para ver a área em cada classificação.» Não calcular capacidade pelo ponto (como hoje). No modo de perímetro, a app já reparte a área por classe e só avisa de duplicação quando há área sobreposta (`zoneOverlap`), o que está correto.
2. **Perto do limite** (um só polígono, mas a menos de 0,2 mm × escala de origem: 2 m a 1:10 000, 5 m a 1:25 000): acrescentar uma linha «Perto do limite com *B*; a precisão da planta (escala 1:X) não permite decidir. Confirme na planta de ordenamento.» A tolerância de 0,2 mm à escala é a convenção habitual de precisão gráfica; o campo `escala_origem` vem na CRUS.
3. **Sobreposição real** (área de interseção > 0,1 % do menor polígono, ou versões/depósitos diferentes): manter o aviso atual e mostrar as duas classificações lado a lado, com a data e o depósito de cada, e pedir a planta eficaz à câmara.
4. Implementação barata: depois de `fetchAt`, para `last.extra>0`, testar se o ponto está a menos de 0,05 m da fronteira de todos os polígonos devolvidos (`turf.pointToLineDistance` sobre `polygonToLine`) e se as versões (`lpCrusVersion`) coincidem; se sim, é o caso 1.

## Teste proposto
Usar os 24 pontos de `sobreposicoes-24.json` como casos do caso 1 e um ponto deslocado 1 m para dentro de cada polígono como controlo (uma só classificação).

## Para o registo de lacunas
Nada. Não há bloqueio: é uma correção de texto e de deteção na app.
