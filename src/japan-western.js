import {southernHubs} from './japan-yokohama.js';
// One geographic centreline and fixed service lanes, independent of the viewport.
export const westernStations={
 代々木:{point:[35.68378,139.701525],lines:[595,599],slots:[-1.4,-.4]},
 大崎:{point:[35.61975,139.727895],lines:[600,609,607,384,595],slots:[-1,-1,0,1,2]},
 目黒:{point:[35.632485,139.71566],lines:[367,373,379],slots:[-3,-3,-3]},
 新宿:{point:[35.689985,139.69921],lines:[48,204,595,599,598,600,607],slots:[-4,-3,-2,-1,0,1,2],fixedPlatform:true},
 渋谷:{point:[35.658534,139.699749],lines:[595,600,607],slots:[-1,0,1]},
 池袋:{point:[35.72766,139.71083],lines:[463,595,600,607,295],slots:[-2,-1,0,1,2],fixedPlatform:true}
};
const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const band=(a,b,c,d,x)=>step(a,b,x)*(1-step(c,d,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const nearest=(points,target)=>points.reduce((best,p,i)=>distance(p,target)<distance(points[best],target)?i:best,0);
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const geographic=p=>({x:p[1]*87500,y:-p[0]*111320});
const osaki=[35.61975,139.727895],tabata=[35.7365,139.746];
const cache=new WeakMap();
function reference(routes){
 if(cache.has(routes))return cache.get(routes);
 const source=routes.filter(r=>(r.line??r[0])===595).map(r=>(r.points??r[3]).map(p=>p.slice(0,2))).sort((a,b)=>b.length-a.length)[0];
 if(!source)return null;
 const ring=source.slice(0,-1),points=ring.map(geographic),start=nearest(points,geographic(osaki)),end=nearest(points,geographic(tabata));
 const ike=nearest(points,geographic(westernStations.池袋.point));
 const forward=(ike-start+ring.length)%ring.length<(end-start+ring.length)%ring.length;
 const trace=[];
 for(let i=start;;i=(i+(forward?1:ring.length-1))%ring.length){trace.push(points[i]);if(i===end)break;}
 // Erase platform backtracking before resampling the schematic spine.
 const raw=[];
 for(const point of trace){
  const last=raw.at(-1);
  if(last&&point.x<139.714*87500&&point.y>last.y)continue;
  if(last&&point.x>139.714*87500&&point.y<-35.731*111320&&point.x<last.x)continue;
  raw.push(point);
 }
 const cumulative=[0];for(let i=1;i<raw.length;i++)cumulative[i]=cumulative[i-1]+distance(raw[i-1],raw[i]);
 const total=cumulative.at(-1),sample=[];let index=0;
 for(let d=0;d<=total;d+=20){
  while(index+1<cumulative.length&&cumulative[index+1]<d)index++;
  sample.push(lerp(raw[index],raw[Math.min(index+1,raw.length-1)],(d-cumulative[index])/(cumulative[index+1]-cumulative[index]||1)));
 }
 sample.push(raw.at(-1));
 const smooth=sample.map((p,i)=>{
  let x=0,y=0,sum=0;
  for(let j=Math.max(0,i-10);j<=Math.min(sample.length-1,i+10);j++){
   const w=Math.exp(-.5*((i-j)/4)**2);x+=sample[j].x*w;y+=sample[j].y*w;sum+=w;
  }
  return [-(y/sum)/111320,(x/sum)/87500];
 });
 cache.set(routes,smooth);return smooth;
}
export function westernLane(line,lat){
 const wide=band(35.682,35.6855,35.695,35.702,lat),south=1-step(35.641,35.6455,lat);
 if(line===595)return -1-wide+2*south;
 if(line===600)return wide-south;
 if(line===607)return 1+wide-south;
 return line===599?-1:0;
}
function transition(a,b,from,to){
 const length=distance(a,b),u=Math.hypot(from.x,from.y)||1,v=Math.hypot(to.x,to.y)||1;
 const c={x:a.x+from.x/u*length/3,y:a.y+from.y/u*length/3};
 const d={x:b.x-to.x/v*length/3,y:b.y-to.y/v*length/3};
 const count=Math.max(8,Math.ceil(length/3));
 return Array.from({length:count+1},(_,i)=>{
  const t=i/count,s=1-t;
  return {x:s*s*s*a.x+3*s*s*t*c.x+3*s*t*t*d.x+t*t*t*b.x,y:s*s*s*a.y+3*s*s*t*c.y+3*s*t*t*d.y+t*t*t*b.y};
 });
}
const vector=(a,b)=>({x:b.x-a.x,y:b.y-a.y});

const shinsenShinjuku=[35.68843,139.69862];
function alignShinjukuKeio(byLine,mainPlatform,throughPlatform,project,unproject){
 const eastNortheast={x:1,y:-.38};
 const north={x:0,y:-1};
 // Orient each section from the retained route towards its Shinjuku terminal.
 function approach(id,stop,join,controls,inward){
  const station=project(stop),entry=project(join);
  const reach=distance(station,project([stop[0],stop[1]+.0015]));
  for(const path of byLine.get(id)||[]){
   let points=path.map(project);
   if(points.length<3)continue;
   const reversed=distance(points[0],station)<distance(points.at(-1),station);
   if(reversed)points=points.toReversed();
   if(distance(points.at(-1),station)>reach)continue;
   const index=nearest(points,entry);
   if(index<1||index>=points.length-1||distance(points[index],entry)>reach*.55)continue;
   const pins=[points[index],...controls];
   const tangents=pins.map((p,i)=>i===0?vector(points[index-1],p):
    i===pins.length-1?inward:vector(pins[i-1],pins[i+1]));
   const drawn=pins.slice(1).flatMap((p,i)=>transition(pins[i],p,tangents[i],tangents[i+1]).slice(1));
   const next=[...points.slice(0,index+1),...drawn];
   if(reversed)next.reverse();
   path.splice(0,path.length,...next.map(unproject));
  }
 }
 // Follow the southern approach, then turn into the west side of the
 // surface station. The last tangent is parallel to the station tracks.
 approach(48,westernStations.新宿.point,[35.68391,139.69191],[
  ...[[35.68555,139.69357],[35.68665,139.69563],[35.68755,139.69739]].map(project),
  {x:mainPlatform.x,y:project([35.68863,139.69921]).y},mainPlatform
 ],north);
 approach(608,shinsenShinjuku,[35.68502,139.6921],[
  ...[[35.68608,139.69356],[35.68725,139.69562]].map(project),throughPlatform
 ],eastNortheast);
 // Both sides of the operator change share the same point and tangent.
 approach(380,shinsenShinjuku,[35.6893,139.70163],[throughPlatform],{x:-eastNortheast.x,y:-eastNortheast.y});
}

export function alignWesternCorridor(byLine,gap,project,unproject,routes){
 const raw=reference(routes);if(!gap||!raw||!byLine.has(595))return {};
 const spine=raw.map(project),ike=nearest(spine,project(westernStations.池袋.point));
 const at=(index,slot)=>{
  const p=spine[index],a=spine[Math.max(0,index-2)],b=spine[Math.min(spine.length-1,index+2)];
  const dx=b.x-a.x,dy=b.y-a.y,size=Math.hypot(dx,dy)||1;
  return {x:p.x-dy/size*slot*gap,y:p.y+dx/size*slot*gap};
 };
 const slotAt=(line,index)=>{
  const blend=step(ike,ike+25,index),base=westernLane(line,raw[index][0]);
  return base+(line===595?.5:line===607?-.5:0)*blend;
 };
 const curve=(line,first,last)=>Array.from({length:last-first+1},(_,j)=>at(first+j,slotAt(line,first+j)));
 const geographicalReach=Math.abs(project([35.69,139.705]).x-project([35.69,139.70]).x);
 function splice(line,first,last){
  for(const path of byLine.get(line)||[]){
   // Move the ring seam to the eastern side before changing the western arc.
   if(line===595&&distance(project(path[0]),project(path.at(-1)))<gap*2){
    const ring=path.slice(0,-1),seam=ring.reduce((best,p,i)=>p[1]>ring[best][1]?i:best,0);
    const rotated=[...ring.slice(seam),...ring.slice(0,seam)];path.splice(0,path.length,...rotated,rotated[0]);
   }
   let ps=path.map(project),a=nearest(ps,spine[first]),b=nearest(ps,spine[last]);
   const reach=Math.max(gap*9,geographicalReach*2.5);
   if(a===b||distance(ps[a],spine[first])>reach||distance(ps[b],spine[last])>reach)continue;
   const reverse=a>b;if(reverse){ps.reverse();a=ps.length-1-a;b=ps.length-1-b;}
   let lo=a,hi=b,length=0;
   const lead=Math.max(gap*5,geographicalReach*.7);
   while(lo>0&&length<lead){length+=distance(ps[lo],ps[lo-1]);lo--;}
   length=0;while(hi<ps.length-1&&length<lead){length+=distance(ps[hi],ps[hi+1]);hi++;}
   const central=curve(line,first,last);
   const head=lo===a?[]:transition(ps[lo],central[0],vector(ps[Math.max(0,lo-1)],ps[lo]),vector(central[0],central[1]));
   const tail=hi===b?[]:transition(central.at(-1),ps[hi],vector(central.at(-2),central.at(-1)),vector(ps[hi],ps[Math.min(ps.length-1,hi+1)]));
   const next=[...ps.slice(0,lo),...head,...central,...tail,...ps.slice(hi+1)];
   if(reverse)next.reverse();path.splice(0,path.length,...next.map(unproject));
  }
 }
 splice(595,0,spine.length-1);splice(607,0,spine.length-1);splice(600,0,ike);
 const shinjuku=nearest(spine,project(westernStations.新宿.point)),yoyogi=nearest(spine,project([35.68378,139.701525]));
 splice(598,yoyogi,shinjuku);splice(599,yoyogi,shinjuku);
 const spans={};
 for(const [name,station]of Object.entries(westernStations)){
  const index=nearest(spine,project(station.point)),a=at(index,station.slots[0]),b=at(index,station.slots.at(-1));
  if(!station.lines.some(id=>byLine.has(id)))continue;
  spans[name]=distance(a,b)>0?{a,b,distance:distance(a,b)}:{a:at(index,station.slots[0]-.5),b:at(index,station.slots[0]+.5),distance:gap};
  if(station.fixedPlatform){
   spans[name].laneCount=new Set(station.slots).size;
   spans[name].platformNormal=vector(a,b);
  }
  for(let j=0;j<station.lines.length;j++){
   const line=station.lines[j];if(['代々木','目黒','大崎'].includes(name))continue;if([48,595,598,599,600,607,384].includes(line))continue;
   const target=at(index,station.slots[j]);
   for(const path of byLine.get(line)||[]){
    let ps=path.map(project);if(ps.length<2)continue;
    const reversed=distance(ps[0],project(station.point))<distance(ps.at(-1),project(station.point));
    if(reversed)ps.reverse();
    if(distance(ps.at(-1),project(station.point))>Math.max(gap*10,geographicalReach*1.5))continue;
    let hook=ps.length-1,length=0;
    while(hook>0&&length<Math.max(gap*7,geographicalReach)){length+=distance(ps[hook],ps[hook-1]);hook--;}
    const axis=vector(spine[Math.max(0,index-2)],spine[Math.min(spine.length-1,index+2)]);
    const toward=vector(ps[hook],target),sign=toward.x*axis.x+toward.y*axis.y>=0?1:-1;
    const tail=transition(ps[hook],target,vector(ps[Math.max(0,hook-1)],ps[hook]),{x:axis.x*sign,y:axis.y*sign});
    const next=[...ps.slice(0,hook),...tail];if(reversed)next.reverse();path.splice(0,path.length,...next.map(unproject));
   }
  }
 }
 applyWesternClearance(byLine,gap,project,unproject,raw);
 for(const name of ['代々木','目黒','大崎']){
  const station=westernStations[name],index=nearest(spine,project(station.point));
  for(let k=0;k<station.lines.length;k++){
   const line=station.lines[k];
   const target=at(index,station.slots[k]);
   for(const path of byLine.get(line)||[]){
    const points=path.map(project),j=nearest(points,project(station.point)),origin=points[j];
    const reach=Math.max(gap*7,geographicalReach);
    if(distance(origin,project(station.point))>reach)continue;
    for(let i=0;i<points.length;i++){
     const influence=1-step(0,reach,distance(points[i],origin));
     path[i]=unproject({x:points[i].x+(target.x-origin.x)*influence,y:points[i].y+(target.y-origin.y)*influence});
    }
   }
  }
 }
 // Preserve every shared platform pin after neighboring approach warps.
 for(const [name,station]of Object.entries(westernStations)){
  if(!spans[name])continue;
  const index=nearest(spine,project(station.point));
  for(let k=0;k<station.lines.length;k++){
   if(name==='新宿'&&station.lines[k]===48)continue;
   const target=at(index,station.slots[k]);let best;
   for(const path of byLine.get(station.lines[k])||[]){
    const points=path.map(project),j=nearest(points,target),d=distance(points[j],target);
    if(!best||d<best.d)best={path,j,d};
   }
   if(best&&best.d<Math.max(gap*8,geographicalReach)){
    const origin=project(best.path[best.j]),radius=Math.max(gap,geographicalReach*.15);
    for(let i=0;i<best.path.length;i++){
     const p=project(best.path[i]),t=1-step(0,radius,distance(p,origin));
     best.path[i]=unproject({x:p.x+(target.x-origin.x)*t,y:p.y+(target.y-origin.y)*t});
    }
   }
  }
 }
 const throughPlatform=at(nearest(spine,project(shinsenShinjuku)),-5);
 alignShinjukuKeio(byLine,spans.新宿?.a??at(shinjuku,-4),throughPlatform,project,unproject);
 if(byLine.has(608)||byLine.has(380))spans.新宿地下={point:throughPlatform,sharedStop:true};
 return spans;
}
export const westernStationName=(name,lines)=>name==='新線新宿'||name==='新宿'&&lines.has(380)?'新宿地下':name;
export const isWesternPlatform=(name,lines)=>{
 const platform=westernStationName(name,lines);
 return platform==='新宿地下'||(westernStations[platform]||southernHubs[platform])?.lines.some(id=>lines.has(id))||false;
};

// Clearance is applied after every other local corridor edit. Otherwise the
// Shinagawa and Ueno corrections can overwrite the western half of the ring.
function applyWesternClearance(byLine,gap,project,unproject,reference){
 const interpolate=(points,value,axis)=>{
  const sorted=points.toSorted((a,b)=>a[axis]-b[axis]);
  if(sorted.length===1)return sorted[0];
  let i=1;while(i<sorted.length-1&&sorted[i][axis]<value)i++;
  const a=sorted[i-1],b=sorted[i],t=Math.max(0,Math.min(1,(value-a[axis])/(b[axis]-a[axis]||1)));
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 };
 const centerAt=lat=>{
  const candidates=reference.filter(p=>p[1]<139.73);
  return project(interpolate(candidates,lat,0));
 };
 const clampSide=(line,lo,hi,slot)=>{
  for(const path of byLine.get(line)||[])for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i];if(lat<lo||lat>hi||lng>139.73)continue;
   const p=project(path[i]),c=centerAt(lat),t=band(lo,lo+.0008,hi-.0008,hi,lat);
   const x=line===289?c.x+slot*gap:slot<0?Math.min(p.x,c.x+slot*gap):Math.max(p.x,c.x+slot*gap);
   path[i]=unproject({x:p.x+(x-p.x)*t,y:p.y});
  }
 };
 // Let JY cross to the right after leaving Ikebukuro, before the northbound split.
 for(const path of byLine.get(595)||[])for(let i=0;i<path.length;i++){
  const [lat,lng]=path[i];if(lat<35.730||lat>35.735||lng>139.715)continue;
  const ja=(byLine.get(600)||[]).flat().filter(p=>Math.abs(p[0]-lat)<.001&&p[1]<139.72);if(!ja.length)continue;
  const q=project(interpolate(ja,lat,0)),p=project(path[i]),t=band(35.730,35.732,35.7335,35.735,lat);
  path[i]=unproject({x:p.x+(Math.max(p.x,q.x+gap)-p.x)*t,y:p.y});
 }
 clampSide(289,35.695,35.714,2.3); // Seibu-Shinjuku remains east of JS.
 clampSide(204,35.681,35.691,-3); // Odakyu remains west of the JR bundle.
 // North of Ikebukuro, Tobu and Saikyo run alongside each other before diverging.
 const ja=(byLine.get(600)||[]).flat().filter(([lat,lng])=>lat>35.729&&lat<35.745&&lng<139.72);
 for(const path of byLine.get(463)||[])for(let i=0;i<path.length;i++){
  const [lat,lng]=path[i];if(lat<35.729||lat>35.745||lng>139.72||!ja.length)continue;
  const q=project(interpolate(ja,lat,0)),p=project(path[i]);
  const t=band(35.729,35.731,35.742,35.745,lat);
  path[i]=unproject({x:p.x+(Math.min(p.x,q.x-gap*1.3)-p.x)*t,y:p.y});
 }
 // Use the local tangent, not a horizontal displacement, for shared southern tracks.
 const separate=(line,other,bounds,side)=>{
  const tracks=(byLine.get(other)||[]).map(path=>path.map(project));
  for(const path of byLine.get(line)||[])for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i], [south,west,north,east]=bounds;
   if(lat<south||lat>north||lng<west||lng>east)continue;
   const p=project(path[i]);let best;
   for(const track of tracks)for(let j=1;j<track.length;j++){
    const a=track[j-1],b=track[j],dx=b.x-a.x,dy=b.y-a.y,size=dx*dx+dy*dy;if(!size)continue;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/size)),q={x:a.x+t*dx,y:a.y+t*dy},d=distance(p,q);
    if(!best||d<best.d)best={q,dx,dy,d,size};
   }
   if(!best||best.d>gap*4)continue;
   const {q,dx,dy,size}=best,norm=Math.sqrt(size),sign=dy>=0?1:-1;
   const fade=band(south,south+.001,north-.001,north,lat)*(1-step(gap*1.2,gap*4,best.d));
   const target={x:q.x+Math.abs(dy)/norm*side*gap,y:q.y-dx*sign/norm*side*gap};
   path[i]=unproject(lerp(p,target,fade));
  }
 };
 separate(384,607,[35.605,139.715,35.620,139.74],-1);
 separate(354,601,[35.565,139.64,35.628,139.75],1);
 separate(609,607,[35.48,139.58,35.619,139.74],-1);
 separate(607,601,[35.54,139.65,35.612,139.74],1);
 // Smooth the clearance entry so a distance threshold cannot create a kink.
 for(const line of [204,289,463,384,607])for(const path of byLine.get(line)||[]){
  const ps=path.map(project),ds=[0];for(let i=1;i<ps.length;i++)ds[i]=ds[i-1]+distance(ps[i-1],ps[i]);
  const radius=Math.max(gap*1.2,Math.abs(project([35.61,139.731]).x-project([35.61,139.730]).x));
  for(let i=1;i<ps.length-1;i++){
   const lat=path[i][0];if(line===384||line===607){if(lat<35.54||lat>35.619)continue;}else if(lat<35.68||lat>35.75)continue;
   let x=0,y=0,sum=0;
   for(let j=i;j>=0&&ds[i]-ds[j]<radius*2;j--){const w=Math.exp(-.5*((ds[i]-ds[j])/radius)**2);x+=ps[j].x*w;y+=ps[j].y*w;sum+=w;}
   for(let j=i+1;j<ps.length&&ds[j]-ds[i]<radius*2;j++){const w=Math.exp(-.5*((ds[j]-ds[i])/radius)**2);x+=ps[j].x*w;y+=ps[j].y*w;sum+=w;}
   const fade=line===384||line===607?band(35.54,35.542,35.617,35.619,lat):band(35.68,35.682,35.748,35.75,lat);path[i]=unproject(lerp(ps[i],{x:x/sum,y:y/sum},fade));
  }
 }
 // Chuo rapid stays south of the local line until the crossing south of Yotsuya.
 const locals=(byLine.get(599)||[]).flat().filter(([lat,lng])=>lat>35.680&&lat<35.693&&lng>139.703&&lng<139.733);
 for(const path of byLine.get(598)||[])for(let i=0;i<path.length;i++){
  const [lat,lng]=path[i];if(lat<35.680||lat>35.693||lng<139.703||lng>139.733||!locals.length)continue;
  const target=interpolate(locals,lng,1),p=project(path[i]),q=project(target);
  const side=1-2*step(139.727,139.730,lng),fade=band(139.703,139.706,139.731,139.733,lng);
  path[i]=unproject({x:p.x,y:p.y+(q.y+side*gap-p.y)*fade});
 }
 // Legal-line backing geometry must not masquerade as another passenger service.
 for(const line of [433])if(byLine.has(line))byLine.set(line,byLine.get(line).flatMap(path=>{
  const runs=[];let run=[];
  for(const p of path){
   const hidden=p[0]>35.475&&p[0]<35.625&&p[1]>139.575&&p[1]<139.735;
   if(hidden){if(run.length>1)runs.push(run);run=[];}else run.push(p);
  }
  if(run.length>1)runs.push(run);return runs;
 }));
 if(byLine.has(429))byLine.set(429,byLine.get(429).flatMap(path=>{
  const chunks=[];let run=[];
  for(const p of path){if(p[0]>35.679&&p[0]<35.687&&p[1]>139.697&&p[1]<139.706){if(run.length>1)chunks.push(run);run=[];}else run.push(p);}
  if(run.length>1)chunks.push(run);return chunks;
 }));
}

export function westernPlatformGroups(name,groups){
 return groups.filter((group,index)=>!isWesternPlatform(name,group.lines)||groups.findIndex(g=>isWesternPlatform(name,g.lines)&&westernStationName(name,g.lines)===westernStationName(name,group.lines))===index);
}
