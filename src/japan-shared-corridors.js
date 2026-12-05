import {batch00Hubs} from './japan-batch00-corridors.js';
import {batch05V02Hubs} from './japan-batch05-v02.js';
import {batch05SharedPlatformHubs} from './japan-batch05-platforms.js';
import {reviewedCorridorHubs,reviewedCorridorRoutes} from './japan-reviewed-corridors.js';
import {regionalSurveyRoutes} from './japan-regional-survey.js';
import {mappedStationTracks,surveyedInterchangePaths} from './japan-shared-corridor-shapes.js';
import {alignRegionalPlatform,regionalPlatformHubs,regionalPlatformIntersects} from './japan-regional-platforms.js';

// Station-specific lane order in the direction of the local corridor axis.
// Geographic reaches include the approaches on both sides of each platform.
export const sharedCorridorHubs={
 '002785':{point:[35.980127,139.752621],primary:454,lines:[454,465],axis:[.893,.450],core:470,reach:775},
 '005157':{point:[35.281395,139.214955],primary:433,lines:[348,607,433],axis:[.979,-.204],mapped:true,terminates:348},
 '004430':{point:[35.53164,139.49528],primary:391,lines:[360,364,391],axis:[1,0],mapped:true,terminates:360,curveTerminal:true},
 '002313':{point:[36.371935,139.73102],primary:453,lines:[453,464],axis:[.929,-.369],mapped:true},
 '002997':{point:[35.85302,139.32608],primary:442,lines:[442,295],axis:[-.015,1],mapped:true},
 '003312':{point:[35.740805,139.476843],primary:293,lines:[296,293],axis:[.772,.636],mapped:true},
 '007996':{point:[34.410965,135.29945],primary:240,lines:[469,240],axis:[.704,.710],core:590,reach:900,platformGuide:[30,-24]},
 '000309':{point:[42.9951,144.411375],primary:512,lines:[510,512],axis:[.991,.135],core:215,reach:530,terminates:510,branchSide:1},
 '001148':{point:[38.287375,140.34214],primary:389,lines:[419,389],axis:[.097,.995],core:180,reach:485,terminates:419,branchSide:-1},
 '004662':{point:[35.45509,137.407795],primary:353,lines:[353,563],axis:[.869,-.495],core:175,reach:485,terminates:563,branchSide:1,peelLead:true},
 '004738':{point:[35.43012,133.38417],primary:253,lines:[253,269],axis:[.876,-.483],core:215,reach:575,terminates:269,branchSide:1,peelLead:true},
 '004793':{point:[35.40687,132.909225],primary:253,lines:[284,253],axis:[-.679,.734],core:180,reach:530,terminates:284,branchSide:1},
 '005229':{point:[35.25101,140.391028],primary:393,lines:[393,2],axis:[.037,.999],core:165,reach:460,terminates:2,branchSide:-1},
 '005806':{point:[35.058695,134.031815],primary:272,lines:[234,272],axis:[.999,-.052],core:190,reach:485,terminates:234,branchSide:1},
 '006960':{point:[34.72326,137.484455],primary:355,lines:[336,355],axis:[.977,.215],core:160,reach:470,terminates:336,branchSide:1},
 '008552':{point:[34.032445,133.857665],primary:186,lines:[186,187],axis:[.997,.076],core:170,reach:495,terminates:187,branchSide:1},
 '009471':{point:[33.23924,132.569715],primary:192,lines:[193,192],axis:[.028,1],core:185,reach:505,terminates:193,branchSide:-1},
};

export const originalBatch05CorridorHubs={...sharedCorridorHubs,...reviewedCorridorHubs,...batch05SharedPlatformHubs};
export const allSharedCorridorHubs={...originalBatch05CorridorHubs,...batch05V02Hubs,...batch00Hubs};

// Separate the line strokes through the physical platform corridor only.
const mappedLaneWindows={
 364:[139.4891,139.4914,139.4983,139.5006,-.5],
 391:[139.4891,139.4914,139.4983,139.5006,.5],
 453:[139.7243,139.7272,139.7389,139.7417,-.5],
 464:[139.7243,139.7272,139.7389,139.7417,.5],
};
const smooth=t=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};

