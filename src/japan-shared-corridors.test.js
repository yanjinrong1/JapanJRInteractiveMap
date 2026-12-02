import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {alignSharedCorridors,sharedCorridorHubs,sharedCorridorRoutes} from './japan-shared-corridors.js';

const source=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
const routes=indexJapanDiagram(sharedCorridorRoutes(source.routes));
const radians=Math.PI/180, radius=6378137;
const project=([lat,lng])=>({x:radius*lng*radians,y:-radius*Math.asinh(Math.tan(lat*radians))});
const unproject=({x,y})=>[Math.atan(Math.sinh(-y/radius))/radians,x/radius/radians];

test('reviewed stations get a shared block with the configured approach order',()=>{
 for(const [id,hub] of Object.entries(sharedCorridorHubs)){
  const [lat,lng]=hub.point;
  const bounds={
   getSouth:()=>lat-.015,getNorth:()=>lat+.015,getWest:()=>lng-.017,getEast:()=>lng+.017,
   contains:point=>point===hub.point,
  };
  const paths=layoutJapanDiagram(selectJapanDiagram(routes,bounds),29,project,unproject);
  const {a,b,distance}=alignSharedCorridors(paths,29,project,unproject,bounds)[id];
  assert.ok(Math.abs(distance-(hub.lines.length-1)*29)<.01,id);
  const origin=project(hub.point),m=1/Math.cos(lat*radians),[x,y]=hub.axis;
  const section=([p,q],s)=>{
   const u=(p.x-origin.x)*x+(p.y-origin.y)*y;
   const v=(q.x-origin.x)*x+(q.y-origin.y)*y;
   const t=(s*m-u)/(v-u);
   if(!(t>=0&&t<=1))return [];
   return [-(p.x-origin.x+(q.x-p.x)*t)*y+(p.y-origin.y+(q.y-p.y)*t)*x];
  };
  const at=(line,s)=>paths.get(line).flatMap(path=>{
   const ps=path.map(project);
   return ps.slice(1).flatMap((p,i)=>section([ps[i],p],s));
  }).sort((u,v)=>Math.abs(u)-Math.abs(v))[0];
  const probes=id==='002785'?[-650,-520,-320,-130,0,130,320,520,650]:[-130,130];
  for(const s of probes){
   const active=hub.lines.filter(line=>line!==hub.terminates);
   const values=active.map(line=>at(line,s));
   for(let i=1;i<values.length;i++)assert.ok(values[i]-values[i-1]>23,`${id} at ${s}m: ${values}`);
  }
  if(hub.terminates!==undefined){
   const end=hub.lines.indexOf(hub.terminates)===0?a:b;
   assert.ok(paths.get(hub.terminates).some(path=>[path[0],path.at(-1)].some(point=>{
    const p=project(point);
    return Math.hypot(p.x-end.x,p.y-end.y)<.001;
   })),id);
  }
 }
});
