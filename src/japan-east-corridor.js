import {TOHOKU_MAIN} from './japan-northern.js';

export const JOBAN=410;
export const JOBAN_RAPID=606;
export const JOBAN_LOCAL=613;

const minami=[35.732985,139.79895];
const kita=[35.749865,139.805175];
const ayase=[35.762285,139.82489];
// JR East station node in the OSM snapshot (3012068698).
export const TORIDE_JR=[35.89553,140.062958];
export const TORIDE_ID='002925';
const torideJoso=[35.897385,140.06384];
const joso=44;
export const eastHubs=new Set(['003363','003260','003214',TORIDE_ID]);
const iwanuma=[38.11186,140.86365,0];
const sendaiPlatform=[38.259541,140.881913];
const jobanSharedStops=new Set(['館腰','名取','南仙台','太子堂','長町','仙台']);
export function hasJobanService(station){
 return station.lines.includes(436)&&station.lat>iwanuma[0]&&station.lat<38.261&&
  station.lng>140.87&&station.lng<140.89&&jobanSharedStops.has(station.name);
}
const stops=new Set(['綾瀬','亀有','金町','松戸','北松戸','馬橋','新松戸','北小金',
 '南柏','柏','北柏','我孫子','天王台','取手']);
export function hasJobanLocal(station){
 return station.lines.includes(JOBAN)&&stops.has(station.name)&&
  station.lng>=ayase[1]-.002&&station.lng<=TORIDE_JR[1]+.002&&station.lat>=ayase[0]-.003&&station.lat<=TORIDE_JR[0]+.003;
}
const metres=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500);
const nearest=(path,target)=>path.reduce((best,p,i)=>metres(p,target)<metres(path[best],target)?i:best,0);
const smooth=(a,b,x)=>{
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return t*t*(3-2*t);
};

const oedoJunction=[35.69103,139.69615,0];
const oedoTurnback=[35.69127,139.69263,0];
const tochomae=[35.69099,139.69263,0];
const nishiguchi=[35.69316,139.69785,0];
const yoyogi=[35.68427,139.70055,0];
function shapeOedo(route){
 const [id,begin,end,points]=route;
 if(id!==381||metres(points.at(-1),[35.69085,139.69428])>10)return route;
 if(begin!==end){
  const i=nearest(points,[35.69028,139.68744]);
  return [id,begin,end,[...points.slice(0,i+1),[35.69047,139.68942,0],
   tochomae,[35.69105,139.69422,0],oedoJunction]];
 }
 const south=nearest(points.slice(0,90),[35.6815,139.706]);
 const north=points.length-100+nearest(points.slice(-100),[35.69818,139.70525]);
 return [id,begin,null,[oedoJunction,[35.6909,139.697,0],[35.6903,139.69778,0],
  [35.68935,139.69834,0],[35.68814,139.69895,0],[35.68638,139.69977,0],yoyogi,
  [35.68243,139.70145,0],[35.68145,139.70255,0],[35.68118,139.70405,0],
  ...points.slice(south,north+1),[35.69855,139.701,0],[35.69808,139.6977,0],
  [35.69737,139.69715,0],[35.6959,139.69712,0],nishiguchi,[35.69197,139.69767,0],
  [35.69152,139.69711,0],[35.69133,139.69585,0],
  [35.69128,139.69425,0],oedoTurnback]];
}

// These curves follow the two corridors from the JR platforms to straight
// sections beyond the bends. Control points at the joins share a tangent.
const torideNorthApproach=[TORIDE_JR,[35.89652,140.0636312],[35.89755,140.064035],[35.8985,140.0647]];
const torideMainBend=[
 torideNorthApproach,
 [[35.8985,140.0647],[35.89945,140.065365],[35.90013,140.069],[35.90027,140.07144]],
 [[35.90027,140.07144],[35.90043,140.07422857],[35.90172,140.075167],[35.90277,140.076742]],
];
const torideJosoBend=[
 torideNorthApproach,
 [[35.8985,140.0647],[35.8995,140.0654],[35.901265,140.066],[35.902809,140.064624]],
];

function redrawTorideNorth(path,curves,lane){
 const exit=curves.at(-1).at(-1);
 const join=nearest(path,exit);
 const redraw=curves.flatMap(([a,b,c,d])=>Array.from({length:32},(_,i)=>{
  const t=i/32,u=1-t;
  const at=axis=>u*u*u*a[axis]+3*u*u*t*b[axis]+3*u*t*t*c[axis]+t*t*t*d[axis];
  const lat=at(0);
  // Ease out with zero curvature at both ends, so dense sampling at
  // platform zoom does not show a change of bend where the lanes peel apart.
  const merge=Math.max(0,Math.min(1,(lat-35.8987)/.0023));
  const taper=merge**3*(10-15*merge+6*merge**2);
  const slot=lane*(1-taper);
  return [lat,at(1),slot];
 }));
 return [...path.slice(0,join),[...exit,0],...redraw.reverse()];
}

