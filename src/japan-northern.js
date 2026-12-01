// Display the passenger service separately from the legal Tohoku Main Line.
export const UTSUNOMIYA = 611;
const omiya = 35.90618;
const kuroiso = 36.9702;
export function utsunomiyaTrack([lat,lng]) {
 return lat>=omiya-.00002&&lat<=kuroiso&&lng>=139.62&&lng<140.16;
}

export function northernRoutes(routes) {
 return routes.flatMap(route=>{
  if(route[0]===408){
   const split=route[3].findIndex(([lat,lng])=>Math.abs(lat-35.975977)<.000001&&Math.abs(lng-139.62426)<.000001);
   if(split>0)return [[408,route[1],null,route[3].slice(0,split+1)]];
  }
  if(route[0]!==436)return [route];
  if(route[3].every(([lat,lng])=>lat>35.833&&lat<35.852&&lng>139.66&&lng<139.69))return [];
  const [line,begin,end,points]=route;
  const fragments=[];
  let start=0;
  for(let i=1;i<=points.length;i++){
   if(i<points.length&&utsunomiyaTrack(points[i])===utsunomiyaTrack(points[start]))continue;
   const replacement=points.slice(start===0?0:start-1,i);
   if(replacement.length>1)fragments.push([
    utsunomiyaTrack(points[start])?UTSUNOMIYA:line,
    start===0?begin:null,i===points.length?end:null,replacement
   ]);
   start=i;
  }
  return fragments;
 });
}

export const northernHubs = {
 '003236':{name:'王子',lat:35.754448,lines:[596,382,373]},
 '003155':{name:'赤羽',lat:35.777725,lines:[600,607,597,596,435]},
 '002914':{name:'大宮',lat:omiya,lines:[168,435,600,607,597,596,465,408,UTSUNOMIYA]},
};

const smooth=(a,b,x)=>{
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return t*t*(3-2*t);
};
const guides=new WeakMap();
function references(routes) {
 if(guides.has(routes))return guides.get(routes);
 const sample=(id,minLng,maxLng)=>{
  const points=routes.filter(route=>route.line===id).flatMap(route=>route.points)
   .filter(([lat,lng])=>lat>35.724&&lat<35.95&&lng>minLng&&lng<maxLng)
   .sort((a,b)=>a[0]-b[0]);
  return lat=>{
   let a=0,b=points.length-1;
   while(b-a>1){const m=(a+b)>>1;if(points[m][0]<lat)a=m;else b=m;}
   const p=points[a],q=points[b];
   const fraction=Math.max(0,Math.min(1,(lat-p[0])/(q[0]-p[0]||1)));
   return [lat,p[1]+(q[1]-p[1])*fraction];
  };
 };
 const result={jk:sample(596,139.60,139.78),ja:sample(600,139.60,139.74),shinkansen:sample(435,139.60,139.78)};
 guides.set(routes,result);
 return result;
}

