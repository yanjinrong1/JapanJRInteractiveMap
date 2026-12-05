import {batch06ThirdRoundSurveys} from './japan-batch06-third-round-data.js';
import {batch06SurveySplices} from './japan-batch06-survey-data.js';

const asahikawa=[43.76344,142.35792],shinAsahikawa=[43.78021,142.38475];
const tomakomai=[42.63929,141.59581],numanohata=[42.67195,141.69304];
const wakura=[37.07469,136.92585],nanao=[37.04178,136.96422];
const gala=[36.95017,138.79949];
const iwanuma=[38.11186,140.86365],sendai=[38.259541,140.881913];
const iwate=[39.96062,141.21742];
const shinHakodate=[41.90463,140.64865];
const akita=[39.7173,140.12950],ogawa=[35.73757,139.46350];
const karuizawa=[36.34269,138.63498],shibukawa=[36.49123,139.00879];
const nagayama=[35.63024,139.44821],mabashi=[35.81178,139.91702];
const kotakeMukaihara=[35.74339,139.67952],senkawa=[35.73817,139.6894];
const minobuJunction=[35.66489,138.5754],natori=[38.1731,140.88275];
const kitaFujioka=[36.28214,139.08146];
const kuraganoApproach=[36.295,139.061];
const samePoint=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const distance=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*111320*Math.cos(b[0]*Math.PI/180));

function nearest(points,target){
 let nearestIndex=0,gap=Infinity;
 for(const [i,point] of points.entries()){
  const separation=distance(point,target);
  if(separation<gap){nearestIndex=i;gap=separation;}
 }
 return nearestIndex;
}

function shapeBetween(points,from,to){
 const first=nearest(points,from),last=nearest(points,to);
 const section=first<=last?points.slice(first,last+1):points.slice(last,first+1).reverse();
 if(section.length<2)return [];
 return [[...from,0],...section.slice(1,-1),[...to,0]];
}

const surveysByLine=new Map();
for(const survey of batch06SurveySplices){
 const [line]=survey;
 if(!surveysByLine.has(line))surveysByLine.set(line,[]);
 surveysByLine.get(line).push(survey);
}
function applySurveys(route){
 const [line,begin,end,source]=route;
 let points=source;
 for(const [,from,to,guide] of surveysByLine.get(line)??[]){
  // Edges may be subdivided by an earlier service transform. Apply a
  // partial survey only if the clipped end already lies on this guide.
  let start=points.findIndex(point=>samePoint(point,from));
  let finish=points.findIndex(point=>samePoint(point,to));
  let first=0,last=guide.length-1;
  if(start<0&&finish<0)continue;
  if(start<0){
   first=nearest(guide,points[0]);
   if(distance(guide[first],points[0])>105)continue;
   start=0;
  }
  if(finish<0){
   last=nearest(guide,points.at(-1));
   if(distance(guide[last],points.at(-1))>105)continue;
   finish=points.length-1;
  }
  if(finish<=start||last<=first)continue;
  points=[...points.slice(0,start+1),...guide.slice(first+1,last),...points.slice(finish)];
 }
 return points===source?route:[line,begin,end,points];
}

function applyThirdRoundSurveys(route){
 const [line,begin,end,source]=route;
 let points=source;
 for(const [service,head,tail,from,to,guide] of batch06ThirdRoundSurveys){
  if(line!==service||begin!==head&&end!==tail)continue;
  const first=nearest(points,from),last=nearest(points,to);
  if(first>=last||distance(points[first],from)>95||distance(points[last],to)>95)continue;
  points=[...points.slice(0,first),...guide,...points.slice(last+1)];
 }
 return points===source?route:[line,begin,end,points];
}

function rerouteKameido(route){
 const [line,begin,end,points]=route;
 if(line!==458||begin!==52898)return route;
 const join=nearest(points,[35.69960,139.83325]);
 const approach=[
  [35.69708,139.82661,0],[35.69711,139.82730,0],[35.69716,139.82805,0],
  [35.69722,139.82882,0],[35.69727,139.82952,0],[35.69732,139.83019,0],
  [35.69737,139.83078,0],[35.69746,139.83131,0],[35.69762,139.83180,0],
  [35.69789,139.83225,0],[35.69827,139.83261,0],[35.69867,139.83287,0],
  [35.69911,139.83308,0],
 ];
 return [line,begin,end,[...approach,...points.slice(join)]];
}