export function eastServiceRoutes(routes){
 const joban=routes.find(route=>route[0]===JOBAN_RAPID&&route[3].some(p=>metres(p,ayase)<200));
 if(!joban)return routes.map(shapeOedo);
 const tail=routes.find(([id,,,points])=>id===JOBAN&&metres(points.at(-1),TORIDE_JR)<220);
 const shared=routes.find(([id,,,points])=>id===TOHOKU_MAIN&&points.some(p=>metres(p,iwanuma)<10));
 const path=joban[3],first=nearest(path,ayase),last=nearest(path,TORIDE_JR);
 if(first>=last||metres(path[last],TORIDE_JR)>450)return routes.map(shapeOedo);

 const toridePoint=[...TORIDE_JR,0];
 const beyond=tail?.[3];
 const split=beyond?nearest(beyond,TORIDE_JR):0;
 const extension=beyond?beyond.slice(split+1).reverse().filter(p=>metres(p,path[last])<metres(TORIDE_JR,path[last])):[];
 const approach=[...extension.map(([lat,lng])=>[lat,lng,0]),toridePoint];
 const rapid=[...path,...approach];
 const local=rapid.slice(first).map(([lat,lng])=>[lat,lng,0]);
 const result=routes.flatMap(route=>{
  if(route[0]===joso&&metres(route[3].at(-1),torideJoso)<50){
   return [[joso,route[1],route[2],redrawTorideNorth(route[3],torideJosoBend,.5)]];
  }
  if(route===joban)return [[JOBAN_RAPID,route[1],route[2],rapid]];
  if(route===tail)return [[JOBAN,route[1],null,redrawTorideNorth(beyond,torideMainBend,-.5)]];
  if(route[0]===JOBAN&&route[3].every(([lat,lng])=>
    lat>=ayase[0]&&lat<TORIDE_JR[0]&&lng>=ayase[1]&&lng<TORIDE_JR[1]))return [];
  return [shapeOedo(route)];
 });
 if(shared){
  const points=shared[3];
  const start=nearest(points,iwanuma),end=nearest(points,sendaiPlatform);
  const connector=points.slice(start,end+1).map(([lat,lng,slot])=>
   [lat,lng,slot+.95*smooth(0,240,metres([lat,lng],iwanuma))]);
  const junction=routes.find(([id,,,path])=>id===JOBAN&&metres(path[0],iwanuma)<10);
  if(junction){
   connector[0]=[...iwanuma,-junction[3][0][2]];
   result.push([JOBAN,junction[1],null,connector]);
  }
 }
 return [...result,[JOBAN_LOCAL,null,null,local]];
}

