import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {batch00Hubs,batch00Routes,removeDuplicateSotetsuLink} from './japan-batch00-corridors.js';
import {batch05ApproachRoutes} from './japan-batch05-approaches.js';
import {batch05V02Routes} from './japan-batch05-v02.js';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {alignEastCorridor,eastServiceRoutes} from './japan-east-corridor.js';
import {mapStroke} from './japan-map-scale.js';
import {northernRoutes} from './japan-northern.js';
import {alignSharedCorridors,sharedCorridorRoutes} from './japan-shared-corridors.js';
import {sobuServiceRoutes} from './japan-sobu-corridor.js';
import {tokyoServiceRoutes} from './japan-tokyo-service.js';
import {alignYokohamaCorridors,southernHubs} from './japan-yokohama.js';

const read=name=>JSON.parse(readFileSync(new URL(`../public-japan/japan/${name}.json`,import.meta.url)));
const services=sobuServiceRoutes(eastServiceRoutes(tokyoServiceRoutes(northernRoutes(read('diagram').routes))));
const routes=batch00Routes(batch05V02Routes(batch05ApproachRoutes(sharedCorridorRoutes(services),read('batch05-approaches'))));
const indexed=indexJapanDiagram(routes);
const radians=Math.PI/180;
const mercator=lat=>Math.asinh(Math.tan(lat*radians))/radians;
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function render(point,zoom,width){
 const [lat,lng]=point,scale=256*2**zoom/360,origin=mercator(lat);
 const project=([y,x])=>({x:(x-lng)*scale,y:(origin-mercator(y))*scale});
 const unproject=({x,y})=>[Math.atan(Math.sinh((origin-y/scale)*radians))/radians,lng+x/scale];
 const bounds={getSouth:()=>lat-.016,getNorth:()=>lat+.016,getWest:()=>lng-.020,getEast:()=>lng+.020,
  contains:sample=>sample===point};
 const {gap}=mapStroke(width,zoom);
 const paths=layoutJapanDiagram(selectJapanDiagram(indexed,bounds),gap,project,unproject);
 return {paths,gap,project,unproject,bounds};
}

test('Batch 00 station blocks cover exactly the intended lane count across zooms',()=>{
 const slotCounts={'003634':1,'004029':0,'004581':1,'003136':2,'002965':2,'001705':0};
 for(const [id,hub] of Object.entries(batch00Hubs))for(const zoom of [11,12.6,16,16.8,18])for(const width of [2.5,5]){
  const {paths,gap,project,unproject,bounds}=render(hub.point,zoom,width);
  if(id==='003136'||id==='002965')alignEastCorridor(paths,gap,project,unproject,indexed);
  const span=alignSharedCorridors(paths,gap,project,unproject,bounds)[id];
  assert.ok(span,`${id} zoom ${zoom} stroke ${width}`);
  const ratio=span.distance/gap;
  // The Joban local line uses a geographically capped separation at overview zoom.
  const tolerance=slotCounts[id]===2&&zoom<16?.76:.32;
  assert.ok(Math.abs(ratio-slotCounts[id])<tolerance,`${id} lane width ${ratio} at zoom ${zoom}, stroke ${width}`);
  if(id==='003136'){
   const [axisX,axisY]=hub.axis;
   const branch=paths.get(214).find(path=>length(project(path.at(-1)),span.b)<gap*.1);
   assert.ok(branch,`Keisei ends on the eastern slot at zoom ${zoom}`);
   for(const point of branch.slice(-24)){
    const {x,y}=project(point);
    assert.ok(x*axisX+y*axisY>-.01,`Keisei extends past the shared platform at zoom ${zoom}`);
   }
  }
 }
});

test('Chuo pass-through anchors and Sotetsu terminus agree with the displayed network',()=>{
 const end=(predicate)=>routes.find(predicate)[3];
 const rapidEast=routes.find(([line,begin])=>line===598&&begin===49954);
 const rapidWest=routes.find(([line,begin])=>line===598&&begin===47840);
 assert.equal(rapidEast[2],rapidWest[1]);
 assert.deepEqual(rapidEast[3].at(-1),rapidWest[3][0]);
 assert.deepEqual(rapidWest[3].at(-1),end(([line,begin,last])=>line===429&&begin===null&&last===48181)[0]);
 const sotetsu=end(([line])=>line===593);
 const tokyu=end(([line])=>line===610);
 assert.deepEqual(sotetsu[0].slice(0,2),batch00Hubs['004581'].point);
 assert.deepEqual(tokyu.at(-1).slice(0,2),batch00Hubs['004581'].point);
 const network=read('network');
 removeDuplicateSotetsuLink(network);
 assert.ok(!network.stations.find(station=>station.id==='004501').lines.includes(593));
 assert.equal(network.edges.filter(edge=>edge.line===593).length,1);
 assert.equal(network.edges.filter(edge=>edge.line===610).length,3);
});

test('Ofuna monorail meets the Negishi lane at the shared platform',()=>{
 const {paths,gap,project,unproject}=render(southernHubs.大船.point,18,5);
 alignYokohamaCorridors(paths,gap,project,unproject,indexed);
 const monorail=project(paths.get(209)[0].at(-1));
 const negishi=paths.get(596).flatMap(path=>[path[0],path.at(-1)]).map(project);
 assert.ok(negishi.some(point=>length(point,monorail)<.001));
});
