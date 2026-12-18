# Planos de pormenor e urbanização · nota de integração (17/12/2026)
Autor: Claude Sonnet 5.5 (recolha, 3 subagentes Sonnet) · Auditoria: Opus 5.5 (6 planos). Nada escrito no repo; nada enviado a entidades.

## Ficheiros
- `aml-planos-pormenor-parametros.json` (952 KB): 15 planos, cada um com `limite` (GeoJSON), `vigencia`, `atos_snit`, `substitui_pdm`, `zonas[]` (uso, índices, pisos, fogos, estacionamento, permeabilidade, artigo, fonte), `lacunas`, `documentos_a_pedir`, `terrenos_prova`. Fonte por plano em `parametros/<idigt>.json` (esquema `parametros/ESQUEMA.md`).
- `terrenos-x-planos.json`: interseção real terreno × limite. `limites3.json`: limites. `scripts/limites.py`: recolha (`DIL=2 PAD=0.1 python3 -I limites.py <idigt…>`).

## Resultado principal: planos da prova
O bbox do SNIT dava 18 terrenos «em plano»; com o limite vetorial **só 10 caem de facto (+ amadora-07 a 10 m)** (ver `terrenos-x-planos.json`):
| Terreno | Plano | % do lote dentro |
|---|---|---|
| alcochete-07 | PP4 Samouco (725) | 100 |
| almada-07 | PP Jardim Urbano C. Caparica (1046) | 86 (esperado diz «não abrange»: rever) |
| amadora-03 | PU Amadora Zona Nascente (783) | 100 |
| lisboa-06 | PU Alcântara (2704) | 72 (esperado ~81 %; resolução 1,8 m) |
| oeiras-03 | PP Paço de Arcos (4165) | 100 |
| palmela-08 | PP Bacelos (2916) | 100 |
| seixal-08 | PP Chaves de Valadares (1996) | 100 |
| sesimbra-04 | PP Mata de Sesimbra (569) | 100 |
| setubal-08 | PP Vale Florete I (1169) | 100 |
| setubal-09 | PU Entrada Norte (2678) | 36 (atravessa, como no esperado) |
Fora do plano (decidem as dúvidas do esperado): sesimbra-02/03/06/07 (2,2 a 3,6 km do PP 569, «candidato pelo envelope» era falso), setubal-05 (1,2 km), almada-06 (830 m), seixal-03 (PU Quinta do Conde 147 m e PP Pinhal do General 83 m: **ambos são de Sesimbra**, não do Seixal), amadora-07 (a 10 m do PU Carregueira, que é de Sintra: ponto de fronteira). Os planos 535, 1054 e 2787 afetam 0 terrenos.

## Correções a dados do SNIT/catálogo
- 535 PU Quinta do Conde e 1054 PP Pinhal do General: município **Sesimbra** (DTCC 1511), não Seixal. 2787 Carregueira: Sintra.
- Alcochete: a «revogação de 6 PP» não foi encontrada no DR (pesquisa web sem resultado); fica por confirmar. 725 PP4 Samouco: vigência «incerta» (só publicação de 1991, sem alteração/revogação no SNIT).
- Armadilha WMS do SNIT (Limite_do_IGT): usar a proporção **em graus** (W/H = Δlon/Δlat), senão o servidor reajusta a extensão e o polígono sai ~25 % pequeno. Validado: 76 510 m² vs 74 753 m² oficiais (Chaves de Valadares).

## Vigência (atenção)
- **783 Amadora**: as medidas preventivas de 2017 já não vigoram (seguro); data exata de caducidade só provável. O art. 2.º do regulamento dá vigência de 5+5 anos (termo ~2022): efeito não demonstrado, provavelmente mantém-se até revisão. Confiança da vigência: baixa. Confirmar na CM Amadora (única ação externa possível, só quando o PA autorizar).
- **art. 199.º do RJIGT (DL 117/2024)**: normas sobre solo urbanizável/urbanização programada não adaptadas podem estar suspensas desde 31-12-2024. Afeta 783, 1169, 1996, 2916 (e outros com «urbanizável»); o texto do DL e declarações municipais de exceção não foram lidos na fonte. A app deve mostrar «vigência a confirmar» nestes casos. Ver também `legislacao-vigencia.md` na memória.
- 1169: confirmar no PDM de Setúbal revisto (RCM 22/2024; Aviso 2639/2025/2) que o PP se mantém.

