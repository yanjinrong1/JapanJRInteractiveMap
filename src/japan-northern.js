// Display the passenger service separately from the legal Tohoku Main Line.
export const UTSUNOMIYA = 611;
export const TOHOKU_MAIN = 612;
const omiya = 35.90618;
const kuroiso = 36.9702;
export function utsunomiyaTrack([lat,lng]) {
 return lat>=omiya-.00002&&lat<=kuroiso&&lng>=139.62&&lng<140.16;
}

export function tohokuMainTrack([lat,lng]) {
 return lat>=kuroiso-.0001&&lat<=39.702&&lng>=140.05&&lng<=141.2;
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
  const service=point=>utsunomiyaTrack(point)?UTSUNOMIYA:tohokuMainTrack(point)?TOHOKU_MAIN:line;
  const fragments=[];
  let start=0;
  for(let i=1;i<=points.length;i++){
   if(i<points.length&&service(points[i])===service(points[start]))continue;
   const replacement=points.slice(start===0?0:start-1,i);
   if(replacement.length>1)fragments.push([
    service(points[start]),
    start===0?begin:null,i===points.length?end:null,replacement
   ]);
   start=i;
  }
  return fragments;
 });
}

export const northernHubs = {
 '003236':{name:'王子',lat:35.75283,lines:[596,382,373]},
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
   .filter(([lat,lng])=>lat>35.724&&lat<36.015&&lng>minLng&&lng<maxLng)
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
 const result={jk:sample(596,139.60,139.78),ja:sample(600,139.60,139.74),shinkansen:sample(435,139.60,139.78),utsu:sample(UTSUNOMIYA,139.60,139.78),takasaki:sample(400,139.60,139.78),noda:sample(465,139.60,139.78),joetsu:sample(408,139.60,139.78)};
 guides.set(routes,result);
 return result;
}

