import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const origin = 'https://geoportal.cm-palmela.pt';
const indexDirectory = '/docs/gest_urb/loteamentos/alvaras/';
const onlineTitles = new Set(['198', '209', '247']);
const snapshot = new URL('../data/palmela-loteamentos-sig.json', import.meta.url);

function documentUrl(value, base = origin) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    if (url.origin === origin && !url.username && !url.password && !url.search && !url.hash &&
        url.pathname.startsWith('/docs/')) return url;
  } catch {
    return null;
  }
  return null;
}

function declaredDocument(record) {
  const url = documentUrl(record.docalvara);
  const file = url?.pathname.startsWith(indexDirectory) && url.pathname.slice(indexDirectory.length);
  const match = file && /^alvara_(\d+)\.(htm|pdf)$/.exec(file);
  const id = /^(\d+)(?:-CADUCO|\/\d{4})?$/.exec(record.numalvara)?.[1];
  if (!match || match[1] !== id) {
    return { tipo: 'lacuna', correspondencia: 'ficheiro_sem_numero_correspondente' };
  }
  return {
    tipo: match[2] === 'htm' ? 'indice_html' : 'pdf_direto',
    correspondencia: id === record.numalvara ? 'numero_exato' : 'identificador_sig_com_sufixo',
  };
}

function declaredCount(value) {
  const raw = String(value ?? '').trim();
  return /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : null;
}

function hrefValue(tag) {
  const attributes = tag.slice(2, -1);
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const [, name, double, single, unquoted] of attributes.matchAll(pattern)) {
    if (name.toLowerCase() !== 'href') continue;
    return (double ?? single ?? unquoted ?? '').replace(/&amp;/gi, '&').trim();
  }
  return '';
}

function auditNumbering(links, numerosAlteracao, numerosAditamento) {
  const isOrdinal = n => Number.isSafeInteger(n) && n > 0;
  const alteracoes = numerosAlteracao.filter(isOrdinal);
  const aditamentos = numerosAditamento.filter(isOrdinal);
  const observados = new Set(aditamentos);
  const lacunasAlteracoes = [];
  let anterior = 0;
  for (const numero of alteracoes) {
    if (numero > anterior + 1) lacunasAlteracoes.push({ inicio: anterior + 1, fim: numero - 1 });
    anterior = numero;
  }

  // Descreve a adjacência entre os números dos ficheiros reconhecidos.
  const aditamentosConsecutivosAposAlteracoes = [];
  if (anterior > 0 && lacunasAlteracoes.length === 0) {
    for (let numero = anterior + 1; observados.has(numero); numero++) {
      aditamentosConsecutivosAposAlteracoes.push(numero);
    }
  }

  return {
    lacunasAlteracoes,
    documentosSemNumero: links.filter(link =>
      (link.tipo === 'alteracao' || link.tipo === 'aditamento') && !isOrdinal(link.numero)),
    aditamentosConsecutivosAposAlteracoes,
    numerosSobrepostos: alteracoes.filter(numero => observados.has(numero)),
  };
}

