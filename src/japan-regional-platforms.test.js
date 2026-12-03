import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {mapStroke} from './japan-map-scale.js';
import {regionalPlatformHubs} from './japan-regional-platforms.js';
import {regionalPlatformData} from './japan-regional-platforms-data.js';
import {regionalSurveyRoutes,unifySangiPlatforms} from './japan-regional-survey.js';
import {alignSharedCorridors} from './japan-shared-corridors.js';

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
