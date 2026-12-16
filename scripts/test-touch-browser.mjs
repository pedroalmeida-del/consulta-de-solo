import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { openAmlBrowser } from './test-aml-browser.mjs';

export async function verifyMobileMapGestures(page) {
  const session = await page.context().newCDPSession(page);
  const marker = '#map .leaflet-overlay-pane path[stroke="#A4431F"]';
  const mapPoint = delta => page.evaluate(({x,y}) => {
    const {left, top, width, height} = document.querySelector('#map').getBoundingClientRect();
    const point = {x:Math.round(left+width/2+x), y:Math.round(top+height/2+y)};
    if (!document.elementFromPoint(point.x,point.y)?.closest('#map')
      || document.elementFromPoint(point.x,point.y)?.closest('button,a,summary')) {
      throw Error('A trajetória de teste não está livre no mapa');
    }
    return point;
  }, delta);
  const snapshot = () => page.evaluate(() => {
    const map = document.querySelector('#map');
    const matrix = new DOMMatrix(getComputedStyle(map.querySelector('.leaflet-map-pane')).transform);
    const activeTile = map.querySelector('.leaflet-tile-container.leaflet-zoom-animated:last-child img')
      || map.querySelector('img.leaflet-tile[src*="tile.openstreetmap.org"]');
    const zoom = Number(activeTile?.src.match(/tile\.openstreetmap\.org\/(\d+)\//)?.[1]);
    return {x:matrix.m41, y:matrix.m42, scroll:scrollY, zoom, clicks:window.testMapClicks};
  });
  const gesture = async (starts, ends=starts) => {
    const send = (type,touchPoints) => session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await send('touchStart',starts.map((point,id)=>({...point,id})));
    if (ends!==starts) for(let step=1;step<=8;step++){
      await send('touchMove',starts.map((point,id)=>({
        x:Math.round(point.x+(ends[id].x-point.x)*step/8),
        y:Math.round(point.y+(ends[id].y-point.y)*step/8),id,
      })));
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    }
    await send('touchEnd',[]);
  };
  try {
    await session.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#map .maphint').waitFor();
    await page.locator('#map img.leaflet-tile[src*="tile.openstreetmap.org"]').first().waitFor({state:'attached'});
    await page.evaluate(() => {
      window.testMapClicks=0;
      document.querySelector('#map').addEventListener('click', event => {
        if(event.isTrusted)window.testMapClicks++;
      }, true);
    });
    const center=await mapPoint({x:0,y:0});
    const result={};
    for (const [axis,destination] of [['x',{x:77,y:0}],['y',{x:0,y:71}]]) {
      const before=await snapshot();
      await gesture([center],[await mapPoint(destination)]);
      const after=await snapshot();
      result[axis]=after[axis]-before[axis];
      assert(result[axis]>=35, `O arrasto em ${axis} deslocou o mapa apenas ${result[axis]} px`);
      assert.equal(after.scroll,before.scroll,'Um arrasto dentro do mapa deslocou a página');
      assert.equal(after.clicks,before.clicks,'Um arrasto desencadeou um clique');
      assert.equal(await page.locator(marker).count(),0,'Um arrasto selecionou um ponto');
    }
    const beforePinch=await snapshot();
    assert(Number.isInteger(beforePinch.zoom),'Não foi identificado o zoom inicial');
    const pinch=[await mapPoint({x:-30,y:0}),await mapPoint({x:30,y:0})];
    await gesture(pinch,[await mapPoint({x:-82,y:0}),await mapPoint({x:82,y:0})]);
    await page.waitForFunction(base => [...document.querySelectorAll('#map img.leaflet-tile[src*="tile.openstreetmap.org"]')].some(tile =>
      Number(tile.src.match(/tile\.openstreetmap\.org\/(\d+)\//)?.[1])>base),beforePinch.zoom);
    result.zoom=await page.locator('#map img.leaflet-tile[src*="tile.openstreetmap.org"]').evaluateAll(tiles=>Math.max(...tiles.map(tile=>Number(tile.src.match(/tile\.openstreetmap\.org\/(\d+)\//)[1]))));
    assert.equal((await snapshot()).clicks,0,'A pinça desencadeou um clique');
    assert.equal(await page.locator(marker).count(),0,'A pinça selecionou um ponto');
    await gesture([center]);
    await page.locator(marker).waitFor();
    assert.equal((await snapshot()).clicks,1,'O toque curto não originou exatamente um clique');
    await page.evaluate(() => window.scrollTo(0,0));
    const offMap=await page.evaluate(() => {
      const bottom=Math.ceil(document.querySelector('#map').getBoundingClientRect().bottom);
      for(let y=Math.min(innerHeight-24,bottom+255);y>bottom+135;y-=16){
        for(const x of [innerWidth-20,20,Math.round(innerWidth/2)]){
          const element=document.elementFromPoint(x,y);
          if(element?.closest('.panel')&&!element.closest('input,button,select,a,summary,#map'))return {x,y};
        }
      }
      throw Error('O teste precisa de uma zona visível e livre no painel.');
    });
    const beforePageSwipe=await snapshot();
    await gesture([offMap],[{...offMap,y:offMap.y-120}]);
    await page.waitForFunction(scroll => window.scrollY>scroll+45,beforePageSwipe.scroll);
    const afterPageSwipe=await snapshot();
    assert.equal(afterPageSwipe.clicks,1,'O gesto no painel acionou um clique no mapa');
    result.scroll=afterPageSwipe.scroll-beforePageSwipe.scroll;
    return result;
  } finally {
    await session.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await session.send('Emulation.clearDeviceMetricsOverride');
    await session.detach();
    await page.reload({waitUntil:'domcontentloaded'});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const harness=await openAmlBrowser();
  try {
    console.log(await verifyMobileMapGestures(harness.page));
    assert.deepEqual(harness.problems,[]);
  } finally {
    await harness.close();
  }
}
