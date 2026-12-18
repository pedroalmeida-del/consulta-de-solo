# Campos novos (além dos de data/aml-pdm-parameter-rules.json)

Os campos `municipio`, `id`, `title`, `article`, `aliases`, `metrics`, `scope`, `conditions`, `diploma`, `source`, `sourceDate`, `legalStatus`, `automaticCapacity`, `cenario`, `proibicao`, `envolvente` e `matchClass` têm o significado que já têm no repositório. O motor de referência está em `scripts/motor.py`.

## Dentro de `cenario`
| Campo | Significado | Usado em |
|---|---|---|
| `condicaoBase` | A que o número se aplica. `lote_constituido`: só a um lote de alvará ou título de reconversão. `unidade_de_execucao`: só à operação que executa a unidade. `sem_dominancia_morfotipologica`: só se a envolvente não tiver características dominantes. `loteamento_impacte_ou_interior_da_parcela`: só nessas operações. A ficha mostra o número como «se…» e nunca como direito | Barreiro, Seixal, Cascais, Setúbal |
| `implantacaoMax` | Teto absoluto da implantação, em m² (junta-se a `ocupacao`) | Barreiro arts. 10.º e 15.º |
| `ocupacaoEscaloes`, `impermeabilizacaoEscaloes` | Lista `[área máxima do lote, fração]`; `null` = acima do último limite | Barreiro art. 13.º |
| `fogosMax` | Máximo de fogos por lote; `fogosSo` restringe a finalidade | Barreiro |
| `afastamentos` | `{frente, laterais, tardoz}` em metros; a implantação não pode exceder a área que sobra | Barreiro, Cascais |
| `areaMinPredio` | Abaixo desta área o cenário não se aplica | Barreiro art. 15.º, Cascais |
| `alturaMax`, `alturaPorSubzona` | Altura máxima em metros (só para mostrar; não entra na área) | vários |
| `majoracao` | `{fator, so, ref}`: acréscimo admitido, mostrado à parte | Setúbal art. 123.º, n.º 11 |
| `lotesMaxDaOperacao` | Fração da parcela que pode ser lote numa operação de loteamento | Barreiro art. 13.º, n.º 1 |

## Ao nível da regra
| Campo | Significado |
|---|---|
| `integrar` | Onde a regra entra: `json:` (ficheiro de regras), `codigo:` (função no index.html) ou `unidade:` (ligada a uma UOPG pela geometria) |
| `porta` | Impede o cenário do prédio. `tipo`: `indice_global_uopg` (o índice é da unidade) ou `execucao_previa` (exige plano ou unidade de execução). `texto` é a frase para a ficha. `indicativo.permitido` diz se pode mostrar-se a repartição proporcional, sempre com o aviso. `salvo` nomeia o título que levanta a porta |
| `cenarios` | Vários cenários por uso (em vez de um só `cenario`) |
| `cenariosCondicionais` | Cenário excecional, só para mostrar com a condição |
| `niveis`, `subzonas` | Variantes por nível do núcleo ou subzona, lidas da cartografia (`chave` = propriedade). `semNivel` / `semSubzona` dizem o que mostrar quando a cartografia não responde |
| `limiares` | `{areaMin, efeito, ref}`: o que muda acima de certa área |
| `cedencias` | `tipo: escaloes_area_inicial` com `escaloes` `[área máxima, fração]`; `emEspecie` com as opções |
| `ressalvas` | Aviso ligado à área do terreno, com efeito na reunião |
| `reuniao` | `{nivel, criterio, quando, senao, salvo, motivo, pedir}` para «É preciso reunião na câmara?» |
| `citacoes` | `[referência, texto literal]` que sustenta a regra |
| `casosProva` | Casos de /mnt/project-files/prova que a regra resolve |

## uopg-unidades-classificadas.json
Uma linha por unidade (679). `capacidadeDoPredio`: `nao_execucao_previa`, `nao_indice_da_unidade`, `nao_base_desconhecida`, `candidato_indice_do_predio` ou `sem_indice_proprio`. Os valores vêm sem alteração de /mnt/project-files/uopg-regras/.

## Acrescentos depois da auditoria
`cenario.rotuloTotal` (frase que substitui «construção» quando o total é um teto teórico), `cenario.impermeabilizacao`, `cenario.tetoFogosDaUnidade`, `portasPorSubcategoria` (porta que só vale em certas subcategorias), `unidadesDeExecucao` (regra própria por unidade de execução delimitada), `compensacaoEmEspecie`, `ressalvas[].areaAbaixoDe`, `subzonas.faixa50m`, `porVerificar` (o que falta conferir antes de integrar) e `auditoria` (veredicto e correções). Em `uopg-unidades-classificadas.json` há mais duas classes: `nao_teto_da_unidade` e `titulo_ou_plano_em_vigor`.
