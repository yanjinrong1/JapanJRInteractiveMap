import {routeIdentity} from './japan-route-identity.js';
import {lineColor} from './japan-colors.js';
import {hirodenScale,isHirodenService} from './japan-batch08-round2.js';

const palette = ['#7762b0','#26a597','#b26961','#4086b3','#ad733c','#a55485','#55884f','#766942'];

export function diagramColor(line) {
 const identity=routeIdentity(line);
 if(identity.color) return identity.color;
 const highSpeed = {'東海道新幹線':'#246bb4','東北新幹線':'#15a38a','上越新幹線':'#6d79bd','北陸新幹線':'#385d92'};
 if (line.category === '1' && highSpeed[line.name]) return highSpeed[line.name];
 const known = lineColor(line);
 if (known !== '#7e8994') return known;
 const hash = [...line.operator+':'+line.name].reduce((value,char)=>(Math.imul(value,31)+char.codePointAt(0))>>>0,0);
 return palette[hash%palette.length];
}

export function indexJapanDiagram(routes) {
 return routes.map(([line,begin,end,points])=>{
  const extent=[Infinity,Infinity,-Infinity,-Infinity];
  for(const [lat,lng] of points){
   extent[0]=Math.min(extent[0],lat);extent[1]=Math.min(extent[1],lng);
   extent[2]=Math.max(extent[2],lat);extent[3]=Math.max(extent[3],lng);
  }
  return {line,begin,end,points,extent};
 });
}

export function selectJapanDiagram(index,bounds) {
 const south=bounds.getSouth(),west=bounds.getWest(),north=bounds.getNorth(),east=bounds.getEast();
 const overlaps=([a,b,c,d])=>c>=south&&d>=west&&a<=north&&b<=east;
 const selected=[];
 for(const route of index){
  if(!overlaps(route.extent))continue;
  if(route.points.length<500 || (route.extent[2]-route.extent[0]<.9&&route.extent[3]-route.extent[1]<.9)){
   selected.push(route);continue;
  }
  // Regional edits need their complete entry and exit anchors. Keep the Kanto
  // context for long Shinkansen routes instead of clipping an anchor away at
  // high zoom, while retaining normal viewport clipping elsewhere in Japan.
  const kanto=[35.345,139.51,35.95,139.86];
  const context=[354,435].includes(route.line)&&overlaps(kanto);
  const routeSouth=context?Math.min(south,kanto[0]):south,routeWest=context?Math.min(west,kanto[1]):west;
  const routeNorth=context?Math.max(north,kanto[2]):north,routeEast=context?Math.max(east,kanto[3]):east;
  const routeOverlaps=([a,b,c,d])=>c>=routeSouth&&d>=routeWest&&a<=routeNorth&&b<=routeEast;
  // Split work at viewport boundaries only, never within the visible area.
  let start=-1;
  const points=route.points;
  for(let i=1;i<=points.length;i++){
   const a=points[i-1],b=points[i];
   const visible=b&&routeOverlaps([Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]);
   if(visible&&start<0)start=i-1;
   if(visible||start<0)continue;
   const from=Math.max(0,start-6),to=Math.min(points.length,i+6);
   selected.push({...route,begin:from===0?route.begin:null,end:to===points.length?route.end:null,source:route.points,points:points.slice(from,to)});
   start=-1;
  }
 }
 return selected;
}

export function diagramStationShapes(byLine, weight, project) {
 const scale=Math.max(1,weight/5);
 const pitch=24*scale;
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
 const trackDirections=(target, serving)=>{
  const stops=[];
  const column=Math.floor(target.x/pitch),row=Math.floor(target.y/pitch);
  for(const line of serving){
   const cells=tracks.get(line);
   if(!cells)continue;
   let nearest, distance=19*scale;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const {a,dx,dy,size} of cells.get((column+i)+':'+(row+j))||[]){
    const t=Math.max(0,Math.min(1,((target.x-a.x)*dx+(target.y-a.y)*dy)/size));
    const x=a.x+t*dx,y=a.y+t*dy;
    const d=Math.hypot(x-target.x,y-target.y);
    if(d<distance){distance=d;nearest={x,y,dx,dy,distance,line};}
   }
   if(nearest)stops.push(nearest);
  }
  return stops;
 };
 const stationShape=(point, serving)=>{
  const stops=trackDirections(project(point),serving);
  let best;
  for(let i=0;i<stops.length;i++)for(let j=i+1;j<stops.length;j++){
   const a=stops[i],b=stops[j],distance=Math.hypot(a.x-b.x,a.y-b.y);
   const alignment=Math.abs(a.dx*b.dx+a.dy*b.dy)/(Math.hypot(a.dx,a.dy)*Math.hypot(b.dx,b.dy));
   if(alignment>.94&&distance>=weight&&distance<=42*scale&&(!best||distance>best.distance))best={a,b,distance};
  }
  return best || (stops.length ? {point:stops.sort((a,b)=>a.distance-b.distance)[0]} : undefined);
 };
 stationShape.trackDirections=trackDirections;
 stationShape.tram=(point,serving,railWidth)=>{
  const anchor=project(point);
  const stops=trackDirections(anchor,serving);
  if(!stops.length)return undefined;
  const primary=stops.reduce((best,stop)=>stop.distance<best.distance?stop:best);
  if(stops.length===1)return {point:primary};
  const size=Math.hypot(primary.dx,primary.dy);
  const normal={x:-primary.dy/size,y:primary.dx/size};
  const aligned=stops.filter(({dx,dy})=>Math.abs(normal.x*dx+normal.y*dy)<=.574*Math.hypot(dx,dy));
  const offsets=aligned.map(({x,y})=>(x-primary.x)*normal.x+(y-primary.y)*normal.y).sort((a,b)=>a-b);
  const laneCount=offsets.filter((offset,i)=>i===0||offset-offsets[i-1]>.55*railWidth).length;
  if(laneCount<2)return {point:primary};
  const end=offset=>({x:primary.x+offset*normal.x,y:primary.y+offset*normal.y});
  return {a:end(offsets[0]),b:end(offsets.at(-1)),platformNormal:normal,laneCount};
 };
 return stationShape;
}