function repositionFurano(route){
 const [line,begin,end,points]=route;
 if(line!==521||begin!==59187)return route;
 const join=nearest(points,[43.75542,142.36262]);
 // OSM 141457439, 141756517 and 141756501: follow the outer
 // station track into the complete turn, beyond the river crossing.
 const lead=[
  [43.76283,142.35762,0],[43.76266,142.35826,0],[43.76246,142.35902,0],
  [43.7622420,142.3598051,0],[43.7620783,142.3603822,0],
  [43.7619365,142.3608954,0],[43.7617658,142.3614711,0],
  [43.7615541,142.3620914,0],[43.7612752,142.3626569,0],
  [43.7610535,142.3629854,0],[43.7607647,142.3633060,0],
  [43.7604971,142.3635463,0],[43.7602610,142.3637052,0],
  [43.7599770,142.3638578,0],[43.7596982,142.3639361,0],
  [43.7594290,142.3639876,0],[43.7588080,142.3639974,0],
  [43.7579554,142.3639594,0],[43.75734,142.36375,0],
  [43.75680,142.36349,0],[43.7563291,142.3632483,0],
  [43.75587,142.36295,0],
 ];
 return [line,begin,end,[...lead,...points.slice(join)]];
}

function rerouteMinobu(route){
 const [line,begin,end,points]=route;
 if(line!==351||begin!==35722)return route;
 const join=nearest(points,[35.6645359,138.5761399]);
 const approach=[
  [35.66682,138.56872,.45],[35.66671,138.56939,.45],[35.66662,138.57007,.45],
  [35.66651,138.57074,.5],[35.66636,138.57143,.55],[35.66620,138.57210,.62],
  [35.66601,138.57278,.75],[35.665805,138.57340,.75],[35.66555,138.57405,.65],
  [35.66525,138.57475,.48],[35.66492,138.57550,.24],
 ];
 return [line,begin,end,[...approach,...points.slice(join)]];
}

function rerouteKashiwa(route){
 const [line,begin,end,points]=route;
 if(line!==465)return route;
 // Both services join at the actual throat. The southern arm reaches the
 // Joban overpass from the west and crosses only where that bridge does.
 const throat=[35.85920,139.96810,0];
 if(begin===53638&&end===53645){
  return [line,begin,end,[
   [35.86199,139.97044,0],[35.86160,139.97012,0],
   [35.86118,139.96980,0],[35.86073,139.96948,0],
   [35.86030,139.96913,0],[35.85991,139.96878,0],[35.85953,139.96837,0],throat,
  ]];
 }
 if(end===53645){
  const at=nearest(points,[35.85991,139.96113]);
  return [line,begin,end,[...points.slice(0,at+1),
   [35.85945,139.96296,0],[35.85910,139.96443,0],[35.85891,139.96536,0],
   [35.85882,139.96607,0],[35.85883,139.96666,0],[35.85893,139.96723,0],
   [35.859055,139.96769,0],throat,
  ]];
 }
 if(begin===53645){
  const at=nearest(points,[35.85333,139.96642]);
  return [line,begin,end,[throat,
   [35.85891,139.96760,0],[35.85855,139.96714,0],[35.85812,139.96676,0],
   [35.85763,139.96649,0],[35.85699,139.96635,0],[35.85637,139.96634,0],
   [35.85572,139.96643,0],[35.85506,139.96652,0],[35.85440,139.96653,0],
   [35.85378,139.96647,0],...points.slice(at),
  ]];
 }
 return route;
}

function blendSlots(route,center,reach,target,flat=0){
 const [line,begin,end,points]=route;
 const next=offsetRoute(points,(i,slot)=>{
  const fraction=Math.max(0,Math.min(1,(distance(points[i],center)-flat)/(reach-flat)));
  const blend=(1-fraction*fraction)**2;
  return slot+(target-slot)*blend;
 });
 return [line,begin,end,next];
}

