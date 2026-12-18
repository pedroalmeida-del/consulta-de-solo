# Esquema por concelho (/mnt/project-files/taxas/concelhos/<id>.json)
{
 "municipio": "id sem acentos (lisboa, cascais, ...)",
 "estado": "completo | parcial | nao_encontrado",
 "regulamento": {"titulo","publicacao":"DR n.º/data/aviso ou site","url_oficial","data_vigor","versao_valores_ano","notas_atualizacao"},
 "triu": {"existe": true/false, "nome_no_regulamento":"TMU/TRIU/TIU/taxa infraestruturas...",
   "formula_texto":"copia literal do artigo", "artigo":"art. X n.º Y",
   "formula_executavel": {"expr":"ex.: TMU = K1*K2*K3*Area_m2 ... em notação Python", "variaveis":{"nome":"descrição+unidade"}},
   "coeficientes": {"tabelas por zona/uso/tipologia com valores numéricos e art."},
   "valores_eur_m2": {...}, "isencoes_reducoes":[{"condicao","efeito","artigo"}], "atualizacao_anual":"regra/indice", "incidencia":"operações sujeitas (loteamento, obra nova, ampliação...)"},
 "compensacao_cedencias": {"existe":..., "artigo","formula_texto","formula_executavel":{"expr","variaveis"},"parametros_cedencia":{"verde_m2_por_100m2_ABC...","equipamento..."} ,"numerario_ou_especie","valor_m2_ou_indice","fonte_parametros":"PDM art./Portaria 216-B/2008 art.","notas"},
 "taxa_ocupacao_via_publica_obras": opcional,
 "exemplos_teste":[{"nome","entradas":{...},"esperado_eur":numero,"calculo_passo_a_passo":"..."}],  // 2-3 por concelho, calculados à mão a partir do regulamento
 "incertezas":["..."], "fontes":[urls]
}
