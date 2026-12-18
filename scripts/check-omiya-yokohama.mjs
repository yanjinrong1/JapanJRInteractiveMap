import {readFileSync} from 'node:fs';
import {serviceGeometry} from '../src/japan-service-routes.js';
import {alignUenoCorridor} from '../src/japan-ueno.js';
import {alignNorthernCorridor} from '../src/japan-northern.js';
import {indexJapanDiagram,selectJapanDiagram,layoutJapanDiagram} from '../src/japan-diagram.js';
import {mapStroke} from '../src/japan-map-scale.js';
import {alignTokyoPlatform} from '../src/japan-tokyo-platform.js';
import {laneSnap,jrWindow} from '../src/jr-simulation.js';
import {buildServiceIndex} from '../src/train-cache.js';
import {loop,compile,distance} from '../src/train-motion.js';
import coverage from '../src/jr-index.json' with {type:'json'};

import {alignSobuCorridor} from '../src/japan-sobu-corridor.js';
import {alignEastCorridor} from '../src/japan-east-corridor.js';
import {alignTokyoThroughHub,tokyoThroughHubs} from '../src/japan-tokyo-service.js';
import {alignYokohamaCorridors} from '../src/japan-yokohama.js';
import {alignSouthernCorridors} from '../src/japan-southern.js';
import {alignWesternCorridor} from '../src/japan-western.js';
import {extendJobanThrough} from '../src/japan-joban.js';
import {alignShinagawa} from '../src/japan-shinagawa.js';
import {alignShiodome} from '../src/japan-shiodome.js';
const dir=new URL('../public-japan/japan/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)));
const {routes}=read('diagram');
const diagram=indexJapanDiagram(serviceGeometry(routes,read('batch05-approaches')));
const {jr}=buildServiceIndex(routes,diagram);
const sheet=(group,day='weekday')=>read('simulation/jr-'+group+'-'+day);
const bounds={getSouth:()=>35.39,getNorth:()=>35.98,getWest:()=>139.53,getEast:()=>139.85};
const scene=selectJapanDiagram(diagram,bounds);
const inside=([y,x])=>y>=35.45&&y<=35.92&&x>=139.58&&x<=139.8;
// Replay each distinct directed geometry and every scheduled stop transition once.
const unique=new Map(),sections=[],pairs=new Set();
for(const group of Object.keys(coverage))for(const day of ['weekday','holiday']){
  const {routes,trains}=sheet(group,day);
  const ids=routes.map(row=>{
    const key=JSON.stringify(row[2]);
    if(unique.has(key))return unique.get(key);
    if(!row[2].some(([id,k,i,j])=>jr.get(id)[k].slice(Math.floor(Math.min(i,j)),Math.ceil(Math.max(i,j))+1).some(inside)))return -1;
    const id=sections.push(row)-1;
    unique.set(key,id);
    return id;
  });
  for(const [,,,,data] of trains)for(let j=3;j<data.length;j+=3){
    const a=ids[data[j-3]],b=ids[data[j]];
    if(a>=0&&b>=0)pairs.add(a+','+b);
  }
}
const stations=read('network').stations.filter(s=>s.lines.includes(595));
const base=loop(jr.get(595)[0],stations);
const ring=new Map();
for(const table of read('../../data/gtfs/sources/jreast-630-2026-12')){
  for(const train of compile(table,base))for(const leg of train.legs)ring.set(leg.from+'-'+leg.to,leg);
}
console.log({sections:sections.length,ring:ring.size,pairs:pairs.size});
const levels=process.argv.slice(2).map(Number);
for(const zoom of levels.length?levels:[9.5,10,10.8,11,12,12.9,13,14,14.5,15,16,17,18]){
 const scale=256*2**zoom/360,gap=mapStroke(5,zoom).gap*Math.min(1,(zoom-8)/3);
 const project=([y,x])=>({x:x*scale,y:-y*scale/.812});
 const unpack=p=>[-p.y*.812/scale,p.x/scale];
 const paths=layoutJapanDiagram(scene,gap,project,unpack);
 const params=[paths,gap,project,unpack];
 const nippori=alignUenoCorridor(...params),shinagawa=alignShinagawa(...params);
 alignShiodome(...params);
 const tokyo=alignTokyoPlatform(...params);
 extendJobanThrough(...params,{tokyo,shinagawa,ueno:nippori?.ueno,nippori});
 alignWesternCorridor(...params,diagram);
 alignSouthernCorridors(...params,diagram);
 alignYokohamaCorridors(...params,diagram);
 alignNorthernCorridor(...params,diagram,nippori);
 for(const hub of Object.values(tokyoThroughHubs)) alignTokyoThroughHub(...params,diagram,hub);
 alignEastCorridor(...params,diagram);
 alignSobuCorridor(...params,diagram);
 const snap=laneSnap(line=>paths.get(line),()=>zoom);
 // Give each geometry a synthetic clock so all sections can be sampled together.
 const data={routes:sections,trains:sections.map((r,i)=>['t','普通',[],0,[i,300,300],{}])};
 const win=jrWindow(data,'023','weekday',jr,()=>'',snap);
 const trains=[...win.at(1,15)];
 const lines=new Set();
 let samples=0,jumps=0,flat=0,seams=0;
 function check(a,b,label){
   const d=distance(a,b);
   if(!Number.isFinite(d)||d>65){
     if(++jumps<=5)console.log('Jump',label,d,a,b);
   }
 }
 function scan(path,section,lineAt){
   let prev;
   const count=Math.ceil(section.meters/20);
   for(let i=0;i<=count;i++){
     const state={section,from:section.from,to:section.to,f:i/count};
     if(section.point&&!inside(section.point(state.f,0))){prev=null;continue;}
     const line=lineAt(state),q=path.point(state);
     lines.add(line);
     samples++;
     if(prev)check(prev,q,section.from+'–'+section.to);
     if(distance(path.point(state,24),path.point(state,-24))<.01)flat++;
     prev=q;
   }
 }
 for(const {legs,path} of trains)scan(path.display(),legs[0].section,path.lineAt);
 const jy=loop(paths.get(595)[0],stations);
 for(const {from,to} of ring.values())scan(jy,{from,to,meters:jy.meters(from,to)},()=>595);
 for(const pair of pairs){
   const [a,b]=pair.split(',').map(i=>trains[i]);
   const section=a.legs[0].section,nextSection=b.legs[0].section;
   if(!inside(section.point(1,0)))continue;
   seams++;
   const arrival=a.path.display().point({section,f:1,nextSection});
   const approach=a.path.display().point({section,f:Math.max(0,1-20/section.meters),nextSection});
   check(approach,arrival,section.to);
   const departure=b.path.display().point({section:nextSection,f:0});
   check(arrival,departure,section.to);
 }
 console.log({zoom,lines:lines.size,samples,seams,jumps,flat});
 if(jumps||flat)process.exitCode=1;
}