function preserveCorridorSides(route){
 const [line,begin,,points]=route;
 if(line===435||line===1){
  if(distance(points[nearest(points,iwate)],iwate)<150){
   return blendSlots(route,iwate,1250,line===435?.33:.33,700);
  }
 }
 if((line===400||line===607)&&begin===43296){
  return blendSlots(route,kuraganoApproach,6950,line===400?1:0,4800);
 }
 if(line===519&&begin===58521)return blendSlots(route,tomakomai,7500,2,5900);
 if(line===518&&begin===58413)return blendSlots(route,numanohata,2860,1,1480);
 if(line===442&&begin===50839){
  return blendSlots(route,kitaFujioka,4050,1,3000);
 }
 return route;
}

function preserveThirdRoundSlots(route){
 const [line,begin]=route;
 if(line===592&&begin===64231||line===520&&begin===59098)return blendSlots(route,shinHakodate,1230,-.6,510);
 if(line===387&&begin===40648)return blendSlots(route,akita,1750,.72,710);
 if(line===389&&begin===41315)return blendSlots(route,akita,1800,.6,700);
 if(line===287&&begin===29857)return blendSlots(route,ogawa,1200,0,800);
 if(line===296&&begin===30440)return blendSlots(route,ogawa,1450,-.7,800);
 if(line===305&&begin===31157)return blendSlots(route,mabashi,4550,1.1,2400);
 if(line===351&&begin===35722)return blendSlots(route,minobuJunction,1250,.75,500);
 if(line===399&&begin===43128)return blendSlots(route,shibukawa,1200,-.72,570);
 if(line===409&&begin===44372)return blendSlots(route,shibukawa,1200,.43,560);
 if(line===51&&begin===3853)return blendSlots(route,nagayama,5200,.75,3900);
 if(line===205&&begin===19031)return blendSlots(route,nagayama,5100,.75,3900);
 if(line===6&&begin===715)return blendSlots(route,karuizawa,2450,-.45,900);
 if(line===449&&begin===51928)return blendSlots(route,karuizawa,2450,-.45,900);
 if(line===374&&begin===39257)return blendSlots(blendSlots(route,senkawa,1750,0,900),kotakeMukaihara,870,0,470);
 if(line===375&&begin===39381)return blendSlots(blendSlots(route,senkawa,2050,1,880),kotakeMukaihara,900,1,490);
 if(line===292&&begin===30137)return blendSlots(route,kotakeMukaihara,1100,-1,540);
 if(line===574&&begin===63303)return blendSlots(route,natori,2100,2.15,1550);
 return route;
}

function parallelIwanumaCorridor(routes){
 const connector=routes.find(route=>route[0]===410&&route[2]===null&&
  samePoint(route[3][0],iwanuma)&&route[3].at(-1)[0]>38.24);
 const main=routes.find(([line,,,points])=>line===612&&points[0][0]<iwanuma[0]&&points.at(-1)[0]>sendai[0]);
 if(!connector||!main)return;
 const start=nearest(main[3],iwanuma),end=nearest(main[3],sendai);
 if(start>=end)return;
 connector[3]=main[3].slice(start,end+1).map(([lat,lng,slot])=>{
  return [lat,lng,slot+1.15];
 });
}

function connectYuzawaMainLine(routes){
 const northern=routes.findIndex(([line,begin,end])=>line===409&&begin===44182&&end===44239);
 const southern=routes.findIndex(([line,begin,end])=>line===409&&begin===44372&&end===44239);
 if(northern<0||southern<0)return routes;
 const [line,start,,north]=routes[northern];
 const [,end,,south]=routes[southern];
 const continuation=south.slice(0,-1).reverse().map(([lat,lng,slot])=>[lat,lng,-slot]);
 routes[northern]=[line,start,end,[...north,...continuation]];
 return routes.filter((_,i)=>i!==southern);
}