const fade=(value,core,reach)=>smooth((reach-Math.abs(value))/(reach-core));
const surveyedRoutes={
 '295:30284':{path:'hannoInbound',replaceEnd:true},
 '295:30389':{path:'hannoTerminal',replaceStart:true,replaceEnd:true},
 '295:30395':{path:'hannoOutbound',replaceStart:true,slot:lat=>-.5*fade(lat-35.85302,.00125,.0026)},
 '442:50839':{path:'hachiko',slot:lat=>-.5*fade(lat-35.85302,.00125,.0026)},
 '296:30440':{path:'haijima',slot:(_,lng)=>.54*fade(lng-139.47684,.00115,.00215)},
 '293:30170':{path:'tamako',slot:(lat,lng)=>-.54*fade(Math.hypot(lat-35.740805,(lng-139.476843)*.81),.00095,.00185)},
 '348:35363':{path:'gotemba',replaceStart:true,slot:(_,lng)=>1.1*fade(lng-139.214955,.0026,.0069)},
 '607:48777':{path:'tokaido',slot:(_,lng)=>.12*fade(lng-139.214955,.0035,.011)},
 '433:48778':{path:'tokaido',slot:(_,lng)=>-.98*fade(lng-139.214955,.0035,.011)},
};

// Keep the surveyed centreline and blend only at its splice points. Route
// endpoints at the Hanno junction use the same surveyed point on all legs.
function spliceSurvey(points,{path,replaceStart,replaceEnd,slot}){
 const survey=surveyedInterchangePaths[path];
 const distance=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*.81);
 const start=replaceStart?0:nearestVertex(points,survey[0],distance);
 const end=replaceEnd?points.length-1:nearestVertex(points,survey.at(-1),distance);
 const a=points[start],b=points[end];
 if(start>=end||distance(a,survey[0])>.0016||distance(b,survey.at(-1))>.0016)return points;
 const samples=[];
 let length=0;
 for(let i=1;i<survey.length;i++){
  const p=survey[i-1],q=survey[i],segment=distance(p,q);
  const count=Math.ceil(segment/.00011);
  for(let j=0;j<count;j++){
   const t=j/count;
   samples.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),length+t*segment]);
  }
  length+=segment;
 }
 samples.push([...survey.at(-1),length]);
 const revised=samples.map(([lat,lng,d])=>{
  const startWeight=replaceStart?0:1-smooth(d/.0015);
  const endWeight=replaceEnd?0:1-smooth((length-d)/.0015);
  const newSlot=(slot?.(lat,lng)??0)*(1-startWeight-endWeight)+a[2]*startWeight+b[2]*endWeight;
  return [
   lat+(a[0]-survey[0][0])*startWeight+(b[0]-survey.at(-1)[0])*endWeight,
   lng+(a[1]-survey[0][1])*startWeight+(b[1]-survey.at(-1)[1])*endWeight,
   newSlot,
  ];
 });
 return [...points.slice(0,start),...revised,...points.slice(end+1)];
}

function nearestVertex(points,target,distance){
 return points.reduce((best,p,i)=>distance(p,target)<distance(points[best],target)?i:best,0);
}

function shapeFromSurvey(points,survey,window){
 const nearest=target=>points.reduce((best,p,i)=>
  Math.hypot(target[0]-p[0],target[1]-p[1])<Math.hypot(target[0]-points[best][0],target[1]-points[best][1])?i:best,0);
 const west=nearest(survey[0]),east=nearest(survey.at(-1));
 const a=points[west],b=points[east];
 if(west===east||b[1]-a[1]<.003||
  Math.hypot(a[0]-survey[0][0],a[1]-survey[0][1])>.0015||
  Math.hypot(b[0]-survey.at(-1)[0],b[1]-survey.at(-1)[1])>.0015)return null;
 const direction=Math.sign(east-west);
 const old=points.slice(Math.min(west,east),Math.max(west,east)+1).toSorted((p,q)=>p[1]-q[1]);
 const interpolate=(path,lng)=>{
  const i=path.findIndex(p=>p[1]>=lng);
  if(i<1)return path[i===0?0:path.length-1][0];
  const a=path[i-1],b=path[i];
  return a[0]+(b[0]-a[0])*(lng-a[1])/(b[1]-a[1]||1);
 };
 const [start,join,leave,finish,slot]=window;
 const count=Math.ceil((b[1]-a[1])/.00012);
 const curve=Array.from({length:count+1},(_,i)=>{
  if(i===0)return a;
  if(i===count)return b;
  const lng=a[1]+(b[1]-a[1])*i/count;
  const surveyWeight=smooth((lng-a[1])/.0011)*smooth((b[1]-lng)/.0011);
  const lat=interpolate(old,lng)*(1-surveyWeight)+interpolate(survey,lng)*surveyWeight;
  const lane=slot*direction*smooth((lng-start)/(join-start))*smooth((finish-lng)/(finish-leave));
  return [lat,lng,lane];
 });
 return [...points.slice(0,Math.min(west,east)),...(direction<0?curve.reverse():curve),...points.slice(Math.max(west,east)+1)];
}

