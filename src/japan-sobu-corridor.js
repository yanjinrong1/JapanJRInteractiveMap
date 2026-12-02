export const SOBU_MAIN=423;
const local=599,rapid=602,keisei=63,tozai=372,toyo=466,sotobo=393,keiyo=396,uchibo=437;
const chiba=[35.613119,140.113128];
const nishifunabashi=[35.70748,139.95915];
const makuhariHongo=[35.672905,140.042075];
const makuhariPeel=[35.663483,140.053195,0];
const keiseiMakuhari=[35.660501,140.056099,0];
const makuhariExit=[35.655448,140.060522,0];
const soga=[35.582156,140.130737];
// JR Ryogoku station in the OSM snapshot (241867419).
const ryogoku=[35.695762,139.792958];

export const sobuPlatforms={
 '003547':{point:nishifunabashi,primary:local,lines:[local,tozai,toyo]},
 '003815':{point:makuhariHongo,primary:local,lines:[local,keisei]},
 '004173':{point:chiba,primary:local,lines:[local,rapid,SOBU_MAIN,sotobo]},
 '004281':{point:soga,primary:sotobo,lines:[sotobo,keiyo,uchibo]},
};
export const makuhariKeiseiId='003814';
export const makuhariJrId='003815';

const distance=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*.81);
const nearest=(path,point)=>path.reduce((best,p,i)=>distance(p,point)<distance(path[best],point)?i:best,0);
const ease=(from,to,value)=>{
 const t=Math.max(0,Math.min(1,(value-from)/(to-from)));
 return t*t*(3-2*t);
};
const bezier=(a,b,c,d)=>Array.from({length:24},(_,i)=>{
 const t=i/24,u=1-t;
 return [0,1,2].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]);
});

export function sobuServiceRoutes(routes){
 return routes.flatMap(route=>{
  const [id,begin,end,points]=route;
  if(id===SOBU_MAIN){
   // Other N02 fragments west of the terminus duplicate the passenger services.
   if(distance(points.at(-1),chiba)>.002)return [];
   const join=nearest(points,[35.61338,140.117015]),anchor=points[join];
   const approach=bezier([...chiba,0],[35.61255,140.11455,0],[35.61295,140.11623,anchor[2]],anchor);
   return [[id,begin,end,[...points.slice(0,join+1),...approach.reverse()]]];
  }
  if((id===local||id===rapid)&&distance(points[0],chiba)<.002){
   const join=points.findIndex(([,lng])=>lng<chiba[1]-.0002);
   if(join>0){
    const section=points.slice(join);
    if(id===local){
     const east=nearest(section,[35.69605,139.8014]);
     const west=nearest(section,[35.69633,139.79035]);
     const a=section[east],d=section[west];
     if(east<west&&distance(a,[35.69605,139.8014])<.0005&&distance(d,[35.69633,139.79035])<.0005){
      const station=[...ryogoku,0];
      section.splice(east,west-east,
       ...bezier(a,[a[0]-.00013,a[1]-.0024,-.5],[ryogoku[0]-.00004,139.7954,0],station),
       ...bezier(station,[ryogoku[0]+.000015,139.79205,0],[d[0]-.00019,d[1]+.00065,0],d));
     }
    }
    return [[id,begin,end,[[...chiba,0],...section]]];
   }
  }
  if(id===keisei){
   const start=nearest(points,makuhariPeel),end=nearest(points,makuhariExit);
   if(start<end&&distance(points[start],makuhariPeel)<.00025&&distance(points[end],makuhariExit)<.00025){
    // Leave the shared tangent, pass the Keisei platform and rejoin the
    // southeastward approach toward Kemigawa.
    const curve=[
     ...bezier(makuhariPeel,[35.662638,140.054195,0],[35.6615735,140.055449,0],keiseiMakuhari),
     ...bezier(keiseiMakuhari,[35.65862,140.057239,0],[35.656198,140.059272,0],points[end]),
    ];
    return [[id,begin,end,[...points.slice(0,start),...curve,...points.slice(end)]]];
   }
  }
  if(id===sotobo&&distance(points[0],chiba)<.002){
   const join=nearest(points,[35.60931,140.1168]),anchor=points[join];
   const approach=bezier([...chiba,0],[35.61265,140.11430,0],
    [anchor[0]+.0012,anchor[1]-.0007,anchor[2]],anchor);
   return [[id,begin,end,[...approach,...points.slice(join)]]];
  }
  return [route];
 });
}

export function isWestSobuStation(station){
 return station.lng<chiba[1]&&station.id!=='004173';
}

