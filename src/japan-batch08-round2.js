import {spliceSurveyedTrack} from './japan-batch07-round2.js';
import {
 airportJR,airportNankai,bridge,himejiEast,hiroshimaGeibi,hiroshimaShinkansen,sanyoKyushu,
 sanyoMain,tramPaths,tramStops,utazu,yokogawaKabe,
} from './japan-batch08-round2-tracks.js';

const tramBase=630;
const hiroden=['1','2','3','5','6','7','8','9','L'];
const tramColors=['#009fda','#e53210','#3435a8','#63a60a','#d89a2e','#198744','#e66aad','#797c80','#743b8d'];
const tramOperator='広島電鉄';
const mainSections=[
 [620,134.353556,'A','#0072bc'],
 [621,133.918025,'S','#bdd500','#191919'],
 [622,133.361354,'W','#f7a400','#191919'],
 [623,133.083,'X','#00a5e5'],
 [624,132.475473,'G','#62ad34'],
 [625,132.22561,'R','#d32d29'],
 [256,0,'','#55884f'],
];
const akoSections=[
 [626,134.39305,'A','#0072bc'],
 [627,0,'N','#e63728'],
];

export const isHirodenService=id=>id>=tramBase&&id<tramBase+hiroden.length;
export const hirodenScale=.63;
const oldHiroden=id=>id>=136&&id<=142;
const lane=points=>points.map(point=>[...point,0]);

export function addBatch08Round2Lines(lines){
 for(const [source,name,sections] of [[256,'山陽本線',mainSections],[261,'赤穂線',akoSections]]){
  for(const [id,,code,color,ink] of sections){
   lines[id]={...lines[source],id,name,color,code,badge:code?{color,ink}:null,service:Boolean(code),physicalLine:source};
  }
 }
 lines[604]={...lines[604],code:'A',badge:{color:'#0072bc'}};
 lines[113]={...lines[113],name:'山陽本線',code:'JA',color:'#ed2e38',service:true,badge:{color:'#ed2e38'}};
 hiroden.forEach((code,i)=>{
  const id=tramBase+i,color=tramColors[i];
  lines[id]={id,name:code==='L'?'循環線':'広電 '+code+'号線',operator:tramOperator,category:'4',code,color,service:true,tram:true,badge:{color}};
 });
}
// The R service ends at Iwakuni. The line doubles back west of the station's
// longitude between Kuba and Waki, so a meridian alone would cut it twice.
const iwakuniLatitude=34.17178;
const boundaryDistance=([id,lower],[lat,lng])=>id===625&&lng<132.30
 ?Math.max(lng-lower,Math.min(lat-iwakuniLatitude,lng-132.195))
 :lng-lower;
const match=(sections,point)=>sections.find(section=>boundaryDistance(section,point)>=0)[0];

export function batch08StationLineIds(station,physical){
 const ids=new Set(physical);
 for(const [source,sections] of [[256,mainSections],[261,akoSections]]){
  if(!ids.has(source))continue;
  if(source===256&&station.lng>134.693)continue;
  ids.delete(source);
  if(source===256&&ids.has(604))continue;
  const point=[station.lat,station.lng];
  ids.add(match(sections,point));
  const border=sections.findIndex(section=>Math.abs(boundaryDistance(section,point))<.00055);
  if(border>=0&&border+1<sections.length)ids.add(sections[border+1][0]);
  if(source===256&&station.lng>=133.0828&&station.lng<=133.1056)ids.add(624);
 }
 return ids;
}

function insertBoundaries(path,sections){
 const from=path[0],first=match(sections,from),sectionsByLine=[];
 let line=first,section=[from];
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];
  const boundaries=sections.flatMap((entry,index)=>{
   const start=boundaryDistance(entry,a),end=boundaryDistance(entry,b);
   if((start>=0)===(end>=0))return [];
   return [{fraction:start/(start-end),next:sections[end>=0?index:index+1][0]}];
  }).sort((a,b)=>a.fraction-b.fraction);
  for(const {fraction:f,next} of boundaries){
   const join=[a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])];
   section.push(join);
   if(section.length>1)sectionsByLine.push([line,section]);
   line=next;
   section=[join];
  }
  if(section.at(-1)[0]!==b[0]||section.at(-1)[1]!==b[1])section.push(b);
 }
 if(section.length>1)sectionsByLine.push([line,section]);
 return sectionsByLine;
}

export function batch08DisplayPaths(physical){
 const result=new Map(physical);
 for(const [source,sections] of [[256,mainSections],[261,akoSections]]){
  const paths=physical.get(source);
  if(!paths)continue;
  result.delete(source);
  for(const path of paths){
   if(source===256&&path.every(([,lng])=>lng>134.693)){
    const original=result.get(256)??[];
    result.set(256,[...original,path]);
    continue;
   }
   for(const [id,part] of insertBoundaries(path,sections)){
    const parts=result.get(id)??[];
    parts.push(part);
    result.set(id,parts);
   }
  }
 }
 return result;
}

const airport=[34.435808,135.24324];
const bridgeToCity=[...bridge,[34.41098,135.29942]];
const ease=(from,to,value)=>{
 const t=Math.max(0,Math.min(1,(value-from)/(to-from)));
 return t*t*(3-2*t);
};