export function sharedCorridorRoutes(routes){
 return reviewedCorridorRoutes(regionalSurveyRoutes(routes)).map(route=>{
  const [line,begin,end,points]=route;
  const interchange=surveyedRoutes[line+':'+begin];
  if(interchange){
   const revised=spliceSurvey(points,interchange);
   return revised===points?route:[line,begin,end,revised];
  }
  const survey=mappedStationTracks[line];
  if(!survey)return route;
  if(line===360){
   // The curve and platform are represented by the real terminal approach.
   const start=points.reduce((best,p,i)=>Math.hypot(p[0]-survey[0][0],p[1]-survey[0][1])<
    Math.hypot(points[best][0]-survey[0][0],points[best][1]-survey[0][1])?i:best,0);
   if(Math.abs(points[start][0]-survey[0][0])>.0007||Math.abs(points.at(-1)[1]-139.494122)>.0007)return route;
   const curve=survey.map(([lat,lng])=>[lat,lng,0]);
   return [line,begin,end,[...points.slice(0,start),...curve]];
  }
  const revised=shapeFromSurvey(points,survey,mappedLaneWindows[line]);
  return revised?[line,begin,end,revised]:route;
 });
}

const norm=(x,y)=>{const length=Math.hypot(x,y)||1;return [x/length,y/length];};

function frameFor(hub,project){
 const origin=project(hub.point);
 const [x,y]=norm(...hub.axis);
 const north=project([hub.point[0]+.001,hub.point[1]]);
 const metre=Math.abs(north.y-origin.y)/111.32;
 return {
  metre,
  flatten:point=>{
   const p=project(point),dx=(p.x-origin.x)/metre,dy=(p.y-origin.y)/metre;
   return {s:dx*x+dy*y,v:-dx*y+dy*x};
  },
  world:({s,v})=>({x:origin.x+metre*(s*x-v*y),y:origin.y+metre*(s*y+v*x)}),
 };
}

function smoothApproach(knots,firstSlope,lastSlope,world,unproject){
 const secants=knots.slice(1).map((b,i)=>(b.v-knots[i].v)/(b.s-knots[i].s));
 const slopes=knots.map((_,i)=>{
  if(i===0)return firstSlope;
  if(i===knots.length-1)return lastSlope;
  const a=secants[i-1],b=secants[i];
  return a*b>0?2*a*b/(a+b):0;
 });
 const positions=knots.slice(1).flatMap((b,i)=>{
  const a=knots[i],length=b.s-a.s,steps=Math.ceil(length/14);
  return Array.from({length:steps},(_,j)=>{
   const t=j/steps,u=1-t,h=t*t*(3-2*t);
   return {s:a.s+t*length,v:a.v*(1-h)+b.v*h+length*t*u*(slopes[i]*u-slopes[i+1]*t)};
  });
 });
 return [...positions,knots.at(-1)].map(point=>unproject(world(point)));
}

function closestSection(points,goal,bound=1100){
 return points.reduce((best,p,i)=>
  Math.abs(p.v)<bound&&Math.abs(p.s-goal)<(best<0?Infinity:Math.abs(points[best].s-goal))?i:best,-1);
}

function walkApproach(points,start,direction,reach){
 let distance=0,i=start;
 while(points[i+direction]&&distance<reach){
  const a=points[i],b=points[i+direction];
  distance+=Math.hypot(b.s-a.s,b.v-a.v);
  i+=direction;
 }
 return i;
}

function curveToPlatform(points,start,direction,offset,world,unproject){
 const a=points[start],previous=points[start-direction]??a;
 const join={s:-95,v:offset};
 const handle=Math.hypot(join.s-a.s,join.v-a.v)*.35;
 const [x,y]=norm(a.s-previous.s,a.v-previous.v);
 const b={s:a.s+x*handle,v:a.v+y*handle};
 const c={s:join.s-Math.min(handle,Math.abs(join.s-a.s)*.8),v:offset};
 const count=Math.max(24,Math.ceil(handle*3/14));
 const curve=Array.from({length:count+1},(_,i)=>{
  const t=i/count,u=1-t;
  const at=key=>u*u*u*a[key]+3*u*u*t*b[key]+3*u*t*t*c[key]+t*t*t*join[key];
  return unproject(world({s:at('s'),v:at('v')}));
 });
 curve.push(unproject(world({s:0,v:offset})));
 return curve;
}

