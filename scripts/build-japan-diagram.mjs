import {joinShonanChains} from './shonan-display.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
execFileSync(process.execPath,[fileURLToPath(new URL('add-joban-through.mjs',import.meta.url))]);
execFileSync('python3',[fileURLToPath(new URL('add-shonan-shinjuku.py',import.meta.url))]);
execFileSync('python3',[fileURLToPath(new URL('split-keio-shinsen.py',import.meta.url))]);
execFileSync('python3',[fileURLToPath(new URL('add-sotetsu-through.py',import.meta.url))]);
execFileSync('python3',[fileURLToPath(new URL('add-tokyu-shinyokohama.py',import.meta.url))]);
execFileSync('python3',[fileURLToPath(new URL('extend-yokohama-service.py',import.meta.url))]);
import {parallelTokyoApproach} from './japan-tokyo-parallel.mjs';
import {correctTokyoCorridor} from './japan-tokyo-corridor.mjs';
import {readFileSync, writeFileSync} from 'node:fs';
import {prepareJapanDisplay} from '../src/japan-display.js';

const data = new URL('../public-japan/japan/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, data)));
const network = read('network.json');
const geometry = read('geometry.json');
const display = prepareJapanDisplay(network, geometry);
const rawOwners = new Map();
const inferredBacking = new Map();
for (const edge of network.edges.filter(edge=>edge.passenger!==false)) for (const [id] of edge.path) {
 const service = network.lines[edge.line].service;
 const geom = service ? display.aliases.get(id).id : id;
 if (!rawOwners.has(geom)) rawOwners.set(geom, new Set());
 rawOwners.get(geom).add(edge.line);
 if (service) {
  if (!inferredBacking.has(edge.line)) inferredBacking.set(edge.line, new Set());
  inferredBacking.get(edge.line).add(geometry[id].line);
 }
}
const longitudeScale = 87500, latitudeScale = 111320;
const project = ([lat, lng]) => [lng * longitudeScale, lat * latitudeScale];
const unproject = ([x, y]) => [Number((y / latitudeScale).toFixed(6)), Number((x / longitudeScale).toFixed(6))];
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const vector = (a, b) => [b[0] - a[0], b[1] - a[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const clamp = t => Math.max(0, Math.min(1, t));
const pointKey = p => p.join(',');
const retainedBySource=new Map();
const ordered = [...rawOwners].map(([id, lines]) => {
 const services = [...lines].filter(line => network.lines[line].service);
 const segment=geometry[id],backing=segment.line;
 const shonanOnly=services.length===1&&network.lines[services[0]].name==='湘南新宿ライン';
 const retain=backing===593||shonanOnly&&([400,409,453].includes(backing)
  ||backing===436&&segment.points.every(([lat])=>lat>35.9)
  ||backing===433&&segment.points.every(([lat])=>lat<35.36));
 const retained=lines.has(593)?[593]:retain?[backing]:[];
 if(retained.length)retainedBySource.set(id,retained);
 return {id, lines: retained.length?[...new Set([...services,...retained])]:services.length ? services : [...lines], priority: services.length};
});
const represented = new Set(ordered.flatMap(item => item.lines));
const backingLines = new Set([...inferredBacking.values()].flatMap(ids=>[...ids]));
for (const line of network.lines) {
 if (represented.has(line.id) || backingLines.has(line.id)) continue;
 for (const [id, segment] of geometry.entries()) if (segment.line === line.id) ordered.push({id, lines:[line.id], priority:0});
}
ordered.sort((a, b) => b.priority - a.priority || a.id - b.id);

const index = new Map();
const cell = 100;
const tolerance = 78;
const traces = new Map();

// Every reference can accept multiple overlapping routes. Membership provides
// lane order for the source-ordered traces along that corridor.
function insert(a, b, lines, source) {
 const delta = vector(a, b), size = length(a, b);
 const ref = {a, b, delta, size, source, intervals:[[0, 1, lines,retainedBySource.get(source)||[]]]};
 for (let x = Math.floor(Math.min(a[0], b[0]) / cell); x <= Math.floor(Math.max(a[0], b[0]) / cell); x++) {
  for (let y = Math.floor(Math.min(a[1], b[1]) / cell); y <= Math.floor(Math.max(a[1], b[1]) / cell); y++) {
   const key = x + ':' + y;
   if (!index.has(key)) index.set(key, []);
   index.get(key).push(ref);
  }
 }
 return ref;
}

function match(a, b, source) {
 const m = lerp(a, b, .5);
 const sourceDirection = vector(a, b);
 const size = length(a, b);
 const options = [];
 const cuts = new Set([0, 1]);
 const seen = new Set();
 const radius = tolerance + size / 2;
 for (let x = Math.floor((m[0] - radius) / cell); x <= Math.floor((m[0] + radius) / cell); x++) {
  for (let y = Math.floor((m[1] - radius) / cell); y <= Math.floor((m[1] + radius) / cell); y++) {
   for (const ref of index.get(x + ':' + y) || []) {
    if (source === ref.source || seen.has(ref)) continue;
    seen.add(ref);
    const along = dot(sourceDirection, ref.delta);
    if (Math.abs(along) < .96 * size * ref.size) continue;
    const start = dot(vector(ref.a, a), ref.delta) / (ref.size ** 2);
    const change = along / (ref.size ** 2);
    const entry = -start / change, exit = (1 - start) / change;
    const lo = clamp(Math.min(entry, exit)), hi = clamp(Math.max(entry, exit));
    if ((hi - lo) * size < 2) continue;
    const mid = (lo + hi) / 2;
    const distance = length(lerp(a, b, mid), lerp(ref.a, ref.b, clamp(start + change * mid)));
    if (distance > tolerance) continue;
    options.push({lo, hi, ref, start, change, distance});
    cuts.add(lo); cuts.add(hi);
   }
  }
 }
 const sorted = [...cuts].sort((x, y) => x - y);
 const parts = [];
 for (let i = 1; i < sorted.length; i++) {
  const lo = sorted[i - 1], hi = sorted[i], mid = (lo + hi) / 2;
  const best = options.filter(option => option.lo <= mid && mid <= option.hi)
   .sort((x, y) => x.distance - y.distance || x.ref.source - y.ref.source)[0];
  const previous = parts.at(-1);
  if (previous && previous.option === best) previous.hi = hi;
  else parts.push({lo, hi, option:best});
 }
 return parts;
}

// Record each reference sample in its original travel order. Conflation
// defines the view, while N02 defines which samples can make a continuous line.
for (const {id, lines} of ordered) {
 const path = geometry[id].points.map(project);
 const trace = [];
 for (let i = 1; i < path.length; i++) {
  const p = path[i-1], q = path[i];
  const count = Math.ceil(length(p, q) / 60);
  for (let j = 0; j < count; j++) {
   const a = lerp(p, q, j / count), b = lerp(p, q, (j+1) / count);
   const parts = match(a, b, id);
   const supported = parts.filter(part=>part.option).reduce((sum,part)=>sum+part.hi-part.lo,0);
   for (const {lo, hi, option} of parts) {
    const rawStart=lerp(a,b,lo),rawEnd=lerp(a,b,hi);
    if (length(rawStart,rawEnd)<.5) continue;
    if (option && supported >= .48) {
     const {ref, start, change} = option;
     const from = clamp(start + change * lo), to = clamp(start + change * hi);
     ref.intervals.push([Math.min(from,to),Math.max(from,to),lines,retainedBySource.get(id)||[]]);
     trace.push({ref,from,to,direction:vector(rawStart,rawEnd)});
    } else {
     const ref = insert(rawStart,rawEnd,lines,id);
     trace.push({ref,from:0,to:1,direction:ref.delta});
    }
   }
  }
 }
 if (trace.length)traces.set(id,{trace,lines});
}

function rankedLanes(ref,t) {
 const lines = new Set(ref.intervals.filter(([a,b])=>t>=a-1e-7&&t<=b+1e-7).flatMap(([, ,routes])=>routes));
 const retained=new Set(ref.intervals.filter(([a,b])=>t>=a-1e-7&&t<=b+1e-7).flatMap(([, , ,keep=[]])=>keep));
 for(const service of [...lines])for(const line of inferredBacking.get(service)||[])if(!retained.has(line))lines.delete(line);
 return [...lines];
}

function sampleTrace(trace,line) {
 const points=[];
 for(const {ref,from,to,direction} of trace){
  const [x,y]=ref.delta;
  const forward=Math.abs(y)>=Math.abs(x)?y>=0:x>=0;
  const along=(dot(direction,ref.delta)>=0)===forward;
  const lanes=rankedLanes(ref,(from+to)/2);
  if(!lanes.includes(line))lanes.push(line);
  lanes.sort((a,b)=>b-a);
  const slot=(lanes.indexOf(line)-(lanes.length-1)/2)*(along?1:-1);
  // Bound the transition to one vertex at each source position, even when two
  // close parallel reference ways touch at slightly different coordinates.
  const start = lerp(ref.a,ref.b,from), end = lerp(ref.a,ref.b,to);
  if(points.length){
   const previous=points.at(-1);
   previous.point=lerp(previous.point,start,.5);
   previous.slot=(previous.slot+slot)/2;
  }else points.push({point:start,slot});
  points.push({point:end,slot});
 }
 return points;
}

const byLine=new Map();
for(const [id,{lines,trace}] of traces){
 for(const line of lines){
  if(!byLine.has(line))byLine.set(line,new Map());
  byLine.get(line).set(id,sampleTrace(trace,line));
 }
}
const sourceEdges = Map.groupBy(network.edges, edge=>edge.line);
let joinedStationGroups=0;
const routes=[];
for(const [line,pieces] of byLine){
 const parents=new Map();
 const root=key=>{
  let current=key;
  while(parents.get(current)!==current)current=parents.get(current);
  while(key!==current){const next=parents.get(key);parents.set(key,current);key=next;}
  return current;
 };
 const join=(a,b)=>parents.set(root(b),root(a));
 const originals=new Map();
 for(const id of pieces.keys())for(const end of [0,1]){
  const key=id*2+end;
  parents.set(key,key);
  const raw=geometry[id].points;
  const point=pointKey(end?raw.at(-1):raw[0]);
  if(originals.has(point))join(originals.get(point),key);
  else originals.set(point,key);
 }

 const stops=new Map();
 for(const edge of sourceEdges.get(line)||[]){
  const ids=edge.path.map(([raw,forward])=>{
   const alias=network.lines[line].service?display.aliases.get(raw):null;
   const id=alias?.id??raw, start=Number(forward===Boolean(alias?.reversed));
   return pieces.has(id)?[id*2+start,id*2+1-start]:null;
  });
  for(let i=1;i<ids.length;i++)if(ids[i-1]&&ids[i])join(ids[i-1][1],ids[i][0]);
  for(const [station,key] of [[edge.a,ids[0]?.[0]],[edge.b,ids.at(-1)?.[1]]]){
   if(key===undefined)continue;
   if(!stops.has(station))stops.set(station,new Set());
   stops.get(station).add(key);
  }
 }
 const position = key=>{
  const points=pieces.get(key>>1);
  return (key%2?points.at(-1):points[0]).point;
 };
 // A through service's incoming and outgoing N02 legal lines can use
 // different platform coordinates at the same station, including Tokyo.
 for(const ends of stops.values()){
  const keys=[...ends];
  let changed=false;
  for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){
   if(root(keys[i])===root(keys[j])||length(position(keys[i]),position(keys[j]))>400)continue;
   join(keys[i],keys[j]);changed=true;
  }
  if(changed)joinedStationGroups++;
 }

 const around=new Map();
 for(const key of parents.keys()){
  const node=root(key);
  if(!around.has(node))around.set(node,[]);
  around.get(node).push(key);
 }
 const continuation=new Map();
 const anchor=new Map();
 for(const [node,keys] of around){
  const center=keys.map(position).reduce(([x,y],[a,b])=>[x+a/keys.length,y+b/keys.length],[0,0]);
  anchor.set(node,center);
  if(keys.length===2&&(keys[0]>>1)!==(keys[1]>>1)){
   continuation.set(keys[0],keys[1]);
   continuation.set(keys[1],keys[0]);
  }
 }

 const used=new Set();
 const starts=[...parents.keys()].sort((a,b)=>Number(continuation.has(a))-Number(continuation.has(b)));
 for(const start of starts){
  if(used.has(start>>1))continue;
  const points=[];
  let endNode=root(start);
  for(let key=start;key!==undefined&&!used.has(key>>1);){
   const id=key>>1,end=key%2;
   used.add(id);
   const trace=pieces.get(id);
   const path=end?trace.toReversed():trace;
   const other=id*2+1-end;
   endNode=root(other);
   for(const [i,{point,slot}] of path.entries()){
    const offset=end?-slot:slot;
    const center=i===0?anchor.get(root(key)):i===path.length-1?anchor.get(endNode):point;
    if(i===0&&points.length)points.at(-1).slot=(points.at(-1).slot+offset)/2;
    else points.push({point:center,slot:offset});
   }
   key=continuation.get(other);
  }
  if(points.length<2)continue;
  const begin=root(start);
  const encoded=points.map(({point,slot})=>[...unproject(point),slot]);
  routes.push([line,begin,endNode,encoded]);
 }
}

const payload={version:2,source:'N02-22 and documented passenger services',joinedStationGroups,routes:joinShonanChains(parallelTokyoApproach(correctTokyoCorridor(routes,network.lines)).routes,network.lines.find(line=>line.name==='湘南新宿ライン')?.id)};
writeFileSync(new URL('diagram.json',data),JSON.stringify(payload));
console.log(JSON.stringify({routes:byLine.size,shapes:routes.length,joinedStationGroups}));

await import('./add-joban-through.mjs');
