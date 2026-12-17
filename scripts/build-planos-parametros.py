#!/usr/bin/env python3
"""Gera data/aml-planos-parametros.json a partir da entrega de planos (PP/PU).

Uso:
  python3 scripts/build-planos-parametros.py PASTA_ORIGEM [-o data/aml-planos-parametros.json] [--comparar]

PASTA_ORIGEM contém parametros/<idigt>.json (esquema parametros/ESQUEMA.md) e
aml-planos-pormenor-parametros.json (campo atos_snit dos 165 planos).
Só biblioteca padrão. Determinístico: a mesma origem dá o mesmo ficheiro.
--comparar lista as diferenças face ao ficheiro de saída já existente (antes de o substituir).
"""
import argparse, json, re, sys
from pathlib import Path
from urllib.parse import quote

# Planos auditados por Opus (1.ª: 783 4165 2704 2916 1996 1169; 2.ª: 2700 1247 2056 2814 1237).
AUDITADOS = {783, 4165, 2704, 2916, 1996, 1169, 2700, 1247, 2056, 2814, 1237}
# Confiança baixa na entrega (nota de integração, 2.ª passagem).
CONFIANCA_BAIXA = {830, 794, 831, 1235, 1230, 1238}
# Municípios corrigidos (SNIT/catálogo errados): a entrega diz Sesimbra e Sintra.
MUNICIPIO = {535: 'Sesimbra', 1054: 'Sesimbra', 2787: 'Sintra'}
# Vigência a confirmar: texto curto em «vigencia» e nota em linguagem simples.
VIGENCIA = {
    2700: ('suspensão parcial (a confirmar)',
           'Em parte do plano (parcelas P4 a P7, E01, V01 e V02) há medidas preventivas e suspensão parcial, '
           'prorrogada até 21/10/2026. Não sabemos se continua em vigor. Não use os parâmetros dessas parcelas '
           'sem confirmar na Câmara de Loures. No resto do plano, o regulamento aplica-se.'),
    794: ('suspensão provavelmente caducada (a confirmar)',
          'As medidas preventivas de 2017 que suspendiam parte do plano já devem ter caducado '
          '(cerca de dezembro de 2020), mas a data exata não está confirmada e não há ato posterior no SNIT. '
          'Confirme na Câmara da Amadora se o plano está plenamente eficaz.'),
}
ART199 = re.compile(r'art\. ?199', re.I)
URL_OK = re.compile(r'^https://[A-Za-z0-9.-]+\.dgterritorio\.gov\.pt/')
ZONA = {  # campo da entrega -> campo na app
    'zona': 'zona', 'usos': 'usos', 'indice_utilizacao': 'indice', 'area_construcao_max': 'abc',
    'indice_implantacao': 'impl', 'pisos_ou_cercea': 'pisos', 'fogos': 'fogos', 'estacionamento': 'estac',
    'permeabilidade': 'perm', 'artigos': 'artigos', 'fonte': 'fonte'}


def url_segura(u):
    if not isinstance(u, str) or not u.startswith('https://'):
        return None
    u = quote(u.strip(), safe=":/%?&=#~._-")
    return u if URL_OK.match(u) else None


def plano_completo(p):
    idigt = p['idigt']
    v = p.get('vigencia') or {}
    estado, nota = v.get('estado') or 'incerto', v.get('nota')
    if idigt in VIGENCIA:
        estado, nota = VIGENCIA[idigt]
    sub = p.get('substitui_pdm') or 'incerto'
    out = {
        'nome': p['nome'], 'tipo': p['tipo'], 'municipio': MUNICIPIO.get(idigt, p['municipio']),
        'vigencia': estado, 'versao': v.get('versao_vigente'), 'substitui': sub,
        'auditado': idigt in AUDITADOS,
        'confianca': 'baixa' if idigt in CONFIANCA_BAIXA else 'média',
        'nota': nota, 'substituiNota': p.get('substitui_pdm_nota'),
        'zonas': [{ZONA[k]: z[k] for k in ZONA if z.get(k) not in (None, '', [])} for z in p['zonas']],
        'lacunas': p.get('lacunas') or [], 'pedir': p.get('documentos_a_pedir') or [],
    }
    if p.get('quadro_so_em_planta'):
        out['quadroSoEmPlanta'] = True
        if p.get('consultar_planta'):
            out['planta'] = p['consultar_planta']
    if any(ART199.search(x) for x in out['lacunas']):
        out['confirmarArt199'] = True
    atos = [{k: a.get(k) for k in ('ato', 'data', 'efeito') if a.get(k)} for a in v.get('atos') or []]
    if atos:
        out['atos'] = atos
    return {k: x for k, x in out.items() if x is not None}


