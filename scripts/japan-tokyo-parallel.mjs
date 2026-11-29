export function parallelTokyoApproach(routes) {
 const tokyo=[35.6812,139.76732],shinagawa=[35.6288,139.7388];
 const distance=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500);
 const nearest=(points,target)=>{
  let best=0;
  for(let i=1;i<points.length;i++)if(distance(points[i],target)<distance(points[best],target))best=i;
  return best;
 };
 const reference=routes.find(route=>route[0]===595)[3];
 const ti=nearest(reference,tokyo),si=nearest(reference,shinagawa);
 const baseline=reference.slice(Math.min(ti,si),Math.max(ti,si)+1).map(p=>p.slice(0,2));
 if(ti>si)baseline.reverse();
 const station=baseline[0];
 const slots=new Map([[598,2.5],[597,1.5],[596,.5],[595,-.5],[354,-1.5],[435,-1.5],[601,-2.5],[602,-2.5]]);
 for(const route of routes){
  const slot=slots.get(route[0]);
  if(slot===undefined)continue;
  const points=route[3],t=nearest(points,tokyo);
  if(distance(points[t],tokyo)>450)continue;
  const south=nearest(points,shinagawa);
  const through=[595,596,597,354,601].includes(route[0])&&distance(points[south],shinagawa)<600;
  if(through){
   const forward=t<south;
   const replacement=baseline.map(([lat,lng])=>[lat,lng,forward?slot:-slot]);
   if(!forward)replacement.reverse();
   points.splice(Math.min(t,south),Math.abs(t-south)+1,...replacement);
  }else points[t]=[...station,t===0?-slot:slot];
 }
 return {routes,station};
}
