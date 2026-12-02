import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {mapStroke} from './japan-map-scale.js';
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
  assert.ok(hub.mapped?distance>(hub.lines.length-1)*29*.94:Math.abs(distance-(hub.lines.length-1)*29)<.01,id);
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
  const probes=id==='002785'?[-650,-520,-320,-130,0,130,320,520,650]:id==='003312'?[-65,65]:[-130,130];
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

test('Shared station approaches stay smooth and separated through the zoom range',()=>{
 for(const [id,hub] of Object.entries(sharedCorridorHubs)){
  const [lat,lng]=hub.point;
  const bounds={
   getSouth:()=>lat-.023,getNorth:()=>lat+.023,getWest:()=>lng-.023,getEast:()=>lng+.023,
   contains:point=>point===hub.point,
  };
  const scene=selectJapanDiagram(routes,bounds);
  for(const base of [2.5,5])for(const zoom of [11,12.6,14,15,16,16.8,17,18]){
   const scale=256*2**zoom;
   const project=([y,x])=>({x:(x+180)*scale/360,y:(1-Math.asinh(Math.tan(y*radians))/Math.PI)*scale/2});
   const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))/radians,x/scale*360-180];
   const {gap,weight}=mapStroke(base,zoom);
   const paths=layoutJapanDiagram(scene,gap,project,unproject);
   const span=alignSharedCorridors(paths,gap,project,unproject,bounds)[id];
   const label=`${id}, zoom ${zoom}, width ${base}`;
   assert.ok(span,label);
   const expected=gap*(hub.lines.length-1);
   assert.ok(hub.mapped?span.distance>=expected*.94:Math.abs(span.distance-expected)<.01,label);
   const origin=project(hub.point),metre=(origin.y-project([lat+.001,lng]).y)/111.32;
   const [dx,dy]=hub.axis,k=Math.hypot(dx,dy),x=dx/k,y=dy/k;
   const local=point=>{
    const p=project(point),u=(p.x-origin.x)/metre,v=(p.y-origin.y)/metre;
    return {s:u*x+v*y,v:-u*y+v*x};
   };
   const tracks=hub.lines.map(line=>paths.get(line).map(path=>path.map(local))
    .find(path=>path.some(({s,v})=>Math.hypot(s,v)<400)));
   assert.ok(tracks.every(Boolean),label);
   const section=(path,s)=>path.slice(1).flatMap((b,i)=>{
    const a=path[i],t=(s-a.s)/(b.s-a.s);
    return t>=0&&t<=1?[a.v+(b.v-a.v)*t]:[];
   }).sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
   const probes={
    '002785':[-750,-550,-300,0,300,550,750],
    '005157':[-500,-360,-180,-100,100,250],
    '004430':[-100,-60,60,100,185],
    '002313':[-420,-220,-130,130,220,420],
    '002997':[-225,-130,-70,70,130,225],
    // These lines change sides through the turnout west of the platforms.
    '003312':[-28,0,40,80],
    '007996':[-525,-300,-100,100,300,525],
   }[id]??(hub.peelLead?[55,105,150,250,350,450,550]:[55,105,150]).map(s=>s*hub.branchSide);
   for(const s of probes){
    const values=tracks.flatMap((path,i)=>hub.lines[i]===hub.terminates&&s*(hub.branchSide??-1)<0?[]:[section(path,s)]);
    // Outside the platform, two wide strokes can just touch where the
    // surveyed Gotemba approach closes in on the Tokaido corridor.
    const minWidth=id==='005157'&&s<=-360?.9*weight:weight;
    for(let i=1;i<values.length;i++)assert.ok((values[i]-values[i-1])*metre>minWidth,`${label}, separation at ${s} m`);
   }
   for(const [index,path] of tracks.entries())for(let i=1;i<path.length-1;i++){
    const [a,b,c]=path.slice(i-1,i+2);
    if(Math.abs(b.s)>(id==='002785'?900:600)||Math.abs(b.v)>500)continue;
    const u={x:b.s-a.s,y:b.v-a.v},v={x:c.s-b.s,y:c.v-b.v};
    if(Math.hypot(u.x,u.y)<.1||Math.hypot(v.x,v.y)<.1)continue;
    const turn=Math.abs(Math.atan2(u.x*v.y-u.y*v.x,u.x*v.x+u.y*v.y))/radians;
    assert.ok(turn<(id==='002785'?16:32),`${label}, line ${hub.lines[index]}, turn ${turn.toFixed(1)}° at ${Math.round(b.s)} m`);
   }
  }
 }
});

test('Nagatsuta and Tochigi keep their mapped approach geography',()=>{
 const latitude=(line,lng)=>routes.filter(route=>route.line===line).flatMap(({points})=>
  points.slice(1).flatMap(([y,x],i)=>{
   const [a,b]=points[i];
   return lng>Math.min(x,b)&&lng<Math.max(x,b)?[a+(y-a)*(lng-b)/(x-b)]:[];
  }))[0];
 // The two routes change sides once at the actual western flyover.
 const signs=[139.4865,139.487,139.488,139.4895,139.491,139.493].map(lng=>
  Math.sign(latitude(364,lng)-latitude(391,lng)));
 assert.deepEqual(signs,[-1,-1,1,1,1,1]);
 // The 200 m northward bow in the old Ryomo schematic was not in OSM.
 assert.ok(Math.abs(latitude(453,139.7389)-36.37246)<.0002);
});

test('Surveyed curves and the Hanno junction survive schematic layout',()=>{
 const line=begin=>routes.find(route=>route.line===295&&route.begin===begin).points;
 const junction=[35.8498977,139.3220656];
 assert.deepEqual(line(30284).at(-1).slice(0,2),junction);
 assert.deepEqual(line(30389).at(-1).slice(0,2),junction);
 assert.deepEqual(line(30395)[0].slice(0,2),junction);
 assert.ok(line(30389).every((point,i,path)=>i===0||point[1]>path[i-1][1]));

 // Compare the rendered line to a surveyed cross-section. These probes are
 // outside the platforms where the old hand-drawn approach distorted the bend.
 const zoom=16.8,pixels=256*2**zoom/(2*Math.PI*radius),{gap}=mapStroke(5,zoom);
 const probes=[
  ['002997',295,0,35.85077,139.32573,.00024],
  ['003312',296,1,139.48195,35.74018,.00018],
  ['005157',348,1,139.2089,35.28083,.00020],
 ];
 for(const [id,route,axis,position,expected,tolerance] of probes){
  const {point:[lat,lng]}=sharedCorridorHubs[id];
  const bounds={getSouth:()=>lat-.019,getNorth:()=>lat+.019,getWest:()=>lng-.024,getEast:()=>lng+.024,
   contains:point=>point===sharedCorridorHubs[id].point};
  const paths=layoutJapanDiagram(selectJapanDiagram(routes,bounds),gap/pixels,project,unproject);
  assert.ok(alignSharedCorridors(paths,gap/pixels,project,unproject,bounds)[id],id);
  const values=paths.get(route).flatMap(path=>path.slice(1).flatMap((b,i)=>{
   const a=path[i],t=(position-a[axis])/(b[axis]-a[axis]);
   return t>=0&&t<=1?[a[1-axis]+(b[1-axis]-a[1-axis])*t]:[];
  }));
  assert.ok(values.some(value=>Math.abs(value-expected)<tolerance),`${id}: ${values}`);
 }
});
