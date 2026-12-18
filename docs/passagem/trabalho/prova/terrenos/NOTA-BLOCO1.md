# Bloco 1 — Barreiro, Seixal, Setúbal, Palmela (2026-12-17, Claude Opus 5.5)

## O que está aqui
- `bruto/<concelho>.json`: lotes de teste (retângulos 30×40 m, ou 20×25 m em planos/loteamentos) em locais reais, com os factos recolhidos por `scripts/factos.py` (CRUS, subzonas, UOPG, REN/RAN, cheias APA, Natura, áreas protegidas, servidões SRUP a 150 m, AUGI, loteamentos municipais, PP/PU do SNIT com verificação WMS).
- `esperado/<concelho>.json`: resposta esperada, escrita à mão, às 7 perguntas para cada lote, com artigo e fonte; `determinavel` = sim / condicional / nao, com o motivo; `duvidas` marca o que não tenho a certeza.
- Lotes sintéticos (não parcelas cadastrais) para não guardar identificadores cadastrais.
- 32 lotes: 8 por concelho. Tipos em falta, por não existirem no PDM: urbanizável em Setúbal e Palmela; aglomerado/edificação dispersa no Seixal e Barreiro.

## Como usar na prova
Correr a app em cada `centro` (ou desenhar o retângulo) e comparar campo a campo com `esperado`. Contam como erro: número de capacidade quando o esperado é `nao`; condicionante em falta; artigo errado; ausência de pedido de documento quando há alvará/PP.

## O que a prova vai provavelmente apanhar (para o thread de desenvolvimento)
1. **Loteamentos e planos prevalecem.** 9 dos 32 lotes estão em alvará, AUGI com alvará ou PP. Nesses a app não deve mostrar o índice do PDM como capacidade, mas o pedido do quadro de lotes (Seixal camada 957, Palmela gestão urbanística com PDF do alvará).
2. **Palmela art. 160.º, n.º 2, c)**: alvarás antigos sem parâmetros (ex. alvará 143/1989) caem nas regras do PDM, que aqui podem impedir a construção (lote < 0,5 ha em ED2). Precisa de aviso próprio.
3. **REN da DGT desatualizada face a PDM novos** (Palmela 2026, REN 2021) e **REN sobre solo urbano** (Seixal espaço verde, Setúbal porto): mostrar sempre a data da carta e não concluir capacidade.
4. **Seixal**: o espelho repete as mesmas 53 entidades SARUP em 13 camadas (filtrar por TI); a DGT publica «Áreas de exclusão» da REN com a mesma designação da REN. Já comunicado ao thread de cartografia.
5. **Barreiro**: CRUS e UOPG podem divergir (barreiro-09: CRUS habitacional, UOPG 12 industrial).
6. **Servidões antigas na DGT**: servidão aeronáutica do «Novo Aeroporto de Lisboa (Rio Frio)», Decreto 62/76, ainda publicada em Palmela. Confirmar vigência antes de a mostrar como condicionante ativa.
7. **Setúbal**: fogos não têm teto no PDM; a capacidade em frente de rua consolidada depende da envolvente (art. 123.º, n.º 6) — usar a pergunta de pisos dos vizinhos.
8. **Fronteiras de classe**: a 1:25 000 a incerteza é ±5 m; o lote na fronteira deve pedir o desenho e mostrar a divisão, não um só regime.

## Lacunas
Nenhuma linha nova para o registo de lacunas: tudo o que falta é resolúvel (ler PP de Vale Florete I e PU da Entrada Norte; quadro da P01 dos Bacelos; confirmar REN de Palmela). Fica na fila interna.
