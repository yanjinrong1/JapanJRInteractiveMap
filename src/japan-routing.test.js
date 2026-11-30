import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shortestRoute,buildAdjacency} from './japan-routing.js';

test('distance takes priority over transfers, and equal distances prefer fewer transfers',()=>{
 const network={stations:Array(4).fill({}),edges:[
  {a:0,b:1,line:0,km:2,path:[[0,true]]},{a:1,b:3,line:1,km:2,path:[[1,true]]},
  {a:0,b:2,line:2,km:2,path:[[2,true]]},{a:2,b:3,line:2,km:2,path:[[3,true]]},
  {a:0,b:3,line:3,km:5,path:[[4,true]]}
 ]};
 const route=shortestRoute(network,buildAdjacency(network),0,3);
 assert.equal(route.km,4);assert.equal(route.transfers,0);assert.equal(route.legs[0].line,2);
 network.edges[2].km=3;
 const shorter=shortestRoute(network,buildAdjacency(network),0,3);
 assert.equal(shorter.km,4);assert.equal(shorter.transfers,1);
});
test('unconnected stations have no route; reverse routes reverse geometry direction',()=>{
 const n={stations:[{},{},{}],edges:[{a:0,b:1,line:0,km:1,path:[[0,true],[1,false]]}]},adj=buildAdjacency(n);
 assert.equal(shortestRoute(n,adj,0,2),null);
 assert.deepEqual(shortestRoute(n,adj,1,0).legs[0].path,[[1,true],[0,false]]);
 assert.equal(shortestRoute(n,adj,0,0).km,0);
});
const n=JSON.parse(readFileSync(new URL('../public-japan/japan/network.json',import.meta.url)));
const geometry=JSON.parse(readFileSync(new URL('../public-japan/japan/geometry.json',import.meta.url)));
const adj=buildAdjacency(n);
test('all imported stations are attached; all graph geometry references exist',()=>{
 assert.equal(n.metadata.unattached.length,0);assert.equal(n.stations.length,9049);
 for(let i=0;i<n.stations.length;i++)assert.ok(adj[i].length,`isolated station ${n.stations[i].name}`);
 for(const e of n.edges){assert.ok(e.km>0);assert.ok(n.lines[e.line]);for(const [g] of e.path)assert.ok(geometry[g]?.points.length>=2);}
});
test('Tokyo, Kansai and cross-island routes are connected and reversible',()=>{
 const find=name=>n.stations.findIndex(s=>s.name===name&&s.lines.some(i=>/旅客鉄道/.test(n.lines[i].operator)));
 for(const [a,b] of [['東京','横浜'],['新宿','上野'],['東京','大阪'],['京都','奈良'],['札幌','博多']]){
  const start=find(a),end=find(b),r=shortestRoute(n,adj,start,end),reverse=shortestRoute(n,adj,end,start);
  assert.ok(r,`${a}–${b}`);assert.ok(reverse);assert.ok(Math.abs(r.km-reverse.km)<.001);
  assert.equal(r.stations[0],start);assert.equal(r.stations.at(-1),end);
  assert.ok(Math.abs(r.km-r.legs.reduce((sum,l)=>sum+l.km,0))<.001);
 }
});
test('independent Tokyo systems share physical geometry without becoming one service',()=>{
 const ids=['JY','JK','JU / JT'].map(code=>n.lines.find(l=>l.code===code)?.id);
 assert.equal(new Set(ids).size,3);
 const sets=ids.map(id=>new Set(n.edges.filter(e=>e.line===id).flatMap(e=>e.path.map(([g])=>g))));
 assert.ok([...sets[0]].some(g=>sets[1].has(g)&&sets[2].has(g)));
});
