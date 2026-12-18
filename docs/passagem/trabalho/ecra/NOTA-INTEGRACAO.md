# Revisão da interface publicada · 18/12/2026 (main a684d1e, PR 166)

Autor: Claude Opus 5.5, thread «Rever toda a interface da app». Sem escrita no repositório.
Método: Playwright na app publicada, 11 terrenos (dois terrenos de casos de clientes (retirados desta cópia), Lisboa-01, Loures-01, Cascais-02, Sintra-01, Mafra-03, Alcochete-02, Amadora-01, Moita-01), computador 1440 px e iPhone 13, mapa → «Simular e gerar» → relatório. Capturas em `antes/`, proposta em `maquete/` (HTML + PNG). Scripts e polígonos em `scripts/` (`node cap.cjs geo/X.geojson saida d|m`).

## Resultado em números
- **Só 3 de 11 terrenos dão área de construção** (Mafra, Moita, Loures). Os outros 8 dizem «Capacidade máxima não determinada»: 5 porque a regra remete para a envolvente (Lisboa, Amadora, Sintra, Cascais, Seixal), 1 por zona residual de 3 % (Setúbal), 1 por REN por confirmar (Alcochete), 1 porque a UOPG não é lida (Seixal).
- **O selo é igual em 10 de 11**: «Potencial condicionado — não confirmado». Não informa.
- A mesma frase aparece **3 a 4 vezes** (selo/frase, «Potencial máximo pela regra», dois cartões da página da ficha).
- Tempo até ao resultado: 15 a 28 s.

## P1 · Conteúdo (o que o PA pediu a 18/12 15:04 e 15:08)
1. **Envolvente LiDAR quando não há índice.** A grelha de 50 m já existe (`/mnt/project-files/cartografia/alturas/lidar-grelha-50m-aml.json.gz`, 5554 folhas, regras de uso na NOTA-INTEGRACAO-ALTURAS.md) e não está ligada à app. Regra: mediana dos p90 das células a ≤ 150 m com construído ≥ 30 % e rugosidade ≤ 3 m; pisos = round(h/3,8), intervalo ±1; nunca acima do teto do PDM. Teste (`scripts/env.py`): caso de cliente (retirado) com 2 pisos (cércea 6 m), Setúbal 3 pisos (11,8 m), Lisboa-01 4 pisos (16,5 m). Área = implantação × pisos da envolvente, com «assumido» e o teto do PDM ao lado («improvável aqui» quando a envolvente é mais baixa). Partir a grelha em ficheiros de 10 km como a do declive (`scripts/cartografia/partir-declive.py`).
2. **Cenários condicionais calculados, sem perguntar.** Uma pergunta sim/não com os DOIS ramos já calculados lado a lado; o utilizador não preenche nada. Casos já fundamentados:
   - Seixal UOPG 62 (Anexo I, n.os 14 e 18): «Tem um terreno ≥ 5000 m² na UOPG para ceder?» Sim → área × 70 % × 2 pisos ≈ 6 980 m²; Não → parcela edificável de 2000 m² × 70 % × 2 ≈ 2 800 m². O 70 % não está escrito no PDM (valor usado pela câmara): marcar «assumido». Regras em `/mnt/project-files/uopg-regras/seixal.json` (auditadas).
   - Setúbal EHC Tipo I/II (art. 123.º, n.os 8, 9, 11): «Fica só na frente de rua?» Sim → sem índice: frente × profundidade (15 m assumida) × pisos da envolvente ≈ 1 800 m²; Não → Iu 0,5 (Tipo I) ou 1,5 (Tipo II) × área ≈ 850 m² (+20 % só varandas). Mesma lógica nos Espaços Centrais (artigo anterior do mesmo regulamento, n.º 4). **Precisa de auditor**: a profundidade da «faixa marginal» não está definida no artigo.
   - Moita, Loures, Mafra («Se lotear…»): mostrar lado a lado loteamento (teto do índice) e construção isolada (envolvente).
   - Afinações opcionais em botões (implantação 50/70 %, pisos ±1, caves 0/1/2, profundidade 12/15/18 m). Responde à pergunta do PA sobre «70 % na cave e no r/c».