def plano_minimo(a):
    atos = a.get('atos_snit') or []
    pub = next((x for x in atos if x.get('condicao', '').upper().startswith('1ª PUBLICA')), atos[0] if atos else None)
    out = {'nome': a['nome'], 'tipo': a['tipo'], 'municipio': MUNICIPIO.get(a['idigt'], a['municipio'])}
    if pub:
        out['diploma'] = ' · '.join(x for x in (pub.get('dr'), pub.get('data')) if x)
        u = url_segura(pub.get('link'))
        if u:
            out['diplomaUrl'] = u
    lista = []
    for x in atos:
        e = {'ato': x.get('condicao'), 'dr': x.get('dr'), 'data': x.get('data')}
        u = url_segura(x.get('link'))
        if u:
            e['url'] = u
        lista.append({k: val for k, val in e.items() if val})
    if lista:
        out['atos'] = lista
    # Revisão ou suspensão no SNIT: a vigência não se deduz só da lista de atos.
    esp = [x['condicao'] for x in atos if re.search(r'REVIS|SUSPENS|NORMAS PROVIS', x.get('condicao', '').upper())]
    out['vigencia'] = 'incerto' if esp else 'em vigor'
    if esp:
        out['nota'] = 'O SNIT regista também ' + ', '.join(sorted({e.lower() for e in esp})) + ': confirme na Câmara qual a versão em vigor.'
    return out


def construir(origem):
    pdir = origem / 'parametros'
    par = {}
    for f in sorted(pdir.glob('[0-9]*.json')):
        d = json.loads(f.read_text(encoding='utf-8'))
        par[int(d['idigt'])] = d
    agg = {int(x['idigt']): x for x in json.loads((origem / 'aml-planos-pormenor-parametros.json').read_text(encoding='utf-8'))['planos']}
    planos = {}
    for idigt in sorted(agg, key=lambda i: (i not in par, i)):
        if idigt in par and par[idigt].get('zonas'):
            planos[str(idigt)] = plano_completo(par[idigt])
        else:
            planos[str(idigt)] = plano_minimo(agg[idigt])
    for idigt in par:
        if str(idigt) not in planos:
            planos[str(idigt)] = plano_completo(par[idigt])
    return {
        'fonte': 'Regulamentos dos planos publicados no Diário da República (cópias do SNIT/DGT), lidos em 17/12/2026. Atos e ligações: SNIT (DGT).',
        'data': '2026-12-17',
        'avisos': [
            'Extração por modelo. Onze planos foram auditados contra o diploma (campo auditado); os restantes só foram extraídos (confianca média ou baixa).',
            'A app não tem a planta de zonamento ou de implantação: a zona do terreno tem de ser identificada na planta do plano.',
            'Quadros por lote ou por parcela ficam na planta: o campo remete para ela.',
            'Planos sem zonas: só limite e atos do SNIT; consultar o regulamento pela ligação (diplomaUrl).',
            'Art. 199.º do RJIGT: a suspensão só vale se decretada pela CCDR; confirmar na Câmara (confirmarArt199).'],
        'planos': planos}


def comparar(novo, antigo):
    for i, a in sorted(antigo['planos'].items(), key=lambda t: int(t[0])):
        n = novo['planos'].get(i)
        if not n:
            print(f'{i}: ausente no novo'); continue
        for k, v in a.items():
            if n.get(k) != v:
                print(f'{i}: campo {k} difere (repo: {str(v)[:90]!r} | novo: {str(n.get(k))[:90]!r})')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('origem'); ap.add_argument('-o', '--saida', default='data/aml-planos-parametros.json')
    ap.add_argument('--comparar', action='store_true', help='mostra diferenças face ao ficheiro de saída atual')
    a = ap.parse_args()
    novo = construir(Path(a.origem))
    saida = Path(a.saida)
    if a.comparar and saida.exists():
        comparar(novo, json.loads(saida.read_text(encoding='utf-8')))
    saida.write_text(json.dumps(novo, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    pl = novo['planos']
    cz = [p for p in pl.values() if p.get('zonas')]
    print(f'{len(pl)} planos: {len(cz)} com zonas, {sum(p["auditado"] for p in cz)} auditados, '
          f'{sum(p["confianca"] == "baixa" for p in cz)} confiança baixa, {len(pl) - len(cz)} mínimos, '
          f'{sum("diplomaUrl" in p for p in pl.values() if not p.get("zonas"))} mínimos com diplomaUrl; {saida.stat().st_size} bytes')


if __name__ == '__main__':
    sys.exit(main())