export function alignNorthernCorridor(byLine,gap,project,unproject,routes,nippori) {
 const {jk:sourceJk,ja,shinkansen,utsu,takasaki,noda:sourceNoda,joetsu}=references(routes);
 // Keep the strip within the local rail corridor on overview maps.
 const pxPerMetre=Math.abs(project([35.78,139.721]).x-project([35.78,139.72]).x)/87.5;
 const stationGap=gap;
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
 const nearOmiya=lat=>smooth(35.896,35.9035,lat);
 const detached=lat=>westward(lat)*(1-nearOmiya(lat));
 const mix=(a,b,t)=>a+(b-a)*t;
 const westernGuide=lat=>{
  const t=detached(lat);
  return [lat,mix(jk(lat)[1],ja(lat)[1],t)];
 };
 const northSlots={
  596:lat=>-1+smooth(35.739,35.743,lat)+2*smooth(35.745,35.7518,lat)-ojiToAkabane(lat)+.5*nearOmiya(lat),
  597:lat=>.5*nearOmiya(lat),
  607:lat=>-1+.5*nearOmiya(lat),
  600:lat=>-2+.5*nearOmiya(lat),
  435:lat=>2+(-1-2*ojiToAkabane(lat))*smooth(35.745,35.7518,lat)+1.5*nearOmiya(lat)+3*ojiToAkabane(lat),
 };
 const apply=(id,lo,hi,guide,slot,strength,select=()=>true)=>{
  const inArea=([lat,lng])=>lat>=lo&&lat<=hi&&lng>139.59&&lng<139.79;
  for(const path of byLine.get(id)||[]){
   if(!select(path))continue;
   const result=[];
   for(let i=0;i<path.length;i++){
    const p=path[i],next=path[i+1];
    const pieces=next&&inArea(p)&&inArea(next)?Math.ceil(Math.abs(next[0]-p[0])/.00007):1;
    for(let j=0;j<Math.max(1,pieces);j++){
     const t=j/Math.max(1,pieces),point=j?[p[0]+(next[0]-p[0])*t,p[1]+(next[1]-p[1])*t]:p;
     if(!inArea(point)){result.push(point);continue;}
     const lat=point[0],from=project(point),to=at(guide,lat,slot(lat)),blend=strength(lat,point);
     result.push(unproject({x:from.x+(to.x-from.x)*blend,y:from.y+(to.y-from.y)*blend}));
    }
   }
   path.splice(0,path.length,...result);
  }
 };
 // Join each curve to the source alignment with matching tangents.
 const transition=(lat,start,end,fromGuide,toGuide)=>{
  const step=.0005,reach=end-start,t=(lat-start)/reach;
  const a=fromGuide(start)[1],b=toGuide(end)[1];
  const from=(fromGuide(start+step)[1]-fromGuide(start-step)[1])/(2*step);
  const to=(toGuide(end+step)[1]-toGuide(end-step)[1])/(2*step);
  return (2*t**3-3*t*t+1)*a+(t**3-2*t*t+t)*reach*from
   +(-2*t**3+3*t*t)*b+(t**3-t*t)*reach*to;
 };
 const splitLat=35.975977;
 const maruyama=(lat,source)=>{
  const end=35.988;
  if(lat<=splitLat)return shinkansen(lat)[1];
  if(lat>=end)return source(lat)[1];
  return transition(lat,splitLat,end,shinkansen,source);
 };
 const omiyaGuide=lat=>{
  const station=jk(omiya)[1];
  const tangent=(jk(omiya)[1]-jk(omiya-.0006)[1])/.0006;
  const straight=station+tangent*(lat-omiya);
  const blend=smooth(omiya+.0005,omiya+.007,lat);
  // Skip the short side excursion in the source at the museum turnout.
  const main=lat>35.9207&&lat<35.9305
   ?transition(lat,35.9207,35.9305,shinkansen,shinkansen)
   :maruyama(lat,shinkansen);
  // Ease east just beyond the platform, back onto the museum alignment
  // before the westbound services leave the shared approach.
  const east=.00032*smooth(35.907,35.9117,lat)*(1-smooth(35.914,35.9205,lat));
  return [lat,mix(straight,main,blend)+east];
 };
 const stationSwap=lat=>smooth(35.9072,35.912,lat);
 const museumExit=lat=>smooth(35.923,35.934,lat);
 const inaSlot=lat=>-3.5+stationSwap(lat)+museumExit(lat);
 const sharedShinkansenSlot=lat=>-2.5+stationSwap(lat)+museumExit(lat);
 const inaGuide=lat=>lat<=splitLat?omiyaGuide(lat):[lat,maruyama(lat,joetsu)];
 apply(596,35.728,omiya+.0001,jk,northSlots[596],lat=>smooth(35.728,35.730,lat));
 apply(597,35.748,omiya+.0001,jk,northSlots[597],lat=>smooth(35.748,35.752,lat));
 apply(607,35.741,omiya+.0001,jk,northSlots[607],lat=>smooth(35.741,35.7447,lat));
 apply(600,35.769,omiya+.0005,westernGuide,lat=>mix(northSlots[600](lat),.5,detached(lat)),lat=>smooth(35.769,35.777,lat));
 apply(435,35.733,35.99,lat=>lat>=omiya?omiyaGuide(lat):westernGuide(lat),lat=>{
  const westSlot=-3+.5*nearOmiya(lat);
  const slot=mix(mix(northSlots[435](lat),westSlot,westward(lat)),-.5,detached(lat));
  return lat>=omiya?sharedShinkansenSlot(lat):slot;
 },lat=>smooth(35.733,35.739,lat)*(1-smooth(35.982,35.99,lat)));

 // Move the Musashino branch across the trunk once, then hold the
 // eastern side beside JK through Yono.
 apply(446,35.862,35.885,jk,lat=>northSlots[596](lat)+1,lat=>smooth(35.862,35.875,lat),path=>
  path.some(([lat,lng])=>lat>35.883&&lat<35.885&&lng>139.637&&lng<139.642));

 // Separate the freight lead from the ring until it bends north into JK.
 for(const path of byLine.get(607)||[]){
  const points=path.map(project);
  for(let i=1;i<path.length-1;i++){
   const [lat,lng]=path[i];
   if(lat<35.733||lat>35.743||lng<139.741||lng>139.756)continue;
   const a=points[Math.max(0,i-3)],b=points[Math.min(points.length-1,i+3)];
   const direction=Math.sign(b.x-a.x);
   const dx=(b.x-a.x)*direction,dy=(b.y-a.y)*direction,d=Math.hypot(dx,dy);
   if(!d)continue;
   const blend=smooth(139.741,139.746,lng)*(1-smooth(35.739,35.743,lat));
   const distance=gap*1.15*blend;
   path[i]=unproject({x:points[i].x-dy/d*distance,y:points[i].y+dx/d*distance});
  }
 }

 // Round the turnout using distances along JS. Its tight bend contains
 // several nearly coincident vertices, so a fixed vertex window is unstable.
 for(const path of byLine.get(607)||[]){
  const points=path.map(project),distances=[0];
  for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(
   points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  const radius=125*pxPerMetre;
  for(let i=1;i<points.length-1;i++){
   const [lat,lng]=path[i];
   if(lat<35.737||lat>35.747||lng<139.745||lng>139.758)continue;
   const strength=smooth(35.737,35.740,lat)*(1-smooth(35.745,35.747,lat));
   let x=0,y=0,total=0;
   let start=i;
   while(start>0&&distances[i]-distances[start-1]<radius)start--;
   for(let j=start;j<points.length&&distances[j]-distances[i]<radius;j++){
    const relative=(distances[j]-distances[i])/radius;
    const weight=(1-relative**2)**2*(distances[Math.min(j+1,points.length-1)]-distances[Math.max(j-1,0)]);
    x+=points[j].x*weight;y+=points[j].y*weight;total+=weight;
   }
   if(total)path[i]=unproject({x:mix(points[i].x,x/total,strength),y:mix(points[i].y,y/total,strength)});
  }
 }

 if(nippori?.a&&nippori.b){
  const length=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
  const width=length(nippori.a,nippori.b);
  const normal={x:(nippori.b.x-nippori.a.x)/width,y:(nippori.b.y-nippori.a.y)/width};
  const center={x:nippori.a.x+normal.x*2*stationGap,y:nippori.a.y+normal.y*2*stationGap};
  const stationLat=unproject(center)[0];
  const lane=(lat,slot)=>{
   const y=project([lat,139.77]).y;
   const straight={x:center.x+(y-center.y)*(-normal.y/normal.x),y};
   const start={x:straight.x+normal.x*slot*stationGap,y:straight.y+normal.y*slot*stationGap};
   const end=at(jk,lat,slot);
   const t=smooth(stationLat+.00035,stationLat+.0024,lat);
   return {x:mix(start.x,end.x,t),y:mix(start.y,end.y,t)};
  };
  const nearest=(points,target)=>points.reduce((best,p,i)=>length(p,target)<length(points[best],target)?i:best,0);
  const curve=(a,b,from,to)=>{
   const handle=length(a,b)/3;
   const unit=(p,q)=>{const d=length(p,q)||1;return {x:(q.x-p.x)/d,y:(q.y-p.y)/d};};
   const u=unit(from,a),v=unit(b,to);
   const c={x:a.x+u.x*handle,y:a.y+u.y*handle},d={x:b.x-v.x*handle,y:b.y-v.y*handle};
   return Array.from({length:41},(_,i)=>{
    const t=i/40,q=1-t;
    return {x:q**3*a.x+3*q*q*t*c.x+3*q*t*t*d.x+t**3*b.x,
     y:q**3*a.y+3*q*q*t*c.y+3*q*t*t*d.y+t**3*b.y};
   });
  };
  for(const [id,slot,exitLat,target] of [
   [595,-2,35.736,[35.7387,139.759]],
   [596,-1,35.736,[35.739,139.760]],
   [597,0,35.7326,[35.7404,139.763]],
   [606,1,35.7293,[35.73365,139.7726]],
   [435,2,35.737,[35.7415,139.756]],
  ])for(const path of byLine.get(id)||[]){
   const projected=path.map(project);
   const start=nearest(projected,lane(stationLat,slot));
   const end=nearest(projected,project(target));
   if(start===end||length(projected[start],lane(stationLat,slot))>450*pxPerMetre||
    length(projected[end],project(target))>400*pxPerMetre)continue;
   const step=start<end?1:-1;
   const samples=Array.from({length:91},(_,i)=>lane(mix(stationLat,exitLat,i/90),slot));
   const approach=projected[Math.max(0,Math.min(path.length-1,start-step))];
   const beyond=projected[Math.max(0,Math.min(path.length-1,end+step*3))];
   const first=curve(projected[start],samples[5],approach,samples[6]);
   const last=curve(samples.at(-1),projected[end],samples.at(-2),beyond);
   const replacement=[...first,...samples.slice(6,-1),...last].map(unproject);
   if(step<0)replacement.reverse();
   path.splice(Math.min(start,end),Math.abs(end-start)+1,...replacement);
  }
 }

 // Omiya's northern station throat is one strip up to the branch points.
 // Its centre starts on the platform axis, then returns to the source
 // Shinkansen curve without inheriting the terminal track's small turns.
 const throat=(id,slot,blendOut,select,guide=omiyaGuide)=>{
  const lo=omiya-.00025,hi=blendOut[1];
  apply(id,lo,hi,guide,slot,(lat,point)=>{
   const taper=1-smooth(blendOut[0],hi,lat);
   if(id!==421)return taper;
   // The Kawagoe branch turns back south farther west. Match only the
   // approach near the museum, even where that other section shares its latitude.
   const separation=Math.abs(point[1]-guide(lat)[1])*87500;
   return taper*(1-smooth(180,420,separation));
  },select);
  for(const path of byLine.get(id)||[]){
   if(!select(path))continue;
   const fromStation=([lat,lng])=>Math.hypot(lat-omiya,(lng-139.62419)*.8);
   const atStart=fromStation(path[0])<fromStation(path.at(-1));
   const end=atStart?path[0]:path.at(-1);
   // Terminal data can start on the far side of a station footprint.
   const delta=end[0]-omiya;
   if(delta<=.00004||delta>.0025)continue;
   const count=Math.ceil(delta/.000055);
   const lead=Array.from({length:count},(_,i)=>{
    const lat=omiya+delta*i/count;
    return unproject(at(guide,lat,slot(lat)));
   });
   if(atStart)path.unshift(...lead);
   else path.push(...lead.reverse());
  }
 };
 const reachesNorth=path=>path.some(([lat,lng])=>lat>35.913&&lat<35.939&&lng>139.60&&lng<139.65);
 const kawagoeSlot=lat=>-1.5-2*stationSwap(lat);
 throat(168,inaSlot,[36.001,36.012],reachesNorth,inaGuide);
 throat(421,kawagoeSlot,[35.926,35.931],reachesNorth);
 const east=path=>path.some(([lat,lng])=>lat>35.920&&lat<35.925&&lng>139.625&&lng<139.633);
 const west=path=>path.some(([lat,lng])=>lat>35.920&&lat<35.925&&lng>139.613&&lng<139.621);
 const fork=(source,start,end)=>lat=>[lat,mix(omiyaGuide(lat)[1],source(lat)[1],smooth(start,end,lat))];
 const eastGuide=fork(utsu,35.910,35.918);
 const westGuide=fork(takasaki,35.922,35.930);
 throat(607,()=>-.5,[35.932,35.940],east,eastGuide);
 throat(607,()=>-.5,[35.932,35.940],west,westGuide);
 throat(UTSUNOMIYA,()=>.5,[35.932,35.940],east,eastGuide);
 throat(400,()=>.5,[35.932,35.940],west,westGuide);
 const noda=lat=>[lat,mix(eastGuide(lat)[1],sourceNoda(lat)[1],smooth(35.920,35.926,lat))];
 throat(465,()=>1.5,[35.926,35.932],reachesNorth,noda);
 // Start Joetsu on the shared lane and release it onto the west branch.
 apply(408,35.9759,36.012,inaGuide,sharedShinkansenSlot,lat=>1-smooth(36.001,36.012,lat));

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
 anchor(382,oji,139.73777,3,.0028);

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
 // Keep the Ina Line stop dots on their displaced platform tracks.
 for(const [id,lat] of Object.entries({
  '002881':35.920265,'002857':35.93577,'002844':35.942685,
  '002835':35.950005,'002824':35.95701,'002812':35.96384,
  '002802':35.971025,'002787':35.9796,
 })){
  if(!byLine.has(168))break;
  spans[id]={point:at(inaGuide,lat,inaSlot(lat))};
 }
 if(byLine.has(446)&&byLine.has(596)){
  const lat=35.884375,slot=northSlots[596](lat);
  const a=at(jk,lat,slot),b=at(jk,lat,slot+1);
  spans['002947']={a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
 }
 return spans;
}