export function batch08Round2Routes(routes){
 const result=routes.flatMap(route=>{
  const [id,begin,end,points]=route;
  if(oldHiroden(id))return [];
  if(id===256&&begin===25314)return [[256,25313,8614,lane(sanyoMain)]];
  if(id===256&&[25618,25619,25715,25761].includes(begin))return [];
  if(id===113)return [[id,begin,end,lane(sanyoKyushu)]];
  if(id===604&&end===25313)return [[id,begin,end,spliceSurveyedTrack(points,himejiEast,{to:points.at(-1),moveEnd:true,maxDistance:220})]];
  if(id===255&&begin===25129){
   return [[id,begin,end,spliceSurveyedTrack(points,hiroshimaShinkansen,{maxDistance:260,
    slot:([,lng])=>.66*ease(132.448,132.453,lng)*ease(132.470,132.466,lng)})]];
  }
  if(id===239&&begin===22043){
   return [[id,begin,end,spliceSurveyedTrack(points,yokogawaKabe,{from:points[0],moveStart:true,maxDistance:175})]];
  }
  if(id===246&&end===23208){
   return [[id,begin,end,spliceSurveyedTrack(points,hiroshimaGeibi,{from:points.at(-1),moveStart:true,maxDistance:160})]];
  }
  if(id===240&&begin===22075||id===469&&begin===53894){
   const guide=[airport,...bridgeToCity,...(id===240?airportJR.slice(0,42):airportNankai)];
   const options={from:id===240?points.at(-1):points[0],moveStart:true,maxDistance:240,
    slot:([,lng])=>(id===240?.58:-.58)*ease(135.307,135.301,lng)};
   return [[id,begin,end,spliceSurveyedTrack(points,guide,options)]];
  }
  if(id===189&&begin===16988){
   return [[id,begin,end,spliceSurveyedTrack(points,utazu,{from:points[0],moveStart:true,maxDistance:190,
    slot:([lat])=>.56*ease(34.317,34.307,lat)})]];
  }
  return [route];
 });
 return [...result,...tramPaths.map(([id,points])=>id===638?[id,-638,-638,points]:[id,null,null,points])];
}

const hubs={
 '007996':[[34.41097,135.29943],43,240,[[469],[240]],true],
 '008112':[[34.37547,131.18567],-41,253,[[271],[253]],false],
 '008252':[[34.30638,133.81382],-55,192,[[189],[192]],true],
};
const sharedHubs=Object.fromEntries(Object.entries(hubs).map(([id,[point,degrees,primary,lanes,measured]])=>{
 const angle=degrees*Math.PI/180;
 return [id,{point,axis:[Math.cos(angle),Math.sin(angle)],primary,lanes,lines:lanes.flat(),measured,retainSpacing:true,reach:230,zoomReach:true}];
}));

export const batch08Round2Hubs={
 ...sharedHubs,
 // Westbound trains use the Kabe platforms north of San'yō at Yokogawa.
 // Shinkansen is a passing track on the opposite edge.
 '007998':{point:[34.41042,132.45074],axis:[.992,-.126],primary:256,
  lanes:[[239],[256]],lines:[239,256],retainSpacing:true,reach:240,parallel:[-280,132],
  passing:[[255,1.3,-425,310]]},
 // The Geibi bay lies between Shinkansen and the through San'yō platforms.
 '008029':{point:[34.39769,132.47542],axis:[.863,.505],primary:256,
  lanes:[[255],[246],[256]],lines:[255,246,256],retainSpacing:true,reach:285,parallel:[-145,490],
  measuredBelowGap:32},
};

export function addHirodenStation(stations){
 stations.push({id:'010700',name:'松川町',lat:34.391108,lng:132.471274,lines:[]});
}

function surveyedMainStop(point){
 const path=point[1]<130.935?sanyoKyushu:sanyoMain;
 let nearest=point,best=.00085**2;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];
  if(Math.abs(a[1]-point[1])>.04&&Math.abs(b[1]-point[1])>.04)continue;
  const dy=b[0]-a[0],dx=(b[1]-a[1])*.83;
  const y=point[0]-a[0],x=(point[1]-a[1])*.83;
  const length=dx*dx+dy*dy;
  if(!length)continue;
  const fraction=Math.max(0,Math.min(1,(x*dx+y*dy)/length));
  const distance=(x-dx*fraction)**2+(y-dy*fraction)**2;
  if(distance>=best)continue;
  nearest=[a[0]+dy*fraction,a[1]+dx*fraction/.83];
  best=distance;
 }
 return nearest;
}

export function batch08Round2StationGroups(station,groups){
 const stops=tramStops[station.id];
 if(!stops&&!station.lines.some(oldHiroden)){
  if(station.lng<=134.692)for(const group of groups){
   if(group.lines.has(256)||group.lines.has(113))group.point=surveyedMainStop(group.point);
  }
  return groups;
 }
 const other=groups.flatMap(group=>{
  const lines=new Set([...group.lines].filter(id=>!oldHiroden(id)));
  return lines.size?[{...group,lines}]:[];
 });
 station.lines=[...new Set([...station.lines.filter(id=>!oldHiroden(id)),...(stops??[]).flatMap(([,ids])=>ids)])];
 return [...other,...(stops??[]).map(([point,ids],index)=>({point:[...point],lines:new Set(ids),operator:tramOperator,tram:true,
  ...(index>0?{separateLabel:station.name}:{})}))];
}
