export function offsetHamamatsucho(byLine,gap,project,unproject){
 const station=project([35.6554,139.7571]);
 const candidates=(byLine.get(601)||[]).flat().map(project);
 if(!candidates.length)return null;
 const rail=candidates.reduce((best,p)=>Math.hypot(p.x-station.x,p.y-station.y)<Math.hypot(best.x-station.x,best.y-station.y)?p:best);
 const target={x:rail.x-gap*1.8,y:rail.y};
 for(const path of byLine.get(359)||[]){
  const points=path.map(project);
  const first=points[0],last=points.at(-1);
  const index=Math.hypot(first.x-station.x,first.y-station.y)<Math.hypot(last.x-station.x,last.y-station.y)?0:points.length-1;
  const origin=points[index];
  const reach=Math.max(gap*5,Math.abs(project([35.652,139.7571]).y-station.y));
  if(Math.hypot(origin.x-station.x,origin.y-station.y)>reach*2)continue;
  points.forEach((p,i)=>{
   const influence=Math.max(0,1-Math.hypot(p.x-origin.x,p.y-origin.y)/reach);
   if(influence)path[i]=unproject({x:p.x+(target.x-origin.x)*influence,y:p.y+(target.y-origin.y)*influence});
  });
 }
 return {point:target};
}
