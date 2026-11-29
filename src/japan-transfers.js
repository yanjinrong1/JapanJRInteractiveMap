// These are schematic interchange links. Membership comes from the operators'
// transfer guides. Distances only choose how to connect confirmed platforms.
// https://www.tokyometro.jp/lang_en/station/iidabashi/index.html
// https://www.tokyometro.jp/en/tips/after.html
// https://www.tokyometro.jp/ticket/guide/transfertime/index.html
// https://www.tokyometro.jp/lang_en/station/nagatacho/index.html
// https://www.tokyometro.jp/lang_en/station/tameike-sanno/index.html
// https://subway.osakametro.co.jp/en/guide/fare/various_fares/transit_umeda/index.php
const metro = '東京地下鉄', toei = '東京都';
const interchanges = [
 {stations:['飯田橋'], operators:[metro, toei, '東日本旅客鉄道']},
 {stations:['大手町'], operators:[metro, toei]},
 {stations:['赤坂見附','永田町'], operators:[metro]},
 {stations:['国会議事堂前','溜池山王'], operators:[metro]},
 {stations:['淡路町','小川町','新御茶ノ水'], operators:[metro, toei]},
 {stations:['上野広小路','仲御徒町','上野御徒町'], operators:[metro, toei]},
 {stations:['日比谷','有楽町'], operators:[metro, toei]},
 {stations:['人形町','水天宮前'], operators:[metro, toei]},
 {stations:['銀座','銀座一丁目'], operators:[metro]},
 {stations:['築地','新富町'], operators:[metro]},
 {stations:['虎ノ門','虎ノ門ヒルズ'], operators:[metro]},
 {stations:['梅田','東梅田','西梅田'], operators:['大阪市高速電気軌道']}
];

function distanceMeters(a, b) {
 const dx = (b[1] - a[1]) * Math.cos((b[0] + a[0]) * Math.PI / 360);
 return Math.hypot(dx, b[0] - a[0]) * 111320;
}

export function indexJapanTransfers(network, stationGroups) {
 const byName = new Map();
 network.stations.forEach(({name}, id) => {
  if (!byName.has(name)) byName.set(name, []);
  byName.get(name).push(...stationGroups[id]);
 });
 const links = [];
 for (const {stations, operators} of interchanges) {
  const groups = stations.flatMap(name => byName.get(name) || [])
   .filter(group => operators.includes(group.operator));
  if (groups.length < 2) continue;
  // A spanning tree joins every platform exactly once without drawing a mesh.
  const connected = [groups[0]], remaining = new Set(groups.slice(1));
  while (remaining.size) {
   let best, shortest = Infinity;
   for (const from of connected) for (const to of remaining) {
    const distance = distanceMeters(from.point, to.point);
    if (distance < shortest) { shortest = distance; best = {from, to}; }
   }
   if (shortest > 950) break;
   links.push(best);
   remaining.delete(best.to);
   connected.push(best.to);
  }
 }
 return links;
}

function displayAnchor(group, project, diagramStations) {
 const shape = diagramStations?.(group.point, group.lines);
 if (shape?.a) return {x:(shape.a.x + shape.b.x)/2, y:(shape.a.y + shape.b.y)/2};
 return shape?.point || project(group.point);
}

export function drawJapanTransfers(L, layer, {links, bounds, zoom, weight, project, unproject, diagramStations, renderer}) {
 if (zoom < 13) return;
 const paths = [];
 for (const {from, to} of links) {
  if (!bounds.intersects(L.latLngBounds(from.point, to.point))) continue;
  const a = displayAnchor(from, project, diagramStations);
  const b = displayAnchor(to, project, diagramStations);
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.hypot(dx, dy) <= weight) continue;
  const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
  const bend = {x:a.x + Math.sign(dx)*diagonal, y:a.y + Math.sign(dy)*diagonal};
  paths.push([a, bend, b].map(unproject));
 }
 if (!paths.length) return;
 const core = Math.min(4, Math.max(2, weight * .45));
 const shared = {renderer, interactive:false, lineCap:'round', lineJoin:'round', smoothFactor:0};
 L.polyline(paths, {...shared, color:'#202933', weight:core + 2.6}).addTo(layer);
 L.polyline(paths, {...shared, color:'#fff', weight:core}).addTo(layer);
}
