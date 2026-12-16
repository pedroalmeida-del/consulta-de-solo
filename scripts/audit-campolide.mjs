import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {inflateRawSync} from "node:zlib";
import assert from "node:assert/strict";

// Depósito 03.11.06/PP/04/2022/106 · quadros I, II e VII
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const data={rows:JSON.parse(html.match(/const lpCampusRows=(\[[^;]+\]);/)[1]),
  snit:{url:html.match(/const lpCampusArchive="([^"]+)"/)[1],zipBytes:186595579},
  members:[
  {
    "name": "1106_I.pdf",
    "bytes": 233953,
    "sha256": "676ff663d93f3bbce445a1865b067489291b3e7da90612948d4a22ffc953ca01"
  },
  {
    "name": "1106_II.pdf",
    "bytes": 193173,
    "sha256": "5abefd88c842260c7edf5a541e9ed98d3416627c04283f3a06a8a72d3322415a"
  },
  {
    "name": "1106_VII.pdf",
    "bytes": 265048,
    "sha256": "73ddfe2fa27be24773ebfd04993659ed5cca861b6c19314bfc9631d00464b735"
  }
]
};
assert.equal(new Set(data.rows.map(row=>row[0])).size,9);
for(const row of data.rows){
  assert.equal(row[5]+(row[7]??0),row[8]);
  assert.equal(row[9]+(row[10]??0)+(row[11]??0),row[8]);
  assert.ok(row[0].startsWith(row[13]));
  assert.ok(row[5]<=row[3]*row[4]);
}
assert.equal(data.rows.reduce((s,row)=>s+row[12],0),445);
const {url,zipBytes}=data.snit;
assert.equal(url,"https://snit-sgt.dgterritorio.gov.pt/SNIT/Ficheiros/AcessoSimples/1106_PI_5nsn1djd.zip");
if(!process.argv.includes('--verify')){console.log('Campolide · 9 linhas coerentes. Use --verify para conferir os PDF no SNIT.');process.exit(0);}
async function part(begin,end){
  const res=await fetch(url,{headers:{Range:"bytes="+begin+"-"+end},redirect:"error",signal:AbortSignal.timeout(25000)});
  assert.equal(res.status,206);
  assert.equal(res.headers.get("content-range"),"bytes "+begin+"-"+end+"/"+zipBytes);
  return Buffer.from(await res.arrayBuffer());
}
const buf=await part(zipBytes-65536,zipBytes-1);
let p=buf.lastIndexOf(Buffer.from([80,75,5,6]));
assert.ok(p>=0);
const count=buf.readUInt16LE(p+10);
p=buf.readUInt32LE(p+16)-zipBytes+buf.length;
const checked=new Set();
for(let i=0;i<count;i++){
  assert.equal(buf.readUInt32LE(p),0x02014b50);
  const len=buf.readUInt16LE(p+28);
  const entry=data.members.find(m=>m.name===buf.subarray(p+46,p+46+len).toString());
  if(entry){
    const o=buf.readUInt32LE(p+42),compressed=buf.readUInt32LE(p+20);
    assert.equal(buf.readUInt16LE(p+10),8);
    const block=await part(o,Math.min(zipBytes-1,o+compressed+512));
    assert.equal(block.readUInt32LE(0),0x04034b50);
    const start=30+block.readUInt16LE(26)+block.readUInt16LE(28);
    const pdf=inflateRawSync(block.subarray(start,start+compressed),{maxOutputLength:entry.bytes});
    assert.equal(pdf.length,entry.bytes);
    assert.equal(createHash("sha256").update(pdf).digest("hex"),entry.sha256);
    checked.add(entry.name);
  }
  p+=46+len+buf.readUInt16LE(p+30)+buf.readUInt16LE(p+32);
}
assert.equal(checked.size,data.members.length);
console.log("SNIT + SHA-256 OK",...checked);
