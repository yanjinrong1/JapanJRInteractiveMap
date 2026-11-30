// One geographic centreline and fixed service lanes, independent of the viewport.
export const westernStations={
 新宿:{point:[35.689985,139.69921],lines:[48,204,595,599,598,600,607],slots:[-4,-3,-2,-1,0,1,2]},
 池袋:{point:[35.72766,139.71083],lines:[463,595,600,607,295],slots:[-2,-1,0,1,2]}
};
const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const band=(a,b,c,d,x)=>step(a,b,x)*(1-step(c,d,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const nearest=(points,target)=>points.reduce((best,p,i)=>distance(p,target)<distance(points[best],target)?i:best,0);
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const geographic=p=>({x:p[1]*87500,y:-p[0]*111320});
const osaki=[35.61975,139.727895],tabata=[35.738,139.7605];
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
 const wide=band(35.6795,35.683,35.695,35.702,lat),south=1-step(35.6445,35.6495,lat);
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
  spans[name]={a,b,distance:distance(a,b)};
  for(let j=0;j<station.lines.length;j++){
   const line=station.lines[j];if([595,598,599,600,607].includes(line))continue;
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
 return spans;
}
export const isWesternPlatform=(name,lines)=>westernStations[name]?.lines.some(id=>lines.has(id))||false;
