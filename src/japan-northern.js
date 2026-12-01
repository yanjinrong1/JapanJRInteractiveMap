// Display the passenger service separately from the legal Tohoku Main Line.
export const UTSUNOMIYA = 611;
const omiya = 35.90618;
const kuroiso = 36.9702;
export function utsunomiyaTrack([lat,lng]) {
 return lat>=omiya-.00002&&lat<=kuroiso&&lng>=139.62&&lng<140.16;
}

export function northernRoutes(routes) {
 return routes.flatMap(route=>{
  if(route[0]===446&&[route[1],route[2]].includes(51695))return [];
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
  const interpolate=lat=>{
   let a=0,b=points.length-1;
   while(b-a>1){const m=(a+b)>>1;if(points[m][0]<lat)a=m;else b=m;}
   const p=points[a],q=points[b];
   const fraction=Math.max(0,Math.min(1,(lat-p[0])/(q[0]-p[0]||1)));
   return p[1]+(q[1]-p[1])*fraction;
  };
  return lat=>{
   // Sample by geographic distance so irregular source vertices cannot kink
   // the normal used to offset adjacent tracks.
   let lng=0,weight=0;
   for(let i=-8;i<=8;i++){
    const w=Math.exp(-.5*(i/3)**2);
    lng+=interpolate(lat+i*.00009)*w;
    weight+=w;
   }
   return [lat,lng/weight];
  };
 };
 const result={jk:sample(596,139.60,139.78),ja:sample(600,139.60,139.74),shinkansen:sample(435,139.60,139.78)};
 guides.set(routes,result);
 return result;
}

export function alignNorthernCorridor(byLine,gap,project,unproject,routes) {
 const {jk:sourceJk,ja,shinkansen}=references(routes);
 // Keep the strip within the local rail corridor on overview maps.
 const pxPerMetre=Math.abs(project([35.78,139.721]).x-project([35.78,139.72]).x)/87.5;
 gap=Math.min(gap,65*pxPerMetre);
 const jk=lat=>{
  const [latitude,lng]=sourceJk(lat);
  for(const {lat:station} of Object.values(northernHubs)){
   const d=lat-station;
   if(Math.abs(d)>=.0014)continue;
   const left=sourceJk(station-.00055)[1],right=sourceJk(station+.00055)[1];
   const tangent=sourceJk(station)[1]+d*(right-left)/.0011;
   const blend=1-smooth(.00025,.0014,Math.abs(d));
   return [latitude,lng+(tangent-lng)*blend];
  }
  return [latitude,lng];
 };

 const at=(guide,lat,slot)=>{
  const center=project(guide(lat));
  const south=project(guide(lat-.00014)),north=project(guide(lat+.00014));
  const dx=north.x-south.x,dy=north.y-south.y,d=Math.hypot(dx,dy)||1;
  return {x:center.x-dy/d*slot*gap,y:center.y+dx/d*slot*gap};
 };
 const akabane=northernHubs['003155'].lat;
 const oji=northernHubs['003236'].lat;
 const ojiToAkabane=lat=>smooth(35.758,35.773,lat);
 const westward=lat=>smooth(35.779,35.789,lat);
 const nearOmiya=lat=>smooth(35.891,35.902,lat);
 const mix=(a,b,t)=>a+(b-a)*t;
 const westernGuide=lat=>{
  const t=westward(lat)*(1-nearOmiya(lat));
  return [lat,mix(jk(lat)[1],ja(lat)[1],t)];
 };
 const northSlots={
  596:lat=>-1+3*smooth(35.744,35.753,lat)-ojiToAkabane(lat)+.5*nearOmiya(lat),
  597:lat=>.5*nearOmiya(lat),
  607:lat=>-1+.5*nearOmiya(lat),
  600:lat=>-2+.5*nearOmiya(lat),
  435:lat=>2+(-1-2*ojiToAkabane(lat))*smooth(35.744,35.753,lat)+1.5*nearOmiya(lat)+3*ojiToAkabane(lat),
 };
 const apply=(id,lo,hi,guide,slot,strength)=>{
  const inArea=([lat,lng])=>lat>=lo&&lat<=hi&&lng>139.59&&lng<139.79;
  for(const path of byLine.get(id)||[]){
   const result=[];
   for(let i=0;i<path.length;i++){
    const p=path[i],next=path[i+1];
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
  const t=smooth(omiya+.0008,omiya+.007,lat);
  return [lat,mix(westernGuide(lat)[1],shinkansen(lat)[1],t)];
 };
 apply(596,35.728,omiya+.0001,jk,northSlots[596],lat=>smooth(35.728,35.730,lat));
 apply(597,35.728,35.735,jk,northSlots[597],fade(35.728,35.735,.0015));
 apply(597,35.748,omiya+.0001,jk,northSlots[597],lat=>smooth(35.748,35.752,lat));
 apply(607,35.741,omiya+.0001,jk,northSlots[607],lat=>smooth(35.741,35.747,lat));
 apply(600,35.769,omiya+.0005,westernGuide,northSlots[600],lat=>smooth(35.769,35.777,lat));
 apply(435,35.733,35.930,guideForShinkansen,lat=>{
  const westSlot=-3+.5*nearOmiya(lat);
  const slot=mix(northSlots[435](lat),westSlot,westward(lat));
  return slot*(1-smooth(omiya+.0008,omiya+.007,lat));
 },lat=>smooth(35.733,35.739,lat)*(1-smooth(35.925,35.930,lat)));

 // Preserve the Nippori block pin while replacing the short kink north
 // of the platform with a curve tangent to both adjacent track sections.
 const joinNorthOfNippori=path=>{
  const local=path.map(([lat,lng],i)=>lat>=35.7286&&lat<=35.7355&&lng>139.758&&lng<139.78?i:-1)
   .filter(i=>i>=0);
  if(local.length<4)return;
  const lo=local[0],hi=local.at(-1);
  if(lo===0||hi===path.length-1||hi-lo>local.length+10)return;
  const a=project(path[lo]),b=project(path[hi]),entry=project(path[Math.max(0,lo-3)]);
  const exit=project(path[Math.min(path.length-1,hi+3)]);
  const handle=Math.hypot(b.x-a.x,b.y-a.y)/3;
  const control=(p,dx,dy)=>{
   const size=Math.hypot(dx,dy)||1;
   return {x:p.x+dx/size*handle,y:p.y+dy/size*handle};
  };
  const c=control(a,a.x-entry.x,a.y-entry.y),d=control(b,b.x-exit.x,b.y-exit.y);
  const curve=Array.from({length:65},(_,i)=>{
   const t=i/64,u=1-t;
   return unproject({
    x:u**3*a.x+3*u*u*t*c.x+3*u*t*t*d.x+t**3*b.x,
    y:u**3*a.y+3*u*u*t*c.y+3*u*t*t*d.y+t**3*b.y,
   });
  });
  path.splice(lo,hi-lo+1,...curve);
 };
 for(const path of byLine.get(435)||[])joinNorthOfNippori(path);

 const anchor=(line,latitude,longitude,slot,radius)=>{
  const target=at(jk,latitude,slot);
  const center=project([latitude,longitude]);
  const reach=Math.abs(project([latitude+radius,longitude]).y-center.y);
  for(const path of byLine.get(line)||[]){
   const points=path.map(project);
   const index=points.reduce((best,p,i)=>Math.hypot(p.x-center.x,p.y-center.y)<
    Math.hypot(points[best].x-center.x,points[best].y-center.y)?i:best,0);
   const nearest=points[index];
   if(Math.hypot(nearest.x-center.x,nearest.y-center.y)>reach)continue;
   for(const direction of [-1,1]){
    let length=0;
    for(let i=index;i>=0&&i<path.length;i+=direction){
     const p=points[i];
     if(i!==index)length+=Math.hypot(p.x-points[i-direction].x,p.y-points[i-direction].y);
     if(length>reach)break;
     const blend=1-smooth(reach*.12,reach,length);
     path[i]=unproject({x:p.x+(target.x-nearest.x)*blend,y:p.y+(target.y-nearest.y)*blend});
    }
   }
  }
 };
 anchor(382,oji,139.737296,3,.003);
 anchor(373,oji,139.737296,2.5,.0035);
 anchor(168,omiya,139.622255,-3.5,.003);
 anchor(465,omiya,139.623891,1.5,.004);
 anchor(UTSUNOMIYA,omiya,139.62419,.5,.002);
 const spans={};
 const stations={
  '003236':{lat:oji,slots:[2,3],guide:jk},
  '003155':{lat:akabane,slots:[-2,2],guide:jk},
  '002914':{lat:omiya,slots:[-3.5,1.5],guide:jk},
 };
 for(const [id,{lat,slots,guide}] of Object.entries(stations)){
  if(!byLine.has(596))continue;
  const [a,b]=slots.map(slot=>at(guide,lat,slot));
  spans[id]={a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
 }
 return spans;
}
