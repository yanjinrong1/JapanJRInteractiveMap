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

// Tokyo same-station membership is supplied by N02. Different station names
// are joined only by a declared interchange, using the supplied Tokyo map.
// Reference: Tokyo rail map by Kurururi Anojien / HIMAWARI Design Laboratory, 2024-07-13.
const tokyoInterchanges = [
 ['新宿','新宿西口','西武新宿'], ['新宿','新線新宿'],
 ['渋谷'], ['池袋'], ['東京'], ['上野','京成上野'],
 ['御徒町','上野広小路','上野御徒町','仲御徒町'],
 ['秋葉原','岩本町'], ['御茶ノ水','新御茶ノ水','淡路町','小川町'],
 ['有楽町','日比谷'], ['浜松町','モノレール浜松町','大門'],
 ['田町','三田'], ['原宿','明治神宮前'], ['代々木'],
 ['四ツ谷'], ['市ケ谷'], ['飯田橋'], ['九段下'],
 ['赤坂見附','永田町'], ['溜池山王','国会議事堂前'],
 ['人形町','水天宮前'], ['銀座','銀座一丁目'],
 ['築地','新富町'], ['虎ノ門','虎ノ門ヒルズ'],
 ['馬喰町','馬喰横山','東日本橋'], ['蔵前'],
 ['浅草橋'], ['浅草'], ['押上','とうきょうスカイツリー'],
 ['錦糸町'], ['両国'], ['亀戸'],
 ['北千住'], ['南千住'], ['町屋','町屋駅前'],
 ['王子','王子駅前'], ['大塚','大塚駅前'],
 ['日暮里'], ['西日暮里'], ['熊野前'], ['新木場'],
 ['豊洲'], ['月島'], ['汐留','新橋'], ['大井町'],
 ['大崎'], ['五反田'], ['目黒'], ['恵比寿'],
 ['中目黒'], ['中野'], ['東中野'], ['高田馬場'],
 ['高円寺'], ['阿佐ケ谷'], ['荻窪'], ['西荻窪'],
 ['吉祥寺'], ['武蔵境'], ['国分寺'], ['立川','立川北','立川南'],
 ['拝島'], ['八王子','京王八王子'], ['高尾'],
 ['府中本町'], ['分倍河原'], ['多摩センター','京王多摩センター','小田急多摩センター'],
 ['永山','京王永山','小田急永山'], ['下北沢'], ['明大前'],
 ['豪徳寺','山下'], ['三軒茶屋'], ['蒲田'], ['天空橋'],
 ['羽田空港第1・第2ターミナル','羽田空港第１ターミナル','羽田空港第２ターミナル'],
 ['羽田空港第3ターミナル','羽田空港第３ターミナル']
];
// These links involve separate station entrances or a street walk.
const outdoorPairs = [
 ['新宿','西武新宿'], ['上野','京成上野'], ['秋葉原','岩本町'],
 ['御徒町','仲御徒町'], ['御徒町','上野広小路'],
 ['御茶ノ水','新御茶ノ水'], ['浜松町','大門'], ['田町','三田'],
 ['原宿','明治神宮前'], ['代々木'], ['人形町','水天宮前'],
 ['銀座','銀座一丁目'], ['築地','新富町'], ['虎ノ門','虎ノ門ヒルズ'],
 ['押上','とうきょうスカイツリー'], ['立川','立川北'], ['立川','立川南'],
 ['八王子','京王八王子'], ['豪徳寺','山下']
];
const inTokyo = ([lat,lng]) => lat>=35.48 && lat<=35.9 && lng>=138.9 && lng<=139.93;

