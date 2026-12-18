# Blocos 2 e 3 — Alcochete, Almada, Amadora, Moita, Montijo, Odivelas, Oeiras (2026-12-17, Claude Opus 5.5)

Formato igual ao bloco 1 (`bruto/`, `esperado/`). 43 lotes.

## Correções ao método
- A seleção passou a exigir que o lote esteja ≥ 99 % dentro da carta CRUS do concelho (antes escolhia lotes a cavalo do limite com Sintra).
- Mantive dois lotes da Amadora no limite com Sintra (amadora-06, -07) como teste de «lote em dois concelhos» e «REN do concelho vizinho».
- A DGT devolve 429 a partir de offset 1000 na coleção CRUS (não é limite de ritmo). Contornado pedindo por blocos de área (bbox) com < 900 elementos. O app usa a mesma API por ponto e não é afetado; qualquer script de auditoria que pagine a CRUS tem de usar bbox.

## O que a prova vai apanhar (para o desenvolvimento)
1. **Índices que dependem de informação que o CRUS não tem**: Montijo (nível do aglomerado N1–N5 e zona P/C/R das plantas F.4–F.7), Almada (núcleo histórico vs. área consolidada na mesma designação), Oeiras (IUS global à UOPG). A ficha deve pedir esse dado, não escolher um.
2. **Medidas preventivas do Novo Aeroporto de Lisboa** (espelho municipal do Montijo) e **Almada 2024** (baixa densidade, art. 91.º): têm de aparecer como condicionante que suspende/limita.
3. **REN «Áreas de exclusão»** também em Moita e Odivelas; em Odivelas a exclusão cita os alvarás (03/02, 03/04): fonte de loteamentos.
4. **Texto legal incompleto no repositório**: Moita (86 artigos; faltam 10.º, 11.º, 27.º, 28.º, 37.º e o Título VI). A app não pode citar o que não tem.
5. **PU suspenso** (Amadora, Zona Nascente, Avisos 14755/2017 e 4163/2020): confirmar caducidade antes de aplicar.
6. **Linhas de muito alta tensão** sobre lotes urbanos (Odivelas-02): limitar capacidade.

## Lacunas
Nenhuma linha nova para o registo de lacunas. Ficam na fila interna: ler PP Empresarial de Paço de Arcos (2026), Título VI da Moita, estado da suspensão do PU Zona Nascente, normas provisórias da Amadora (2025).
