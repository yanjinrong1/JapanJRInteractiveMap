import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {batch06RevisionRoutes} from './japan-batch06-surveys.js';
import {alignBatch06RevisionPlatforms,batch06RevisionHubs} from './japan-batch06-revision.js';

test('display extensions join the intended rail services at their graph nodes',()=>{
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const revised=batch06RevisionRoutes(routes);
 for(const [line,begin,end] of [[517,57859,58287],[518,58521,58413]]){
  const extension=revised.find(route=>route[0]===line&&route[1]===begin&&route[2]===end);
  const onward=revised.find(route=>route[0]===line&&route[1]===end);
  assert.ok(extension&&onward);
  assert.deepEqual(extension[3].at(-1).slice(0,2),onward[3][0].slice(0,2));
 }
 const gala=revised.find(([line,,,points])=>line===408&&points.at(-1)[0]===36.95017);
 assert.ok(gala);
 const trunks=revised.filter(([line,begin,end])=>line===408&&(begin===gala[1]||end===gala[1]));
 assert.equal(trunks.length,3);
 assert.ok(!revised.some(([line,,,points])=>line===409&&points.at(-1)[0]===36.95017));
 assert.ok(revised.some(([line,begin,end])=>line===409&&begin===44182&&end===44372));
 assert.ok(!routes.some(([line,begin])=>line===517&&begin===57859));
});

test('Asahikawa keeps its two through services in one of three physical lanes',()=>{
 const id='000095',{point,axis,lanes}=batch06RevisionHubs[id];
 const project=([lat,lng])=>({x:(lng-point[1])*80000*.65,y:(point[0]-lat)*111320*.65});
 const unproject=({x,y})=>[point[0]-y/(111320*.65),point[1]+x/(80000*.65)];
 const bounds={getSouth:()=>43.76,getNorth:()=>43.77,getWest:()=>142.35,getEast:()=>142.36};
 const [dx,dy]=axis;
 const lineAt=v=>[-90,0,90].map(s=>unproject({x:s*dx-v*dy,y:s*dy+v*dx}));
 const paths=new Map([[520,[lineAt(0)]],[515,[lineAt(-2)]],[517,[lineAt(2)]],[521,[lineAt(4)]]]);
 const span=alignBatch06RevisionPlatforms(paths,8,project,unproject,bounds)[id];
 assert.equal(span.laneCount,3);
 assert.ok(Math.abs(span.distance-16)<.01);
 for(const [slot,lines] of lanes.entries())for(const line of lines){
  const points=paths.get(line)[0].map(project);
  assert.ok(points.some(({x,y})=>Math.abs(x*dx+y*dy)<.01&&Math.abs(-x*dy+y*dx-8*slot)<.01));
 }
});
