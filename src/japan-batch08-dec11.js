import {spliceSurveyedTrack} from './japan-batch07-round2.js';
import * as tracks from './japan-batch08-dec11-tracks.js';
import * as throats from './japan-batch08-station-throats.js';

const asLane=points=>points.map(point=>[...point,0]);
const distance=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*Math.cos(a[0]*Math.PI/180));
const nearest=(path,point)=>path.reduce((best,p,index)=>distance(p,point)<distance(path[best],point)?index:best,0);
const awa=[33.60632,134.350972];
const kitaKumamoto=[32.82761,130.721863];
const tsugaruJunction=[41.06558,140.5697671];
const ramp=(from,to,value)=>{
 const t=Math.max(0,Math.min(1,(value-from)/(to-from)));
 return t*t*(3-2*t);
};

const splices=[
 [115,8877,8904,tracks.kokuraKagoshima],
 [115,8877,8904,tracks.mojiKagoshima],
 [124,10960,11041,tracks.kokuraNippo,'start'],
 [115,8849,9319,tracks.orioKagoshima],
 [119,9840,9995,tracks.orioChikuho],
 [118,9742,9806,throats.karatsuLead,'start',([,lng])=>-1.15*ramp(129.986,129.980,lng)],
 [121,10288,10354,tracks.karatsuMain],
 [43,3191,3238,tracks.amagiRail,'start'],
 [229,20960,20983,tracks.amagiNishitetsu,'start'],
 [132,12147,12174,tracks.kitaKumamotoKikuchi],
 [126,11667,11803,tracks.kumamotoHohi,'end'],
 [592,64231,64236,tracks.hokkaidoShinkansen],
 [511,56906,56979,tracks.kikonaiLocal,'end'],
 [612,49077,49359,tracks.tohokuIwate],
 [612,null,49345,throats.natoriMain],
 [574,63303,63311,throats.natoriAirport,'end',([,lng])=>-2.44*ramp(140.893,140.8837,lng)],
 [108,8281,8323,throats.utoShink,null,([lat])=>.69*ramp(32.658,32.681,lat)*ramp(32.732,32.709,lat)],
 [115,8849,9319,throats.utoMain],
 [112,8554,8581,throats.utoMisumi,'start',([,lng])=>1.2*ramp(130.6636,130.6684,lng)],
 [389,41740,41864,throats.shinjoMain],
 [451,52023,52080,throats.shinjoWest,'start',([,lng])=>-1.19*ramp(140.297,140.304,lng)],
 [452,52143,52194,throats.shinjoEast,'end'],
 [411,45002,45079,throats.niitsuMain],
 [387,40648,41062,throats.niitsuNorth,'end',([,lng])=>1.18*ramp(139.128,139.122,lng)],
 [444,51211,51292,throats.niitsuSouth,'start',([,lng])=>-1.18*ramp(139.130,139.122,lng)],
 [279,28884,28933,throats.joetsuLocal],
 [449,51928,51967,throats.joetsuEast,'end'],
 [588,64095,64100,throats.joetsuWest,'end'],
 [105,8009,8016,tracks.miyakonojoKitto,'end'],
 [264,26945,26960,tracks.itoigawaOito,'end'],
];

function resurvey(points,guide,terminus,slot){
 if(!terminus)return spliceSurveyedTrack(points,guide,{maxDistance:265,slot});
 const from=terminus==='start'?points[0]:points.at(-1);
 const oriented=distance(guide[0],from)<distance(guide.at(-1),from)?guide:guide.toReversed();
 return spliceSurveyedTrack(points,oriented,{from,moveStart:true,maxDistance:265,slot});
}

function joinTsugaru(routes){
 const north=routes.find(([line,begin])=>line===430&&begin===48287);
 const south=routes.find(([line,begin])=>line===430&&begin===48274);
 if(!north||!south)return routes;
 const historical=tracks.tsugaruOodai.slice(1,-1).filter(([,lng])=>lng<tsugaruJunction[1]);
 const join=nearest(tracks.tsugaruShared,south[3][0]);
 const link=nearest(south[3],tracks.tsugaruShared[join]);
 const upper=tracks.tsugaruUpper;
 const split=nearest(north[3],upper[0]);
 const survey=tracks.tsugaruShared.slice(0,join+1);
 return routes.filter(route=>route!==north&&route!==south).concat([
  [430,north[1],south[2],[...north[3].slice(0,split),...asLane(upper),...asLane(historical),...asLane(survey),...south[3].slice(link+1)]],
 ]);
}

function offsetNatoriServices(routes){
 const main=routes.find(([line,begin,end])=>line===612&&end===49345&&begin===null);
 const joban=routes.find(route=>route[0]===410&&route[2]===null&&route[3][0][0]<38.12&&route[3].at(-1)[0]>38.24);
 if(!main||!joban)return routes;
 // Use the surveyed through track for both services within the Natori
 // approach and keep the existing side and joins toward Iwanuma and Sendai.
 const path=spliceSurveyedTrack(joban[3],throats.natoriMain,{slot:1.23,maxDistance:260});
 return routes.map(route=>route===joban?[...route.slice(0,3),path]:route);
}