export function spaceHirodenMiyajima(byLine, weight, project, unproject) {
 const trams=byLine.get(631),main=byLine.get(256);
 if(!trams||!main)return;
 const sanyo=diagramStationShapes(new Map([[256,main]]),weight,project);
 const clearance=(1+hirodenScale)*weight/2+Math.max(1,weight*.075);
 const smoothing=weight*.17;
 byLine.set(631,trams.map(path=>path.map(point=>{
  const east=point[1],reach=Math.min(1,(132.427-east)/.0012);
  if(reach<=0)return point;
  const tram=project(point);
  const [near]=sanyo.trackDirections(tram,[256]);
  if(!near||near.distance>2.2*clearance)return point;
  // The Miyajima tracks stay on the seaward side of the westbound San'yō track.
  const norm=Math.hypot(near.dx,near.dy),x=near.dy/norm,y=-near.dx/norm;
  const separation=(tram.x-near.x)*x+(tram.y-near.y)*y;
  const shortfall=clearance-separation;
  const shift=.5*(shortfall+Math.hypot(shortfall,smoothing))*reach*reach*(3-2*reach);
  return unproject({x:tram.x+x*shift,y:tram.y+y*shift});
 })));
}

// Preserve the source route's topology. Geographic matching supplies center
// points and lane slots, and cannot split the route being drawn.
// Retain branch identity through clipping, smoothing and in-place station edits.
const sourcePaths=new WeakMap();
export const sourceOfLane=path=>sourcePaths.get(path);

export function layoutJapanDiagram(routes,gap,project,unproject) {
 const paths=new Map(),junctions=new Map();
 const first=routes[0]?.points[0];
 const radius=first?Math.max(3*gap,Math.abs(project([first[0],first[1]+.0014]).x-project(first).x)):16;
 for(const {line,begin,end,points,source=points} of routes){
  if(!paths.has(line))paths.set(line,[]);
  if(!gap){
   const path=points.map(([lat,lng])=>[lat,lng]);
   sourcePaths.set(path,source);
   paths.get(line).push(path);
   continue;
  }
  const cityTram=isHirodenService(line);
  const laneGap=cityTram?gap*hirodenScale:gap;
  const projected=points.map(([lat,lng,slot])=>({...project([lat,lng]),slot:slot*laneGap}));
  const curveRadius=cityTram?Math.max(laneGap*1.45,radius*.21):radius;
  const linePath=smoothDiagramChain(projected,curveRadius,begin!==null&&begin===end);
  sourcePaths.set(linePath,source);
  paths.get(line).push(linePath);
  for(const [node,side] of [[begin,0],[end,1]]){
   if(node===null)continue;
   const key=line+':'+node;
   if(!junctions.has(key))junctions.set(key,[]);
   junctions.get(key).push({path:linePath,side});
  }
 }
 if(!gap)return paths;
 for(const approaches of junctions.values()){
  if(approaches.length<2)continue;
  const ends=approaches.map(({path,side})=>side?path.at(-1):path[0]);
  const center={x:0,y:0};
  for(const point of ends){center.x+=point.x/ends.length;center.y+=point.y/ends.length;}
  for(const [{path,side},origin] of approaches.map((approach,i)=>[approach,ends[i]])){
   let distance=0;
   for(let i=0;i<path.length;i++){
    const index=side?path.length-1-i:i,point=path[index];
    if(i){const previous=side?path[index+1]:path[index-1];distance+=Math.hypot(point.x-previous.x,point.y-previous.y);}
    const influence=Math.max(0,1-distance/(radius*.6));
    if(!influence)break;
    path[index]={x:point.x+(center.x-origin.x)*influence,y:point.y+(center.y-origin.y)*influence};
   }
  }
 }
 return new Map([...paths].map(([line,chains])=>[line,chains.map(path=>{
  const result=path.map(unproject);
  sourcePaths.set(result,sourcePaths.get(path));
  return result;
 })]));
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
