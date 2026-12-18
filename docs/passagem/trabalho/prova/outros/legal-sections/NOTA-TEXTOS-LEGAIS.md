# Textos legais em falta — completados (2026-12-17, Claude Opus 5.5)

## O que estava em falta e porquê
`scripts/build-legal-article-index.py` descarta um artigo quando o mesmo número aparece duas vezes com texto diferente. Nas alterações publicadas com republicação, o artigo aparece primeiro no texto da alteração (com «[...]») e depois na republicação: ficava de fora precisamente o artigo alterado, que é o mais importante.

| Ficheiro (repo `data/legal-sections/`) | Concelho | Artigos acrescentados |
|---|---|---|
| 106-2024-898203689.json | Vila Franca de Xira | 1, 3, **102 (zonas inundáveis, regime fluvial)**, **102-A (PGRI)** |
| 10087-2025-914926343.json | Moita | 10, 14, 29, 30, 31, 58, 66 (29 e 30 revogados) |
| 9-2023-206417982.json | Sesimbra | 1, 1-A, 2, 3, 5, 6, 23, 25, 30, 32, 36, 51, 52, 53, 149, 151–154, 158 |
| 19629-2022-202198163.json | Oeiras | 60 (Sub-UOPG 4), 60-A (Sub-UOPG 11, antes confundido com o 60) |

Anexos (formato próprio, em `anexos/`, porque os ficheiros do repositório só têm artigos):
- `106-2024-898203689-anexo-I-quadro-8-estacionamento.json` — quadro 8 de VFX (art. 106.º, n.º 3).
- `106-2024-898203689-anexo-V-transposicao-PGRI.json` — matriz do PGRI de VFX (art. 102.º-A).

## Método e verificação
- Fonte: página oficial do DR de cada ato (a mesma `source` do ficheiro), lida com Playwright local e partida em linhas pela função `blocks()` do próprio script do repositório. O DR serve os PDF por URL não previsível; a página HTML é a fonte que o repositório já usa.
- Escolha da versão: a da republicação (início confirmado à mão em cada ato) e nunca uma com «[...]». Script reprodutível: `completar.py`.
- Os artigos que já existiam ficam iguais (verificado: 100 % idênticos; `source`, `sha256`, `scope` inalterados). Formato compacto igual ao do repositório: diff de 4 linhas.
- `node scripts/check-legal-coverage.mjs` passa com os 4 ficheiros substituídos.
- 1076-2015-66372595 (3 de 36 artigos) é uma alteração parcial publicada sem republicação: não é falha.

## Integração (para quem tiver o turno de escrita)
1. Copiar os 4 `.json` para `data/legal-sections/`.
2. **Importante:** voltar a correr o `build-legal-article-index.py` sem alterar o script apaga outra vez estes artigos. Ou se ajusta o script para preferir a variante da republicação (é a regra de `completar.py`), ou se impede a regeneração destes 4 ficheiros.
3. Decidir onde guardar anexos (proposta: `data/legal-sections/anexos/`). O quadro 8 de VFX dá ao app a dotação de estacionamento que hoje só tem por remissão.

Fila interna: ligar o art. 102.º e a matriz do anexo V às zonas inundáveis de VFX na ficha.
