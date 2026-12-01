import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {prepareJapanDisplay, layoutJapanLines, sharedStationSpan, stationPlatformGroups, priorityJapanStations, overviewJapanStations} from './japan-display.js';

const project = ([y, x]) => ({x, y});
const unproject = ({x, y}) => [y, x];

test('a service remains connected where a parallel corridor becomes a single lane', () => {
 const network = {
  lines: [{}, {service: true}, {service: true}],
  stations: [{}, {}, {}],
  edges: [
   {line: 1, a: 0, b: 2, path: [[0, true], [1, false]]},
   {line: 2, a: 0, b: 1, path: [[0, true]]}
  ]
 };
 const display = prepareJapanDisplay(network, [
  {line: 0, points: [[0, 0], [0, 20]]},
  {line: 0, points: [[0, 40], [0, 20]]}
 ]);
 const paths = layoutJapanLines(display, 6, project, unproject);
 assert.deepEqual(paths[0].get(1).at(-1), paths[1].get(1).at(-1));
 assert.equal(sharedStationSpan(display, paths, 0, project, 5).distance, 6);
 assert.equal(sharedStationSpan(display, paths, 1, project, 5), null);
});

test('station thinning keeps the first ranked stop and allows overlapping itinerary stops', () => {
 assert.deepEqual(priorityJapanStations([
  {id: 4, x: 4, y: 0, pinned: true},
  {id: 8, x: 5, y: 0, pinned: true},
  {id: 1, x: 18, y: 0},
  {id: 2, x: 20, y: 0},
  {id: 3, x: 29, y: 0}
 ], 7), [4, 8, 1, 3]);
});

test('the same overview shows local stations in sparse areas and hubs in dense areas', () => {
 const city = Array.from({length: 25}, (_, id) => ({
  id, x:(id % 5) * 10, y:Math.floor(id / 5) * 10, hub:id === 0 || id === 1,
  pinned:id === 24, priority:id === 0 ? 20 : 4
 }));
 const localStops = [0, 16, 32].map((x, i) => ({
  id:25 + i, x:200 + x, y:0, hub:false, pinned:false, priority:3
 }));
 for (const level of [11, 12]) {
  const stations = [...city, ...localStops].reverse();
  assert.deepEqual(overviewJapanStations(stations, level), new Set([0, 24, 25, 26, 27]));
 }
});

test('Tokyo through services keep separate lanes while Kanda platforms stay at their own locations', () => {
 const read = name => JSON.parse(readFileSync(new URL(`../public-japan/japan/${name}.json`, import.meta.url)));
 const network = read('network'), geometry = read('geometry');
 const display = prepareJapanDisplay(network, geometry);
 const radians = Math.PI / 180, scale = 256 * 2 ** 15 / (2 * Math.PI);
 const toScreen = ([lat, lng]) => ({x: lng * radians * scale, y: -Math.asinh(Math.tan(lat * radians)) * scale});
 const toMap = ({x, y}) => [Math.atan(Math.sinh(-y / scale)) / radians, x / scale / radians];
 const paths = layoutJapanLines(display, 6.25, toScreen, toMap);

 const tokyo = network.stations.findIndex(s => s.id === '003766');
 const ends = ['JY', 'JK', 'JU / JT'].map(code => {
  const line = network.lines.findIndex(l => l.code === code);
  const endpoints = [...display.stops[tokyo]].filter(([, stops]) => stops.has(line)).map(([key]) => {
   const path = paths[Math.floor(key / 2)].get(line);
   return key % 2 ? path.at(-1) : path[0];
  });
  assert.equal(endpoints.length, 2);
  assert.deepEqual(endpoints[0], endpoints[1]);
  return toScreen(endpoints[0]);
 });
 for (let i = 1; i < ends.length; i++) {
  assert.ok(Math.hypot(ends[i].x - ends[i - 1].x, ends[i].y - ends[i - 1].y) > 6);
 }
 const tokyoPlatforms = stationPlatformGroups(display, network, tokyo);
 assert.equal(tokyoPlatforms.filter(group => sharedStationSpan(display, paths, tokyo, toScreen, 5, group.stops)).length, 1);

 const kanda = network.stations.findIndex(s => s.id === '003677');
 const groups = stationPlatformGroups(display, network, kanda);
 assert.equal(groups.length, 2);
 const jr = groups.find(group => group.operator === '東日本旅客鉄道');
 const metro = groups.find(group => group.operator === '東京地下鉄');
 assert.deepEqual(jr.point, [35.69177, 139.77087]);
 assert.deepEqual(metro.point, [35.69371, 139.77089]);
 assert.ok(sharedStationSpan(display, paths, kanda, toScreen, 5, jr.stops));
 assert.equal(sharedStationSpan(display, paths, kanda, toScreen, 5, metro.stops), null);
});


test('Kanda west branch stays outside the Ueno–Tokyo Line in both line styles', () => {
 const read = name => JSON.parse(readFileSync(new URL(`../public-japan/japan/${name}.json`, import.meta.url)));
 const network = read('network'), geometry = read('geometry');
 const display = prepareJapanDisplay(network, geometry);
 const rapid = network.lines.findIndex(line => line.code === 'JC');
 const ueno = network.lines.findIndex(line => line.code === 'JU / JT');
 const nearby = ([lat, lng]) => lat > 35.688 && lat < 35.704 && lng > 139.758 && lng < 139.783;
 const orient = (a, b, c) => (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
 const crosses = (a, b, c, d) => orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;

 for (let zoom = 10; zoom <= 18; zoom++) {
  const radians = Math.PI / 180, scale = 256 * 2 ** zoom / (2 * Math.PI);
  const toScreen = ([lat, lng]) => ({x: lng * radians * scale, y: -Math.asinh(Math.tan(lat * radians)) * scale});
  const toMap = ({x, y}) => [Math.atan(Math.sinh(-y / scale)) / radians, x / scale / radians];
  for (const width of [2.5, 5]) {
   const paths = layoutJapanLines(display, (width + 1.25) * Math.min(1, 1.28 * 2 ** (zoom - 13)), toScreen, toMap);
   const localEdges = line => paths.flatMap((lanes, id) => {
    const path = lanes.get(line);
    return path && geometry[id].points.some(nearby)
     ? path.slice(1).map((point, i) => [path[i], point]).filter(edge => edge.every(nearby))
     : [];
   });
   const branch = localEdges(rapid), trunk = localEdges(ueno);
   assert.ok(branch.length && trunk.length);
   assert.equal(branch.some(([a, b]) => trunk.some(([c, d]) => crosses(a, b, c, d))), false, `zoom ${zoom}, width ${width}`);
  }
 }
});
