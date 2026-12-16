import assert from 'node:assert/strict';

// Um inventário por município não comprova cobertura integral nem incidência.
export async function readSrupInventory(endpoint,{requireCode=true}={}){
  const seen=new Set(), features=[];
  let count, pages=0;
  for (;;) {
    const offset=features.length;
    const url=endpoint+'?f=json&limit=100&skipGeometry=true&offset='+offset;
    const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
    assert(response.ok,url+' HTTP '+response.status);
    const data=await response.json();
    assert.equal(data.type,'FeatureCollection');
    count ??= data.numberMatched;
    assert(Number.isSafeInteger(count)&&count>0&&count===data.numberMatched,'Total ausente ou instável');
    assert(data.features.length>0&&++pages<=100,'Paginação sem progresso');
    for(const {properties:p} of data.features) {
      assert(p&&Number.isInteger(p.fid)&&!seen.has(p.fid),'Identificador ausente ou repetido');
      seen.add(p.fid);
      assert(p.municipio&&(!requireCode||p.dtcc),'Registo sem identificação municipal');
      features.push(p);
    }
    const next=data.links?.find(l=>l.rel==='next');
    if(!next)break;
    assert.equal(Number(new URL(next.href,url).searchParams.get('offset')),features.length);
    assert(features.length<count);
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  assert.equal(features.length,count,'Resposta parcial da DGT');
  return {features,count,pages};
}
