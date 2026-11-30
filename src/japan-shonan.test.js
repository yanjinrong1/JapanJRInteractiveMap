import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name,import.meta.url)));
const network=read('network.json'),geometry=read('geometry.json'),diagram=read('diagram.json');
const line=network.lines.find(line=>line.name==='湘南新宿ライン');
const edges=network.edges.filter(edge=>edge.line===line?.id);
const station=name=>network.stations.findIndex(station=>station.name===name&&station.lines.includes(line.id));
test('two Shonan-Shinjuku patterns share one JS route and one central chain',()=>{
 assert.equal(line.code,'JS');
 assert.equal(line.color,'#e21f26');
 assert.deepEqual(line.patterns.map(pattern=>pattern.name),['前橋–小田原','宇都宮–逗子']);
 assert.equal(new Set(edges.map(edge=>[edge.a,edge.b].sort((a,b)=>a-b).join(':'))).size,edges.length);
 for(const name of ['大宮','浦和','赤羽','池袋','新宿','渋谷','恵比寿','大崎','西大井','武蔵小杉','新川崎','横浜','戸塚','大船']){
  assert.ok(station(name)>=0,name);
 }
 const shapes=diagram.routes.filter(route=>route[0]===line.id);
 assert.equal(shapes.length,5);
 const nodes=new Map();
 for(const [,start,end]of shapes)for(const node of [start,end])nodes.set(node,(nodes.get(node)||0)+1);
 assert.equal([...nodes.values()].filter(degree=>degree===3).length,2);
 assert.equal([...nodes.values()].filter(degree=>degree===1).length,4);
 assert.ok(shapes.every(route=>route[1]!==route[2]));
});
test('freight approaches pass east of the Saikyo route and bypass Shinagawa',()=>{
 const points=edge=>edge.path.flatMap(([id,forward])=>forward?geometry[id].points:geometry[id].points.toReversed());
 const akabane=edges.find(edge=>edge.a===station('赤羽')&&edge.b===station('池袋'));
 assert.ok(points(akabane).some(([lat,lng])=>lat<35.741&&lng>139.75));
 const osaki=edges.find(edge=>edge.a===station('大崎')&&edge.b===station('西大井'));
 assert.ok(points(osaki).every(([lat])=>lat<35.624));
 assert.ok(points(osaki).some(([,lng])=>lng>139.731));
 assert.ok(network.stations.filter(station=>station.name==='品川').every(station=>!station.lines.includes(line.id)));
});
test('both complete service patterns preserve their endpoints and geographic continuity',()=>{
 for(const pattern of line.patterns){
  const names=pattern.stops.map(id=>network.stations.find(station=>station.id===id).name);
  assert.deepEqual([names[0],names.at(-1)],pattern.name.split('–'));
  assert.ok(names.indexOf('新宿')>names.indexOf('池袋'));
  assert.ok(names.indexOf('横浜')>names.indexOf('新宿'));
 }
 for(const route of diagram.routes.filter(route=>route[0]===line.id)){
  const points=route[3];
  assert.ok(points.slice(1).every(([lat,lng],i)=>Math.hypot((lat-points[i][0])*111320,(lng-points[i][1])*87500)<210));
 }
});

test('directed freight junctions use Osaki branch and the Tabata approach without a hairpin',()=>{
 for(const [name,gate] of [['大崎',[35.6138,139.732]],['赤羽',[35.745,139.754]]]){
  const edge=edges.find(edge=>edge.a===station(name));
  const points=edge.path.flatMap(([id,forward])=>forward?geometry[id].points:geometry[id].points.toReversed());
  assert.ok(edge.path.some(([id])=>geometry[id].source?.startsWith('OSM geometry snapshot')));
  const distance=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500);
  assert.ok(points.some(point=>distance(point,gate)<(name==='大崎'?90:250)));
  // Inspect the source approach away from station-centre anchor extensions.
  for(let i=2;i<points.length-2;i++){
   const a=points[i-1],b=points[i],c=points[i+1];
   const u=[(b[0]-a[0])*111320,(b[1]-a[1])*87500],v=[(c[0]-b[0])*111320,(c[1]-b[1])*87500];
   const size=Math.hypot(...u)*Math.hypot(...v);
   if(size>1)assert.ok((u[0]*v[0]+u[1]*v[1])/size>=-.401,`${name} reverses at ${b}`);
  }
 }
});