export function batch08Dec11Routes(routes){
 const revised=routes.flatMap(route=>{
  const [line,begin,end,original]=route;
  if(line===509)return [];
  if(line===133&&begin===12182){
   return [[line,null,end,asLane(throats.kitaKumamotoLead)]];
  }
  let points=original;
  for(const [id,a,b,guide,terminus,slot] of splices){
   if(id===line&&a===begin&&b===end)points=resurvey(points,guide,terminus,slot);
  }
  if(line===10&&end===1007)points=[...points.slice(0,-1),[...awa,0]];
  if(line===190&&begin===17094)points=[[...awa,0],...points.slice(1)];
  return [points===original?route:[line,begin,end,points]];
 });
 // On the shared stem, hide the branch's rounded end under the through line.
 const kikuchi=revised.findIndex(([line,begin])=>line===132&&begin===12147);
 if(kikuchi>=0)revised.push(...revised.splice(kikuchi,1));
 return offsetNatoriServices(joinTsugaru(revised));
}

const locations={
 '008660':[[33.90436,130.93253],-55,115,[[115],[113]],{parallel:[-80,1440],parallelClearance:1.42}],
 '008679':[[33.88872,130.87405],13.4,115,[[115],[124]],{parallel:[-290,880],parallelClearance:1.22,clearanceFrom:[[115,255,1.65,-370,1775]]}],
 '008684':[[33.88707,130.88216],15.2,115,[[255],[115],[124],[525]],{reach:240,stationOnly:[255,525],parallel:[-390,75],parallelClearance:1.22}],
 '008707':[[33.86395,130.71178],-28,115,[[119],[115]],{reach:180}],
 '008713':[[33.85805,130.88638],37.3,124,[[124],[122]],{parallel:[-185,605]}],
 '008909':[[33.68286,130.77665],38,503,[[503],[504]],{parallel:[-70,1210],parallelClearance:1.23}],
 '009019':[[33.59461,130.406345],-50.3,499,[[500],[499]],{parallel:[-70,535]}],
 '009042':[[33.58466,130.66241],4.7,119,[[116],[119]],{parallel:[-720,100]}],
 '009278':[[33.44602,129.96848],19.6,121,[[118],[121]],{measured:true}],
 '009785':[[32.78958,130.68834],-60.4,115,[[108],[115],[126]],{parallel:[-770,115],parallelClearance:1.23,clearanceFrom:[[115,108,1.55,-5400,3200]]}],
 '009850':[[32.69434,130.66903],-81.5,115,[[112],[115]],{measured:true}],
 '009872':[[32.50412,130.6215],31.4,115,[[115,487],[125]],{reach:270}],
 '010009':[[31.73664,131.07398],3.4,124,[[105],[124]],{parallel:[-630,100]}],
 '000477':[[41.67808,140.43393],-47.2,592,[[592],[511]],{parallel:[-50,650],measuredBelowGap:30}],
 '000491':[[41.14525,140.5152],51.5,592,[[592],[430]],{measuredBelowGap:26}],
 '000912':[[39.28203,141.12204],-69.4,612,[[448],[612],[435]],{parallel:[-170,270],measuredBelowGap:26}],
 '000975':[[38.92661,141.13814],-70.8,612,[[612],[425],[435]],{measuredBelowGap:29}],
 '001004':[[38.76261,140.30602],-83,389,[[451],[452,389]],{measured:true,clearanceFrom:[[452,389,1.51,-6060,0]]}],
 '001024':[[38.72141,140.31635],-88,452,[[452]],{stopOnly:true}],
 '001028':[[38.709738,140.366009],6,452,[[452]],{stopOnly:true}],
 '001212':[[38.17324,140.88274],-87,612,[[612],[410],[574]],{measured:true}],
 '001349':[[37.80021,139.12122],-89.9,411,[[411],[387,444]],{measured:true,joinTerminiSlot:1}],
 '001637':[[37.096907,138.242933],72,279,[[279]],{stopOnly:true}],
 '001643':[[37.08152,138.248335],50.2,449,[[449,588],[279]],{measured:true,joinTerminiSlot:0,clearanceFrom:[[279,449,1.5,-235,490],[279,588,1.5,-235,490]]}],
 '001662':[[37.053144,138.257692],82,279,[[279]],{stopOnly:true}],
 '001666':[[37.04370,137.86256],-18.9,278,[[278],[264],[588]],{parallel:[-465,270]}],
};
export const batch08Dec11Hubs=Object.fromEntries(Object.entries(locations).map(([id,[point,degrees,primary,lanes,options]])=>{
 const angle=degrees*Math.PI/180;
 return [id,{point,axis:[Math.cos(angle),Math.sin(angle)],primary,lanes,lines:lanes.flat(),retainSpacing:true,reach:240,...options}];
}));

export const batch08Dec11Aliases=[['000490','000491']];

export function batch08Dec11StationGroups(station,groups){
 const {id}=station;
 if(id==='000495'){
  station.lines=station.lines.filter(line=>line!==509);
  return groups.filter(group=>!group.lines.delete(509)||group.lines.size);
 }
 if(id==='000491'){
  station.name='奥津軽いまべつ・津軽二股';
  station.lines=[592,430];
  return [{...groups[0],point:[41.14525,140.5152],lines:new Set(station.lines)}];
 }
 if(id==='009005'||id==='009721'){
  const point=id==='009005'?awa:kitaKumamoto;
  return [{...groups[0],point:[...point],lines:new Set(station.lines)}];
 }
 if(id==='009296'){
  return groups.map(group=>({...group,point:group.lines.has(43)?[...tracks.amagiRail[0]]:[...tracks.amagiNishitetsu[0]]}));
 }
 if(id==='008707'){
  return [{...groups[0],point:[...batch08Dec11Hubs[id].point],lines:new Set(station.lines)}];
 }
 return groups;
}