export function auditIndex(html, index, alvara, declared) {
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const relevant = new Map();
  const outrasReferencias = new Set();
  const remissoes = new Map();
  let outrosLinksPdf = 0;
  for (const [tag] of markup.matchAll(/<a(?=[\s>])(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const url = documentUrl(hrefValue(tag), index);
    if (!url || !url.pathname.toLowerCase().endsWith('.pdf')) continue;
    const leaf = url.pathname.split('/').at(-1).toLowerCase();
    const parts = /^alvara_(\d+)(.*)\.pdf$/.exec(leaf);
    if (!parts || url.pathname !== indexDirectory + url.pathname.split('/').at(-1)) {
      outrosLinksPdf++;
      continue;
    }
    if (Number(parts[1]) !== Number(alvara)) {
      outrasReferencias.add(parts[1]);
      remissoes.set(url.href, { alvara: parts[1], url: url.href });
      continue;
    }
    const suffix = parts[2];
    const change = /^[_-]alt[_-]?(\d+)(?:com_aditamento)?$/.exec(suffix);
    const add = /^[_-]?(?:adt|adit|aditamento)[_-]?(\d*)$/.exec(suffix);
    const tipo = !suffix ? 'titulo' : /^[_-]protocolo$/.test(suffix) ? 'protocolo'
      : change ? 'alteracao' : add || /^_alt\d+_adit$/.test(suffix) ? 'aditamento' : null;
    if (!tipo) { outrosLinksPdf++; continue; }
    const n = change?.[1] || add?.[1];
    relevant.set(url.href, { tipo, url: url.href, ...(n && {numero: Number(n)}) });
  }

  const links = [...relevant.values()].sort((a, b) => a.url.localeCompare(b.url, 'en'));
  const numbers = tipo => [...new Set(links.filter(l => l.tipo === tipo && l.numero).map(l => l.numero))].sort((a,b) => a-b);
  const numerosAlteracao = numbers('alteracao');
  const numerosAditamento = numbers('aditamento');
  const lacunas = [];
  if (!links.some(link => link.tipo === 'titulo')) lacunas.push('titulo_sem_link_reconhecido');
  if (numerosAlteracao.some((n,i) => n !== i+1)) lacunas.push('sequencia_alteracoes_incompleta');
  if (outrasReferencias.size) lacunas.push('verificar_remissao_para_outro_alvara');
  return {
    estado: links.length ? 'indice_lido' : 'sem_links_reconhecidos',
    links, outrosLinksPdf, referenciasOutrosAlvaras: [...outrasReferencias],
    numerosAlteracao, numerosAditamento,
    remissoesOutrosAlvaras: [...remissoes.values()],
    numeracao: auditNumbering(links, numerosAlteracao, numerosAditamento),
    contagemDivergente: links.length && declared !== null ? numerosAlteracao.length !== declared : null,
    lacunas,
  };
}

async function fetchIndex(record) {
  try {
    const response = await fetch(record.docalvara, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'text/html' },
    });
    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^text\/html\b/i.test(contentType)) {
      await response.body?.cancel();
      return { estado: 'indice_indisponivel', estadoHttp: response.status };
    }
    const bytes = await response.arrayBuffer();
    const latin = new TextDecoder('windows-1252').decode(bytes);
    const charset = (/charset\s*=\s*["']?([\w-]+)/i.exec(contentType) ??
        /<meta\b[^>]*charset\s*=\s*["']?([\w-]+)/i.exec(latin))?.[1] ?? 'utf-8';
    const html = new TextDecoder(charset).decode(bytes);
    return { estadoHttp: response.status, ...auditIndex(html, record.docalvara, record.numalvara.match(/^\d+/)[0], declaredCount(record.alteracoes)) };
  } catch (error) {
    return { estado: 'indice_indisponivel', erro: error.cause?.code ?? error.name };
  }
}

async function main(args) {
  if (args.length > 1 || (args.length === 1 && !['--online','--all'].includes(args[0]))) {
    throw new Error('Uso: node scripts/audit-palmela-titles.mjs [--online|--all]');
  }
  const all = args[0] === '--all';
  const online = all || args[0] === '--online';
  const data = JSON.parse(await readFile(snapshot, 'utf8'));
  const records = data.records.toSorted((a, b) => parseInt(a.numalvara, 10) - parseInt(b.numalvara, 10));
  const alvaras = [];
  for (const record of records) {
    const documento = declaredDocument(record);
    let html = null;
    if (online && (all || onlineTitles.has(record.numalvara)) && documento.tipo === 'indice_html') {
      if (all) await new Promise(resolve => setTimeout(resolve, 300));
      html = await fetchIndex(record);
      if ([429, 503].includes(html.estadoHttp)) throw Error('Serviço ocupado. Recolha interrompida.');
    }
    alvaras.push({
      alvara: record.numalvara,
      processo: record.nprocesso,
      objectid: record.objectid,
      sig: {
        ...documento,
        docalvara: record.docalvara,
        alteracoes: declaredCount(record.alteracoes),
        plantasintesedwf: record.plantasintesedwf,
        plantasintesepdf: record.plantasintesepdf,
      },
      html,
    });
  }
  const count = test => alvaras.filter(test).length;
  const summary = {
    registos: alvaras.length,
    indicesSig: count(x => x.sig.tipo === 'indice_html'),
    pdfDiretosSig: count(x => x.sig.tipo === 'pdf_direto'),
    lacunasSig: count(x => x.sig.tipo === 'lacuna'),
    identificadoresComSufixo: count(x => x.sig.correspondencia === 'identificador_sig_com_sufixo'),
    comContagemSig: count(x => x.sig.alteracoes !== null),
    semContagemSig: count(x => x.sig.alteracoes === null),
    indicesConsultados: count(x => x.html !== null),
    indicesLidos: count(x => x.html?.estado === 'indice_lido'),
    indicesIndisponiveis: count(x => x.html?.estado === 'indice_indisponivel'),
    divergencias: count(x => x.html?.contagemDivergente === true),
  };
  console.log(JSON.stringify({ modo: online ? 'online' : 'offline', versaoSig: data.version,
    fonteSig: data.source, vigencia: 'nao_avaliada', resumo: summary, alvaras }, null, 2));
  if (online && (summary.indicesConsultados !== (all ? summary.indicesSig : onlineTitles.size) || summary.indicesLidos !== summary.indicesConsultados)) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