function endSlope(points,at,next){
 const a=points[at],b=points[next]??a;
 return Math.max(-4,Math.min(4,(b.v-a.v)/(b.s-a.s||1)));
}

// Build every platform lane at the same sampling density. Each approach
// joins the original path at a matching tangent outside the station.
function alignSampledHub(byLine,hub,gap,frame,unproject){
 const {metre,flatten,world}=frame,side=hub.branchSide;
 const pitch=gap/metre,middle=(hub.lines.length-1)/2;
 const reach=Math.max(hub.reach*1.42,pitch*4.3,620);
 const replacements=[];
 for(const [i,line] of hub.lines.entries()){
  const terminal=line===hub.terminates,offset=(i-middle)*pitch;
  const path=byLine.get(line).find(path=>{
   if(terminal)return [path[0],path.at(-1)].map(flatten).some(p=>Math.hypot(p.s,p.v)<285);
   return path.some(point=>{const {s,v}=flatten(point);return Math.abs(s)<160&&Math.abs(v)<260;});
  });
  if(!path)return null;
  const raw=path.map(flatten);
  const center=terminal?(Math.hypot(raw[0].s,raw[0].v)<Math.hypot(raw.at(-1).s,raw.at(-1).v)?0:raw.length-1):
   raw.reduce((best,p,i)=>Math.hypot(p.s,p.v)<Math.hypot(raw[best].s,raw[best].v)?i:best,0);
  const direction=terminal?(center===0?side:-side):
   Math.sign(raw[Math.min(raw.length-1,center+3)].s-raw[Math.max(0,center-3)].s)||1;
  const west=terminal&&side>0?center:walkApproach(raw,center,-direction,reach);
  const east=terminal&&side<0?center:walkApproach(raw,center,direction,reach);
  if(west===east)return null;
  const a=terminal&&side>0?{s:0,v:offset}:raw[west];
  const b=terminal&&side<0?{s:0,v:offset}:raw[east];
  const westCore=terminal?hub.terminalCore??hub.core:hub.core;
  const eastCore=hub.eastCore??hub.core;
  if((a.s<0&&a.s>=-westCore)||(b.s>0&&b.s<=eastCore)||a.s>0||b.s<0)return null;
  const inboard=[];
  if(a.s<0)inboard.push({s:-westCore,v:offset+(hub.platformGuide?.[0]??0)});
  if(hub.platformGuide)inboard.push({s:0,v:offset});
  if(b.s>0)inboard.push({s:eastCore,v:offset+(hub.platformGuide?.[1]??0)});
  const firstSlope=a===raw[west]?endSlope(raw,west,west-direction):0;
  const lastSlope=b===raw[east]?endSlope(raw,east,east+direction):0;
  if(terminal&&hub.peelLead){
   // Reserve the outer part of the turn for the steeper geographic exit.
   const lead=Math.min(115,(b.s-hub.core)/4);
   inboard.push({s:b.s-lead,v:Math.max(offset+7,b.v-lastSlope*lead*.55)});
  }
  const curve=smoothApproach([a,...inboard,b],firstSlope,lastSlope,world,unproject);
  replacements.push({path,west,east,curve:direction<0?curve.reverse():curve});
 }
 for(const {path,west,east,curve} of replacements){
  path.splice(Math.min(west,east),Math.abs(east-west)+1,...curve);
 }
 return {a:world({s:0,v:-middle*pitch}),b:world({s:0,v:middle*pitch}),distance:2*middle*gap};
}

