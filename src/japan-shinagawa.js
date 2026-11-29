function transition(a,b,from,to){
 const length=Math.hypot(b.x-a.x,b.y-a.y);
 const fromLength=Math.hypot(from.x,from.y)||1,toLength=Math.hypot(to.x,to.y)||1;
 const c={x:a.x+from.x/fromLength*length/3,y:a.y+from.y/fromLength*length/3};
 const d={x:b.x-to.x/toLength*length/3,y:b.y-to.y/toLength*length/3};
 const count=Math.max(8,Math.ceil(length/3));
 return Array.from({length:count+1},(_,i)=>{
  const t=i/count,u=1-t;
  return {x:u*u*u*a.x+3*u*u*t*c.x+3*u*t*t*d.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*c.y+3*u*t*t*d.y+t*t*t*b.y};
 });
}
const direction=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
const lineOrder=[72,601,597,596,595,354];
export function alignShinagawa(byLine,gap,project,unproject){
 const station=[35.62768,139.737982];
 const center=project(station);
 const reference=(byLine.get(597)||[]).flat().filter(([lat,lng])=>lat>35.616&&lat<35.647&&lng>139.72&&lng<139.75).sort((a,b)=>b[0]-a[0]);
 if(reference.length<3)return null;
 const nearest=(points,target)=>points.reduce((best,p,i)=>Math.hypot(p.x-target.x,p.y-target.y)<Math.hypot(points[best].x-target.x,points[best].y-target.y)?i:best,0);
 const rawSource=reference.map(project);
 const smoothingRadius=Math.abs(project([station[0]+.0022,station[1]]).y-center.y);
 const source=rawSource.map((point,index)=>{
  if(reference[index][0]<=station[0])return point;
  let sum=0,x=0;
  for(const neighbor of rawSource){
   const distance=Math.abs(neighbor.y-point.y);
   if(distance>smoothingRadius*2)continue;
   const weight=Math.exp(-.5*(distance/smoothingRadius)**2);
   sum+=weight;x+=neighbor.x*weight;
  }
  return {x:x/sum,y:point.y};
 });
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
   const north=nearest(points,project(line===72?[35.63813,139.73973]:[35.6465,139.745]));
   const south=nearest(points,project(line===72?[35.62244,139.739284]:[35.617,139.735]));
   if(north===south)continue;
   const forward=north<south;
   const lane=spine.filter(p=>p.lat<=(line===72?35.63813:35.6465)&&p.lat>=(line===72?35.62244:35.617)).map((p,i,list)=>{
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
   const topEnd=lane.findIndex(p=>p.lat<=(line===72?35.6315:35.6435));
   const bottomStart=lane.findIndex(p=>p.lat<=(line===72?35.6245:35.6195));
   if(topEnd<1||bottomStart<=topEnd||bottomStart>=lane.length-1)continue;
   const step=forward?1:-1;
   const beforeNorth=points[Math.max(0,Math.min(points.length-1,north-step))];
   const afterSouth=points[Math.max(0,Math.min(points.length-1,south+step))];
   const top=transition(endpointNorth,lane[topEnd],direction(beforeNorth,endpointNorth),direction(lane[topEnd],lane[topEnd+1]));
   const bottom=transition(lane[bottomStart],endpointSouth,direction(lane[bottomStart-1],lane[bottomStart]),direction(endpointSouth,afterSouth));
   lane.splice(bottomStart,lane.length-bottomStart,...bottom);
   lane.splice(0,topEnd+1,...top);
   if(line===72)kita={point:endpointSouth};
   const replacement=lane.map(unproject);
   if(!forward)replacement.reverse();
   path.splice(Math.min(north,south),Math.abs(north-south)+1,...replacement);
  }
 }
 return {a:{x:center.x+nx*2.5*gap,y:center.y+ny*2.5*gap},b:{x:center.x-nx*2.5*gap,y:center.y-ny*2.5*gap},distance:5*gap,kita};
}
