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
 // Follow the east side of the JR bundle before the monorail turns
 // toward the waterfront; retain the independent Hamamatsucho terminal.
 const trunk=(byLine.get(354)||[]).flat()
  .filter(([lat,lng])=>lat>35.644&&lat<35.656&&lng>139.74&&lng<139.76)
  .sort((a,b)=>a[0]-b[0]);
 const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 for(const path of byLine.get(359)||[])for(let i=0;i<path.length;i++){
  const [lat,lng]=path[i];
  if(lat<=35.6465||lat>=35.6548||lng<139.749||lng>139.760)continue;
  const j=trunk.findIndex(p=>p[0]>=lat);
  if(j<1)continue;
  const a=trunk[j-1],b=trunk[j];
  const t=(lat-a[0])/(b[0]-a[0]||1);
  const center=project([lat,a[1]+(b[1]-a[1])*t]),p=project(path[i]);
  const weight=ease((lat-35.6465)/.002)*(1-ease((lat-35.652)/.0028));
  path[i]=unproject({x:p.x+(center.x+gap-p.x)*weight,y:p.y});
 }
 return {point:target};
}
