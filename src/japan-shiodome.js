// Local display corridor shared by JR and Yurikamome near Shimbashi.
export function alignShiodome(byLine,gap,project,unproject){
 const jr=(byLine.get(595)||[]).flat().filter(([lat,lng])=>lat>=35.6545&&lat<=35.6654&&lng>139.75&&lng<139.77)
  .sort((a,b)=>b[0]-a[0]).map(project);
 if(jr.length<2||!byLine.has(570))return null;
 const shifted=jr.map((p,i)=>{
  const a=jr[Math.max(0,i-1)],b=jr[Math.min(jr.length-1,i+1)];
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x+dy/d*gap*2,y:p.y-dx/d*gap*2};
 });
 const geographic=shifted.map(unproject);
 for(const path of byLine.get(570)){
  const nearest=target=>path.reduce((best,p,i)=>Math.hypot((p[0]-target[0])*111320,(p[1]-target[1])*87500)<Math.hypot((path[best][0]-target[0])*111320,(path[best][1]-target[1])*87500)?i:best,0);
  const north=nearest([35.6654,139.7582]),south=nearest([35.6545,139.762]);
  const replacement=north<south?geographic:geographic.toReversed();
  path.splice(Math.min(north,south),Math.abs(north-south)+1,...replacement);
 }
 const stationIndex=geographic.reduce((best,p,i)=>Math.abs(p[0]-35.662985)<Math.abs(geographic[best][0]-35.662985)?i:best,0);
 const a=shifted[stationIndex],t=shifted[Math.min(shifted.length-1,stationIndex+1)];
 const dx=t.x-a.x,dy=t.y-a.y,d=Math.hypot(dx,dy)||1;
 const b={x:a.x+dy/d*gap,y:a.y-dx/d*gap};
 const old=project([35.662985,139.760075]);
 for(const path of byLine.get(381)||[]){
  const points=path.map(project);
  let nearest=0;
  for(let i=1;i<points.length;i++)if(Math.hypot(points[i].x-old.x,points[i].y-old.y)<Math.hypot(points[nearest].x-old.x,points[nearest].y-old.y))nearest=i;
  const origin=points[nearest],reach=Math.max(gap*5,Math.abs(project([35.6655,139.760075]).y-old.y));
  if(Math.hypot(origin.x-old.x,origin.y-old.y)>reach*2)continue;
  points.forEach((p,i)=>{
   const influence=Math.max(0,1-Math.hypot(p.x-origin.x,p.y-origin.y)/reach);
   if(influence)path[i]=unproject({x:p.x+(b.x-origin.x)*influence,y:p.y+(b.y-origin.y)*influence});
  });
 }
 return {a,b,distance:gap,shimbashi:{point:shifted[0]}};
}