export function alignEastCorridor(byLine,gap,project,unproject,routes){
 const source=routes.find(route=>route.line===JOBAN_RAPID&&route.points.some(p=>metres(p,ayase)<200));
 if(!source)return {};
 const a=project(tochomae),b=project(oedoTurnback);
 const tochoSpan={a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
 // Work on the contiguous northbound approach; the reverse-direction portions
 // elsewhere in each service do not participate in this alignment.
 const points=source.points;
 const start=nearest(points,[35.728,139.795]),end=nearest(points,[35.765,139.84]);
 const guide=points.slice(start,end+1).sort((a,b)=>a[0]-b[0]);
 if(guide.length<4)return {};
 const atLat=lat=>{
  const j=guide.findIndex(p=>p[0]>=lat);
  if(j<1)return guide[j===0?0:guide.length-1][1];
  const a=guide[j-1],b=guide[j];
  return a[1]+(b[1]-a[1])*(lat-a[0])/(b[0]-a[0]||1);
 };
 const center=lat=>[atLat(lat-.00013),atLat(lat),atLat(lat+.00013)].reduce((a,b)=>a+b)/3;
 const pitch=Math.min(gap,55*Math.abs(project([35.75,139.801]).x-project([35.75,139.8]).x)/87.5);
 const at=(lat,slot)=>{
  const p=project([lat,center(lat)]),a=project([lat-.00017,center(lat-.00017)]),b=project([lat+.00017,center(lat+.00017)]);
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x-dy/d*slot*pitch,y:p.y+dx/d*slot*pitch};
 };
 const east=points.slice(nearest(points,[35.76,139.812]),nearest(points,[35.768,139.85])+1)
  .sort((a,b)=>a[1]-b[1]);
 const eastLat=lng=>{
  const j=east.findIndex(p=>p[1]>=lng);
  if(j<1)return east[j===0?0:east.length-1][0];
  const a=east[j-1],b=east[j];
  return a[0]+(b[0]-a[0])*(lng-a[1])/(b[1]-a[1]||1);
 };
 const eastAt=(lng,slot)=>{
  const p=project([eastLat(lng),lng]),a=project([eastLat(lng-.0002),lng-.0002]);
  const b=project([eastLat(lng+.0002),lng+.0002]);
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x-dy/d*slot*pitch,y:p.y+dx/d*slot*pitch};
 };
 // South of Minami-Senju TX and H trade sides. Use the actual TX
 // approach before the tracks enter the Joban-based station strip.
 const south=routes.filter(route=>route.line===201).flatMap(route=>route.points)
  .filter(([lat,lng])=>lat>35.725&&lat<35.734&&lng>139.7905&&lng<139.801)
  .sort((a,b)=>a[1]-b[1]);
 const jobanSouth=points.slice(start,nearest(points,minami)+1).sort((a,b)=>a[1]-b[1]);
 const latitudeAt=(path,lng)=>{
  const i=path.findIndex(p=>p[1]>=lng);
  if(i<1)return path[i===0?0:path.length-1][0];
  const a=path[i-1],b=path[i];
  return a[0]+(b[0]-a[0])*(lng-a[1])/(b[1]-a[1]);
 };
 const southReady=south.length>=4&&jobanSouth.length>=4;
 const southCenter=lng=>{
  const t=smooth(139.795,139.7978,lng);
  const latitude=path=>(latitudeAt(path,lng-.00045)+2*latitudeAt(path,lng)+latitudeAt(path,lng+.00045))/4;
  return latitude(south)*(1-t)+latitude(jobanSouth)*t;
 };
 const southAt=(lng,slot)=>{
  const p=project([southCenter(lng),lng]);
  const a=project([southCenter(lng-.00015),lng-.00015]);
  const b=project([southCenter(lng+.00015),lng+.00015]);
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x-dy/d*slot*pitch,y:p.y+dx/d*slot*pitch};
 };
 const tobuStart=35.7443,tobuEnd=35.74955;
 const specs=[
  [606,0,35.729,35.765,35.7318,35.763],
  [201,1,35.729,35.756,35.7318,35.751],
  [368,2,35.729,35.751,35.7318,35.751],
  [454,2,tobuEnd,35.756,tobuEnd,35.752],
  [376,-1,35.744,35.764,35.7492,35.7626],
 ];
 // Follow one tangent-continuous curve from Ushida onto the H/TI lane.
 const tobuEntry=project([tobuStart,139.80702]);
 const tobuExit=at(tobuEnd,2);
 const tobuBefore=at(tobuEnd-.00025,2);
 const tobuAfter=at(tobuEnd+.00025,2);
 const tobuControl1=project([35.7459,139.8053]);
 const tobuControl2={
  x:tobuExit.x-(tobuAfter.x-tobuBefore.x)*2.6,
  y:tobuExit.y-(tobuAfter.y-tobuBefore.y)*2.6
 };
 for(const [id,slot,lo,hi,lead,tail] of specs)for(const path of byLine.get(id)||[]){
  for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i],offset=Math.abs(lng-center(lat));
   if(southReady&&(id===201||id===368)&&lng>139.791&&lng<139.79845&&
     Math.abs(lat-southCenter(lng))<.0015){
    const swap=smooth(139.7937,139.79515,lng);
    const side=id===201?.5+.5*swap:-.5+2.5*swap;
    const q=southAt(lng,side),p=project(path[i]);
    const t=smooth(139.791,139.7923,lng);
    const join=smooth(139.7978,139.79845,lng),station=at(lat,slot);
    path[i]=unproject({
     x:p.x+(q.x-p.x)*t*(1-join)+(station.x-p.x)*join,
     y:p.y+(q.y-p.y)*t*(1-join)+(station.y-p.y)*join
    });
    continue;
   }
   if(id===454&&lat>=tobuStart&&lat<tobuEnd&&lng>139.801&&lng<139.81){
    const t=(lat-tobuStart)/(tobuEnd-tobuStart),u=1-t;
    const a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;
    const q={
     x:a*tobuEntry.x+b*tobuControl1.x+c*tobuControl2.x+d*tobuExit.x,
     y:a*tobuEntry.y+b*tobuControl1.y+c*tobuControl2.y+d*tobuExit.y
    };
    const p=project(path[i]),blend=smooth(tobuStart,tobuStart+.001,lat);
    path[i]=unproject({x:p.x+(q.x-p.x)*blend,y:p.y+(q.y-p.y)*blend});
    continue;
   }
   if(lat<lo||lat>hi||offset>.006)continue;
   const ayaseBlend=[606,376].includes(id)?1-smooth(139.812,139.816,lng):1;
   const entry=id===606?smooth(139.7945,139.7977,lng):1;
   const t=(lo===lead?1:smooth(lo,lead,lat))*(tail<hi?1-smooth(tail,hi,lat):1)*ayaseBlend*
    entry*(1-smooth(.0025,.006,offset));
   const p=project(path[i]),q=at(lat,slot);
   path[i]=unproject({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
  }
  if(id===368){
   for(const i of [0,path.length-1])if(metres(path[i],kita)<230)path[i]=unproject(at(kita[0],2));
  }
 }
 for(const [id,slot] of [[376,-1],[606,0]])for(const path of byLine.get(id)||[]){
  for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i];
   if(lng<139.812||lng>139.834||Math.abs(lat-eastLat(lng))>.0015)continue;
   const end=id===376?1-smooth(139.8261,139.8297,lng):1-smooth(139.829,139.834,lng);
   const t=smooth(139.812,139.816,lng)*end;
   const p=project(path[i]),q=eastAt(lng,slot);
   path[i]=unproject({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
  }
 }
 const localApproach=new Map();
 for(const path of byLine.get(JOBAN_LOCAL)||[]){
  if(metres(path.at(-1),TORIDE_JR)<100)localApproach.set(path,path.map(([lat])=>lat));
  const track=path.map(project);
  for(let i=0;i<path.length;i++){
   const a=track[Math.max(0,i-3)],b=track[Math.min(path.length-1,i+3)],p=track[i];
   const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
   path[i]=unproject({x:p.x+dy/d*pitch,y:p.y-dx/d*pitch});
  }
  if(metres(path[0],ayase)<350)path[0]=unproject(eastAt(ayase[1],-1));
 }
 // Center the shared block on the JR station, with one lane on each side.
 // JL joins Joso on the left and the rapid joins the main line on the right.
 const torideLat=TORIDE_JR[0],torideLng=TORIDE_JR[1];
 const torideCenter=lat=>{
  const d=lat-torideLat;
  return torideLng+d*(.68+37*d);
 };
 const torideAt=(lat,center,offset)=>{
  const p=project([lat,center(lat)]);
  const a=project([lat-.00008,center(lat-.00008)]);
  const b=project([lat+.00008,center(lat+.00008)]);
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  return {x:p.x+dy/length*offset,y:p.y-dx/length*offset};
 };
 const torideRight=torideAt(torideLat,torideCenter,-gap/2);
 const torideLeft=torideAt(torideLat,torideCenter,gap/2);
 for(const id of [JOBAN_LOCAL,JOBAN_RAPID,JOBAN,joso])for(const path of byLine.get(id)||[]){
  if(metres(path.at(-1),TORIDE_JR)>100)continue;
  const southApproach=id===JOBAN_LOCAL||id===JOBAN_RAPID;
  const localLatitudes=localApproach.get(path);
  if(southApproach)for(let i=path.length-2;i>=0;i--){
   const lat=localLatitudes?.[i]??path[i][0];
   if(lat<35.8915)break;
   const blend=smooth(35.8915,35.8943,lat);
   const offset=id===JOBAN_LOCAL?gap/2:-gap/2;
   const q=torideAt(lat,torideCenter,offset);
   const p=project(path[i]);
   path[i]=unproject({x:p.x+(q.x-p.x)*blend,y:p.y+(q.y-p.y)*blend});
  }
  path[path.length-1]=unproject(id===JOBAN_LOCAL||id===joso?torideLeft:torideRight);
 }
 const span=(lat,lo,hi)=>{
  const a=at(lat,lo),b=at(lat,hi);
  return {a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
 };
 const result={
  '003363':span(minami[0],0,2),
  '003260':span(kita[0],-1,2),
  '003214':{point:eastAt(ayase[1],-1)},
  [TORIDE_ID]:{a:torideLeft,b:torideRight,distance:gap},
 };
 result['003690']=tochoSpan;
 result['003669']={point:project(nishiguchi)};
 return result;
}
