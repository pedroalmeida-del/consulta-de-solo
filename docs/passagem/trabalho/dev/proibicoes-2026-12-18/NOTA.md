# Proibições pela regra: casos «0 m²» da prova (18/12/2026)

Autor: Claude Opus 5.5 (subagente de interpretação urbanística), esforço baixo. Não escrevi no repositório.
Pendente: revisão por um auditor diferente antes de integrar. Detalhe e citações em `proibicoes.json`.

## Veredicto por caso

| Caso | Designação CRUS | Veredicto | Base |
|---|---|---|---|
| almada-07 | Espaço verde de recreio e lazer existente | proibição válida (**já codificada**) | arts. 104.º, n.º 1, e 109.º, n.º 2 (Decl. 78/2021) |
| amadora-07 | Espaço verde urbano protecção e enquadramento | proibição válida enquanto não houver PP (**já codificada**, salvo PP) | art. 36.º (RCM 44/94; Decl. 312/2002, 85/2003 e 78/2006 não lhe tocam, conferido nos PDF) |
| seixal-07 | Espaço Verde | proibição válida (**já codificada**; propor juntar «turismo») | art. 53.º |
| seixal-04 | Espaço Agrícola ou Florestal | proibição válida para habitação < 20 000 m² (**já codificada**), com reserva | art. 30.º, n.º 7, c), e n.º 8 (a Decl. 131/2025/2 só altera o n.º 2) |
| barreiro-06 | Espaço Florestal (591 m²) | proibição válida (**já codificada**, areaMin 2 000) | art. 15.º, n.º 2 |
| barreiro-06 | Espaço Militar (609 m²) | **proibição válida: NOVA** | art. 6.º («afetos em exclusivo a atividades militares»), ficha UOPG 118 |
| montijo-07 | Espaço urbano verde - … - Agrícola equipado | **proibição válida: NOVA** | art. 20.º, n.º 2 (RCM 15/97, não alterado) |
| lisboa-perimetro | Espaço Verde de Recreio e Produção Consolidado | proibição válida pelo PDM (**já codificada**), mas prevalece o PP6 | art. 50.º, n.º 6 (Decl. 70/2020) |
| lisboa-perimetro | Estuário | não é proibição pela regra | sem categoria; o impedimento vem do domínio hídrico e da REN |
| moita-perimetro | Espaços Verdes - Recreio, lazer… | não é proibição pela regra | art. 39.º: «nomeadamente», «preferencialmente» |
| moita-perimetro | Espaço não qualificado funcionalmente | não é proibição pela regra | sem artigo |
| moita-perimetro | Espaços Verdes - Proteção à Rede Hídrica (23 m²) | proibição válida: **NOVA** (residual) | arts. 40.º e 22.º, n.º 2 («apenas são permitidas…») |
| oeiras-04 | Solo Rústico - Espaço Agrícola | não é proibição pela regra | art. 40.º: «especialmente vocacionada», «designadamente»; o PP pode ser contratualizado (art. 57.º, n.º 3) |
| sesimbra-04 | Florestal | não é proibição pela regra; **o esperado está errado** | art. 113.º, n.º 4: habitação própria até min(0,02 × A; 150 m²) = 24 m² |

## Pontos materiais
1. **Novas entradas (3):** Montijo «espaço urbano verde» e Barreiro «Espaço Militar» vão para `lpHardProhibitions`
   (linhas prontas no JSON, regex testadas em node). Moita verde-hidrico leva um campo `proibicao` na regra do JSON.
2. **Quatro casos têm a entrada mas a ficha diz «não determinada».** A causa está a jusante da regra, em `lpProhibitionSet`. São hipóteses, ainda por confirmar no motor:
   - seixal-07: duas zonas CRUS residuais de Espaço Residencial (4,5 e 1,0 m²). A guarda
     `ctx.zones.length>1&&!(z.area>=Math.max(20,.02*ctx.total))` devolve null ao conjunto todo.
     A moita-perimetro tem o mesmo problema (23 m² < 84 m²).
     Proposta: descartar as zonas residuais (com nota) em vez de abortar.
   - amadora-07: a CRUS cobre 1 185 de 1 200 m², porque o resto fica em Sintra. É provável que `ctx.complete` seja falso.
   - almada-07: há uma zona única. Verificar `lpHierarchy` (POC-ACE ou servidão militar) e `lpZoneGap`/`versionUnique`.
   - lisboa-perimetro: o PP6 Parque Tejo suprime o PDM, e com razão. O «0» tem de vir do PP6 (não lido) ou da REN.
3. **Expectativas a rever pelo coordenador:**
   - sesimbra-04: a regra admite habitação própria da população radicada, até 24 m² neste lote, se se cumprirem os arts. 111.º e 113.º, n.º 4.
     Na Mata de Sesimbra, o art. 67.º, n.º 4, b), admite habitação patronal com índice 0,001. O regime varia por unidade operativa, por isso não serve como proibição.
   - oeiras-04: o «0 m² para uso privado» assenta na propriedade do Estado e nas condicionantes (RAN, REN, regime florestal), não na regra.
   - moita-perimetro: o «0» vem da REN e da ARPSI/cheia (art. 73.º, n.os 2 e 3), que são condicionantes, e não da categoria.
4. **Reservas:**
   - Seixal EAF: o art. 30.º, n.º 1 diz «designadamente a habitação do agricultor», portanto a lista não é fechada.
     A proibição só se aguenta porque a única habitação com parâmetros é a do agricultor. O auditor deve confirmar.
   - Amadora: confirmar que o lote está fora da suspensão da RCM 12/2004 e das normas provisórias de 2024/2025.
   - Barreiro militar: a norma é a definição da classe. Fica fechada pela palavra «exclusivo», e o uso militar vai para o `salvo`.
   - Montijo: a subcategoria VA (n.º 3, c)), que admite a edificação do art. 31.º, só existe se um PU/PP a delimitar (n.º 4), por isso vai para o `salvo`.

## Fontes primárias consultadas
- Textos em `data/legal-sections/` e `/mnt/project-files/prova/legal-sections/` (Moita, Sesimbra, Oeiras, Almada, Seixal, Barreiro, Montijo, Amadora).
- PDFs: SNIT DECL 85_2003, DECL 312_2002 e DECL 78_2006 (Amadora); DECL 70_2020 e AVISO 11622_2012 (Lisboa);
  dre.pt/application/conteudo/934154126 (Seixal, Decl. 131/2025/2); files.diariodarepublica.pt …/0033300491.pdf (Barreiro, ficha 118).
