import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as turf from '@turf/turf';

const origin = 'https://pedroalmeida-del.github.io';
const service = 'https://geoweb1.cm-loures.pt/arcgis/rest/services/Publica/PDM_Condicionantes_2025_WMS/MapServer';
const samples = [
  {layer: 504, objectId: 127, field: 'Exclusao', code: 'E141', notice: '18051/2024/2'},
  {layer: 504, objectId: 509, field: 'Exclusao', code: 'C377', notice: '30872/2025/2'},
  {layer: 515, objectId: 1, field: 'Inclusa', code: 'I01', notice: '18051/2024/2'},
  {layer: 516, objectId: 6, field: 'Reintegrac', code: 'R06', notice: '30872/2025/2'},
];

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function appSource(first, afterLast) {
  const start = html.indexOf(`function ${first}(`);
  const end = html.indexOf(`function ${afterLast}(`, start);
  assert(start >= 0 && end > start, `Funções da aplicação ${first} a ${afterLast}`);
  return html.slice(start, end);
}
const {lpGeometryCovers, lpRingPosition, lpOnSegment, clipUnion} = new Function(
  appSource('lpRingPosition', 'lpLineQueryBox')
  + appSource('polyFeatures', 'metric')
  + 'return {lpGeometryCovers, lpRingPosition, lpOnSegment, clipUnion};',
)();

function square([x, y], halfSide) {
  return turf.bboxPolygon([x - halfSide, y - halfSide, x + halfSide, y + halfSide]);
}

function testGeometry(feature) {
  const {geometry} = feature;
  assert(['Polygon', 'MultiPolygon'].includes(geometry?.type));
  assert(turf.booleanValid(feature), 'Geometria poligonal válida');
  const [west, south, east, north] = turf.bbox(feature, {recompute: true});
  assert(west >= -10 && east < -8 && south > 38 && north < 40, 'Coordenadas WGS84 na região de Lisboa');

  const polygons = geometry.type === 'Polygon' ? [feature] : turf.flatten(feature).features;
  const interiors = polygons.map(polygon => {
    const [left, bottom, right, top] = turf.bbox(polygon, {recompute: true});
    const halfSide = Math.min(right - left, top - bottom) / 100;
    for (let row = 1; row < 20; row++) {
      for (let column = 1; column < 20; column++) {
        const point = [left + column * (right - left) / 20, bottom + row * (top - bottom) / 20];
        if (turf.booleanWithin(square(point, halfSide), polygon)) return {point, halfSide};
      }
    }
    assert.fail('Procura de ponto interior para o controlo sintético');
  });
  const exterior = [west - (east - west), south - (north - south)];
  const [a, b] = polygons.flatMap(polygon => {
    const ring = polygon.geometry.coordinates[0];
    return ring.slice(1).map((vertex, i) => [ring[i], vertex, turf.distance(ring[i], vertex)]);
  }).sort((first, second) => second[2] - first[2])[0];
  const boundary = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const edgeRing = polygons.find(polygon => polygon.geometry.coordinates[0].includes(a)).geometry.coordinates[0];
  assert(lpOnSegment(a, b, ...boundary));
  assert.equal(lpRingPosition(edgeRing, ...boundary), 2);
  assert(lpGeometryCovers(geometry, ...boundary));
  assert(!lpGeometryCovers(geometry, ...boundary, true));
  assert(!lpGeometryCovers(geometry, ...exterior));

  function fraction(parcel, expected) {
    const contributors = [];
    const cut = clipUnion(turf, parcel, [feature], contributors);
    assert.equal(contributors.length, expected > 0 ? 1 : 0);
    if (expected === 0) assert.equal(cut, null);
    const value = (cut ? turf.area(cut) : 0) / turf.area(parcel);
    assert(Math.abs(value - expected) < 0.001, `Fração ${value}, esperada ${expected}`);
    return Number((100 * value).toFixed(4));
  }

  const inside = interiors.map(({point, halfSide}) => {
    assert(lpGeometryCovers(geometry, ...point, true));
    return {lonLat: point, percent: fraction(square(point, halfSide), 1)};
  });
  const acrossEdge = fraction(square(boundary, Math.hypot(b[0] - a[0], b[1] - a[1]) / 1000), 0.5);
  return {inside, outside: {lonLat: exterior, percent: fraction(square(exterior, interiors[0].halfSide), 0)},
    edge: {lonLat: boundary, percent: acrossEdge}};
}

const results = await Promise.allSettled(samples.map(async ({layer, objectId, field, code, notice}) => {
  const url = `${service}/${layer}/query?where=OBJECTID%3D${objectId}&outFields=*&outSR=4326&returnGeometry=true&f=geojson`;
  const response = await fetch(url, {headers: {Origin: origin}, signal: AbortSignal.timeout(20_000)});
  assert.equal(response.status, 200, url);
  const cors = response.headers.get('access-control-allow-origin');
  assert(cors === origin || cors === '*', `${code}: cabeçalho CORS para ${origin}`);
  const data = await response.json();
  if (data.error) {
    const reason = [498, 499].includes(Number(data.error.code)) ? 'autenticação necessária' : 'consulta indisponível';
    throw new Error(`${code} · ArcGIS ${data.error.code} · ${reason}`);
  }
  assert.equal(data.type, 'FeatureCollection', code);
  assert.equal(data.features.length, 1, code);
  const [feature] = data.features;
  assert.equal(feature.type, 'Feature', code);
  assert.equal(feature.id, objectId, code);
  assert.equal(feature.properties.OBJECTID, objectId, code);
  assert.equal(feature.properties[field].trim(), code);
  assert.equal(feature.properties.Publ_DR.match(/\b\d+\/\d{4}\/\d+\b/u)?.[0], notice, code);
  const simulation = testGeometry(feature);
  return {fonteMunicipal: {layer, objectId, code, publDR: feature.properties.Publ_DR,
    geometry: feature.geometry.type, cors, url}, simulacaoGeometrica: simulation};
}));

for (const [index, result] of results.entries()) {
  if (result.status === 'fulfilled') console.log(JSON.stringify(result.value));
  else {
    console.error(samples[index].code, result.reason);
    process.exitCode = 1;
  }
}
