// node scripts/scan-titles.mjs test-output/alvara_209_alt1.pdf [--page=2] [--size=2600] [--text]
// Hints only. Check scans and later amendments. Never commit raw OCR or personal data.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {basename,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs';

const [pdf,...flags]=process.argv.slice(2);
if(process.platform!=='win32'||!pdf||!pdf.toLowerCase().endsWith('.pdf')||
   flags.some(f=>!/^--(page=[1-9]\d{0,5}|size=[1-4]\d{3}|text)$/.test(f))) {
  throw Error('Windows 10/11 · node scripts/scan-titles.mjs ficheiro.pdf [--page=N] [--size=2600] [--text]');
}
const option=key=>Number(flags.find(f=>f.startsWith('--'+key+'='))?.split('=')[1]);
const page=option('page')||0,size=option('size')||2600;
const file=realpathSync(pdf);
if(!/^[a-z]:/i.test(file))throw Error('Indique um PDF local.');
const hash=()=>createHash('sha256').update(readFileSync(file)).digest('hex');
const sha256=hash();
const dir=mkdtempSync(join(tmpdir(),'pdm-ocr-'));
try{
  const framework=join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319');
  const exe=join(dir,'scan.exe');
  const refs=['Foundation','Data','Storage','Media','Graphics','Globalization']
    .map(name=>'/r:'+join(process.env.SystemRoot,'System32','WinMetadata','Windows.'+name+'.winmd'));
  execFileSync(join(framework,'csc.exe'),['/nologo','/out:'+exe,'/r:System.Runtime.WindowsRuntime.dll',
    '/r:System.Runtime.dll','/r:System.Runtime.InteropServices.WindowsRuntime.dll',...refs,
    fileURLToPath(new URL('ScanTitles.cs',import.meta.url))],{stdio:'inherit'});
  const data=execFileSync(exe,[file,String(page),String(size)],{encoding:'utf8',maxBuffer:64*1024*1024});
  if(sha256!==hash())throw Error('O documento mudou durante a leitura.');
  for(const row of data.trimEnd().split(/\r?\n/)){
    const [n,total,encoded]=row.split(' ');
    const text=Buffer.from(encoded||'','base64').toString('utf8').trim();
    const hints=text.toLowerCase().match(/\b(?:lotes?|fogos?|pisos?|caves?|estacionamento|habitaç(?:ão|ões)|alteraç(?:ão|ões)|aditamento|planta|quadro|anexo)\b/gu)||[];
    console.log(JSON.stringify({source:basename(file),sha256,page:+n,pages:+total,size,chars:text.length,
      ocrHints:[...new Set(hints)],text:flags.includes('--text')?text:undefined}));
  }
}finally{rmSync(dir,{recursive:true,force:true});}
