import {alignOfunaGeography} from './japan-ofuna.js';
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export const southernHubs={
 大船:{point:[35.354107,139.53123],lines:[607,601,597,596,391],slots:[-1,0,1,2,3]},
 横浜:{point:[35.466435,139.62235],lines:[304,607,601,597,596,391,72,365,35],slots:[-3.5,-2.5,-1.5,-.5,.5,1.5,2.5,3.5,3.5]},
 東神奈川:{point:[35.477875,139.633165],lines:[596,391],slots:[.5,1.5]},
 鶴見:{point:[35.50794,139.67579],lines:[596,431],slots:[1.5,2.5]},
 川崎:{point:[35.531365,139.69681],lines:[438,597,596],slots:[-1.5,-.5,.5]},
 羽沢横浜国大:{point:[35.481229,139.586135],lines:[609,610,593],slots:[-1,0,1]}
};
// A shared monotone cubic guide gives every lane the same tangent. Independent
// source vertices otherwise introduce little elbows when the map is zoomed out.
function guide(points){
 const ps=points.toSorted((a,b)=>a[0]-b[0]);
 const slopes=ps.slice(1).map((p,i)=>(p[1]-ps[i][1])/(p[0]-ps[i][0]));
 const m=ps.map((p,i)=>i===0?slopes[0]:i===ps.length-1?slopes.at(-1):slopes[i-1]*slopes[i]<=0?0:2/(1/slopes[i-1]+1/slopes[i]));
 return lat=>{let i=0;while(i<ps.length-2&&ps[i+1][0]<lat)i++;const a=ps[i],b=ps[i+1],h=b[0]-a[0],t=Math.max(0,Math.min(1,(lat-a[0])/h));return [lat,(2*t**3-3*t*t+1)*a[1]+(t**3-2*t*t+t)*h*m[i]+(-2*t**3+3*t*t)*b[1]+(t**3-t*t)*h*m[i+1]];};
}
const inland=guide([[35.354107,139.53123],[35.380,139.5295],[35.401099,139.534884],[35.415,139.540],[35.429955,139.556503],[35.440,139.580],[35.44722,139.60037],[35.453595,139.60897],[35.459845,139.616465],[35.466435,139.62235],[35.477875,139.633165]]);
const cache=new WeakMap();
function references(routes){
 if(cache.has(routes))return cache.get(routes);
 const build=id=>{
  const bins=new Map();
  for(const r of routes){if((r.line??r[0])!==id)continue;for(const p of r.points??r[3]){
   if(p[0]<35.349||p[0]>35.56||p[1]<139.51||p[1]>139.72)continue;
   const key=Math.round(p[0]*20000);if(!bins.has(key)||p[1]<bins.get(key)[1])bins.set(key,p);
  }}
  const raw=[...bins.values()].sort((a,b)=>a[0]-b[0]);
  const ps=raw.map((p,i)=>{let sum=0,x=0;for(let j=Math.max(0,i-18);j<=Math.min(raw.length-1,i+18);j++){const w=Math.exp(-.5*((p[0]-raw[j][0])/.0007)**2);sum+=w;x+=raw[j][1]*w;}return [p[0],x/sum];});
  return lat=>{let a=0,b=ps.length-1;while(b-a>1){const m=(a+b)>>1;if(ps[m][0]<lat)a=m;else b=m;}const p=ps[a],q=ps[b],t=Math.max(0,Math.min(1,(lat-p[0])/(q[0]-p[0]||1)));return [lat,p[1]+(q[1]-p[1])*t];};
 };
 const result={jk:build(596),jt:build(597)};cache.set(routes,result);return result;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function approach(a,b,from,to,pitch){
 const d=distance(a,b),u=Math.hypot(from.x,from.y)||1,v=Math.hypot(to.x,to.y)||1;
 const handle=Math.min(d*.35,pitch*2.5);
 const c={x:a.x+from.x/u*d*.35,y:a.y+from.y/u*d*.35},e={x:b.x-to.x/v*handle,y:b.y-to.y/v*handle};
 return Array.from({length:61},(_,i)=>{const t=i/60,s=1-t;return {x:s*s*s*a.x+3*s*s*t*c.x+3*s*t*t*e.x+t*t*t*b.x,y:s*s*s*a.y+3*s*s*t*c.y+3*s*t*t*e.y+t*t*t*b.y};});
}
export function alignYokohamaCorridors(byLine,gap,project,unproject,routes){
 const originals=new Map([...byLine].map(([id,paths])=>[id,paths.map(path=>path.map(p=>[...p]))]));
 const {jk:sourceJk}=references(routes);
 const coastalPoints=[];
 for(let lat=35.349;lat<=35.56;lat+=.001)if(lat<35.449||lat>35.491)coastalPoints.push(sourceJk(lat));
 coastalPoints.push(sourceJk(35.449),[35.45065,139.6315],[35.455,139.626],[35.460,139.622],[35.463,139.6206],[35.466435,139.62235],[35.477875,139.633165],sourceJk(35.488),sourceJk(35.491));
 const jk=guide(coastalPoints);
 const ref=lat=>{const a=inland(lat),b=jk(lat),t=smooth(35.458,35.466435,lat);return [lat,a[1]+(b[1]-a[1])*t];};
 const at=(line,lat,slot)=>{
  const p=project(line(lat)),a=project(line(lat+.00015)),b=project(line(lat-.00015));
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x+dy/d*slot*gap,y:p.y-dx/d*slot*gap};
 };
 const widen=lat=>1-smooth(35.477,35.505,lat);
 const slot=(id,lat)=>{
  const w=widen(lat),south=1-smooth(35.354107,35.370,lat);
  return ({609:-2.5,607:-1.5-w+south*1.5,601:-.5-w+south*1.5,597:.5-w+south*1.5,596:1.5-w,391:2.5-w,72:2.5,365:3.5,35:3.5})[id];
 };
 // JR freight services meet the coastal bundle south of Tsurumi, then JT
 // separates from the Negishi stopping corridor south of Yokohama.
 for(const [id,lo,hi]of [[609,35.496,35.523],[607,35.454,35.523],[601,35.454,35.523],[597,35.454,35.523],
 [596,35.454,35.523],[391,35.454,35.478],[72,35.455,35.50625],[365,35.466435,35.470],[35,35.4638,35.466435]]){
  for(const path of byLine.get(id)||[]){
   const inside=p=>p[0]>=lo&&p[0]<=hi&&p[1]>=139.51&&p[1]<=139.72;
   // Resample entire contiguous sections, rather than carrying source sampling
   // irregularities and tiny latitude reversals into the common guide.
   const dense=[];
   for(let i=0;i<path.length;){
    if(!inside(path[i])){dense.push(path[i++]);continue;}
    let end=i;while(end+1<path.length&&inside(path[end+1]))end++;
    const a=path[i],b=path[end],steps=Math.max(1,Math.ceil(Math.abs(b[0]-a[0])/.00005));
    let segment=i;
    for(let k=0;k<=steps;k++){
     const t=k/steps,lat=a[0]+(b[0]-a[0])*t;
     const direction = Math.sign(b[0]-a[0]);
     while(segment+1<end&&(lat-path[segment+1][0])*direction>0)segment++;
     const p=path[segment],q=path[Math.min(end,segment+1)];
     const fraction=Math.max(0,Math.min(1,(lat-p[0])/(q[0]-p[0]||1)));
     const lng=p[1]+(q[1]-p[1])*fraction;
     const source=project([lat,lng]),target=at([596,391,72,365,35].includes(id)?jk:ref,lat,slot(id,lat));
     let fade=smooth(lo,lo+.002,lat)*(1-smooth(hi-.002,hi,lat));
     if([607,601,597,596,391].includes(id))fade=1-smooth(hi-.002,hi,lat);
     if(id===609)fade=smooth(lo,35.5015,lat);
     // Bend the whole JR bundle onto its northern geometry over a longer run.
     if(hi===35.523)fade=(id===609?smooth(lo,35.5015,lat):1)*(1-smooth(35.512,hi,lat));
     if(id===72)fade=smooth(lo,lo+.002,lat)*(1-smooth(35.503,hi,lat));
     if(id===365)fade=1-smooth(35.4685,35.470,lat);
     if(id===35)fade=smooth(lo,35.465,lat);
     dense.push(unproject({x:source.x+(target.x-source.x)*fade,y:source.y+(target.y-source.y)*fade}));
    }
    i=end+1;
   }
   path.splice(0,path.length,...dense);
  }
 }

 const ofunaPlatform=alignOfunaGeography(byLine,gap,project,unproject,routes,{
  inlandEntry:slot=>at(ref,35.4575,slot),approach
 });
 const spans={};
 const localAt=(name,index)=>{
  const hub=southernHubs[name],slot=hub.slots[index];
  if(name==='大船')return ofunaPlatform(slot);
  if(name!=='羽沢横浜国大')return at(jk,hub.point[0],slot);
  const c=project(hub.point),a=project([35.4808,139.5845]),b=project([35.4816,139.5878]);
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:c.x-dy/d*slot*gap,y:c.y+dx/d*slot*gap};
 };
 for(const [name,hub]of Object.entries(southernHubs)){
  if(!hub.lines.some(id=>byLine.has(id)))continue;
  const a=localAt(name,0),b=localAt(name,hub.lines.length-1);spans[name]={a,b,distance:distance(a,b)};
  for(let k=0;k<hub.lines.length;k++){
   const id=hub.lines[k],target=localAt(name,k),center=project(hub.point);let best;
   if(name==='川崎'&&id===438)continue;
   const terminal=name==='大船'&&[596,391].includes(id)||name==='横浜'&&[304,365,35].includes(id)||name==='鶴見'&&id===431||name==='羽沢横浜国大'&&[609,610].includes(id);
   for(const path of byLine.get(id)||[]){
    const indices=terminal?[0,path.length-1]:path.map((_,i)=>i);
    for(const i of indices){const p=project(path[i]),d=distance(p,terminal?center:target);if(!best||d<best.d)best={path,i,d};}
   }
   if(!best)continue;
   const origin=project(best.path[best.i]),radius=Math.max(gap*5,Math.abs(project([hub.point[0]+.004,hub.point[1]]).y-center.y));
   if(best.d>radius*3)continue;
   if(terminal){
    let ps=best.path.map(project);const reverse=best.i===0;if(reverse)ps.reverse();
    const previous={304:[35.459845,139.616465],365:[35.474148,139.625318],35:[35.461955,139.626485]};
    let hook=ps.length-1;
    if(name==='横浜'&&previous[id]){
     const stop=project(previous[id]);hook=ps.reduce((a,p,i)=>distance(p,stop)<distance(ps[a],stop)?i:a,0);
    }else{
     let length=0;while(hook>0&&length<radius){length+=distance(ps[hook],ps[hook-1]);hook--;}
    }
    const axis=name==='羽沢横浜国大'?{x:-1,y:.3}:(()=>{const a=project(jk(hub.point[0]+.0002)),b=project(jk(hub.point[0]-.0002));return {x:b.x-a.x,y:b.y-a.y};})();
    const direction=(target.x-ps[hook].x)*axis.x+(target.y-ps[hook].y)*axis.y>=0?1:-1;
    const from=hook?{x:ps[hook].x-ps[hook-1].x,y:ps[hook].y-ps[hook-1].y}:{x:target.x-ps[hook].x,y:target.y-ps[hook].y};
    const next=[...ps.slice(0,hook),...approach(ps[hook],target,from,{x:axis.x*direction,y:axis.y*direction},gap)];
    if(reverse)next.reverse();best.path.splice(0,best.path.length,...next.map(unproject));continue;
   }

   for(let i=0;i<best.path.length;i++){
    const p=project(best.path[i]),t=1-smooth(0,radius,distance(p,origin));
    best.path[i]=unproject({x:p.x+(target.x-origin.x)*t,y:p.y+(target.y-origin.y)*t});
   }
  }
 }
 // At overview zoom the widened JK lane can reach the geographically
 // separate Keikyu track. Keep a clear gap through the station before tapering
 // to normal parallel spacing south of Keikyu Tsurumi.
 const tsurumiJK=(byLine.get(596)||[]).flatMap(path=>path.filter(([lat,lng])=>lat>35.496&&lat<35.523&&lng>139.65&&lng<139.70));
 if(tsurumiJK.length>1){
  const route=tsurumiJK.toSorted((a,b)=>a[0]-b[0]).filter((p,i,all)=>i===0||p[0]>all[i-1][0]);
  const center=guide(route);
  for(const path of byLine.get(72)||[])for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i];
   if(lat<=35.499||lat>=35.520||lng<139.65||lng>139.70)continue;
   const p=project(path[i]),jk=project(center(lat));
   const clearance=gap*(1+.8*smooth(35.503,35.5065,lat));
   const overlap=jk.x+clearance-p.x;
   if(overlap<=0)continue;
   const fade=smooth(35.499,35.501,lat)*(1-smooth(35.516,35.520,lat));
   const rounding=.4*gap;
   const shift=overlap<rounding?overlap*overlap/(2*rounding):overlap-rounding/2;
   path[i]=unproject({x:p.x+shift*fade,y:p.y});
  }
 }
 // Keep SO above the inland JR tracks through Nishi-Yokohama. TY and MM
 // occupy the seaside slot below KK, with a continuous bend at the shared stop.
 for(const id of [304,365,35,72]){
  const station=project(southernHubs.横浜.point);
  // At overview zoom the screen-space lanes occupy more ground. Start the
  // turn farther west before SO reaches the widened JR bundle.
  const latitudeStep=distance(station,project([35.467435,139.62235]));
  const west=smooth(.85,1.65,gap/latitudeStep);
  const stop={304:[35.45395+.0018*west,139.6031-.0046*west],365:[35.474148,139.625318],35:[35.461955,139.626485],72:[35.45666,139.61956]}[id];
  let best;for(const path of originals.get(id)||[])for(const end of [0,path.length-1]){const d=distance(project(path[end]),station);if(!best||d<best.d)best={path,end,d};}
  if(!best)continue;
  const original=best.path,path=(byLine.get(id)||[])[(originals.get(id)||[]).indexOf(original)];let ps=original.map(project),reverse=best.end===0;if(reverse)ps.reverse();
  // KK passes through Yokohama, so only its south approach is replaced here.
  if(id===72){
   const source=path.map(project),yoko=at(jk,35.466435,2.5),bend=at(jk,35.4618,2.5);
   const nearest=point=>source.reduce((a,p,i)=>distance(p,point)<distance(source[a],point)?i:a,0);
   const start=nearest(project([35.470,139.628])),finish=nearest(project([35.4537,139.6177]));
   const descending=start<finish,lo=Math.min(start,finish),hi=Math.max(start,finish),entry=source[start],exit=source[finish];
   const near=at(jk,35.470,2.5),curve=approach(entry,near,{x:0,y:1},{x:yoko.x-near.x,y:yoko.y-near.y},1e8);
   const latitudes=[35.466435];for(let lat=35.470;lat>=35.4618;lat-=.00005)latitudes.push(lat);
   for(const lat of latitudes.sort((a,b)=>b-a))curve.push(at(jk,lat,2.5));
   const a=at(jk,35.462,2.5),tobe=project(stop);
   curve.push(...approach(bend,tobe,{x:bend.x-a.x,y:bend.y-a.y},{x:-.3,y:1},1e8));
   curve.push(...approach(tobe,exit,{x:-.3,y:1},{x:exit.x-tobe.x,y:exit.y-tobe.y},1e8));
   const pts=curve.map(unproject);if(!descending)pts.reverse();
   path.splice(0,path.length,...path.slice(0,lo),...pts,...path.slice(hi+1));continue;
  }
  const hookPoint=project(stop),hook=ps.reduce((a,p,i)=>distance(p,hookPoint)<distance(ps[a],hookPoint)?i:a,0);
  const target=localAt('横浜',southernHubs.横浜.lines.indexOf(id));let curve=[];
  if(id===304){
   // SO follows the northwest edge of the *final* JR path, including its
   // splice onto geographic tracks. Depart westward only after the station.
   const stationLat=35.453595;
   const stopRef=at(ref,stationLat,-2.5);
   const jr=(byLine.get(607)||[]).flatMap(track=>{
    const region=track.filter(([lat,lng])=>lat>35.450&&lat<35.470&&lng>139.60&&lng<139.63);
    return region.length>1 ? [region] : [];
   }).sort((a,b)=>b.length-a.length)[0];
   if(!jr)continue;
   const points=jr.map(project);
   if(jr[0][0]>jr.at(-1)[0])points.reverse();
   const nearest=target=>points.reduce((best,point,i)=>distance(point,target)<distance(points[best],target)?i:best,0);
   const first=nearest(stopRef), last=nearest(localAt('横浜',1));
   if(first>=last)continue;
   const shared=points.slice(first,last+1).map((point,i)=>{
    const index=first+i,a=points[Math.max(0,index-2)],b=points[Math.min(points.length-1,index+2)];
    const length=distance(a,b)||1;
    return {x:point.x+(b.y-a.y)/length*gap,y:point.y-(b.x-a.x)/length*gap};
   });
   const nishi=shared[0],following=shared[1];
   spans.西横浜={point:nishi};
   const from=hook?{x:ps[hook].x-ps[hook-1].x,y:ps[hook].y-ps[hook-1].y}:{x:1,y:0};
   let entrance=shared.length-1;
   while(entrance>1&&distance(shared[entrance],target)<Math.max(gap*2,latitudeStep*.8))entrance--;
   const join=shared[entrance], before=shared[entrance-1], terminalGuide=at(jk,35.466235,-3.5);
   curve=[
    ...approach(ps[hook],nishi,from,{x:following.x-nishi.x,y:following.y-nishi.y},Infinity).slice(0,-1),
    ...shared.slice(0,entrance),
    ...approach(join,target,{x:join.x-before.x,y:join.y-before.y},{x:target.x-terminalGuide.x,y:target.y-terminalGuide.y},Infinity)
   ];
  }else{
   const latitude=id===365?35.4692:35.4648,bend=at(jk,latitude,3.5),toward=at(jk,latitude+(id===365?-.0002:.0002),3.5);
   const from=id===365?{x:.8,y:1}:hook?{x:ps[hook].x-ps[hook-1].x,y:ps[hook].y-ps[hook-1].y}:{x:bend.x-ps[hook].x,y:bend.y-ps[hook].y};
   curve=approach(ps[hook],bend,from,{x:toward.x-bend.x,y:toward.y-bend.y},1e8);
   const count=Math.ceil(Math.abs(latitude-35.466435)/.00005);
   for(let i=1;i<=count;i++)curve.push(at(jk,latitude+(35.466435-latitude)*i/count,3.5));curve.push(target);
  }
  const next=[...ps.slice(0,hook),...curve];if(reverse)next.reverse();path.splice(0,path.length,...next.map(unproject));
 }
 // The Nambu branch approaches the westernmost platform from the southwest.
 const kawasaki=southernHubs.川崎;
 const platform=localAt('川崎',0), kawasakiPoint=project(kawasaki.point);
 for(const path of byLine.get(438)||[]){
  let points=path.map(project);
  const reverse=distance(points[0],kawasakiPoint)<distance(points.at(-1),kawasakiPoint);
  if(reverse)points.reverse();
  const reach=distance(kawasakiPoint,project([35.536,139.69681]));
  if(distance(points.at(-1),kawasakiPoint)>reach)continue;
  const bend=project([35.52718,139.6903]);
  const hook=points.reduce((best,p,i)=>distance(p,bend)<distance(points[best],bend)?i:best,0);
  const joinLatitude=35.52935;
  const a=points[hook], entry=at(jk,joinLatitude,-1.5), ahead=at(jk,joinLatitude+.0001,-1.5);
  const previous=points[Math.max(0,hook-1)], from={x:a.x-previous.x,y:a.y-previous.y};
  const curve=approach(a,entry,from,{x:ahead.x-entry.x,y:ahead.y-entry.y},Infinity);
  for(let lat=joinLatitude+.00005;lat<kawasaki.point[0];lat+=.00005)curve.push(at(jk,lat,-1.5));
  curve.push(platform);
  const next=[...points.slice(0,hook),...curve];
  if(reverse)next.reverse();
  path.splice(0,path.length,...next.map(unproject));
 }
 // JS branches share the Ofuna stop, so all branch endpoints meet its lane.
 const ofuna=southernHubs.大船,c=project(ofuna.point),target=ofunaPlatform(-1);
 for(const path of byLine.get(607)||[])for(const i of [0,path.length-1]){
  const origin=project(path[i]),radius=Math.max(gap*5,Math.abs(project([ofuna.point[0]+.004,ofuna.point[1]]).y-c.y));
  if(distance(origin,c)>radius*2.5)continue;
  for(let j=0;j<path.length;j++){
   const p=project(path[j]),t=1-smooth(0,radius,distance(p,origin));path[j]=unproject({x:p.x+(target.x-origin.x)*t,y:p.y+(target.y-origin.y)*t});
  }
 }
 return spans;
}
