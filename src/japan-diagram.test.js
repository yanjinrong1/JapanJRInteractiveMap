import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {alignEastCorridor,eastServiceRoutes,JOBAN,JOBAN_LOCAL,JOBAN_RAPID} from './japan-east-corridor.js';
import {mapStroke} from './japan-map-scale.js';
import {northernRoutes} from './japan-northern.js';
import {indexJapanDiagram,selectJapanDiagram,layoutJapanDiagram,diagramStationShapes} from './japan-diagram.js';

const bounds=(south,west,north,east)=>({
 getSouth:()=>south,getWest:()=>west,getNorth:()=>north,getEast:()=>east
});

test('shared lanes remain uninterrupted and a route branch meets its main stroke',()=>{
 const index=indexJapanDiagram([
  [0,0,1,[[0,0,-1],[0,40,-1],[0,80,-1],[0,120,-1],[0,160,-1]]],
  [0,1,2,[[0,160,-1],[0,200,0]]],
  [0,1,3,[[0,160,0],[45,205,0]]],
  [1,4,5,[[0,0,0],[0,80,0],[0,160,0],[0,200,0]]],
  [2,6,7,[[0,0,1],[0,80,1],[0,160,1],[45,205,0]]],
 ]);
 const project=([y,x])=>({x,y}), unproject=({x,y})=>[y,x];
 const tracks=layoutJapanDiagram(selectJapanDiagram(index,bounds(-1,-1,50,205)),8,project,unproject);
 const [a,b,branch]=tracks.get(0);
 assert.deepEqual(a.at(-1),b[0]);
 assert.deepEqual(a.at(-1),branch[0]);
 assert.equal(tracks.get(1).length,1);
 assert.equal(tracks.get(2).length,1);
 const station=diagramStationShapes(tracks,5,project)([0,80],new Set([0,1,2]));
 assert.ok(station.a && station.distance>14);
});

test('Tokyo, Ueno and Shinjuku through tracks each keep their connected source path',()=>{
 const source=new URL('../public-japan/japan/',import.meta.url);
 const read=name=>JSON.parse(readFileSync(new URL(name,source)));
 const {routes,joinedStationGroups}=read('diagram.json'), network=read('network.json');
 const byLine=Map.groupBy(routes,([id])=>id);
 const fromName=name=>(network.lines.find(line=>line.service&&line.name===name)||network.lines.find(line=>line.name===name)).id;
 assert.ok(byLine.size>590);
 assert.ok(joinedStationGroups>0);
 for(const line of ['山手線','京浜東北線・根岸線','上野東京ライン','中央線快速','中央・総武線各駅停車','埼京線','東北新幹線','9号線千代田線','2号線日比谷線']){
  const shapes=byLine.get(fromName(line));
  assert.equal(shapes.length,1,line);
  const points=shapes[0][3];
  assert.ok(points.slice(1).every(([lat,lng],i)=>
   Math.hypot((lat-points[i][0])*111320,(lng-points[i][1])*87500)<190),line);
 }
 const yamanote=byLine.get(fromName('山手線'))[0];
 assert.equal(yamanote[1],yamanote[2]);
 assert.deepEqual(yamanote[3][0].slice(0,2),yamanote[3].at(-1).slice(0,2));
 const samples=[
  ['上野東京ライン',['東京','上野']],
  ['山手線',['東京','神田','秋葉原','御徒町','上野']],
  ['中央線快速',['東京','神田','新宿']],
  ['中央・総武線各駅停車',['代々木','新宿']],
  ['9号線千代田線',['二重橋前','大手町','新御茶ノ水']],
 ];
 for(const [line,stops] of samples){
  const route=fromName(line);
  const path=byLine.get(route)[0][3];
  for(const stop of stops){
   const station=network.stations.find(entry=>entry.name===stop&&entry.lines.includes(route));
   assert.ok(path.some(([lat,lng])=>Math.hypot(lat-station.lat,(lng-station.lng)*.8)<.0021),line+' · '+stop);
  }
 }
 const tokyo=routes.filter(([line])=>['JY','JK','JU / JT','JC'].includes(network.lines[line].code));
 assert.ok(tokyo.every(([, , ,points])=>points.some(([lat,lng,slot])=>lat>35.685&&lat<35.692&&lng>139.766&&lng<139.773&&slot!==0)));
});

