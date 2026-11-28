import {readFileSync, writeFileSync} from 'node:fs';
import {prepareJapanDisplay} from '../src/japan-display.js';

const data = new URL('../public-japan/japan/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, data)));
const network = read('network.json');
const geometry = read('geometry.json');
const display = prepareJapanDisplay(network, geometry);
const rawOwners = new Map();
const inferredBacking = new Map();
for (const edge of network.edges) for (const [id] of edge.path) {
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
const pointKey = p => p.map(x => Math.round(x * 4)).join(',');
const ordered = [...rawOwners].map(([id, lines]) => {
 const services = [...lines].filter(line => network.lines[line].service);
 return {id, lines: services.length ? services : [...lines], priority: services.length};
});
const represented = new Set(ordered.flatMap(item => item.lines));
const backingLines = new Set([...inferredBacking.values()].flatMap(ids=>[...ids]));
for (const line of network.lines) {
 if (represented.has(line.id) || backingLines.has(line.id)) continue;
 for (const [id, segment] of geometry.entries()) if (segment.line === line.id) ordered.push({id, lines:[line.id], priority:0});
}
ordered.sort((a, b) => b.priority - a.priority || a.id - b.id);

const index = new Map();
const references = [];
const cell = 100;
const tolerance = 78;
const endpointMatches = new Map();
const bridges = [];

// Every reference can accept multiple overlapping route intervals. Intervals are
// split once at the end so all routes in a corridor literally share its shape.
function insert(a, b, lines, source) {
 const delta = vector(a, b), size = length(a, b);
 const ref = {a, b, delta, size, source, intervals:[[0, 1, lines]]};
 references.push(ref);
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

function bridge(a, b, lines) {
 const distance = length(a, b);
 if (distance >= .25 && distance <= tolerance * 1.4) bridges.push([a,b,lines]);
}

for (const {id, lines} of ordered) {
 const points = geometry[id].points.map(project);
 let previous, first;
 for (let i = 1; i < points.length; i++) {
  const p = points[i-1], q = points[i];
  const count = Math.ceil(length(p, q) / 80);
  for (let j = 0; j < count; j++) {
   const a = lerp(p, q, j / count), b = lerp(p, q, (j+1) / count);
   for (const {lo, hi, option} of match(a, b, id)) {
    let start, end;
    if (option) {
     const {ref, start:from, change} = option;
     const x = clamp(from + change * lo), y = clamp(from + change * hi);
     ref.intervals.push([Math.min(x,y),Math.max(x,y),lines]);
     start = lerp(ref.a,ref.b,x); end = lerp(ref.a,ref.b,y);
    } else {
     start = lerp(a,b,lo); end = lerp(a,b,hi);
     if (length(start,end) >= .25) insert(start,end,lines,id);
    }
    if (previous) bridge(previous,start,lines);
    first ??= start;
    previous = end;
   }
  }
 }
 if (!first) continue;
 for (const [original, mapped] of [[points[0],first],[points.at(-1),previous]]) {
  for (const line of lines) {
   const key = line + ':' + pointKey(original);
   if (endpointMatches.has(key)) bridge(endpointMatches.get(key),mapped,[line]);
   else endpointMatches.set(key,mapped);
  }
 }
}

const graph = new Map();
function edge(a,b,lines,connector=false) {
 const ka = pointKey(a), kb = pointKey(b);
 if (ka === kb) return;
 const key = ka < kb ? ka + ';' + kb : kb + ';' + ka;
 let item = graph.get(key);
 if (!item) {
  item = {keys:[ka,kb], points:[ka,kb].map(key=>key.split(',').map(x=>Number(x)/4)), lines:new Set(),connectorLines:new Set()};
  graph.set(key,item);
 }
 for (const line of lines) {
  if (connector && !item.lines.has(line)) item.connectorLines.add(line);
  item.lines.add(line);
 }
}

for (const ref of references) {
 const size = ref.size;
 const quantize = t => clamp(Math.round(t * size * 4) / (size * 4));
 const spans = ref.intervals.map(([a,b,lines])=>[a===0?0:quantize(a),b===1?1:quantize(b),lines]);
 const keys = [...new Set(spans.flatMap(([a,b])=>[a,b]))].sort((a,b)=>a-b);
 for (let i=1;i<keys.length;i++) {
  const lo=keys[i-1],hi=keys[i],mid=(lo+hi)/2;
  const lines=new Set(spans.filter(([a,b])=>a<=mid&&mid<=b).flatMap(([, , routes])=>routes));
  for (const service of [...lines]) for (const physical of inferredBacking.get(service) || []) lines.delete(physical);
  if (lines.size) edge(lerp(ref.a,ref.b,lo),lerp(ref.a,ref.b,hi),lines);
 }
}
for (const [a,b,lines] of bridges) edge(a,b,lines,true);

const neighborsByRoute = new Map();
for (const edge of network.edges) {
 if (!neighborsByRoute.has(edge.line)) neighborsByRoute.set(edge.line,new Map());
 const neighbors=neighborsByRoute.get(edge.line);
 for(const [a,b] of [[edge.a,edge.b],[edge.b,edge.a]]){
  if(!neighbors.has(a))neighbors.set(a,new Set());
  neighbors.get(a).add(b);
 }
}
const terminalPoints = new Map([...neighborsByRoute].map(([line, neighbors])=>[
 line,[...neighbors].filter(([, links])=>links.size===1).map(([id])=>{
  const {lat,lng}=network.stations[id];
  return project([lat,lng]);
 })
]));

function cleanLocalGeometry() {
 const routes = new Map();
 for (const item of graph.values()) {
  item.length=length(...item.points);
  for (const line of item.lines) {
   if (!routes.has(line)) routes.set(line, []);
   routes.get(line).push(item);
  }
 }

 for (const [line,items] of routes) {
  const at=new Map();
  for(const item of items)for(const key of item.keys){
   if(!at.has(key))at.set(key,new Set());
   at.get(key).add(item);
  }
  const terminals=terminalPoints.get(line)||[];
  const pointFor = key => key.split(',').map(value=>Number(value)/4);
  const closeToTerminal = key => terminals.some(point=>length(point,pointFor(key))<=40);
  const other = (item,key) => item.keys[Number(item.keys[0]===key)];
  const remove = item => {
   item.lines.delete(line);
   for(const key of item.keys)at.get(key).delete(item);
  };
  // A short projected connector is redundant if its route already has
  // a nearby way around it. This removes little loops at overlap transitions.
  for(const item of items.filter(item=>item.connectorLines.has(line)).sort((a,b)=>b.length-a.length)){
   const [start,end]=item.keys;
   const visited=new Map([[start,0]]);
   const queue=[[start,0]];
   let linked=false;
   for(let i=0;i<queue.length&&!linked;i++){
    const [key,distance]=queue[i];
    for(const candidate of at.get(key)){
     if(candidate===item)continue;
     const next=other(candidate,key),total=distance+candidate.length;
     if(total>260||total>=(visited.get(next)??Infinity))continue;
     if(next===end){linked=true;break;}
     visited.set(next,total);queue.push([next,total]);
    }
   }
   if(linked)remove(item);
  }
  // Discard small isolated pieces when the same line has a substantial
  // component. These are usually gap fragments from switching reference ways.
  const seen=new Set(), components=[];
  for(const first of items){
   if(seen.has(first)||!first.lines.has(line))continue;
   const component=[first];
   seen.add(first);
   let meters=0;
   for(let i=0;i<component.length;i++){
    const item=component[i];
    meters+=item.length;
    for(const key of item.keys)for(const next of at.get(key)){
     if(!seen.has(next)){seen.add(next);component.push(next);}
    }
   }
   components.push({component,meters});
  }
  if(components.some(({meters})=>meters>1000)){
   for(const {component,meters} of components)if(meters<170&&!component.some(item=>item.keys.some(closeToTerminal)))for(const item of component)remove(item);
  }
  // Projection boundaries can leave a tiny unserved spur alongside the
  // through line. Drop it only if there is a junction at the other end.
  const leaves=[...at].filter(([,items])=>items.size===1).map(([key])=>key);
  for(const leaf of leaves){
   if(at.get(leaf).size!==1||closeToTerminal(leaf))continue;
   let key=leaf,previous,total=0;
   const spur=[];
   while(total<=125){
    const choices=at.get(key);
    if(choices.size>2){
     if(spur.length)for(const item of spur)remove(item);
     break;
    }
    const next=[...choices].find(item=>item!==previous);
    if(!next)break;
    total+=next.length;spur.push(next);key=other(next,key);previous=next;
   }
  }
 }
 for(const [key,item] of graph)if(!item.lines.size)graph.delete(key);
}
cleanLocalGeometry();

const adjacency = new Map();
for (const item of graph.values()) {
 item.routes = [...item.lines].sort((a,b)=>a-b);
 item.group = item.routes.join(',');
 for (const key of item.keys) {
  if (!adjacency.has(key)) adjacency.set(key,[]);
  adjacency.get(key).push(item);
 }
}
const merged = [];
const used = new Set();
for (const item of graph.values()) {
 if (used.has(item)) continue;
 used.add(item);
 const points = item.points.slice();
 const extend = (initial, head) => {
  let key = initial;
  for (;;) {
   const incident = adjacency.get(key);
   if (incident.length !== 2) break;
   const next = incident.find(candidate=>!used.has(candidate)&&candidate.group===item.group);
   if (!next) break;
   used.add(next);
   const end = Number(next.keys[0]===key);
   if (head) points.push(next.points[end]);
   else points.unshift(next.points[end]);
   key=next.keys[end];
  }
 };
 extend(item.keys[1],true);
 extend(item.keys[0],false);
 merged.push([item.routes,points.map(unproject)]);
}
const payload = {version:1, source:'N02-22 and documented passenger service overlays', corridors:merged};
writeFileSync(new URL('diagram.json',data),JSON.stringify(payload));
console.log(JSON.stringify({lines:new Set(merged.flatMap(([lines])=>lines)).size,corridors:merged.length,shared:merged.filter(([lines])=>lines.length>1).length}));
