import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {mapStroke} from './japan-map-scale.js';
import {regionalPlatformHubs} from './japan-regional-platforms.js';
import {regionalPlatformData} from './japan-regional-platforms-data.js';
import {regionalSurveyRoutes,unifySangiPlatforms} from './japan-regional-survey.js';
import {alignSharedCorridors,sharedCorridorRoutes} from './japan-shared-corridors.js';
import {reviewedCorridorHubs} from './japan-reviewed-corridors.js';

const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name+'.json',import.meta.url)));
const diagram=indexJapanDiagram(regionalSurveyRoutes(read('diagram').routes));
const stations=new Map(read('network').stations.map(station=>[station.id,station]));
for(const station of stations.values())unifySangiPlatforms(station,[]);
const radians=Math.PI/180;
const mercator=lat=>Math.asinh(Math.tan(lat*radians))/radians;

test('The surveyed interchanges cover both strokes without moving the outer alignment',()=>{
 assert.equal(Object.keys(regionalPlatformHubs).length,regionalPlatformData.length);
 for(const [id,hub] of Object.entries(regionalPlatformHubs)){
  const {point:[lat,lng],axis:[dx,dy],primary,joining,side,reach}=hub;
  assert.ok(hub.lines.every(line=>stations.get(id).lines.includes(line)),id);
  const bounds={getSouth:()=>lat-.009,getNorth:()=>lat+.009,getWest:()=>lng-.012,getEast:()=>lng+.012,contains:point=>point===hub.point};
  const source=selectJapanDiagram(diagram.filter(route=>hub.lines.includes(route.line)),bounds);
  for(const base of [2.5,5])for(const zoom of [11,12.6,14,15,16,16.8,17,18]){
   const label=`${id}, zoom ${zoom}, width ${base}`;
   const scale=256*2**zoom/360,y0=mercator(lat),metre=scale/(111320*Math.cos(lat*radians));
   const project=([y,x])=>({x:(x-lng)*scale,y:(y0-mercator(y))*scale});
   const unproject=({x,y})=>[Math.atan(Math.sinh((y0-y/scale)*radians))/radians,lng+x/scale];
   const along=({x,y})=>(x*dx+y*dy)/metre;
   const {gap,weight}=mapStroke(base,zoom);
   const paths=layoutJapanDiagram(source,gap,project,unproject);
   const throughBefore=paths.get(primary).map(path=>[...path]);
   const joiningBefore=paths.get(joining).map(path=>[...path]);
   const span=alignSharedCorridors(paths,gap,project,unproject,bounds)[id];
   assert.ok(span,label);
   assert.ok(span.distance>=weight*.99,label);
   assert.ok(side*(-(span.b.x-span.a.x)*dy+(span.b.y-span.a.y)*dx)>0,label);
   for(const [line,anchor,before] of [[primary,span.a,throughBefore],[joining,span.b,joiningBefore]]){
    assert.ok(paths.get(line).some(path=>path.some(point=>{
     const p=project(point);
     return Math.hypot(p.x-anchor.x,p.y-anchor.y)<.02;
    })),label);
    const outside=point=>Math.abs(along(project(point))-along(anchor))>reach+85.1;
    assert.deepEqual(paths.get(line).map(path=>path.filter(outside)),before.map(path=>path.filter(outside)),label);
   }
  }
 }
});

test('Reviewed Batch 05 approaches keep their crossing counts across zoom levels',()=>{
 const revised=indexJapanDiagram(sharedCorridorRoutes(read('diagram').routes));
 const crossing=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
 for(const [id,hub] of Object.entries(reviewedCorridorHubs)){
  const [lat,lng]=hub.point;
  const passing={'007026':153,'005605':355}[id];
  const lines=passing?[...hub.lines,passing]:hub.lines;
  const bounds={getSouth:()=>lat-.016,getNorth:()=>lat+.016,getWest:()=>lng-.019,
   getEast:()=>lng+.019,contains:point=>point===hub.point};
  const source=selectJapanDiagram(revised.filter(route=>lines.includes(route.line)),bounds);
  for(const base of [2.5,5])for(const zoom of [11,12.6,14,15,16,16.8,17,18]){
   const label=`${id}, zoom ${zoom}, width ${base}`;
   const scale=256*2**zoom/360,y0=mercator(lat);
   const project=([y,x])=>({x:(x-lng)*scale,y:(y0-mercator(y))*scale});
   const unproject=({x,y})=>[Math.atan(Math.sinh((y0-y/scale)*radians))/radians,lng+x/scale];
   const {gap,weight}=mapStroke(base,zoom);
   const paths=layoutJapanDiagram(source,gap,project,unproject);
   const span=alignSharedCorridors(paths,gap,project,unproject,bounds)[id];
   assert.ok(span?.distance>=.93*weight,label);
   const reach=480*scale/(111320*Math.cos(lat*radians));
   if(hub.joined){
    const endpoints=hub.joined.map(line=>paths.get(line)
     .flatMap(path=>[path[0],path.at(-1)].map(project))
     .filter(p=>Math.hypot(p.x,p.y)<reach/2));
    assert.ok(endpoints[0].some(a=>endpoints[1].some(b=>Math.hypot(a.x-b.x,a.y-b.y)<.001)),label);
   }
   const segments=lines.map(line=>paths.get(line).flatMap(path=>{
    const points=path.map(project);
    return points.slice(1).map((point,i)=>[points[i],point])
     .filter(pair=>pair.some(p=>Math.max(Math.abs(p.x),Math.abs(p.y))<reach));
   }));
   let crossings=0;
   for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
    for(const [a,b] of segments[i])for(const [c,d] of segments[j]){
     if(crossing(a,b,c)*crossing(a,b,d)<0&&crossing(c,d,a)*crossing(c,d,b)<0)crossings++;
    }
   }
   // Oimachi/Meguro exchange sides east of the station. South of
   // Jingumae the Tokoname line crosses Tokaido on its real approach.
   assert.equal(crossings,['004200','005605'].includes(id)?1:0,label);
   if(id==='005605'){
    const origin=project(hub.point);
    const west=paths.get(355).flatMap(path=>path.map(project))
     .sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y))[0];
    assert.ok(west.x<Math.min(span.a.x,span.b.x)-weight/2,label);
   }
   if(id==='007048'||id==='007026'||id==='006967'){
    const localLane=key=>paths.get(key).flatMap(path=>path.map(project))
     .reduce((a,b)=>Math.hypot(a.x,a.y)<Math.hypot(b.x,b.y)?a:b);
    const lateral=({x,y})=>x* -hub.axis[1]+y*hub.axis[0];
    assert.ok(lateral(localLane(157))<lateral(localLane(159)),label);
    assert.ok(lateral(localLane(159))<lateral(localLane(153)),label);
   }
  }
 }
 assert.equal(regionalPlatformHubs['002925'],undefined);
});
