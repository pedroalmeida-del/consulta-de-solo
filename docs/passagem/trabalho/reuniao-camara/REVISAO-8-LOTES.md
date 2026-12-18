# Capacidade esperada de 8 lotes em duas zonas (17/12/2026)

O original ficou em `capacidade_original`. Regra adotada: o número (m² e fogos de habitação/uso privado) só é «determinável» se valer para **todas** as partes; outros usos admitidos (apoio agrícola, equipamentos, infraestruturas) ficam descritos por parte; cada parte leva a sua resposta em `capacidade.partes`. A app deve mostrar a conclusão por parte e, quando todas dão 0, dizer 0 em vez de «cada zona pode ter regras diferentes».

- **almada-06**: sim → sim. Mantido 0, mas explicado por parte: o número vale para as duas zonas, não só para a dominante.
- **barreiro-06**: sim → sim. Mantido «0 fogos» (o número é para habitação), com a resposta por parte; a afirmação «terreno do Estado» passa a nota (Mata Nacional em regime florestal total pressupõe terreno público, mas a camada não o prova).
- **cascais-06**: sim → sim. Mantido; «construção interdita em ambas» era exagerado para a parte de equipamentos (admite infraestruturas públicas).
- **odivelas-07**: sim → condicional. Era «sim, 0»: 208 m² (17 %) não é residual, está excluído da REN e pertence a lotes de alvará.
- **oeiras-07**: sim → condicional. Era «sim, 0»: a parte consolidada não está em REN e tem regime próprio.
- **seixal-06**: sim → sim. Mantido; acrescentada a resposta por parte.
- **seixal-07**: sim → sim. Mantido: na prática é uma só zona; a app não deve tratar 5 m² como segunda zona.
- **sesimbra-06**: sim → sim. Mantido; precisado que «0» é para habitação (equipamentos de utilização coletiva continuam possíveis).
