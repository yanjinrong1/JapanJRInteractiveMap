import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {applyBatch05V02Network,batch05V02Hubs,batch05V02Routes,SHIOMIBASHI} from './japan-batch05-v02.js';
import {batch05ApproachRoutes} from './japan-batch05-approaches.js';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {eastServiceRoutes} from './japan-east-corridor.js';
import {mapStroke} from './japan-map-scale.js';
import {northernRoutes} from './japan-northern.js';
import {reviewedCorridorHubs,reviewedStationAliases} from './japan-reviewed-corridors.js';
import {alignSharedCorridors,sharedCorridorRoutes} from './japan-shared-corridors.js';
import {sobuServiceRoutes} from './japan-sobu-corridor.js';
import {tokyoServiceRoutes} from './japan-tokyo-service.js';

const read=name=>JSON.parse(readFileSync(new URL(`../public-japan/japan/${name}.json`,import.meta.url)));
const rad=Math.PI/180;
const mercator=lat=>Math.asinh(Math.tan(lat*rad))/rad;
const raw=read('diagram').routes;
const services=sobuServiceRoutes(eastServiceRoutes(tokyoServiceRoutes(northernRoutes(raw))));
const original=batch05ApproachRoutes(sharedCorridorRoutes(services),read('batch05-approaches'));
const routes=batch05V02Routes(original);

test('Batch 05 v02 keeps station blocks local across the rail display range',()=>{
 const indexed=indexJapanDiagram(routes);
 for(const [id,hub] of Object.entries({...batch05V02Hubs,'007048':reviewedCorridorHubs['007048']})){
  const [lat,lng]=hub.point;
  const bounds={getSouth:()=>lat-.015,getNorth:()=>lat+.015,getWest:()=>lng-.019,getEast:()=>lng+.019,
   contains:point=>point===hub.point};
  const scene=selectJapanDiagram(indexed,bounds);
  for(const base of [2.5,5])for(const zoom of [11,12.6,14,15,16,16.8,17,18]){
   const scale=256*2**zoom/360,origin=mercator(lat);
   const project=([y,x])=>({x:(x-lng)*scale,y:(origin-mercator(y))*scale});
   const unproject=({x,y})=>[Math.atan(Math.sinh((origin-y/scale)*rad))/rad,lng+x/scale];
   const {gap,weight}=mapStroke(base,zoom);
   const paths=layoutJapanDiagram(scene,gap,project,unproject);
   const span=alignSharedCorridors(paths,gap,project,unproject,bounds)[id];
   assert.ok(span&&span.distance<8*weight,`${id}, zoom ${zoom}, stroke ${base}`);
  }
 }
});

test('Nankai services terminate at their respective platforms at Kishinosato-Tamade',()=>{
 const network=read('network');
 applyBatch05V02Network(network);
 assert.equal(network.lines[SHIOMIBASHI].name,'汐見橋線');
 const station=id=>network.stations.find(item=>item.id===id);
 assert.ok(station('007517').lines.includes(SHIOMIBASHI));
 assert.ok(station('007356').lines.includes(472));
 assert.ok(!station('007303').lines.includes(472));
 assert.deepEqual(station('007402').lines,[472]);
 assert.deepEqual(station('007452').lines,[472]);
 const branch=routes.filter(([line])=>line===SHIOMIBASHI);
 assert.equal(branch.length,1);
 assert.deepEqual(branch[0][3].at(-1).slice(0,2),batch05V02Hubs['007517'].point);
 const koya=routes.find(([line,,end])=>line===472&&end!==null);
 assert.deepEqual(koya[3][0].slice(0,2),batch05V02Hubs['007356'].point);
});

test('Asakura keeps JR and tram stops selectable independently',()=>{
 const network=read('network');
 const index=network.stations.findIndex(station=>station.id==='009168');
 const platforms=network.stations.map(()=>[]);
 platforms[index]=[{lines:new Set([186])},{lines:new Set([340]),point:[33.5507,133.48832]}];
 applyBatch05V02Network(network,platforms);
 const tram=network.stations.length-1;
 assert.deepEqual(network.stations[index].lines,[186]);
 assert.equal(network.stations[tram].id,'009168-tram');
 assert.deepEqual(network.stations[tram].lines,[340]);
 assert.equal(network.edges.filter(edge=>edge.line===340&&(edge.a===tram||edge.b===tram)).length,2);
});

