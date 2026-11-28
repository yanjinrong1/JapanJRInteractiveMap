import {lineColor} from './japan-colors.js';

const palette = ['#7762b0','#26a597','#b26961','#4086b3','#ad733c','#a55485','#55884f','#766942'];

export function diagramColor(line) {
 const highSpeed = {'東海道新幹線':'#246bb4','東北新幹線':'#15a38a','上越新幹線':'#6d79bd','北陸新幹線':'#385d92'};
 if (line.category === '1' && highSpeed[line.name]) return highSpeed[line.name];
 const known = lineColor(line);
 if (known !== '#7e8994') return known;
 const hash = [...line.operator+':'+line.name].reduce((value,char)=>(Math.imul(value,31)+char.codePointAt(0))>>>0,0);
 return palette[hash%palette.length];
}

export function indexJapanDiagram(corridors) {
 return corridors.map(([lines,points])=>{
  const extent = [Infinity,Infinity,-Infinity,-Infinity];
  for (const [lat,lng] of points) {
   extent[0]=Math.min(extent[0],lat);extent[1]=Math.min(extent[1],lng);
   extent[2]=Math.max(extent[2],lat);extent[3]=Math.max(extent[3],lng);
  }
  return {lines,points,extent};
 });
}

export function selectJapanDiagram(index, bounds) {
 const {getSouth,getWest,getNorth,getEast}=bounds;
 const south=getSouth.call(bounds), west=getWest.call(bounds), north=getNorth.call(bounds), east=getEast.call(bounds);
 const segments=[];
 const parents=[];
 const endpointByLine=new Map();
 const find=key=>{
  let root=key;
  while(parents[root]!==root)root=parents[root];
  while(key!==root){const sibling=parents[key];parents[key]=root;key=sibling;}
  return root;
 };
 for(const {lines,points,extent} of index){
  if(extent[2]<south||extent[3]<west||extent[0]>north||extent[1]>east)continue;
  const id=segments.length;
  segments.push({points,service:true,lanes:lines.map((line,i)=>({line,offset:i-(lines.length-1)/2}))});
  for(const [end,point] of [[0,points[0]],[1,points.at(-1)]]){
   const key=id*2+end;
   parents[key]=key;
   const coordinate=point.join(',');
   for(const line of lines){
    const lookup=line+':'+coordinate;
    if(endpointByLine.has(lookup))parents[find(key)]=find(endpointByLine.get(lookup));
    else endpointByLine.set(lookup,key);
   }
  }
 }
 const joins=new Map();
 for(const key of parents.keys()){
  const root=find(key);
  if(!joins.has(root))joins.set(root,[]);
  joins.get(root).push(key);
 }
 return {segments,joins:[...joins.values()],aliases:new Map()};
}

export function diagramStationShapes(byLine, weight, project) {
 const pitch=24;
 const tracks=new Map();
 for(const [line,paths] of byLine){
  const cells=new Map();
  tracks.set(line,cells);
  for(const path of paths){
   const points=path.map(project);
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,size=dx*dx+dy*dy;
    if(!size)continue;
    for(let x=Math.floor(Math.min(a.x,b.x)/pitch);x<=Math.floor(Math.max(a.x,b.x)/pitch);x++){
     for(let y=Math.floor(Math.min(a.y,b.y)/pitch);y<=Math.floor(Math.max(a.y,b.y)/pitch);y++){
      const key=x+':'+y;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push({a,dx,dy,size});
     }
    }
   }
  }
 }
 return (point, serving)=>{
  const target=project(point);
  const stops=[];
  const column=Math.floor(target.x/pitch),row=Math.floor(target.y/pitch);
  for(const line of serving){
   const cells=tracks.get(line);
   if(!cells)continue;
   let nearest, distance=19;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const {a,dx,dy,size} of cells.get((column+i)+':'+(row+j))||[]){
    const t=Math.max(0,Math.min(1,((target.x-a.x)*dx+(target.y-a.y)*dy)/size));
    const x=a.x+t*dx,y=a.y+t*dy;
    const d=Math.hypot(x-target.x,y-target.y);
    if(d<distance){distance=d;nearest={x,y,dx,dy,distance};}
   }
   if(nearest)stops.push(nearest);
  }
  let best;
  for(let i=0;i<stops.length;i++)for(let j=i+1;j<stops.length;j++){
   const a=stops[i],b=stops[j],distance=Math.hypot(a.x-b.x,a.y-b.y);
   const alignment=Math.abs(a.dx*b.dx+a.dy*b.dy)/(Math.hypot(a.dx,a.dy)*Math.hypot(b.dx,b.dy));
   if(alignment>.94&&distance>=weight&&distance<=42&&(!best||distance>best.distance))best={a,b,distance};
  }
  return best || (stops.length ? {point:stops.sort((a,b)=>a.distance-b.distance)[0]} : undefined);
 };
}

