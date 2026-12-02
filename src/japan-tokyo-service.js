// Shibaura loop centreline: OSM contributors (ODbL), rail atlas snapshot.
const shibauraLoop = [[35.6420453,139.7577932,0],[35.6417274,139.7577993,0],[35.6389454,139.7578517,0],[35.6387472,139.7578554,0],[35.6380733,139.7578582,0],[35.6375101,139.757864,0],[35.6373169,139.7578495,0],[35.6372068,139.7578326,0],[35.6371029,139.7578079,0],[35.6369947,139.7577734,0],[35.6369041,139.7577335,0],[35.6368002,139.7576793,0],[35.6366898,139.7576076,0],[35.6366031,139.757542,0],[35.6365105,139.7574543,0],[35.6364229,139.7573506,0],[35.6363396,139.7572386,0],[35.6362574,139.7570997,0],[35.6361901,139.7569588,0],[35.6361424,139.7568274,0],[35.6361002,139.7566782,0],[35.6360744,139.75654,0],[35.6360575,139.7563895,0],[35.6360564,139.7562156,0],[35.6360679,139.7560572,0],[35.6360922,139.7558945,0],[35.6361288,139.7557502,0],[35.636181,139.7555976,0],[35.6362429,139.7554584,0],[35.6363076,139.7553435,0],[35.636384,139.7552346,0],[35.6364613,139.7551413,0],[35.6365405,139.7550615,0],[35.6366288,139.7549855,0],[35.6367237,139.7549162,0],[35.6368198,139.7548607,0],[35.6369186,139.754818,0],[35.637031,139.7547809,0],[35.6371396,139.7547566,0],[35.6372515,139.7547444,0],[35.6373619,139.7547451,0],[35.6374852,139.7547616,0],[35.6375954,139.7547903,0],[35.6377002,139.7548266,0],[35.6378,139.7548766,0],[35.6378971,139.7549354,0],[35.6379937,139.7550095,0],[35.6380859,139.7550966,0],[35.6381702,139.7551924,0],[35.6382449,139.7552951,0],[35.6383201,139.7554178,0],[35.6383822,139.7555392,0],[35.638432,139.7556654,0],[35.6384743,139.7558016,0],[35.6385077,139.7559418,0],[35.6385303,139.7560816,0],[35.6385416,139.7561979,0],[35.6385446,139.7563252,0],[35.638539,139.7564516,0],[35.6385294,139.7565984,0],[35.6385121,139.7567345,0],[35.6384846,139.7569031,0],[35.6384405,139.7571251,0],[35.6383921,139.7573473,0],[35.6383156,139.7576546,0],[35.6382314,139.7579632,0],[35.6381448,139.7582547,0],[35.6380527,139.7585409,0],[35.6378374,139.7591845,0],[35.6353158,139.7671608,0],[35.6350374,139.7680799,0],[35.634996,139.7682324,0],[35.6349561,139.7683889,0],[35.634925,139.7685313,0],[35.6348982,139.7686737,0]];

const tachikawa=[35.698025,139.41377];
const takao=[35.641655,139.28171];
const near=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*.81);
const nearest=(points,anchor)=>points.reduce((best,p,i)=>near(p,anchor)<near(points[best],anchor)?i:best,0);
export function tokyoServiceRoutes(routes){
 return routes.flatMap(route=>{
  const [id,begin,end,points]=route;
  if(id!==429)return [route];
  if(points.every(([lat,lng])=>lat>35.68&&lat<35.697&&lng>139.69&&lng<139.78))return [];
  if(near(points[0],tachikawa)>.002)return [route];
  const split=nearest(points,takao);
  if(split===0||split>=points.length-1||near(points[split],takao)>.002)return [route];
  return [[598,begin,null,points.slice(0,split+1)],[429,null,end,points.slice(split)]];
 });
}

export function chuoRapidStation(station){
 return station.lat>35.635&&station.lat<35.711&&station.lng>=takao[1]&&station.lng<139.78;
}

// Keep the tight 270° turn out of the corridor-wide smoothing pass.
export function restoreShibauraLoop(byLine){
 for(const path of byLine.get(570)||[]){
  const a=nearest(path,shibauraLoop[0]),b=nearest(path,shibauraLoop.at(-1));
  if(a===b||near(path[a],shibauraLoop[0])>.0015||near(path[b],shibauraLoop.at(-1))>.0015)continue;
  const loop=(a<b?shibauraLoop:shibauraLoop.toReversed()).map(([lat,lng])=>[lat,lng]);
  path.splice(Math.min(a,b),Math.abs(a-b)+1,...loop);
 }
}

export const tokyoThroughHubs={
 '003568':{name:'中野',point:[35.70574,139.665605],lines:[372,599,598],terminal:372},
 '003575':{name:'荻窪',point:[35.704175,139.61976],lines:[599,598,370],terminal:370},
};
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};

export function alignTokyoThroughHub(byLine,gap,project,unproject,routes,hub){
 const {point:[latitude,longitude],lines,terminal}=hub;
 if(!lines.every(id=>byLine.has(id)))return null;
 const track=routes.filter(route=>route.line===598).flatMap(route=>route.points)
  .filter(([lat,lng])=>Math.abs(lat-latitude)<.008&&Math.abs(lng-longitude)<.015)
  .sort((a,b)=>a[1]-b[1]);
 if(track.length<2)return null;
 const raw=lng=>{
  const j=track.findIndex(p=>p[1]>=lng);
  if(j<1)return track[j===0?0:track.length-1][0];
  const a=track[j-1],b=track[j];
  return a[0]+(b[0]-a[0])*(lng-a[1])/(b[1]-a[1]||1);
 };
 const center=lng=>[0,1,2,3,4].reduce((sum,i)=>sum+raw(lng+(i-2)*.00013),0)/5;
 const at=(lng,slot)=>{
  const p=project([center(lng),lng]),a=project([center(lng-.0002),lng-.0002]);
  const b=project([center(lng+.0002),lng+.0002]);
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x+dy/d*slot*gap,y:p.y-dx/d*slot*gap};
 };
 for(const [index,id] of lines.entries())for(const path of byLine.get(id)){
  const slot=1-index;
  for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i],delta=lng-longitude;
   if(Math.abs(lat-latitude)>.008||delta<-.004||delta>.009)continue;
   const t=ease((delta+.004)/.003)*(1-ease((delta-.003)/.006));
   const p=project(path[i]),q=at(lng,slot);
   path[i]=unproject({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
  }
  if(id===terminal)for(const i of [0,path.length-1]){
   const p=path[i];
   if(near(p,[latitude,longitude])<.001)path[i]=unproject(at(longitude,slot));
  }
 }
 const a=at(longitude,1),b=at(longitude,-1);
 return {a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
}