test('Tokyo to Shinagawa services share the Yamanote schematic corridor',()=>{
 const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name,import.meta.url)));
 const {routes}=read('diagram.json'),{lines}=read('network.json');
 const tokaido=lines.find(line=>line.name==='東海道線'&&line.operator==='東日本旅客鉄道').id;
 const yokosuka=lines.find(line=>line.name==='横須賀線'&&line.service).id;
 assert.equal(routes.filter(route=>route[0]===tokaido&&route[3].every(([lat])=>lat>35.60)).length,0);
 const path=routes.find(route=>route[0]===yokosuka)[3];
 const reference=routes.find(route=>route[0]===595)[3];
 for(const latitude of [35.675,35.66,35.64]){
  const point=reference.reduce((a,b)=>Math.abs(b[0]-latitude)<Math.abs(a[0]-latitude)?b:a);
  assert.ok(path.some(p=>p[0]===point[0]&&p[1]===point[1]));
 }

});


test('Tokyo paired services meet at their assigned slots',async()=>{
 const {alignTokyoPlatform,tokyoPlatform}=await import('./japan-tokyo-platform.js');
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const index=indexJapanDiagram(routes);
 const project=([lat,lng])=>({x:lng*100000,y:-lat*100000}),unproject=({x,y})=>[-y/100000,x/100000];
 const byLine=layoutJapanDiagram(index,8,project,unproject);
 const span=alignTokyoPlatform(byLine,8,project,unproject);
 const endpoint=id=>project(id===602?byLine.get(id)[0].at(-1):byLine.get(id)[0][0]);
 for(const [a,b]of [[354,435],[601,602]]){
  assert.ok(Math.hypot(endpoint(a).x-endpoint(b).x,endpoint(a).y-endpoint(b).y)<.01);
 }
 assert.equal(span.distance,6.3*8);
 const chuo=endpoint(598);
 assert.ok(Math.hypot(chuo.x-span.a.x,chuo.y-span.a.y)<.01);
});

test('Toride keeps the two approaches parallel and joins each to its own northbound track',()=>{
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const index=indexJapanDiagram(eastServiceRoutes(northernRoutes(routes)));
 const scene=selectJapanDiagram(index,bounds(35.884,140.048,35.913,140.08));
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const distanceToTrack=(p,track)=>Math.min(...track.slice(1).map((b,i)=>{
  const a=track[i],dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return distance(p,{x:a.x+t*dx,y:a.y+t*dy});
 }));

 for(const base of [2.5,5])for(const zoom of [12,18]){
  const scale=256*2**zoom;
  const project=([lat,lng])=>({x:(lng+180)*scale/360,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*scale/2});
  const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))*180/Math.PI,x/scale*360-180];
  const {gap,weight}=mapStroke(base,zoom);
  const tracks=layoutJapanDiagram(scene,gap,project,unproject);
  const {a,b}=alignEastCorridor(tracks,gap,project,unproject,index)['002925'];
  const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  assert.ok(distance(center,project([35.89553,140.062958]))<.01);
  const approach=(id,target)=>tracks.get(id).find(path=>distance(project(path.at(-1)),target)<.01);
  const [local,rapid,main,joso]=[approach(JOBAN_LOCAL,a),approach(JOBAN_RAPID,b),approach(JOBAN,b),approach(44,a)];
  assert.ok(local&&rapid&&main&&joso);
  const rapidTrack=rapid.map(project),mainTrack=main.map(project);
  const south=local.filter(([lat])=>lat>35.8943).map(project);
  const north=joso.filter(([lat])=>lat<35.9019).map(project);
  assert.ok(south.length>=3&&south.every(point=>distanceToTrack(point,rapidTrack)>.97*gap));
  assert.ok(north.length>5&&north.every(point=>distanceToTrack(point,mainTrack)>weight));
  if(zoom===18)for(const track of [main,joso]){
   const bend=track.filter(([lat,lng])=>lat>35.89575&&lat<35.9036&&lng<140.078).map(project);
   assert.ok(bend.length>10);
   for(let i=2;i<bend.length;i++){
    const [a,b,c]=bend.slice(i-2,i+1);
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-b.x,ey=c.y-b.y;
    const turn=Math.abs(Math.atan2(dx*ey-dy*ex,dx*ex+dy*ey));
    assert.ok(turn<5*Math.PI/180,'Abrupt turn on the northern Toride approach');
   }
  }
 }
});
