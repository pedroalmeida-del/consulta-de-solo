# Discrepâncias do teste de exemplos (testar.py)

Resultado: 54 exemplos (18 concelhos x 3), 54 OK, 0 FALHA, 0 erros de esquema. Tolerância 0,01 EUR.

## Erros aritméticos corrigidos no JSON
Nenhum. Todos os esperado_eur coincidem com o valor recalculado.

## Observações (sem alterar o JSON; não são erros aritméticos)
- lisboa: compensacao_cedencias sem formula_texto/formula_executavel (texto dos arts. 87.º-89.º do PDM não obtido); só há aviso de esquema.
- cascais: C2 Zona B = 0,1 (inferior à Zona A = 0,5) é invulgar e pode ser erro de transcrição do quadro 2; nenhum exemplo usa a Zona B. Mapeamento C1 60/45/30/15 já assinalado como inferido.
- sintra: limites de Kd sobrepostos no texto (500/1000/2000); o exemplo 1 evita-os. O teste usa intervalos [a, b[.
- palmela exemplo 2 declara "idem" (mesmos dados do exemplo 1); testar.py reutiliza as entradas do exemplo 1.
- Vários exemplos usam parâmetros hipotéticos (V em Almada, Odivelas e VFX; SMN em Cascais; Ceq no Barreiro): a coerência aritmética não valida esses valores.