export function alignSobuCorridor(byLine,gap,project,unproject,routes){
 if(![SOBU_MAIN,local,rapid,keisei,toyo,sotobo,keiyo,uchibo].some(id=>byLine.has(id)))return {};
 // A shared centerline keeps the lanes in order as the corridor bends.
 const guide=(id,axis,predicate)=>{
  const tracks=routes.filter(route=>route.line===id).flatMap(route=>route.points).filter(predicate)
   .sort((a,b)=>a[axis]-b[axis]);
  if(tracks.length<2)return null;
  const raw=value=>{
   let lo=0,hi=tracks.length-1;
   while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(tracks[mid][axis]<value)lo=mid;
    else hi=mid;
   }
   const a=tracks[lo],b=tracks[hi],t=Math.max(0,Math.min(1,(value-a[axis])/(b[axis]-a[axis]||1)));
   return a[1-axis]+(b[1-axis]-a[1-axis])*t;
  };
  return value=>(raw(value-.00024)+2*raw(value-.00012)+3*raw(value)+2*raw(value+.00012)+raw(value+.00024))/9;
 };
 const west=guide(local,1,([,lng])=>lng>139.804&&lng<=chiba[1]);
 const sogaGuide=guide(sotobo,0,([lat])=>lat>35.572&&lat<35.593);
 if(!west||!sogaGuide)return {};
 const chibaEntry=140.1079,entryLat=west(chibaEntry);
 const entrySlope=(west(chibaEntry+.00015)-west(chibaEntry-.00015))/.0003;
 const chibaSlope=-.4;
 const westCenter=lng=>{
  if(lng<=chibaEntry)return west(lng);
  if(lng>=chiba[1])return chiba[0]+chibaSlope*(lng-chiba[1]);
  const length=chiba[1]-chibaEntry,t=(lng-chibaEntry)/length,u=1-t;
  const end=t*t*(3-2*t);
  return entryLat*(1-end)+chiba[0]*end+length*t*u*(entrySlope*u-chibaSlope*t);
 };
 const projectedLane=(value,center,axis,slot)=>{
  const at=v=>project(axis?[center(v),v]:[v,center(v)]);
  const p=at(value),a=at(value-.00015),b=at(value+.00015);
  const dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy)||1;
  return {x:p.x+dy/span*gap*slot,y:p.y-dx/span*gap*slot};
 };
 const westAt=(lng,slot)=>projectedLane(lng,westCenter,1,slot);
 const keiseiGuide=byLine.has(keisei)&&guide(keisei,1,([,lng])=>lng>=140.0525&&lng<140.0675);
 const keiseiCenter=lng=>{
  const split=ease(makuhariPeel[1],140.0542,lng);
  return westCenter(lng)*(1-split)+keiseiGuide(lng)*split;
 };
 const chibaSlot=lng=>ease(140.108,140.1114,lng);
 const localSlot=lng=>(chibaSlot(lng)-1)/2;
 const rapidSlot=lng=>(chibaSlot(lng)+1)/2;
 const sogaCenter=lat=>{
  const t=1-ease(.0007,.0022,Math.abs(lat-soga[0]));
  return sogaGuide(lat)*(1-t)+(soga[1]-.47*(lat-soga[0]))*t;
 };
 const sogaAt=(lat,slot)=>projectedLane(lat,sogaCenter,0,slot);
 const move=(path,i,q,t)=>{
  if(!t)return;
  const p=project(path[i]);
  path[i]=unproject({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
 };
 const endpoint=(path,target,q)=>{
  for(const i of [0,path.length-1])if(distance(path[i],target)<.0016)path[i]=unproject(q);
 };
 for(const [id,slot] of [[local,localSlot],[rapid,rapidSlot],[keisei,null],[tozai,()=>-1.5],[toyo,()=>-1.5]]){
  for(const path of byLine.get(id)||[]){
   for(let i=0;i<path.length;i++){
    const [lat,lng]=path[i];
    if(lng>139.804&&lng<=chiba[1]&&Math.abs(lat-westCenter(lng))<.007){
     if(id===keisei){
      const t=ease(140.027,140.033,lng)*(1-ease(140.0653,140.067,lng));
      if(t){
       const slot=-1.5*(1-ease(140.056,140.0653,lng));
       const q=keiseiGuide?projectedLane(lng,keiseiCenter,1,slot):westAt(lng,slot);
       move(path,i,q,t);
      }
      continue;
     }
     const t=id===tozai?ease(139.949,139.956,lng)*(1-ease(139.963,139.967,lng)):
      id===toyo?ease(139.954,139.958,lng)*(1-ease(139.963,139.973,lng)):
      ease(139.804,139.814,lng);
     move(path,i,westAt(lng,slot(lng)),t);
    }
   }
   if(id===local||id===rapid)endpoint(path,chiba,westAt(chiba[1],slot(chiba[1])));
   if(id===tozai||id===toyo)endpoint(path,nishifunabashi,westAt(nishifunabashi[1],-1.5));
  }
 }
 // The local and main line share their endpoint. Sotobo leaves the south
 // side of the JR block and blends back onto its own curve after the junction.
 for(const path of byLine.get(SOBU_MAIN)||[])endpoint(path,chiba,westAt(chiba[1],0));
 for(const path of byLine.get(sotobo)||[]){
  const origin=project(chiba),south=westAt(chiba[1],-1);
  for(let i=0;i<path.length;i++){
   const p=project(path[i]),d=distance(path[i],chiba);
   if(d>=.004||path[i][1]<chiba[1]-.001)continue;
   const t=1-ease(.0005,.004,d);
   move(path,i,{x:p.x+south.x-origin.x,y:p.y+south.y-origin.y},t);
  }
  endpoint(path,chiba,south);
 }
 // Keiyo and Uchibo meet on the west side at Soga. Sotobo gets its own lane.
 for(const [id,slot] of [[sotobo,-.5],[keiyo,.5],[uchibo,.5]])for(const path of byLine.get(id)||[]){
  for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i],delta=Math.abs(lat-soga[0]);
   if(delta>.004||Math.abs(lng-sogaGuide(lat))>.0024)continue;
   move(path,i,sogaAt(lat,slot),1-ease(.0013,.004,delta));
  }
  if(id!==sotobo)endpoint(path,soga,sogaAt(soga[0],slot));
 }
 const span=(a,b)=>({a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)});
 return {
  '003547':span(westAt(nishifunabashi[1],.5),westAt(nishifunabashi[1],-1.5)),
  '003815':span(westAt(makuhariHongo[1],-.5),westAt(makuhariHongo[1],-1.5)),
  '004173':span(westAt(chiba[1],1),westAt(chiba[1],-1)),
  '004281':span(sogaAt(soga[0],-.5),sogaAt(soga[0],.5)),
  '003654':{point:project(ryogoku)},
 };
}