// Redraw both approaches through the physical divergence. Interpolating
// from the rendered vertices near the station itself can create a hook when
// those vertices change density or change offset at fractional zoom levels.
function alignKasukabe(byLine,gap,frame,unproject){
 const {metre,flatten,world}=frame;
 const half=gap/(2*metre);
 const templates=[
  [[-530,-53-half],[-230,-half],[200,-half],[495,-3-half],[735,2-half*.65]],
  [[-530,133+half*.34],[-255,half],[235,half],[510,half+7],[755,92+half*.42]],
 ];
 const replacements=[];
 for(const [index,line] of [454,465].entries()){
  const path=byLine.get(line).find(path=>path.some(point=>{
   const {s,v}=flatten(point);
   return Math.abs(s)<160&&Math.abs(v)<260;
  }));
  if(!path)return null;
  const raw=path.map(flatten);
  const west=closestSection(raw,-840),east=closestSection(raw,970);
  if(west<0||east<0||west===east||raw[west].s>-710||raw[east].s<840)return null;
  const direction=Math.sign(east-west);
  const knots=[raw[west],...templates[index].map(([s,v])=>({s,v})),raw[east]];
  const curve=smoothApproach(knots,endSlope(raw,west,west-direction),endSlope(raw,east,east+direction),world,unproject);
  replacements.push({path,west,east,curve:direction<0?curve.reverse():curve});
 }
 for(const {path,west,east,curve} of replacements){
  path.splice(Math.min(west,east),Math.abs(east-west)+1,...curve);
 }
 const a=world({s:0,v:-half}),b=world({s:0,v:half});
 return {a,b,distance:gap};
}

