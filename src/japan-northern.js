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

export function alignNorthernCorridor(byLine,gap,project,unproject,routes,nippori) {
 const {jk:sourceJk,ja,shinkansen}=references(routes);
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
 const guideForShinkansen=lat=>{
  const t=smooth(omiya+.0008,omiya+.007,lat);
  return [lat,mix(westernGuide(lat)[1],shinkansen(lat)[1],t)];
 };
 apply(596,35.728,omiya+.0001,jk,northSlots[596],lat=>smooth(35.728,35.730,lat));
 apply(597,35.748,omiya+.0001,jk,northSlots[597],lat=>smooth(35.748,35.752,lat));
 apply(607,35.741,omiya+.0001,jk,northSlots[607],lat=>smooth(35.741,35.747,lat));
 apply(600,35.769,omiya+.0005,westernGuide,northSlots[600],lat=>smooth(35.769,35.777,lat));
 apply(435,35.733,35.930,guideForShinkansen,lat=>{
  const westSlot=-3+.5*nearOmiya(lat);
  const slot=mix(northSlots[435](lat),westSlot,westward(lat));
  return slot*(1-smooth(omiya+.0008,omiya+.007,lat));
 },lat=>smooth(35.733,35.739,lat)*(1-smooth(35.925,35.930,lat)));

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
