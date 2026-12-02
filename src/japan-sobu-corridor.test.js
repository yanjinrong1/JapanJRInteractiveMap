import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {mapStroke} from './japan-map-scale.js';
import {indexJapanDiagram, layoutJapanDiagram, selectJapanDiagram} from './japan-diagram.js';
import {alignSobuCorridor, isWestSobuStation, SOBU_MAIN, sobuServiceRoutes} from './japan-sobu-corridor.js';

const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name+'.json',import.meta.url)));

test('Sobu Main replaces the redundant western fragments and joins the local at Chiba',()=>{
 const source=read('diagram').routes;
 const routes=sobuServiceRoutes(source);
 assert.equal(routes.filter(([id])=>id===SOBU_MAIN).length,1);
 const main=routes.find(([id])=>id===SOBU_MAIN)[3];
 const local=routes.find(([id])=>id===599)[3];
 assert.deepEqual(main.at(-1),local[0]);
 const {stations}=read('network');
 const station=id=>stations.find(s=>s.id===id);
 for(const id of ['003654','003547','003815'])assert.ok(isWestSobuStation(station(id)));
 assert.ok(!isWestSobuStation(station('004173')));
});

test('Sobu corridor keeps its lane order and joins the through tracks at the shared stations',()=>{
 const scale=256*2**18;
 const project=([lat,lng])=>({x:(lng+180)*scale/360,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*scale/2});
 const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))*180/Math.PI,x/scale*360-180];
 const routes=indexJapanDiagram(sobuServiceRoutes(read('diagram').routes));
 const bounds={getSouth:()=>35.575,getNorth:()=>35.74,getWest:()=>139.79,getEast:()=>140.15};
 const paths=layoutJapanDiagram(selectJapanDiagram(routes,bounds),36,project,unproject);
 const spans=alignSobuCorridor(paths,36,project,unproject,routes);
 const ends=id=>paths.get(id).flatMap(path=>[path[0],path.at(-1)]).map(project);
 const onEndpoint=(id,target)=>ends(id).some(p=>Math.hypot(p.x-target.x,p.y-target.y)<.01);
 for(const id of [372,466])assert.ok(onEndpoint(id,spans['003547'].b));
 for(const id of [396,437])assert.ok(onEndpoint(id,spans['004281'].b));
 assert.ok(onEndpoint(602,spans['004173'].a));
 assert.ok(onEndpoint(393,spans['004173'].b));
 const {a,b}=spans['004173'];
 const chiba={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 for(const id of [599,SOBU_MAIN])assert.ok(onEndpoint(id,chiba));

 const latitudeAt=(id,lng)=>paths.get(id).flatMap(path=>path.slice(1).flatMap(([y,x],i)=>{
  const [a,b]=path[i];
  return lng>Math.min(x,b)&&lng<Math.max(x,b)?[a+(y-a)*(lng-b)/(x-b)]:[];
 }))[0];
 for(const lng of [139.819,139.88,139.9588,140.040,140.105]){
  assert.ok(latitudeAt(602,lng)>latitudeAt(599,lng));
 }
 assert.ok(latitudeAt(599,140.042)>latitudeAt(63,140.042));
});

test('Keisei Makuhari branches from the south without overlapping either Sobu lane',()=>{
 const routes=indexJapanDiagram(sobuServiceRoutes(read('diagram').routes));
 const bounds={getSouth:()=>35.651,getNorth:()=>35.68,getWest:()=>140.045,getEast:()=>140.067};
 const scene=selectJapanDiagram(routes,bounds);
 const distanceToTrack=(p,track)=>Math.min(...track.slice(1).map((b,i)=>{
  const a=track[i],dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
 }));
 for(const base of [2.5,5])for(const zoom of [12,18]){
  const size=256*2**zoom;
  const project=([lat,lng])=>({x:(lng+180)*size/360,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*size/2});
  const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI,x/size*360-180];
  const {gap,weight}=mapStroke(base,zoom);
  const paths=layoutJapanDiagram(scene,gap,project,unproject);
  alignSobuCorridor(paths,gap,project,unproject,routes);
  const points=(id,west,east)=>paths.get(id).flat().filter(([,lng])=>lng>west&&lng<east).map(project);
  const branch=points(63,140.051,140.061);
  assert.ok(branch.length>10);
  for(const id of [599,602]){
   const track=points(id,140.0495,140.0635);
   assert.ok(branch.every(point=>distanceToTrack(point,track)>weight));
  }
  if(zoom===18)for(let i=2;i<branch.length;i++){
   const [a,b,c]=branch.slice(i-2,i+1);
   const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-b.x,ey=c.y-b.y;
   assert.ok(Math.abs(Math.atan2(dx*ey-dy*ex,dx*ex+dy*ey))<5*Math.PI/180);
  }
 }
});
