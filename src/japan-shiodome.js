// Local display corridor shared by JR and Yurikamome near Shimbashi.
export function alignShiodome(byLine,gap,project,unproject){
 const paths=byLine.get(570);
 if(!paths?.length)return null;
 const a=project([35.66298,139.76008]);
 const jr=(byLine.get(595)||[]).flat().filter(([lat,lng])=>lat>=35.6600&&lat<=35.6630&&lng>139.75&&lng<139.77)
  .sort((a,b)=>b[0]-a[0]).map(project);
 if(jr.length<2)return null;
 const parallel=jr.map((p,i)=>{
  const from=jr[Math.max(0,i-1)],to=jr[Math.min(jr.length-1,i+1)];
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x+dy/d*gap*2,y:p.y-dx/d*gap*2};
 });
 const tangent={x:parallel[1].x-parallel[0].x,y:parallel[1].y-parallel[0].y};
 const d=Math.hypot(tangent.x,tangent.y)||1;
 const b={x:a.x+tangent.y/d*gap,y:a.y-tangent.x/d*gap};
 for(const path of paths){
  const points=path.map(project);
  const nearest=target=>points.reduce((best,p,i)=>Math.hypot(p.x-target.x,p.y-target.y)<Math.hypot(points[best].x-target.x,points[best].y-target.y)?i:best,0);
  const station=nearest(a);
  const end=path.findIndex(([lat],i)=>i>station&&lat<=35.6600);
  if(end<0||station>=end)continue;
  const origin=points[station];
  for(let i=Math.max(0,station-1);i<=end;i++){
   const t=i<=station?1:1-(i-station)/(end-station);
   const p=points[i];
   path[i]=unproject({x:p.x+(a.x-origin.x)*t,y:p.y+(a.y-origin.y)*t});
  }
 }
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
 return {a,b,distance:gap,shimbashi:{point:project(paths[0][0])}};
}
