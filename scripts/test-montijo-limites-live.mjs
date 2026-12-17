import assert from 'node:assert/strict';

// Consulta pública, sem conservar ou redistribuir coordenadas municipais.
const base='https://mtgeo.mun-montijo.pt/arcgis/rest/services/ORDENAMENTO/PDM_SIG/MapServer/';
const box='-9.1,38.50,-8.3,39.0';
const origin='https://pedroalmeida-del.github.io';
async function get(path,params){
  const res=await fetch(base+path+'?'+new URLSearchParams({...params,f:'json'}),{headers:{Origin:origin},signal:AbortSignal.timeout(30000)});
  assert(res.ok&&[origin,'*'].includes(res.headers.get('access-control-allow-origin')),path);
  const data=await res.json();
  assert(!data.error&&!data.exceededTransferLimit,path);
  return data;
}
const layers=[303,304,305,307,308,330,331,351,363,365,234];
const {results}=await get('identify',{geometry:box,geometryType:'esriGeometryEnvelope',sr:4326,layers:'all:'+layers.join(','),tolerance:0,mapExtent:box,imageDisplay:'2000,1500,96',returnGeometry:true});
for(const id of layers){
  const {objectIds}=await get(id+'/query',{where:'1=1',returnIdsOnly:true});
  const rows=results.filter(f=>f.layerId===id);
  assert(rows.length>0);
  assert.deepEqual(rows.map(f=>Number(f.attributes.OBJECTID)).sort(),objectIds.sort(),String(id));
  for(const {geometry:g} of rows){
    assert.equal(g.spatialReference.wkid,4326);
    assert(g.rings.length);
    for(const ring of g.rings){
      assert(ring.length>=4&&ring.every(([x,y])=>x>-10&&x<-8&&y>38&&y<40));
      if(id!==234)assert(ring.every(([x])=>(x < -8.8)===(id<=308)),'Rever grupos de consulta');
      assert.deepEqual(ring[0],ring.at(-1));
    }
  }
  console.log(id,rows.length,'geometrias · IDs conferidos');
}