function joinGala(routes){
 const former=routes.findIndex(([line,,,points])=>line===409&&samePoint(points.at(-1),gala));
 if(former<0)return;
 const branchPoint=[36.93733,138.80798];
 const index=routes.findIndex(([line,,,points])=>line===408&&distance(points[nearest(points,branchPoint)],branchPoint)<75);
 if(index<0)return;
 const [line,begin,end,points]=routes[index];
 const at=nearest(points,branchPoint);
 if(!at||at>=points.length-1)return;
 const node='batch06-gala';
 const lead=[
  [36.93792,138.80745,-1],[36.93894,138.80682,-.95],
  [36.94036,138.80603,-.80],[36.94166,138.80509,-.6],
  [36.94315,138.80361,-.25],[36.94476,138.80199,0],
  [36.94647,138.80091,0],[36.94782,138.80029,0],[...gala,0],
 ];
 const junction=points[at];
 routes[former]=[line,node,44334,[junction,...lead]];
 routes[index]=[line,begin,node,points.slice(0,at+1)];
 routes.push([line,node,end,points.slice(at)]);
}

function offsetRoute(points,offset){
 return points.map(([lat,lng,slot],i)=>[lat,lng,offset(i,slot)]);
}

export function batch06RevisionRoutes(raw){
 const routes=raw.map(applySurveys).map(applyThirdRoundSurveys).map(rerouteKameido).map(rerouteMinobu)
  .map(repositionFurano).map(rerouteKashiwa).map(preserveCorridorSides).map(preserveThirdRoundSlots).map(route=>[...route]);
 const soya=routes.find(([line,begin])=>line===515&&begin===57859);
 const muroran=routes.find(([line,begin])=>line===514&&begin===57485);
 const noto=routes.find(([line,,end])=>line===8&&end===879);
 if(soya){
  const section=shapeBetween(soya[3],asahikawa,shinAsahikawa);
  const onward=routes.find(([line,begin])=>line===517&&begin===58287);
  if(section.length&&onward){
   // The outside of the Asahikawa curve leads to the east side at
   // Shin-Asahikawa. Keep that side until the actual Sekihoku turnout.
   routes.push([517,57859,58287,offsetRoute(section,()=>1)]);
   soya[3]=blendSlots(soya,shinAsahikawa,1250,0,760)[3];
   const junction=[43.7819987,142.3859465];
   const local=[
    [...shinAsahikawa,1],[43.78061,142.38498,1],
    [43.78116,142.38530,1],[43.78156,142.38556,1],
    [...junction,1],[43.7826326,142.3862586,1],[43.7833234,142.3866892,1],
    [43.7839192,142.3871594,1],[43.7843723,142.3876644,.9],
    [43.7847404,142.3881808,.7],[43.7850456,142.3887067,.45],
    [43.7854097,142.3895671,.15],[43.7855396,142.3899787,0],
   ];
   const join=nearest(onward[3],[43.78581,142.39066]);
   onward[3]=[...local,...onward[3].slice(join)];
  }
 }
 if(muroran){
  const section=shapeBetween(muroran[3],tomakomai,numanohata);
  if(section.length){
   routes.push([518,58521,58413,offsetRoute(section,()=>1)]);
   const first=nearest(muroran[3],[42.681,141.713]),last=nearest(muroran[3],tomakomai);
   muroran[3]=offsetRoute(muroran[3],(i,slot)=>{
    const blend=Math.max(0,Math.min(1,1+Math.min(i-first,last-i)/15));
    return slot*(1-blend*blend*(3-2*blend));
   });
  }
 }
 if(noto){
  const jr=routes.find(([line,begin])=>line===257&&begin===26238);
  const section=shapeBetween(noto[3],wakura,nanao);
  if(jr&&section.length){
   const start=nearest(noto[3],wakura),end=nearest(jr[3],nanao);
   noto[3]=offsetRoute(noto[3],(i,slot)=>i>=start?-.5:slot);
   jr[3]=[...offsetRoute(section,()=>.5),...jr[3].slice(end+1)];
  }
 }
 parallelIwanumaCorridor(routes);
 joinGala(routes);
 return connectYuzawaMainLine(routes);
}
