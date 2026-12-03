import fs from 'node:fs';
import assert from 'node:assert/strict';
import {batch05SharedPlatformHubs} from '../src/japan-batch05-platforms.js';
import {batch05ApproachRoutes} from '../src/japan-batch05-approaches.js';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from '../src/japan-diagram.js';
import {mapStroke} from '../src/japan-map-scale.js';
import {alignSharedCorridors,originalBatch05CorridorHubs,sharedCorridorRoutes} from '../src/japan-shared-corridors.js';
import {eastServiceRoutes} from '../src/japan-east-corridor.js';
import {sobuServiceRoutes} from '../src/japan-sobu-corridor.js';
import {tokyoServiceRoutes} from '../src/japan-tokyo-service.js';
import {northernRoutes} from '../src/japan-northern.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../public-japan/japan/'+name+'.json',import.meta.url)));
const rad=Math.PI/180,mercator=y=>Math.asinh(Math.tan(y*rad))/rad;
const raw=read('diagram').routes;
const baseRoutes=sharedCorridorRoutes(sobuServiceRoutes(eastServiceRoutes(tokyoServiceRoutes(northernRoutes(raw)))));
const data=read('batch05-approaches');
const revised=batch05ApproachRoutes(baseRoutes,data);
const original=indexJapanDiagram(baseRoutes),after=indexJapanDiagram(revised);
const ids=new Set(data.map(edit=>edit.station));
const stations=read('network').stations.filter(station=>ids.has(station.id));
assert.equal(ids.size,88);
assert.equal(stations.length,ids.size);

const appliedVertices=new Set(revised.flatMap(route=>route[3]));
const bad=data.filter(edit=>!edit.interior.every(point=>appliedVertices.has(point)));
assert.deepEqual(bad.map(edit=>[edit.station,edit.route]),[], 'Every surveyed splice must apply');
const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
const regressions=[];
const primaryPoints=new Set(Object.values(batch05SharedPlatformHubs).map(hub=>hub.point));
for(const s of stations){
 const {lat,lng}=s;
 // Two nested radii model the padded scene and the visible result at the station.
 const bounds={getSouth:()=>lat-.016,getNorth:()=>lat+.016,getWest:()=>lng-.019,getEast:()=>lng+.019,
  contains:p=>Math.abs(p[0]-lat)<.005&&Math.abs(p[1]-lng)<.006};
 const before=selectJapanDiagram(original,bounds),next=selectJapanDiagram(after,bounds);
 for(const base of [2.5,5])for(const zoom of [11,12.6,14,15,16,16.8,17,18]){
  const scale=256*2**zoom/360,y0=mercator(lat),metre=scale/(111320*Math.cos(lat*rad));
  const project=([y,x])=>({x:(x-lng)*scale,y:(y0-mercator(y))*scale});
  const unproject=({x,y})=>[Math.atan(Math.sinh((y0-y/scale)*rad))/rad,lng+x/scale];
  const {gap}=mapStroke(base,zoom);
  const paths=(scene,usePlatforms=true)=>{
   const map=layoutJapanDiagram(scene,gap,project,unproject);
   const stationBounds=usePlatforms ? bounds : {...bounds,contains:p=>!primaryPoints.has(p)&&bounds.contains(p)};
   const spans=alignSharedCorridors(map,gap,project,unproject,stationBounds,originalBatch05CorridorHubs);
   if(usePlatforms&&batch05SharedPlatformHubs[s.id]){
    const span=spans[s.id];
    assert.ok(span,`${s.name} shared platform at zoom ${zoom}, stroke ${base}`);
    const axis=span.axis;
    const tangent={x:axis.y,y:-axis.x};
    for(const line of batch05SharedPlatformHubs[s.id].lines){
     const points=map.get(line).map(path=>path.map(project));
     const hit=points.some(path=>path.slice(1).some((b,i)=>{
      const a=path[i],dot=p=>((p.x-span.a.x)*tangent.x+(p.y-span.a.y)*tangent.y)/Math.hypot(tangent.x,tangent.y);
      const u=dot(a),v=dot(b);
      if(Math.abs(u)<1e-4 && Math.hypot(a.x-span.a.x,a.y-span.a.y)+Math.hypot(a.x-span.b.x,a.y-span.b.y)<span.distance+.003)return true;
      if(Math.abs(v)<1e-4 && Math.hypot(b.x-span.a.x,b.y-span.a.y)+Math.hypot(b.x-span.b.x,b.y-span.b.y)<span.distance+.003)return true;
      if(u*v>=0)return false;
      const t=u/(u-v),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
      return Math.hypot(x-span.a.x,y-span.a.y)+Math.hypot(x-span.b.x,y-span.b.y)<span.distance+.003;
     }));
     assert.ok(hit,`${s.name} platform misses line ${line} at zoom ${zoom}, stroke ${base}`);
    }
   }
   const seg=new Map();
   for(const [l,rs] of map){
    const segments=[];
    for(const r of rs){
     const p=r.map(project);
     for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],k=670*metre;
      if(Math.max(Math.abs(a.x),Math.abs(a.y))>k&&Math.max(Math.abs(b.x),Math.abs(b.y))>k)continue;
      segments.push([a,b,Math.min(a.x,b.x),Math.max(a.x,b.x),Math.min(a.y,b.y),Math.max(a.y,b.y)]);
     }
    }
    seg.set(l,segments);
   }
   const result=new Map(),keys=[...seg.keys()].sort((a,b)=>a-b);
   for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){
    let n=0;
    for(const [a,b,minX,maxX,minY,maxY] of seg.get(keys[i]))for(const [c,d,l,r,t,u] of seg.get(keys[j])){
     if(maxX<l||minX>r||maxY<t||minY>u)continue;
     if(cross(a,b,c)*cross(a,b,d)<-1e-15&&cross(c,d,a)*cross(c,d,b)<-1e-15)n++;
    }
    if(n)result.set(keys[i]+':'+keys[j],n);
   }
   return result;
  };
  const a=paths(before),b=paths(next);
  if(batch05SharedPlatformHubs[s.id]){
   const withoutBlock=paths(next,false);
   for(const [pair,n] of b)if(n>(withoutBlock.get(pair)??0))regressions.push([s.id,s.name,base,zoom,pair,n,withoutBlock.get(pair)??0]);
  }
  for(const [pair,n] of b)if(n>(a.get(pair)??0))regressions.push([s.id,s.name,base,zoom,pair,n,a.get(pair)??0]);
 }
}
assert.deepEqual(regressions,[], 'No additional line-pair crossings around the reworked stations');
console.log(`Verified ${data.length} approaches at ${stations.length} stations across 16 scale and stroke combinations.`);