test('Oji joins the two Kintetsu approaches on its northern slot',()=>{
 const network=read('network');
 applyBatch05V02Network(network);
 const hub=batch05V02Hubs['007616'];
 assert.equal(reviewedStationAliases.get('007615'),'007616');
 const station=network.stations.findIndex(item=>item.id==='007616');
 assert.deepEqual(network.stations[station].lines.toSorted((a,b)=>a-b),[85,91,241,285]);
 assert.ok(network.edges.some(edge=>edge.line===91&&(edge.a===station||edge.b===station)));
 assert.deepEqual(hub.terminalLanes,[[85,-1.06],[91,-1.06],[285,1.06]]);
 const ikoma=routes.find(([line,,end])=>line===85&&end===6373)[3];
 const tawaramoto=routes.find(([line,begin])=>line===91&&begin===6858)[3];
 assert.deepEqual(ikoma.at(-1).slice(0,2),hub.point);
 assert.deepEqual(tawaramoto[0].slice(0,2),hub.point);
 assert.ok(ikoma.length>100);
 assert.equal(routes.filter(([line,begin,end])=>line===241&&begin===22096&&end===22121).length,1);
});

test('Ogaki changes only the Yoro lead into the station',()=>{
 const yoro=routes.filter(([line])=>line===584);
 assert.equal(yoro.filter(([,begin,,points])=>begin===63902&&points[0][1]===136.61826).length,1);
 for(const route of yoro.filter(([,begin])=>begin!==63902))assert.ok(original.includes(route));
});

test('Kikuchi keeps the original curve through Ikeda in track order',()=>{
 const match=([line,,end])=>line===132&&end===12174;
 const source=original.find(match)[3];
 const revised=routes.find(match)[3];
 const afterIkeda=source.findIndex(([lat,lng])=>lat>32.826&&lng>130.703&&lng<130.704);
 assert.ok(afterIkeda>0);
 assert.deepEqual(revised.slice(0,afterIkeda+1),source.slice(0,afterIkeda+1));
 assert.deepEqual(revised.at(-1).slice(0,2),batch05V02Hubs['009740'].point);
});

test('Kami-Kumamoto keeps the streetcar east of both JR lines through Danzan-machi',()=>{
 const [lat,lng]=batch05V02Hubs['009740'].point;
 const bounds={getSouth:()=>32.802,getNorth:()=>32.831,getWest:()=>130.689,getEast:()=>130.718,
  contains:()=>true};
 const scene=selectJapanDiagram(indexJapanDiagram(routes),bounds);
 for(const base of [2.5,5])for(const zoom of [11,12.6,16.8,18]){
  const scale=256*2**zoom/360,origin=mercator(lat);
  const project=([y,x])=>({x:(x-lng)*scale,y:(origin-mercator(y))*scale});
  const unproject=({x,y})=>[Math.atan(Math.sinh((origin-y/scale)*rad))/rad,lng+x/scale];
  const {gap}=mapStroke(base,zoom);
  const paths=layoutJapanDiagram(scene,gap,project,unproject);
  for(let cut=32.804;cut<=32.817;cut+=.00025){
   const longitude=line=>{
    const intersections=[];
    for(const path of paths.get(line))for(let i=1;i<path.length;i++){
     const [a,x]=path[i-1],[b,y]=path[i];
     if(a!==b&&cut>=Math.min(a,b)&&cut<Math.max(a,b))intersections.push(x+(y-x)*(cut-a)/(b-a));
    }
    assert.equal(intersections.length,1,`line ${line}, latitude ${cut.toFixed(5)}, zoom ${zoom}`);
    return intersections[0];
   };
   assert.ok(longitude(108)<longitude(115)&&longitude(115)<longitude(129),
    `latitude ${cut.toFixed(5)}, zoom ${zoom}, stroke ${base}`);
  }
 }
});