function spanFromMappedTracks(byLine,hub,frame,gap,unproject){
 const {flatten,world,metre}=frame;
 const anchors=hub.lines.filter(line=>!hub.curveTerminal||line!==hub.terminates).map(line=>{
  let best;
  const consider=(v,s=0)=>{
   if(best===undefined||Math.hypot(s,v)<Math.hypot(best.s,best.v))best={s,v};
  };
  for(const path of byLine.get(line)){
   if(line===hub.terminates){
    for(const point of [path[0],path.at(-1)]){
     const {s,v}=flatten(point);
     if(Math.abs(s)<35)consider(v,s);
    }
    continue;
   }
   let a=flatten(path[0]);
   for(let i=1;i<path.length;i++){
    const b=flatten(path[i]),t=-a.s/(b.s-a.s);
    if(t>=0&&t<=1)consider(a.v+(b.v-a.v)*t);
    a=b;
   }
  }
  return best;
 });
 if(hub.curveTerminal&&anchors[0]){
  const path=byLine.get(hub.terminates).find(path=>{
   const end=flatten(path.at(-1));
   return Math.hypot(end.s,end.v)<160;
  });
  if(!path)return null;
  const raw=path.map(flatten),offset=anchors[0].v-gap/metre;
  const cut=walkApproach(raw,raw.length-1,-1,Math.max(715,Math.abs(offset)*4));
  const curve=curveToPlatform(raw,cut,1,offset,world,unproject);
  path.splice(cut,path.length-cut,...curve);
  anchors.unshift({s:0,v:offset});
 }
 if(anchors.some(v=>v===undefined)||anchors.some((point,i)=>i>0&&point.v<=anchors[i-1].v))return null;
 const a=world(anchors[0]),b=world(anchors.at(-1));
 return {a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
}

function platformTerminal(byLine,line,flatten){
 let nearest;
 for(const path of byLine.get(line)??[]){
  for(const [index,step] of [[0,1],[path.length-1,-1]]){
   const point=flatten(path[index]);
   const distance=Math.hypot(point.s,point.v);
   if(!nearest||distance<nearest.distance)nearest={path,index,step,point,distance};
  }
 }
 return nearest;
}

function movePlatformTerminal({path,index,step,point},target,frame,gap,unproject){
 const {flatten,world,metre}=frame;
 const taper=Math.max(90,2*gap/metre);
 for(let i=index;path[i];i+=step){
  const sample=flatten(path[i]);
  const distance=Math.hypot(sample.s-point.s,sample.v-point.v);
  if(distance>=taper)break;
  const amount=1-smooth(distance/taper);
  path[i]=unproject(world({s:sample.s+(target.s-point.s)*amount,v:sample.v+(target.v-point.v)*amount}));
 }
}

function joinReviewedTerminals(byLine,lines,frame,gap,unproject){
 const {flatten,metre}=frame;
 const terminals=lines.map(line=>platformTerminal(byLine,line,flatten));
 if(terminals.some(end=>!end||Math.abs(end.point.s)>Math.max(60,gap/metre)))return;
 const v=(terminals[0].point.v+terminals[1].point.v)/2;
 for(const end of terminals)movePlatformTerminal(end,{s:0,v},frame,gap,unproject);
}

function reviewedPlatformSpan(byLine,hub,frame,gap,unproject){
 const {flatten,world,metre}=frame;
 if(hub.joined)joinReviewedTerminals(byLine,hub.joined,frame,gap,unproject);
 const center=world({s:0,v:0}),normal=world({s:0,v:1});
 const axis={x:normal.x-center.x,y:normal.y-center.y};
 if(hub.crossing)return {a:center,b:center,distance:0,axis};
 if(hub.terminalLane){
  const {line,slot}=hub.terminalLane;
  const end=platformTerminal(byLine,line,flatten);
  const primary=platformTerminal(byLine,hub.primary,flatten);
  if(end&&primary&&primary.distance<70&&end.distance<Math.max(100,2*gap/metre)){
   movePlatformTerminal(end,{s:0,v:primary.point.v+slot*gap/metre},frame,gap,unproject);
  }
 }
 for(const [line,slot] of hub.terminalLanes??[]){
  const end=platformTerminal(byLine,line,flatten);
  if(end&&end.distance<Math.max(175,3*gap/metre)){
   movePlatformTerminal(end,{s:0,v:slot*gap/metre},frame,gap,unproject);
  }
 }
 const ends=new Map();
 for(const line of hub.platformEnds??[]){
  const end=platformTerminal(byLine,line,flatten);
  if(end&&Math.abs(end.point.s)<=Math.max(48,.6*gap/metre)){
   ends.set(line,end);
  }
 }
 const anchors=hub.lines.map(line=>{
  const end=ends.get(line);
  if(end)return {s:0,v:end.point.v};
  let best;
  const consider=(s,v)=>{
   if(hub.batch05 ? Math.abs(s)>1e-5||Math.abs(v)>62+1.8*gap/metre :
    Math.abs(s)>Math.max(45,1.5*gap/metre))return;
   if(!best||Math.hypot(s,v)<Math.hypot(best.s,best.v))best={s,v};
  };
  for(const path of byLine.get(line)){
   let a=flatten(path[0]);
   consider(a.s,a.v);
   if(hub.terminals?.includes(line)||hub.terminalLanes?.some(([id])=>id===line)){
    const end=flatten(path.at(-1));
    consider(end.s,end.v);
    continue;
   }
   for(let i=1;i<path.length;i++){
    const b=flatten(path[i]);
    const t=-a.s/(b.s-a.s);
    if(t>=0&&t<=1)consider(0,a.v+(b.v-a.v)*t);
    if(i===path.length-1)consider(b.s,b.v);
    a=b;
   }
  }
  return best;
 });
 if(anchors.some(anchor=>!anchor))return null;
 anchors.sort((a,b)=>a.v-b.v);
 const a=world({s:0,v:anchors[0].v}),b=world({s:0,v:anchors.at(-1).v});
 const distance=Math.hypot(b.x-a.x,b.y-a.y);
 if(hub.batch05 && distance>Math.max(gap*3.1,66*metre))return null;
 for(const end of ends.values())movePlatformTerminal(end,{s:0,v:end.point.v},frame,gap,unproject);
 return {a,b,distance,axis};
}

export function alignSharedCorridors(byLine,gap,project,unproject,bounds,hubs=allSharedCorridorHubs,excluded){
 const spans={};
 for(const [id,hub] of Object.entries(hubs)){
  const visible=hub.joined?regionalPlatformIntersects(hub,bounds):bounds.contains(hub.point);
  if(excluded?.[id]||!visible||!hub.lines.every(line=>byLine.has(line)))continue;
  const frame=frameFor(hub,project);
  const span=(reviewedCorridorHubs[id]||batch05V02Hubs[id]===hub||batch00Hubs[id]===hub||hub.batch05)?reviewedPlatformSpan(byLine,hub,frame,gap,unproject):hub.mapped?spanFromMappedTracks(byLine,hub,frame,gap,unproject):
   id==='002785'?alignKasukabe(byLine,gap,frame,unproject):alignSampledHub(byLine,hub,gap,frame,unproject);
  if(span)spans[id]=span;
 }
 for(const [id,hub] of Object.entries(regionalPlatformHubs)){
  if(excluded?.[id]||!regionalPlatformIntersects(hub,bounds)||!hub.lines.every(line=>byLine.has(line)))continue;
  const span=alignRegionalPlatform(byLine,hub,gap,frameFor(hub,project),unproject);
  if(span)spans[id]=span;
 }
 return spans;
}
