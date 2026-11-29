
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function nearest(points,target){
 return points.reduce((best,p,i)=>distance(p,target)<distance(points[best],target)?i:best,0);
}
function bridge(a,b,from,to){
 const length=distance(a,b),da=Math.hypot(from.x,from.y)||1,db=Math.hypot(to.x,to.y)||1;
 const c={x:a.x+from.x/da*length/3,y:a.y+from.y/da*length/3};
 const d={x:b.x-to.x/db*length/3,y:b.y-to.y/db*length/3};
 const count=Math.max(8,Math.ceil(length/3));
 return Array.from({length:count+1},(_,i)=>{
  const t=i/count,u=1-t;
  return {x:u*u*u*a.x+3*u*u*t*c.x+3*u*t*t*d.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*c.y+3*u*t*t*d.y+t*t*t*b.y};
 });
}
const vector=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
export function alignUenoCorridor(byLine,gap,project,unproject){
 // Legal N02 names include backing tracks already represented by services.
 for(const [line,inside]of [
  [429,([lat,lng])=>lat>35.691&&lat<35.701&&lng>139.766],
  [436,([lat,lng])=>lat>35.697&&lat<35.753&&lng>139.748&&lng<139.792]
 ]){
  const fragments=[];
  for(const path of byLine.get(line)||[]){
   let fragment=[];
   for(const point of path){
    if(inside(point)){if(fragment.length>1)fragments.push(fragment);fragment=[];}
    else fragment.push(point);
   }
   if(fragment.length>1)fragments.push(fragment);
  }
  byLine.set(line,fragments);
 }
 for(const line of [597,596,595,435])for(const path of byLine.get(line)||[]){
  for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i];
   if(lat<35.691||lat>35.700||lng<139.766||lng>139.776)continue;
   const t=Math.max(0,1-Math.abs(lat-35.6955)/.0045);
   const p=project(path[i]);path[i]=unproject({x:p.x+gap*.8*t*t*(3-2*t),y:p.y});
  }
 }
 const jobanLine=byLine.has(606)?606:410;
 const corridorLines=[597,596,595,435,jobanLine];
 const ring=byLine.get(595)?.[0];
 if(!ring)return null;
 const reference=ring.filter(([lat,lng])=>lat>35.708&&lat<35.734&&lng>139.765&&lng<139.782).sort((a,b)=>a[0]-b[0]);
 if(reference.length<5)return null;
 const raw=reference.map(project);
 const radius=Math.abs(project([35.73,139.771]).y-project([35.7288,139.771]).y);
 const spine=raw.map((p,i)=>{
  let x=0,y=0,sum=0;
  raw.forEach(q=>{
   const d=distance(p,q);
   if(d>radius*2)return;
   const weight=Math.exp(-.5*(d/radius)**2);
   sum+=weight;x+=q.x*weight;y+=q.y*weight;
  });
  return {x:x/sum,y:y/sum,lat:reference[i][0]};
 });
 const nippori=project([35.72801,139.771505]);
 const stationIndex=nearest(spine,nippori);
 const a=spine[Math.max(0,stationIndex-1)],b=spine[Math.min(spine.length-1,stationIndex+1)];
 const tangent=vector(a,b),size=Math.hypot(tangent.x,tangent.y)||1;
 // Spine travels northward, so its right-hand normal points west.
 const normal={x:tangent.y/size,y:-tangent.x/size};
 const slotsAtStation=new Map([[435,2.5],[597,1.5],[596,.5],[595,-.5],[jobanLine,-1.5],[65,-2.5]]);
 for(const line of corridorLines){
  for(const path of byLine.get(line)||[]){
   if(line===595){
    const vertices=path.slice(0,-1),seam=vertices.reduce((best,p,i)=>p[0]>vertices[best][0]?i:best,0);
    const rotated=[...vertices.slice(seam),...vertices.slice(0,seam)];
    path.splice(0,path.length,...rotated,rotated[0]);
   }
   const points=path.map(project);
   const south=nearest(points,project(line===jobanLine?[35.72801,139.771505]:[35.7085,139.777]));
   const north=nearest(points,project([35.7335,139.7685]));
   if(south===north||distance(points[south],project([35.72801,139.771505]))>Math.abs(project([35.75,139.771]).y-nippori.y))continue;
   const forward=south<north,step=forward?1:-1;
   const lane=spine.filter(p=>p.lat>=(line===jobanLine?35.72801:35.7085)&&p.lat<=35.7335).map((p,i,list)=>{
    const from=list[Math.max(0,i-1)],to=list[Math.min(list.length-1,i+1)];
    const delta=vector(from,to),length=Math.hypot(delta.x,delta.y)||1;
    const t=Math.max(0,Math.min(1,(p.lat-35.721)/.006));
    const blend=t*t*(3-2*t);
    const southern=new Map([[597,1.5],[596,.5],[595,-.5],[435,-1.5],[jobanLine,-2.5],[65,-2.5]]).get(line);
    const slot=southern*(1-blend)+slotsAtStation.get(line)*blend;
    return {x:p.x+delta.y/length*slot*gap,y:p.y-delta.x/length*slot*gap,lat:p.lat};
   });
   if(lane.length<4)continue;
   const top=lane.findIndex(p=>p.lat>=35.731);
   const bottom=line===jobanLine?0:lane.findIndex(p=>p.lat>=35.711);
   if(top<1||bottom<0||top<=bottom)continue;
   const before=points[Math.max(0,Math.min(points.length-1,south-step))];
   const after=points[Math.max(0,Math.min(points.length-1,north+step))];
   const end=bridge(lane[top],points[north],vector(lane[top-1],lane[top]),vector(points[north],after));
   const start=bridge(points[south],lane[bottom],vector(before,points[south]),vector(lane[bottom],lane[Math.min(bottom+1,lane.length-1)]));
   const replacement=[...start,...lane.slice(bottom+1,top),...end].map(unproject);
   if(!forward)replacement.reverse();
   path.splice(Math.min(south,north),Math.abs(south-north)+1,...replacement);
  }
 }
 const center=spine[stationIndex];
 for(const [line,slot]of slotsAtStation)for(const path of byLine.get(line)||[]){
  const points=path.map(project),i=nearest(points,center),origin=points[i];
  if(distance(origin,center)>Math.max(radius*3,gap*8))continue;
  const target={x:center.x+normal.x*slot*gap,y:center.y+normal.y*slot*gap};
  const reach=Math.max(radius*.65,gap*4);
  points.forEach((p,index)=>{
   const t=Math.max(0,1-distance(p,origin)/reach);
   const blend=t*t*(3-2*t);
   if(blend)path[index]=unproject({x:p.x+(target.x-origin.x)*blend,y:p.y+(target.y-origin.y)*blend});
  });
 }

 // Smooth the Shinkansen's southern Ueno approach beside Yamanote.
 const approach=(byLine.get(595)||[]).flat().filter(([lat,lng])=>lat>=35.7005&&lat<=35.712&&lng>139.77&&lng<139.783).sort((a,b)=>a[0]-b[0]).map(project);
 if(approach.length>3)for(const path of byLine.get(435)||[]){
  const points=path.map(project);
  const south=nearest(points,approach[0]),north=nearest(points,approach.at(-1));
  if(south===north)continue;
  const lane=approach.map((p,i)=>{
   const from=approach[Math.max(0,i-1)],to=approach[Math.min(approach.length-1,i+1)];
   const d=vector(from,to),length=Math.hypot(d.x,d.y)||1;
   return {x:p.x-d.y/length*gap,y:p.y+d.x/length*gap};
  });
  const join=Math.min(lane.length-2,Math.max(1,Math.floor(lane.length*.18)));
  const exit=Math.max(join+1,Math.floor(lane.length*.82));
  const step=south<north?1:-1;
  const before=points[Math.max(0,Math.min(points.length-1,south-step))];
  const after=points[Math.max(0,Math.min(points.length-1,north+step))];
  const start=bridge(points[south],lane[join],vector(before,points[south]),vector(lane[join],lane[join+1]));
  const end=bridge(lane[exit],points[north],vector(lane[exit-1],lane[exit]),vector(points[north],after));
  const replacement=[...start,...lane.slice(join+1,exit),...end].map(unproject);
  if(south>north)replacement.reverse();
  path.splice(Math.min(south,north),Math.abs(north-south)+1,...replacement);
 }
 const uenoCenter=spine[nearest(spine,project([35.711601,139.777018]))];
 const uenoStops=[597,596,595,435].map(line=>{
  const points=(byLine.get(line)||[]).flat().map(project);
  return points.length?points[nearest(points,uenoCenter)]:null;
 }).filter(Boolean);
 const ueno=uenoStops.length===4?{a:uenoStops[0],b:uenoStops[3],distance:distance(uenoStops[0],uenoStops[3])}:null;
 return {ueno,a:{x:center.x+normal.x*2.5*gap,y:center.y+normal.y*2.5*gap},b:{x:center.x-normal.x*2.5*gap,y:center.y-normal.y*2.5*gap},distance:5*gap};
}