// Draw each route as continuous chains. Slot changes are interpolated along
// the chain, and share the same tangent through a bundled corridor.
export function layoutJapanDiagram(scene, gap, project, unproject) {
 const projected = scene.segments.map(({points})=>points.map(project));
 const outward = (id,end)=>{
  const path=projected[id], origin=end?path.at(-1):path[0];
  const points=end?path.toReversed():path;
  const other=points.find(point=>Math.hypot(point.x-origin.x,point.y-origin.y)>1e-5) || origin;
  const x=other.x-origin.x,y=other.y-origin.y,n=Math.hypot(x,y)||1;
  return {x:x/n,y:y/n};
 };
 const tangent=projected.map((_,id)=>[outward(id,0),outward(id,1)]);
 const alignment=(a,b)=>a.x*b.x+a.y*b.y;
 const links=projected.map(()=>[]);
 for(const joint of scene.joins)for(let i=0;i<joint.length;i++)for(let j=i+1;j<joint.length;j++){
  const a=joint[i]>>1,b=joint[j]>>1,ae=joint[i]%2,be=joint[j]%2;
  const score=-alignment(tangent[a][ae],tangent[b][be]);
  if(a===b||score<.57)continue;
  const common=scene.segments[a].lanes.filter(l=>scene.segments[b].lanes.some(p=>p.line===l.line)).length;
  if(!common)continue;
  const relation=ae===be?-1:1;
  const priority=common*2+score;
  links[a].push({id:b,relation,priority});
  links[b].push({id:a,relation,priority});
 }
 const direction=[];
 for(let i=0;i<projected.length;i++){
  if(direction[i])continue;
  const lane=projected[i],a=lane[0],b=lane.at(-1);
  direction[i]=Math.abs(b.y-a.y)>Math.abs(b.x-a.x)?Math.sign(b.y-a.y)||1:Math.sign(b.x-a.x)||1;
  const queue=[i];
  for(let j=0;j<queue.length;j++){
   const id=queue[j];
   for(const next of links[id].sort((a,b)=>b.priority-a.priority)){
    if(direction[next.id])continue;
    direction[next.id]=direction[id]*next.relation;
    queue.push(next.id);
   }
  }
 }

 const byRoute=new Map();
 scene.segments.forEach(({lanes},id)=>lanes.forEach(({line,offset})=>{
  if(!byRoute.has(line))byRoute.set(line,new Map());
  byRoute.get(line).set(id,offset);
 }));
 const endpointNodes=[];
 scene.joins.forEach((keys,node)=>keys.forEach(key=>{endpointNodes[key]=node;}));
 const first=scene.segments[0]?.points[0];
 const radius=first?Math.max(3*gap,Math.abs(project([first[0],first[1]+.00165]).x-project(first).x)):16;
 const result=new Map();
 for(const [line,members] of byRoute){
  const incident=new Map();
  for(const id of members.keys())for(const end of [0,1]){
   const node=endpointNodes[id*2+end];
   if(!incident.has(node))incident.set(node,[]);
   incident.get(node).push({id,end});
  }
  const continuations=new Map();
  for(const peers of incident.values()){
   // At a junction the straightest approach is the main continuation.
   const pairs=[];
   for(let i=0;i<peers.length;i++)for(let j=i+1;j<peers.length;j++){
    const a=peers[i],b=peers[j];
    const score=-alignment(tangent[a.id][a.end],tangent[b.id][b.end]);
    if(score>-.2) pairs.push({a,b,score});
   }
   for(const {a,b} of pairs.sort((x,y)=>y.score-x.score)){
    const left=a.id*2+a.end,right=b.id*2+b.end;
    if(continuations.has(left)||continuations.has(right))continue;
    continuations.set(left,b);
    continuations.set(right,a);
   }
  }

  const used=new Set(), chains=[];
  const starts=[...members.keys()].flatMap(id=>[0,1].map(end=>({id,end})));
  starts.sort((a,b)=>Number(continuations.has(a.id*2+a.end))-Number(continuations.has(b.id*2+b.end)));
  for(const start of starts){
   if(used.has(start.id))continue;
   const points=[],begin=endpointNodes[start.id*2+start.end];
   let node=begin, step=start;
   while(step&&!used.has(step.id)){
    const {id,end}=step;
    used.add(id);
    const path=end?projected[id].toReversed():projected[id];
    const slot=members.get(id)*gap*direction[id]*(end?-1:1);
    for(const [i,p] of path.entries()){
     const prev=points.at(-1);
     if(i===0&&prev&&Math.hypot(p.x-prev.x,p.y-prev.y)<1e-5){
      prev.slot=(prev.slot+slot)/2;
      continue;
     }
     points.push({...p,slot});
    }
    node=endpointNodes[id*2+(1-end)];
    step=continuations.get(id*2+(1-end));
   }
   const smooth=smoothDiagramChain(points,radius,node===begin);
   if(smooth.length>1)chains.push({points:smooth,begin,end:node});
  }
  const ends=new Map();
  for(const chain of chains)for(const [node,point] of [[chain.begin,chain.points[0]],[chain.end,chain.points.at(-1)]]){
   if(!ends.has(node))ends.set(node,[]);
   ends.get(node).push(point);
  }
  for(const chain of chains)for(const [node,end] of [[chain.begin,0],[chain.end,1]]){
   const peers=ends.get(node);
   if(peers.length<2)continue;
   const index=end?chain.points.length-1:0;
   chain.points[index]={
    x:peers.reduce((sum,p)=>sum+p.x,0)/peers.length,
    y:peers.reduce((sum,p)=>sum+p.y,0)/peers.length
   };
  }
  result.set(line,chains.map(chain=>chain.points.map(unproject)));
 }
 return result;
}

