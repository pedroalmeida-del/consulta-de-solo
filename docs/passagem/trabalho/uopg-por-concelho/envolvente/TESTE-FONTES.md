# Estimativa da envolvente com dados públicos · teste em 7 terrenos (18/12/2026)

Script: `../scripts/env_osm.py` (OSM API 0.6, edifícios com centróide a ≤ 150 m do centro do lote; implantação em PT-TM06).

| Terreno | Edifícios OSM | Com pisos | Moda de pisos | Implantação mediana | Ocupação | Leitura |
|---|---|---|---|---|---|---|
| Seixal (Fernão Ferro) | 0 no raio (23 num quadrado de 600 m) | 0 | — | — | — | OSM vazio. O edificado municipal dá 45 edifícios, mediana de 130 m² e 9 % de ocupação: moradias |
| lisboa-01 | 21 | 0 | — | 488 m² | 17 % | Blocos; sem pisos |
| cascais-01 | 175 | 0 | — | 23 m² | 11 % | Implantações fragmentadas (importação de cadastro?); inutilizável para tipologia |
| sintra-01 | 87 | 13 | 8 | 188 m² | 22 % | Único com pisos, só em 15 % dos edifícios (42 marcados «apartments») |
| almada-01 | 147 | 0 | — | 65 m² | 18 % | Sem pisos |
| mafra-01 | 78 | 0 | — | 92 m² | 12 % | Sem pisos |
| oeiras-01 | 38 | 0 | — | 206 m² | 16 % | Sem pisos |

## Conclusões
1. **O OSM não serve para pisos**: 13 em 546 edifícios têm `building:levels`. Para tipologia só serve com cuidado (Cascais tem implantações partidas e Seixal tem buracos).
2. **Implantação e ocupação** dão uma pista de tipologia (moradias: implantação de 80 a 200 m² e ocupação abaixo de 12 %; blocos: mais de 300 m²), mas **não dão a altura**.
3. **Fontes de pisos viáveis:**
   - **INE BGRI 2021**: edifícios por número de pisos e de alojamentos, por subsecção, em todo o país. O serviço oficial recusa pedidos do servidor desta sessão (403). Não contornei o bloqueio. Testar na app, que corre no navegador do utilizador (verificar CORS), ou usar o ficheiro do INE descarregado pelo utilizador.
   - **LiDAR da DGT** (MDS − MDT, 50 cm): dá a altura por edifício. É gratuito, mas exige conta no CDD da DGT, que só o utilizador pode criar. É a melhor fonte para a moda e a média de cérceas que Cascais (art. 63.º) e VFX (art. 52.º) pedem.
   - **Edificado municipal**: o Seixal tem implantações (sem pisos) e Loures tem edifícios do mapa de ruído (sem altura). Palmela publica «Construções 2k» e «Construções 10k» (cartografia topográfica; campos não acessíveis pelo REST, por ver). Os outros municípios ainda não foram vistos.
4. **Na app, até haver pisos:** mostrar a tipologia provável pela implantação e ocupação, com o aviso «pisos da envolvente por confirmar», e pedir ao utilizador os pisos dos confinantes. Nunca usar o teto do PDM como cenário base onde a regra manda seguir a envolvente.
