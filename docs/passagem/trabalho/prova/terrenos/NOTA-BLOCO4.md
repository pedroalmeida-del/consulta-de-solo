# Bloco 4 — Sesimbra, Cascais, Mafra, Loures, Sintra, Vila Franca de Xira, Lisboa (2026-12-17, Claude Opus 5.5)

Formato igual aos blocos anteriores (`bruto/`, `esperado/`). Com este bloco ficam os 18 concelhos.

## O que a prova vai apanhar
1. **Edificabilidade pela envolvente sem índice**: Sintra (valor modal, art. 87.º), VFX espaço urbanizado (cércea média da frente, art. 52.º), Lisboa traçado C (média regulamentar, art. 42.º), Loures habitacional consolidado. A ficha só pode dar cenário com os pisos declarados dos vizinhos; a resposta esperada é «condicional».
2. **Lotes em duas classes** (sintra-06, vfx-06, lisboa-06): a base do índice (só a parte urbana ou o lote todo) não está escrita no regulamento. A ficha deve mostrar as duas partes e pedir confirmação, não somar.
3. **Zonas inundáveis em solo urbano de VFX** (vfx-02, vfx-07): o art. 102.º (zonas inundáveis) e o quadro 8 faltavam no repositório; já completados em `prova/legal-sections/` (ver nota aí).
4. **REN em solo urbano** (sintra-07, 830 m² de 1.200) e **estrada ER19 / A1**: condicionantes que a ficha tem de mostrar antes de qualquer número.
5. **Parque Natural Sintra-Cascais** (sintra-04, -06): regime do programa especial transposto para o PDM; a ficha deve sinalizar parecer do ICNF.
6. **Estacionamento remetido para regulamentos à parte**: Sintra → RUES (Aviso 15347/2025/2, quadro não está no repositório); Lisboa → zona A/B/C/D da folha 7 (ZIP já no registo de lacunas).
7. **Sesimbra**: CRUS genérico (Urbano/Urbanizável) e servidores municipais em timeout; respostas quase todas «não determinável» com o documento a pedir.
8. **Categorias inexistentes**: Sintra e Lisboa não têm urbanizável; Lisboa não tem rústico nem aglomerados. Ficam como lotes vazios com nota (não são falhas).

## Correções de método
- VFX: a seleção automática não achou «urbano habitacional» (a designação é só «Espaço urbanizado»); acrescentei vfx-08 com `acrescentar.py`.
- Lisboa: não há lote urbano com REN/RAN/cheia fora da frente ribeirinha; o caso fica coberto por lisboa-06.

Sem linhas novas para o registo de lacunas.
