import {batch06SurveySplices} from './japan-batch06-survey-data.js';

const asahikawa=[43.76344,142.35792],shinAsahikawa=[43.78021,142.38475];
const tomakomai=[42.63929,141.59581],numanohata=[42.67195,141.69304];
const wakura=[37.07469,136.92585],nanao=[37.04178,136.96422];
const gala=[36.95017,138.79949];
const iwanuma=[38.11186,140.86365],sendai=[38.259541,140.881913];
const iwate=[39.96062,141.21742];
const kuragano=[36.30029,139.04944],kitaFujioka=[36.28214,139.08146];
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
 const join=nearest(points,[43.76119,142.36071]);
 const lead=[
  [43.76321,142.35782,0],[43.76303,142.35839,0],
  [43.76276,142.35894,0],[43.76241,142.35948,0],
  [43.76204,142.35991,0],[43.76159,142.36032,0],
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

function blendSlots(route,center,reach,target){
 const [line,begin,end,points]=route;
 const next=offsetRoute(points,(i,slot)=>{
  const fraction=Math.min(1,distance(points[i],center)/reach);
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
  return blendSlots(blendSlots(route,kitaFujioka,1550,line===400?.5:0),kuragano,1400,line===400?.5:0);
 }
 if(line===519&&begin===58521)return blendSlots(route,tomakomai,2340,2);
 if(line===518&&begin===58413)return blendSlots(route,numanohata,540,1);
 if(line===442&&begin===50839){
  return blendSlots(blendSlots(route,kitaFujioka,1350,1),kuragano,1600,1);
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
  if(section.length)routes.push([517,57859,58287,offsetRoute(section,i=>1-2*Math.min(1,Math.max(0,(i-section.length*.16)/(section.length*.51))))]);
 }
 if(muroran){
  const section=shapeBetween(muroran[3],tomakomai,numanohata);
  if(section.length){
   routes.push([518,58521,58413,offsetRoute(section,()=>1)]);
   const start=nearest(muroran[3],numanohata),finish=nearest(muroran[3],tomakomai);
   muroran[3]=offsetRoute(muroran[3],(i,slot)=>i>=start&&i<=finish?0:slot);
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
