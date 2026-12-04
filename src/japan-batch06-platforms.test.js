import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {batch00Routes} from './japan-batch00-corridors.js';
import {batch05ApproachRoutes} from './japan-batch05-approaches.js';
import {batch05V02Routes} from './japan-batch05-v02.js';
import {alignBatch06Platforms,batch06ApproachRoutes,batch06Hubs,splitBatch06Platforms} from './japan-batch06-platforms.js';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {eastServiceRoutes} from './japan-east-corridor.js';
import {mapStroke} from './japan-map-scale.js';
import {northernRoutes} from './japan-northern.js';
import {alignSharedCorridors,sharedCorridorRoutes} from './japan-shared-corridors.js';
import {sobuServiceRoutes} from './japan-sobu-corridor.js';
import {tokyoServiceRoutes} from './japan-tokyo-service.js';

const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name+'.json',import.meta.url)));
const rad=Math.PI/180,mercator=y=>Math.asinh(Math.tan(y*rad))/rad;
const service=sobuServiceRoutes(eastServiceRoutes(tokyoServiceRoutes(northernRoutes(read('diagram').routes))));
const baseline=batch00Routes(batch05V02Routes(
 batch05ApproachRoutes(sharedCorridorRoutes(service),read('batch05-approaches'))
));
const index=indexJapanDiagram(batch06ApproachRoutes(baseline));

const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
function counts(paths,project){
 const segments=new Map();
 for(const [id,routes] of paths){
  const cells=[];
  for(const path of routes){
   const points=path.map(project);
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],left=Math.min(a.x,b.x),right=Math.max(a.x,b.x);
    const top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
    if(right>=-540&&left<=540&&bottom>=-540&&top<=540)cells.push({a,b,left,right,top,bottom});
   }
  }
  if(cells.length)segments.set(id,cells);
 }
 const result=new Map(),ids=[...segments.keys()].sort((a,b)=>a-b);
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const hits=[];
  for(const u of segments.get(ids[i]))for(const v of segments.get(ids[j])){
   if(u.right<v.left||v.right<u.left||u.bottom<v.top||v.bottom<u.top)continue;
   const a=cross(v.a,v.b,u.a),b=cross(v.a,v.b,u.b);
   if(a*b>=-1e-7||cross(u.a,u.b,v.a)*cross(u.a,u.b,v.b)>=-1e-7)continue;
   const t=a/(a-b),x=u.a.x+t*(u.b.x-u.a.x),y=u.a.y+t*(u.b.y-u.a.y);
   if(Math.max(Math.abs(x),Math.abs(y))<=540&&!hits.some(p=>Math.hypot(p.x-x,p.y-y)<.08))hits.push({x,y});
  }
  if(hits.length)result.set(ids[i]+':'+ids[j],hits.length);
 }
 return result;
}

test('Batch 06 keeps the two independent lanes and introduces no extra local crossings',()=>{
 const regressions=[];
 for(const [id,hub] of Object.entries(batch06Hubs)){
  const [lat,lng]=hub.point,baseY=mercator(lat);
  const bounds={getSouth:()=>lat-.007,getNorth:()=>lat+.007,getWest:()=>lng-.009,getEast:()=>lng+.009,
   contains:p=>Math.abs(p[0]-lat)<.004&&Math.abs(p[1]-lng)<.005};
  const scene=selectJapanDiagram(index,bounds);
  const metres=111320*Math.cos(lat*rad);
  const local=([y,x])=>({x:(x-lng)*metres,y:(baseY-mercator(y))*metres});
  for(const width of [2.5,5])for(const zoom of [11,12.6,14,15,16,17,18]){
   const scale=256*2**zoom/360;
   const project=([y,x])=>({x:(x-lng)*scale,y:(baseY-mercator(y))*scale});
   const unproject=p=>[Math.atan(Math.sinh((baseY-p.y/scale)*rad))/rad,lng+p.x/scale];
   const {gap}=mapStroke(width,zoom);
   const paths=layoutJapanDiagram(scene,gap,project,unproject);
   alignSharedCorridors(paths,gap,project,unproject,bounds);
   const previous=counts(paths,local);
   const span=alignBatch06Platforms(paths,gap,project,unproject,bounds)[id];
   if(zoom>=14&&!span)regressions.push({id,width,zoom,issue:'missing span'});
   if(!span)continue;
   if(span.a)assert.equal(span.laneCount,2);
   if(hub.crossing)assert.deepEqual(span.point,project(hub.point));
   for(const [pair,num] of counts(paths,local)){
    if(num>(previous.get(pair)??0))regressions.push({id,width,zoom,pair,previous:previous.get(pair)??0,num});
   }
  }
 }
 assert.deepEqual(regressions,[]);
});

test('Shin-Matsudo has one group per surveyed stopping track',()=>{
 const groups=splitBatch06Platforms('003045',[{point:[35.82555,139.92098],lines:new Set([446,613])}]);
 assert.deepEqual(groups.map(group=>[...group.lines]),[[446],[613]]);
 assert.notDeepEqual(groups[0].point,groups[1].point);
});

test('Bubaigawara follows the surveyed Nanbu approach without a reverse curve',()=>{
 const routes=batch06ApproachRoutes(baseline);
 const changes=routes.filter((route,i)=>route!==baseline[i]);
 assert.equal(changes.length,1);
 const [line,,,points]=changes[0];
 assert.equal(line,438);
 const west=points.findIndex(([lat,lng])=>lat===35.66768&&lng===139.46369);
 const east=points.findIndex(([lat,lng])=>lat===35.66842&&lng===139.46891);
 assert.ok(east>west);
 assert.ok(points.slice(west+1,east+1).every((point,j)=>point[1]>points[west+j][1]));
});
