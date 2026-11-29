const lineOrder=[72,601,597,596,595,354];
export function alignShinagawa(byLine,gap,project,unproject){
 const station=[35.62768,139.737982];
 const center=project(station);
 const reference=(byLine.get(597)||[]).flat().filter(([lat,lng])=>lat>35.616&&lat<35.637&&lng>139.72&&lng<139.75).sort((a,b)=>b[0]-a[0]);
 if(reference.length<3)return null;
 const nearest=(points,target)=>points.reduce((best,p,i)=>Math.hypot(p.x-target.x,p.y-target.y)<Math.hypot(points[best].x-target.x,points[best].y-target.y)?i:best,0);
 const source=reference.map(project);
 const anchor=source[nearest(source,center)];
 const spine=reference.map((p,i)=>({lat:p[0],x:source[i].x+center.x-anchor.x,y:source[i].y}));
 spine.push({lat:station[0],x:center.x,y:center.y});
 spine.sort((a,b)=>b.lat-a.lat);
 const stationIndex=spine.findIndex(p=>p.lat===station[0]);
 const from=spine[Math.max(0,stationIndex-1)],to=spine[Math.min(spine.length-1,stationIndex+1)];
 const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy)||1;
 const nx=-dy/len,ny=dx/len;
 let kita;
 for(const [order,line]of lineOrder.entries()){
  for(const path of byLine.get(line)||[]){
   if(line===595 && path.length>2){
    // The Yamanote source ring starts at Shinagawa. Move its seam away
    // before replacing this local interval, so the rest of the ring survives.
    const ring=path.slice(0,-1);
    const seam=ring.reduce((best,p,i)=>p[0]>ring[best][0]?i:best,0);
    const rotated=[...ring.slice(seam),...ring.slice(0,seam)];
    path.splice(0,path.length,...rotated,rotated[0]);
   }
   const points=path.map(project);
   const north=nearest(points,project([35.6365,139.7385]));
   const south=nearest(points,project(line===72?[35.62244,139.739284]:[35.617,139.735]));
   if(north===south)continue;
   const forward=north<south;
   const lane=spine.filter(p=>p.lat<=35.6365&&p.lat>=(line===72?35.62244:35.617)).map((p,i,list)=>{
    const a=list[Math.max(0,i-1)],b=list[Math.min(list.length-1,i+1)];
    const size=Math.hypot(b.x-a.x,b.y-a.y)||1;
    let slot=2.5-order;
    if(line===72){
     const t=Math.max(0,Math.min(1,(35.6266-p.lat)/.0032));
     const eased=t*t*(3-2*t);
     slot=2.5-6.3*eased;
    }
    return {x:p.x-(b.y-a.y)/size*slot*gap,y:p.y+(b.x-a.x)/size*slot*gap,lat:p.lat};
   });
   if(lane.length<2)continue;
   const endpointNorth=points[north],endpointSouth=points[south];
   // Blend at corridor boundaries, keeping the station and crossing deterministic.
   for(const p of lane){
    const top=Math.max(0,Math.min(1,(p.lat-35.6335)/.003));
    const bottom=line===72?Math.max(0,Math.min(1,(35.6233-p.lat)/.00086)):Math.max(0,Math.min(1,(35.619-p.lat)/.002));
    if(top){p.x=p.x*(1-top)+endpointNorth.x*top;p.y=p.y*(1-top)+endpointNorth.y*top;}
    if(bottom){p.x=p.x*(1-bottom)+endpointSouth.x*bottom;p.y=p.y*(1-bottom)+endpointSouth.y*bottom;}
   }
   if(line===72)kita={point:endpointSouth};
   const replacement=lane.map(unproject);
   if(!forward)replacement.reverse();
   path.splice(Math.min(north,south),Math.abs(north-south)+1,...replacement);
  }
 }
 return {a:{x:center.x+nx*2.5*gap,y:center.y+ny*2.5*gap},b:{x:center.x-nx*2.5*gap,y:center.y-ny*2.5*gap},distance:5*gap,kita};
}
