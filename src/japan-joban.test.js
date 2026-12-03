import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('Joban rapid through service terminates at Shinagawa and serves the through stations',()=>{
 const network=JSON.parse(readFileSync(new URL('../public-japan/japan/network.json',import.meta.url)));
 const line=network.lines.find(line=>line.name==='常磐線快速');
 assert.equal(line.code,'JJ');
 assert.equal(line.color,'#00b261');
 const edges=network.edges.filter(edge=>edge.line===line.id);
 const degree=new Map();
 for(const edge of edges){
  for(const station of [edge.a,edge.b]){
   degree.set(station,(degree.get(station)||0)+1);
   assert.ok(network.stations[station].lines.includes(line.id));
  }
 }
 const endpoints=[...degree].filter(([,count])=>count===1).map(([id])=>network.stations[id].name).sort();
 assert.deepEqual(endpoints,['取手','品川'].sort());
 for(const [a,b]of [['品川','新橋'],['新橋','東京'],['東京','上野'],['上野','日暮里']]){
  assert.ok(edges.some(edge=>network.stations[edge.a].name===a&&network.stations[edge.b].name===b));
 }
 assert.ok(!edges.some(edge=>network.stations[edge.a].lat<35.62||network.stations[edge.b].lat<35.62));
});

test('the five through lanes retain the requested left-to-right order south of Tokyo',async()=>{
 const {indexJapanDiagram,layoutJapanDiagram}=await import('./japan-diagram.js');
 const {alignShinagawa}=await import('./japan-shinagawa.js');
 const {alignUenoCorridor}=await import('./japan-ueno.js');
 const {alignTokyoPlatform}=await import('./japan-tokyo-platform.js');
 const {extendJobanThrough}=await import('./japan-joban.js');
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const project=([lat,lng])=>({x:lng*100000,y:-lat*100000}),unproject=({x,y})=>[-y/100000,x/100000];
 const byLine=layoutJapanDiagram(indexJapanDiagram(routes),8,project,unproject);
 const nippori=alignUenoCorridor(byLine,8,project,unproject);
 const shinagawa=alignShinagawa(byLine,8,project,unproject);
 const tokyo=alignTokyoPlatform(byLine,8,project,unproject);
 const reference=byLine.get(595)[0].filter(([,lng])=>lng>139.74).reduce((best,p)=>Math.abs(p[0]-35.67)<Math.abs(best[0]-35.67)?p:best);
 extendJobanThrough(byLine,8,project,unproject,{tokyo,shinagawa,ueno:nippori.ueno,nippori});
 const xs=[595,596,597,606,354].map(id=>byLine.get(id).flat().filter(([,lng])=>lng>139.74).reduce((best,p)=>Math.abs(p[0]-35.67)<Math.abs(best[0]-35.67)?p:best)[1]);
 assert.ok(xs.every((x,i)=>i===0||x>xs[i-1]));
 assert.ok(Math.abs((xs[0]+xs.at(-1))/2-reference[1])<.0001,'the bundle is centered on the existing corridor');
 const yamanote=byLine.get(595)[0];
 assert.deepEqual(yamanote[0],yamanote.at(-1));
 const stationPath=byLine.get(595)[0].filter(([,lng])=>lng>139.73);
 const at=lat=>project(stationPath.reduce((best,p)=>Math.abs(p[0]-lat)<Math.abs(best[0]-lat)?p:best));
 const north=at(35.62838),south=at(35.62698);
 const stationAxis={x:shinagawa.b.x-shinagawa.a.x,y:shinagawa.b.y-shinagawa.a.y};
 const railAxis={x:south.x-north.x,y:south.y-north.y};
 const alignment=Math.abs(stationAxis.x*railAxis.x+stationAxis.y*railAxis.y)/(Math.hypot(stationAxis.x,stationAxis.y)*Math.hypot(railAxis.x,railAxis.y));
 assert.ok(alignment<.05,'the Shinagawa block is perpendicular to the JR bundle');
 const normal=shinagawa.platformNormal;
 assert.ok(Math.abs(normal.x*railAxis.x+normal.y*railAxis.y)/Math.hypot(railAxis.x,railAxis.y)<.05,
  'the capsule uses the same perpendicular direction as the shared platform');
 const terminal=byLine.get(606)[0][0];
 assert.ok(Math.abs(terminal[0]-35.62768)<.001);
 assert.ok(byLine.get(606)[0].some(([lat])=>lat>35.89));
});

test('overview sampling still produces a finite nonzero Shinagawa block',async()=>{
 const {indexJapanDiagram,layoutJapanDiagram}=await import('./japan-diagram.js');
 const {alignShinagawa}=await import('./japan-shinagawa.js');
 const {alignUenoCorridor}=await import('./japan-ueno.js');
 const {alignTokyoPlatform}=await import('./japan-tokyo-platform.js');
 const {extendJobanThrough}=await import('./japan-joban.js');
 const {mapStroke}=await import('./japan-map-scale.js');
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const relevant=routes.filter(([id])=>[65,72,354,410,429,435,436,595,596,597,598,601,602,606].includes(id));
 for(const zoom of [11,12]){
  const scale=256*2**zoom;
  const project=([lat,lng])=>({x:(lng+180)/360*scale,y:(1-Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))/Math.PI)/2*scale});
  const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))*180/Math.PI,x/scale*360-180];
  const {gap}=mapStroke(5,zoom);
  const byLine=layoutJapanDiagram(indexJapanDiagram(relevant),gap,project,unproject);
  const nippori=alignUenoCorridor(byLine,gap,project,unproject);
  const shinagawa=alignShinagawa(byLine,gap,project,unproject);
  const tokyo=alignTokyoPlatform(byLine,gap,project,unproject);
  extendJobanThrough(byLine,gap,project,unproject,{tokyo,shinagawa,ueno:nippori.ueno,nippori});
  assert.ok(shinagawa.distance>0);
  assert.ok([shinagawa.a.x,shinagawa.a.y,shinagawa.b.x,shinagawa.b.y].every(Number.isFinite));
 }
});