function smoothDiagramChain(points, radius, closed) {
 if(points.length<2)return points;
 const distances=[0];
 for(let i=1;i<points.length;i++)distances[i]=distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
 const total=distances.at(-1);
 if(!total)return points;
 const count=Math.max(1,Math.ceil(total/Math.max(2,radius/6)));
 const sample=[];
 let source=1;
 for(let i=0;i<=count;i++){
  const distance=total*i/count;
  while(distances[source]<distance&&source<distances.length-1)source++;
  const a=points[source-1],b=points[source];
  const t=(distance-distances[source-1])/(distances[source]-distances[source-1]||1);
  sample.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,slot:a.slot+(b.slot-a.slot)*t});
 }
 const span=Math.min(12,Math.max(1,Math.round(radius*count/total)));
 const at=index=>sample[closed?((index%count)+count)%count:Math.max(0,Math.min(count,index))];
 const smoothed=sample.map((_,i)=>{
  let sum=0,x=0,y=0,slot=0;
  for(let j=-span;j<=span;j++){
   const p=at(i+j),w=span+1-Math.abs(j);
   sum+=w;x+=p.x*w;y+=p.y*w;slot+=p.slot*w;
  }
  return {x:x/sum,y:y/sum,slot:slot/sum};
 });
 if(!closed){
  smoothed[0]={...smoothed[0],x:sample[0].x,y:sample[0].y};
  smoothed[count]={...smoothed[count],x:sample[count].x,y:sample[count].y};
 }
 const smoothAt=index=>smoothed[closed?((index%count)+count)%count:Math.max(0,Math.min(count,index))];
 return smoothed.map((p,i)=>{
  const step=closed&&count<=4?1:2;
  const a=smoothAt(i-step),b=smoothAt(i+step),dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x-dy/d*p.slot,y:p.y+dx/d*p.slot};
 });
}
