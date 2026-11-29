import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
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

test('Tokyo underground and Shinagawa western approaches belong to Yokosuka service',()=>{
 const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name,import.meta.url)));
 const {routes}=read('diagram.json'),{lines}=read('network.json');
 const tokaido=lines.find(line=>line.name==='東海道線'&&line.operator==='東日本旅客鉄道').id;
 const yokosuka=lines.find(line=>line.name==='横須賀線'&&line.service).id;
 assert.equal(routes.filter(route=>route[0]===tokaido&&route[3].every(([lat])=>lat>35.60)).length,0);
 const path=routes.find(route=>route[0]===yokosuka)[3];
 for(const [lat,lng] of [[35.68173,139.76538],[35.64251,139.74331],[35.61677,139.7328]]){
  assert.ok(path.some(p=>Math.hypot((p[0]-lat)*111320,(p[1]-lng)*87500)<5));
 }
});