## Auditoria (Opus, 6 planos: 783, 4165, 2704, 2916, 1996, 1169)
Nenhum valor inventado nem zonas trocadas. Erros corrigidos nos JSON: 2916 substitui o PDM só «parcial»; 4165 artigo da suspensão (29.º n.º 4) e «cedência» não é permeabilidade; 2704 «fogos» não fixado (não «não aplicável») e faltavam regras de estacionamento (raio 200 m, autocarro/estudo de tráfego hotelaria, n.º 4); 783 nota de vigência. **Planos 535, 1054, 2787, 2678, 569, 725, 1446, 1048, 1046 não foram auditados** (confiança «média», só extração); 1446 tem quadro lido de imagem (5 pisos vs 6 400 m² incoerente).

## O que a ficha pode já fazer
Para os 9 terrenos dentro de plano: dizer «plano X prevalece/substitui parcialmente o PDM», mostrar zona, índice e estacionamento do plano, ou «consultar planta» quando só existe em quadro: 4165 (lotes L1–L14, quadro 01b), 1996 (Quadro de Quantificação por lote), 2916 (quadro P01 nos espaços a consolidar), 1169 (lotes), 569 (quadro de edificabilidade por propriedade, pág. 496). Documento a pedir nesses casos: planta de implantação/quadro à câmara respetiva.

## Atualização (2.ª passagem, 17/12 tarde)
- **Limites dos 165 PP/PU** do SNIT (todos os 18 concelhos) vetorizados: `limites-165-planos.json` e campo `limite` em `aml-planos-pormenor-parametros.json` (3,3 MB; `parametros_extraidos` = true/false). Cruzados com os 113 terrenos: o resultado da tabela acima mantém-se (nenhum terreno novo cai em plano).
- **Parâmetros extraídos: 37 planos** (15 da 1.ª passagem + 22 maiores por área: Sesimbra 1817/2063/1055, Oeiras 830/831/1434, Lisboa 1219/1220/1230/1238/1270/2056/1237/1235, Amadora 794, Loures 2700, Setúbal 3009/2681, Almada 1247/1047, Seixal 833, Sintra 2814). Os restantes ~128 (maioritariamente < 50 ha, muitos Oeiras/Cascais/Amadora/Alcochete antigos de 1990s) têm só limite e atos: a ficha deve dizer «plano X em vigor (SNIT), consultar regulamento» com a ligação ao diploma do `atos_snit`.
- **Art. 199.º RJIGT**: aplicada a conclusão do thread da legislação (suspensão só vale se decretada pela CCDR-LVT; nenhum decreto encontrado; normas mantêm-se com «confirmar na câmara se a CCDR decretou a suspensão»). Inscrito nas lacunas dos planos com solo urbanizável.
- **2.ª auditoria Opus** (2700, 1247, 2056, 2814, 1237): 2700 e 2814 aprovados; correções aplicadas em 2056 (índices 0,80/0,20 e estacionamento eram da SUOPG 28, não da 23; DR n.º 149), 1247 (unidade 1-37 sem fachada/pisos) e anotações em 1237. Não auditados: os restantes 26 planos (confiança baixa a média; **baixa**: 830, 794, 831, 1235, 1230, 1238).
- **Planos suspensos**: 794 PP Serra de Carnaxide (Amadora) e 783 partilham as medidas preventivas de 2017 (já caducadas, ver acima); 2700 Loures (PP Quinta do Correio Mor): suspensão parcial das parcelas P4–P7, E01, V01, V02 prorrogada a 21-10-2026 (publicada depois do termo inicial: continuidade a confirmar); 2681 Setúbal: medidas preventivas 2018/19 provavelmente caducadas.
- Quadros que só existem em planta/imagem e ficam como «consultar planta»: a maioria dos planos de lotes (ver `documentos_a_pedir` em cada JSON). Se o PA autorizar contactos, a câmara é quem fornece plantas de implantação legíveis.

## Fora de âmbito
Parâmetros dos ~128 planos pequenos/antigos (extrair sob procura; script e método reutilizáveis: subagentes Sonnet com `/tmp/pl/brief.txt`, cópia em `scripts/brief-extracao.txt`).