export function indexJapanTransfers(network, stationGroups, junctions=new Map()) {
 const links=[], seen=new Set();
 const ids=new Map(stationGroups.flat().map((group,id)=>[group,id]));
 const parents=new Map();
 const root=group=>{
  while(parents.has(group)){group=parents.get(group);}
  return group;
 };
 // The name lists describe specific Tokyo facilities; N02 station IDs below are nationwide.
 const byName=new Map();
 network.stations.forEach((station,id)=>{
  for(const group of stationGroups[id]){
   if(!inTokyo(group.point))continue;
   if(!byName.has(station.name))byName.set(station.name,[]);
   byName.get(station.name).push({group,name:station.name,station:id});
  }
 });
 const connect=(entries,limit)=>{
  const remaining=new Set(entries);
  while(remaining.size){
   const first=remaining.values().next().value;
   remaining.delete(first);
   const connected=[first];
   while(remaining.size){
    let best,shortest=limit;
    for(const a of connected)for(const b of remaining){
     const distance=distanceMeters(a.group.point,b.group.point);
     if(distance<shortest){shortest=distance;best={a,b};}
    }
    if(!best)break;
    const {a,b}=best;
    const key=[ids.get(a.group),ids.get(b.group)].sort((x,y)=>x-y).join(':');
    if(!seen.has(key) && root(a.group)!==root(b.group)){
     parents.set(root(b.group),root(a.group));
     const outdoor=outdoorPairs.some(pair=>pair.includes(a.name)&&pair.includes(b.name)&&a.name!==b.name)
      || (a.name===b.name && ['蔵前','浅草'].includes(a.name) && a.station===b.station && shortest>150);
     links.push({from:a.group,to:b.group,outdoor});
     seen.add(key);
    }
    remaining.delete(b);connected.push(b);
   }
  }
 };
 // Never infer a transfer just because two differently named stations are close.
 network.stations.forEach((station,id)=>{
  connect(stationGroups[id].map(group=>({group,name:station.name,station:id})),950);
 });
 for(const names of tokyoInterchanges){
  const entries=names.flatMap(name=>byName.get(name)||[]);
  // The Tsukuba Express Asakusa station is a separate station.
  const filtered=names.length===1&&names[0]==='浅草'
   ? entries.filter(entry=>entry.group.operator!=='首都圏新都市鉄道') : entries;
  connect(filtered,950);
 }
 for(const {stations,operators} of interchanges){
  if(stations.some(name=>byName.has(name)))continue;
  const entries=[];
  network.stations.forEach((station,id)=>{
   if(stations.includes(station.name))for(const group of stationGroups[id]){
    if(operators.includes(group.operator))entries.push({group,name:station.name,station:id});
   }
  });
  connect(entries,950);
 }
 for(const {id,pairs,branches} of junctions.values()){
  for(const [a,b] of [...pairs,...branches.map(({trunk,branch})=>[trunk,branch])]){
   const groups=stationGroups[id];
   const from=groups.find(group=>group.lines.has(a)),to=groups.find(group=>group.lines.has(b));
   if(from&&to&&from!==to)links.push({from,to,outdoor:false,sharedStation:true});
  }
 }
 return links;
}

function displayAnchor(group, project, diagramStations) {
 const shape = diagramStations?.(group.point, group.lines);
 if (shape?.a) return {x:(shape.a.x + shape.b.x)/2, y:(shape.a.y + shape.b.y)/2};
 return shape?.point || project(group.point);
}

export function drawJapanTransfers(L, layer, {links, bounds, zoom, weight, project, unproject, diagramStations, renderer, moved=new Map(), skipped=new Set()}) {
 if (zoom < 13) return;
 const paths = [], outdoorPaths=[];
 for (const {from, to, outdoor} of links) {
  if (skipped.has(from)||skipped.has(to)) continue;
  if (!bounds.intersects(L.latLngBounds(from.point, to.point))) continue;
  const a = moved.get(from) ?? displayAnchor(from, project, diagramStations);
  const b = moved.get(to) ?? displayAnchor(to, project, diagramStations);
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.hypot(dx, dy) <= weight) continue;
  const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
  const bend = {x:a.x + Math.sign(dx)*diagonal, y:a.y + Math.sign(dy)*diagonal};
  (outdoor ? outdoorPaths : paths).push([a, bend, b].map(unproject));
 }
 if (!paths.length && !outdoorPaths.length) return;
 const core = Math.min(4, Math.max(2, weight * .45));
 const shared = {renderer, interactive:false, lineCap:'round', lineJoin:'round', smoothFactor:0};
 if(outdoorPaths.length)L.polyline(outdoorPaths,{...shared,color:'#8b9298',weight:Math.max(2,weight*.25)}).addTo(layer);
 if(!paths.length)return;
 L.polyline(paths, {...shared, color:'#202933', weight:core + 2.6}).addTo(layer);
 L.polyline(paths, {...shared, color:'#fff', weight:core}).addTo(layer);
}