export function alignNorthernCorridor(byLine,gap,project,unproject,routes) {
 const {jk,ja,shinkansen}=references(routes);
 const sharedReference=lat=>lat>omiya?shinkansen(lat):jk(lat);
 const at=(guide,lat,slot)=>{
  const center=project(guide(lat));
  const south=project(guide(lat-.00014)),north=project(guide(lat+.00014));
  const dx=north.x-south.x,dy=north.y-south.y,d=Math.hypot(dx,dy)||1;
  return {x:center.x-dy/d*slot*gap,y:center.y+dx/d*slot*gap};
 };
 const akabane=northernHubs['003155'].lat;
 const oji=northernHubs['003236'].lat;
 const nipporiEnd=35.7326;
 const ojiToAkabane=lat=>smooth(35.758,35.773,lat);
 const akabaneToOmiya=lat=>smooth(35.779,35.808,lat);
 const nearOmiya=lat=>smooth(35.896,omiya-.001,lat);
 const northSlots={
  595:()=>-2,
  596:lat=>-1+3*smooth(35.744,35.753,lat)-ojiToAkabane(lat)+1.5*nearOmiya(lat),
  597:lat=>.5*nearOmiya(lat),
  607:lat=>-1+1.5*nearOmiya(lat)-akabaneToOmiya(lat),
  600:lat=>-2+.5*nearOmiya(lat),
  435:lat=>2+(-1-2*ojiToAkabane(lat))*smooth(35.744,35.753,lat)+1.5*nearOmiya(lat)+3*ojiToAkabane(lat),
 };
 const apply=(id,lo,hi,guide,slot,strength)=>{
  for(const path of byLine.get(id)||[]){
   const result=[];
   for(let i=0;i<path.length;i++){
    const p=path[i],next=path[i+1];
    const inArea=([lat,lng])=>lat>=lo&&lat<=hi&&lng>139.59&&lng<139.79;
    const pieces=next&&inArea(p)&&inArea(next)?Math.ceil(Math.abs(next[0]-p[0])/.00007):1;
    for(let j=0;j<Math.max(1,pieces);j++){
     const t=j/Math.max(1,pieces),point=j?[p[0]+(next[0]-p[0])*t,p[1]+(next[1]-p[1])*t]:p;
     if(!inArea(point)){result.push(point);continue;}
     const lat=point[0],from=project(point),to=at(guide,lat,slot(lat)),blend=strength(lat);
     result.push(unproject({x:from.x+(to.x-from.x)*blend,y:from.y+(to.y-from.y)*blend}));
    }
   }
   path.splice(0,path.length,...result);
  }
 };
 const fade=(lo,hi,width=.002)=>lat=>smooth(lo,lo+width,lat)*(1-smooth(hi-width,hi,lat));
 const guideForShinkansen=lat=>{
  const cross=smooth(akabane+.0005,35.788,lat)*(lat>omiya?0:1-nearOmiya(lat));
  const a=sharedReference(lat),b=ja(lat);
  return [lat,a[1]+(b[1]-a[1])*cross];
 };
 apply(595,35.728,nipporiEnd+.001,jk,northSlots[595],fade(35.728,nipporiEnd+.001,.001));
 apply(596,35.728,omiya+.0001,jk,northSlots[596],lat=>smooth(35.728,35.730,lat));
 apply(597,35.728,35.735,jk,northSlots[597],fade(35.728,35.735,.0015));
 apply(597,35.749,omiya+.0001,jk,northSlots[597],lat=>smooth(35.749,35.752,lat));
 apply(607,35.742,omiya+.0001,jk,northSlots[607],lat=>smooth(35.742,35.746,lat));
 apply(600,35.770,omiya+.0001,lat=>(lat<35.789||lat>35.897?jk:ja)(lat),northSlots[600],lat=>
  smooth(35.770,35.776,lat)*(1-smooth(35.781,35.787,lat)+smooth(35.898,35.904,lat)));
 apply(435,35.728,35.930,guideForShinkansen,lat=>
  lat>omiya?-2.5*(1-smooth(omiya,omiya+.003,lat)):northSlots[435](lat)-6*smooth(akabane+.0003,35.788,lat),fade(35.728,35.930,.002));

 const anchor=(line,latitude,longitude,slot,radius)=>{
  const target=at(jk,latitude,slot);
  const center=project([latitude,longitude]);
  const reach=Math.abs(project([latitude+radius,longitude]).y-center.y);
  for(const path of byLine.get(line)||[]){
   const points=path.map(project);
   const nearest=points.reduce((best,p)=>Math.hypot(p.x-center.x,p.y-center.y)<Math.hypot(best.x-center.x,best.y-center.y)?p:best);
   if(Math.hypot(nearest.x-center.x,nearest.y-center.y)>reach)continue;
   for(let i=0;i<path.length;i++){
    const p=points[i],blend=1-smooth(0,reach,Math.hypot(p.x-nearest.x,p.y-nearest.y));
    if(blend)path[i]=unproject({x:p.x+(target.x-nearest.x)*blend,y:p.y+(target.y-nearest.y)*blend});
   }
  }
 };
 anchor(382,oji,139.737296,3,.003);
 anchor(373,oji,139.737296,2.5,.0016);
 anchor(168,omiya,139.622255,-3.5,.003);
 anchor(465,omiya,139.623891,2.5,.003);
 anchor(UTSUNOMIYA,omiya,139.62419,.5,.002);
 for(const path of byLine.get(606)||[]){
  const local=path.filter(([lat,lng])=>lat>=35.728&&lat<=35.7335&&lng>139.769&&lng<139.797)
   .sort((a,b)=>a[0]-b[0]);
  if(local.length<3)continue;
  for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i];
   if(lat<=35.728||lat>=35.7328||lng<139.769||lng>139.795)continue;
   const shift=.00055*smooth(35.728,35.729,lat)*(1-smooth(35.731,35.7328,lat));
   const ahead=local.findIndex(point=>point[0]>lat+shift);
   if(ahead<1)continue;
   const a=local[ahead-1],b=local[ahead];
   const t=(lat+shift-a[0])/(b[0]-a[0]);
   path[i]=[lat,Math.max(lng,a[1]+(b[1]-a[1])*t)];
  }
 }
 const spans={};
 const stations={
  '003236':{lat:oji,slots:[2,3],guide:jk},
  '003155':{lat:akabane,slots:[-2,2],guide:jk},
  '002914':{lat:omiya,slots:[-3.5,2.5],guide:jk},
 };
 for(const [id,{lat,slots,guide}] of Object.entries(stations)){
  if(!byLine.has(596))continue;
  const [a,b]=slots.map(slot=>at(guide,lat,slot));
  spans[id]={a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
 }
 return spans;
}
