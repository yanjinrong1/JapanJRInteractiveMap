import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {batch06RevisionRoutes} from './japan-batch06-surveys.js';
import {alignBatch06RevisionPlatforms,batch06RevisionHubs} from './japan-batch06-revision.js';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {mapStroke} from './japan-map-scale.js';
import {northernRoutes} from './japan-northern.js';
import {eastServiceRoutes} from './japan-east-corridor.js';

const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
const revised=batch06RevisionRoutes(routes);

test('display extensions join the intended rail services at their graph nodes',()=>{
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

function cross([a,b],[c,d]){
 const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1];
 const det=rx*sy-ry*sx;
 if(Math.abs(det)<.075*Math.abs(rx*sx+ry*sy)||!det)return;
 const qx=c[0]-a[0],qy=c[1]-a[1];
 const t=(qx*sy-qy*sx)/det,u=(qx*ry-qy*rx)/det;
 if(t>0&&t<1&&u>0&&u<1)return [a[0]+t*rx,a[1]+t*ry];
}

test('the repaired approaches keep one lane order across the five-kilometre view',()=>{
 for(const [id,pairs] of [
  ['000090',[[515,517]]],['000095',[[515,517],[515,521],[517,521]]],
  ['000102',[[520,522]]],['000668',[[435,1]]],['004086',[[51,205]]],
 ]){
  const {point:[lat,lng]}=batch06RevisionHubs[id];
  const mPerLng=111320*Math.cos(lat*Math.PI/180);
  const local=([a,b])=>[(b-lng)*mPerLng,(lat-a)*111320];
  const extent={
   getSouth:()=>lat-.046,getNorth:()=>lat+.046,
   getWest:()=>lng-5050/mPerLng,getEast:()=>lng+5050/mPerLng
  };
  const selected=selectJapanDiagram(indexJapanDiagram(revised.filter(([line])=>pairs.flat().includes(line)||line===520)),extent);
  for(const [level,width] of [[13,5],[16,5],[18,2.5]]){
   const scale=256*2**level/(40075016.686*Math.cos(lat*Math.PI/180));
   const project=p=>{const [x,y]=local(p);return {x:x*scale,y:y*scale};};
   const unproject=({x,y})=>[lat-y/(111320*scale),lng+x/(mPerLng*scale)];
   const {gap}=mapStroke(width,level);
   const paths=layoutJapanDiagram(selected,gap,project,unproject);
   const spans=alignBatch06RevisionPlatforms(paths,gap,project,unproject,extent);
   assert.ok(spans[id],id);
   if(id==='004086'&&level===16){
    const spanMetres=spans[id].distance/scale;
    assert.ok(spanMetres>30&&spanMetres<45,`Nagayama station spacing: ${spanMetres} m`);
   }
   const segments=line=>paths.get(line).flatMap(points=>{
    const xy=points.map(local);
    return xy.slice(1).map((point,i)=>[xy[i],point])
     .filter(([a,b])=>Math.min(Math.hypot(...a),Math.hypot(...b))<5050);
   });
   for(const [a,b] of pairs){
    const first=segments(a),second=segments(b);
    for(const p of first)for(const q of second){
     const hit=cross(p,q);
     assert.ok(!hit||Math.hypot(...hit)>5000,`${id} z${level}: ${a}/${b} at ${hit}`);
    }
   }
  }
 }
});


test('the Iwanuma corridor displays a continuous separate Joban lane',()=>{
 const diagram=batch06RevisionRoutes(eastServiceRoutes(northernRoutes(routes)));
 const connector=diagram.find(([line,,,points])=>line===410&&points[0][0]>38.10&&points.at(-1)[0]>38.24);
 const trunk=diagram.find(([line,,,points])=>line===612&&points[0][0]<38.11&&points.at(-1)[0]>38.25);
 assert.ok(connector&&trunk);
 const slots=new Map(trunk[3].map(([lat,lng,slot])=>[lat+':'+lng,slot]));
 for(const [lat,lng,slot] of connector[3]){
  assert.ok(Math.abs(slot-slots.get(lat+':'+lng)-1.15)<1e-8);
 }
 for(const id of ['001207','001221','001228'])assert.deepEqual(batch06RevisionHubs[id].lanes,[[612],[410]]);
 assert.equal(batch06RevisionHubs['003324'].lanes.length,2);
 assert.equal(batch06RevisionHubs['003294'].lanes.length,3);
 assert.equal(batch06RevisionHubs['003090'].lanes.length,2);
});
