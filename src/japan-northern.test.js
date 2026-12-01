import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alignNorthernCorridor,northernRoutes,TOHOKU_MAIN,UTSUNOMIYA} from './japan-northern.js';
import {alignUenoCorridor} from './japan-ueno.js';
import {extendJobanThrough} from './japan-joban.js';
import {alignWesternCorridor} from './japan-western.js';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {mapStroke} from './japan-map-scale.js';

const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
const index=indexJapanDiagram(northernRoutes(routes));
const bounds={getSouth:()=>35.705,getNorth:()=>35.94,getWest:()=>139.59,getEast:()=>139.8};
const metres=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500);

test('Kuroiso is the boundary between the Utsunomiya and Tohoku Main services',()=>{
 const ju=index.filter(route=>route.line===UTSUNOMIYA);
 const tohoku=index.filter(route=>route.line===TOHOKU_MAIN);
 assert.ok(ju.some(route=>route.extent[2]>36.96&&route.extent[2]<36.972));
 assert.ok(tohoku.some(route=>route.extent[0]>36.96&&route.extent[0]<36.972));
 assert.ok(tohoku.some(route=>route.extent[2]>39.700&&route.extent[2]<39.702));
});
test('northern alignment preserves branch topology and consecutive parallel lanes',()=>{
 for(const zoom of [11,12,13,14,15,16,17,18]){
  const scale=256*2**zoom/360,cos=Math.cos(.625);
  const project=([lat,lng])=>({x:lng*scale,y:-lat*scale/cos});
  const unproject=({x,y})=>[-y*cos/scale,x/scale];
  const {gap}=mapStroke(5,zoom);
  const paths=layoutJapanDiagram(selectJapanDiagram(index,bounds),gap,project,unproject);
  const nippori=alignUenoCorridor(paths,gap,project,unproject);
  extendJobanThrough(paths,gap,project,unproject,{nippori,ueno:nippori?.ueno});
  alignWesternCorridor(paths,gap,project,unproject,index);
  const spans=alignNorthernCorridor(paths,gap,project,unproject,index,nippori);
  assert.ok(index.some(route=>route.line===446&&[route.begin,route.end].includes(51695)));
  for(const id of [595,606])for(const path of paths.get(id))for(let i=1;i<path.length;i++){
   const [lat,lng]=path[i];
   if(lat>35.725&&lat<35.738&&lng>139.755&&lng<139.793)
    assert.ok(metres(path[i-1],path[i])<420,`Unexpected branch jump on ${id} at zoom ${zoom}`);
  }
  for(const id of [435,596,597,600,607])for(const path of paths.get(id)){
   for(let i=1;i<path.length;i++){
    const point=path[i];
    if(point[0]<35.738||point[0]>35.91||point[1]<139.59||point[1]>139.76)continue;
    assert.ok(metres(path[i-1],point)<350,`Unexpected jump on line ${id} at zoom ${zoom}`);
   }
  }
  for(const [lat,lng,ids] of [
   [35.754448,139.737296,[435,596,597,607]],
   [35.777725,139.720842,[435,596,597,600,607]],
   [35.90618,139.62419,[435,596,597,600,607]],
  ])for(const id of ids)for(const path of paths.get(id)){
   for(let i=1;i<path.length-1;i++){
    const b=path[i];
    if(Math.abs(b[0]-lat)>.002||Math.abs(b[1]-lng)>.006)continue;
    let j=i-1,k=i+1;
    while(j>0&&metres(path[j],b)<20)j--;
    while(k<path.length-1&&metres(path[k],b)<20)k++;
    const [a,c]=[path[j],path[k]],ab=metres(a,b),bc=metres(b,c),ac=metres(a,c);
    if(ab<10||bc<10)continue;
    const headingChange=Math.acos(Math.max(-1,Math.min(1,(ac**2-ab**2-bc**2)/(2*ab*bc))))*180/Math.PI;
    assert.ok(headingChange<50,`Sharp turn on line ${id} at ${lat}, zoom ${zoom}: ${headingChange}`);
   }
  }
  const cross=(id,section)=>paths.get(id).flatMap(path=>path.slice(1).flatMap((point,i)=>{
   const a=project(path[i]),b=project(point),t=(section.y-a.y)/(b.y-a.y);
   return t>=0&&t<=1?[a.x+(b.x-a.x)*t]:[];
  })).sort((a,b)=>Math.abs(a-section.x)-Math.abs(b-section.x))[0];
  const [js,ju,jk]=[607,597,596].map(id=>cross(id,project([35.823,139.70])));
  assert.ok(js<ju&&ju<jk,`Lane order at zoom ${zoom}`);
  assert.ok(Math.abs((ju-js)/(jk-ju)-1)<.08,`Uneven rail gaps at zoom ${zoom}`);
  for(const path of paths.get(421))for(let i=1;i<path.length;i++){
   const [lat,lng]=path[i];
   if(lat>35.918&&lat<35.939&&lng>139.59&&lng<139.63)
    assert.ok(metres(path[i-1],path[i])<400,`Unexpected Kawagoe branch shortcut at zoom ${zoom}`);
  }
  const museum=project([35.920265,139.617825]);
  const lanes=[421,168,435,607,400].map(id=>cross(id,museum));
  assert.ok(lanes.every((x,i)=>Number.isFinite(x)&&(!i||x>lanes[i-1])),`Museum lane order at zoom ${zoom}`);
  const yono=project([35.882,139.64]);
  assert.ok(cross(446,yono)>cross(596,yono),`JM should be east of JK at zoom ${zoom}`);
  for(const span of Object.values(spans).filter(span=>span.a))assert.ok(span.distance>0&&span.distance<=5*gap+.001);
 }
});
