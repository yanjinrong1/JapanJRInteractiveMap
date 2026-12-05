import {batch06SurveySplices} from './japan-batch06-survey-data.js';

const asahikawa=[43.76344,142.35792],shinAsahikawa=[43.78021,142.38475];
const tomakomai=[42.63929,141.59581],numanohata=[42.67195,141.69304];
const wakura=[37.07469,136.92585],nanao=[37.04178,136.96422];
const gala=[36.95017,138.79949];
const iwanuma=[38.11186,140.86365],sendai=[38.259541,140.881913];
const iwate=[39.96062,141.21742];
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

function rerouteKameido(route){
 const [line,begin,end,points]=route;
 if(line!==458||begin!==52898)return route;
 const join=nearest(points,[35.69879,139.8326]);
 const approach=[
  [35.69728,139.82661,0],[35.69726,139.82748,0],[35.69727,139.82839,0],
  [35.69725,139.82933,0],[35.69727,139.83016,0],[35.69731,139.83084,0],
  [35.69748,139.83154,0],[35.69792,139.83210,0],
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
 const join=nearest(points,[35.66540,138.57398]);
 const approach=[
  [35.66700,138.56876,0],[35.66696,138.56943,0],[35.66686,138.57015,0],
  [35.66667,138.57094,0],[35.66634,138.57182,0],[35.66594,138.57271,0],
 ];
 return [line,begin,end,[...approach,...points.slice(join)]];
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
   return blendSlots(route,iwate,1200,line===435?.45:.35);
  }
 }
 if((line===400||line===607)&&begin===43296){
  return blendSlots(route,kuraganoApproach,6950,line===400?1:0,4800);
 }
 if(line===519&&begin===58521)return blendSlots(route,tomakomai,2340,2);
 if(line===518&&begin===58413)return blendSlots(route,numanohata,2860,1,1480);
 if(line===442&&begin===50839){
  return blendSlots(route,kitaFujioka,4050,1,3000);
 }
 return route;
}

function shareIwanumaCorridor(routes){
 const connector=routes.find(route=>route[0]===410&&route[2]===null&&
  samePoint(route[3][0],iwanuma)&&route[3].at(-1)[0]>38.24);
 const main=routes.find(([line,,,points])=>line===612&&points[0][0]<iwanuma[0]&&points.at(-1)[0]>sendai[0]);
 if(!connector||!main)return;
 const start=nearest(main[3],iwanuma),end=nearest(main[3],sendai);
 if(start>=end)return;
 connector[3]=main[3].slice(start,end+1).map(([lat,lng,slot])=>{
  const t=Math.min(1,distance([lat,lng],iwanuma)/250);
  return [lat,lng,slot+(1-t*t)**2*.5];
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
 const routes=raw.map(applySurveys).map(rerouteKameido).map(rerouteMinobu)
  .map(repositionFurano).map(preserveCorridorSides).map(route=>[...route]);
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
 shareIwanumaCorridor(routes);
 joinGala(routes);
 return connectYuzawaMainLine(routes);
}