3. **Subzona sempre no enquadramento.** Seixal mostra «Espaço Residencial» sem «ER 2 · 13 m», embora `data/subzonas/seixal` a tenha. Juntar sempre a altura/teto principal da subzona na mesma linha.
4. **Zonas residuais não suspendem a capacidade.** Setúbal: 3 % de Tipo II (52 m²) leva a «Cada zona pode ter regras diferentes» e o PDF repete a tabela inteira da segunda zona (com 28 m de teto). Proposta: abaixo de 5 % ou 100 m² tratar como erro de desenho/limite («Há 52 m² noutra zona, provavelmente acerto de limites») e calcular com a zona dominante; acima disso, calcular por zona e somar.
5. **Uso por omissão = uso dominante da categoria.** Cascais-02 e Alcochete-02 (atividades económicas) abrem em «Habitação» e respondem «Habitação nova proibida». Abrir no uso dominante e dizer «Habitação: proibida» como linha.
6. **Seixal UOPG 62: reunião deve ser «necessária»** (art. 44.º, n.º 2; Anexo I, n.os 3 e 13). A app diz «recomendada». Já estava no COMPARACAO.md; continua por integrar.

## P1 · Ruído e repetição
7. Uma só frase de resposta. Tirar «Potencial máximo pela regra» quando repete o selo; na página da ficha, juntar «O seu cenário» e «O que vai na ficha» num cartão.
8. Selo com estado específico em vez de «Potencial condicionado — não confirmado»: p. ex. «Reunião necessária», «Depende de onde implanta», «Depende da cedência», «Proibido para habitação», «Pela regra» (só quando há número). Os quatro nomes novos já estavam na fila e precisam de auditoria.
9. Condicionantes que cobrem a cidade inteira: servidão aeronáutica a 100 % em Lisboa, Amadora, Sintra e Alcochete e «Perigosidade de incêndio… Condiciona» sem classe em centros urbanos. Passar a uma linha «Verificar» (com a altura-limite quando se souber) e deixar «Condiciona» só para o que muda o projeto (AT a 69 % em Fernão Ferro).
10. «Área excluída da REN» aparece no enquadramento com «Sobrepõe-se», como se fosse um plano. É boa notícia: mover para condicionantes como «Fora · REN (área excluída)».
11. PDF (3 páginas no exemplo do PA): estacionamento explicado duas vezes (tabela 30/35/40 m² + regime completo); «Verificações pendentes» pede ao utilizador para medir frente, profundidade e afastamentos que a app consegue calcular pelo polígono; «Indicar fogos e tipologias» e «Mais opções: … simulações manuais» contrariam «nada para preencher». Alvo: 2 páginas, regime de estacionamento num «Porquê?».

## P2 · Disposição
12. Escolha Ponto/Prédio/Desenhar fica em «Ponto» depois de importar ou desenhar um polígono. No telemóvel fica por cima do terreno (canto superior direito); descer para o fundo do mapa como no computador.
13. «Desenhar» duplicado (barra de topo + escolha no mapa), no computador e no telemóvel. Tirar o da barra.
14. Entrada no computador: seletor «Área Metropolitana de Lisboa», «Cadastro DGT» e «Mais ferramentas» ficam por cima do «O que pode construir neste terreno?». Passar para baixo ou para «Camadas». Os 5 cartões de explicação parecem botões e não são.
15. «Toque no mapa» no computador → «Clique no mapa».
16. Telemóvel: o mapa tem ~370 px e a resposta só começa a ~1,5 ecrãs. Depois da análise, pôr o selo + frase + número logo abaixo do mapa (antes da pesquisa e dos botões) ou uma barra fixa em baixo com o número.
17. Interruptores de camadas depois do resultado: no telemóvel são 5 cartões de largura total (~370 px). Passar a etiquetas pequenas em linha.
18. Botão «Simular e gerar a ficha PDF» + seletor de uso: como não há nada a preencher, «Ver ficha completa e PDF»; o uso passa a afinação.

## Maquete
`maquete/maquete-computador.png` e `maquete-telemovel.png`: cartão de resultado com enquadramento + subzona, selo específico, frase única, pergunta com os dois cenários calculados, pisos da envolvente LiDAR, teto do PDM, o que limita, pressupostos, afinações opcionais, reunião com «porquê» e o que levar, condicionantes curtas. Números da maquete calculados à mão com as regras acima (Setúbal usa frente de 40 m do polígono de teste, não do cadastro real).

## Ordem sugerida para o thread de desenvolvimento
1 (envolvente LiDAR) → 4 (zonas residuais) → 2 (cenários Seixal UOPG e Setúbal faixa marginal, com auditor) → 3, 5, 6 → 7-11 (ruído) → 12-18 (disposição), publicados de uma vez como o PA prefere. Repetir as capturas com `scripts/cap.cjs` nos mesmos 11 polígonos para comparar.
