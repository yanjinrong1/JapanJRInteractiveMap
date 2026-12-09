import {spliceSurveyedTrack} from './japan-batch07-round2.js';
import {surveyedTracks as tracks} from './japan-batch07-round3-tracks.js';

function ease(from,to,value){
 const t=Math.max(0,Math.min(1,(value-from)/(to-from)));
 return t*t*(3-2*t);
}

// Slot offsets are applied only while the surveyed routes share a corridor.
// The geographic approach controls each line once they begin to diverge.
const surveys=new Map([
 [282,[[tracks.omiHokuriku,{slot:([lat])=>-.3*ease(35.5337,35.5375,lat)}]]],
 [247,[[tracks.omiKosei,{from:[35.53971,136.15139],moveStart:true,slot:([lat])=>.62*ease(35.5337,35.5375,lat)}]]],
 [558,[[tracks.ichiBisai,{slot:([lat])=>.65*ease(35.2955,35.299,lat)*ease(35.3102,35.3059,lat)}]]],
 [561,[[tracks.ichiMeitetsu]]],
 [355,[[tracks.ichiJR,{slot:-.15}],[tracks.shizuTokaido]]],
 [246,[[tracks.shioGeibi,{slot:-.12}]]],
 [275,[[tracks.shioFukuen,{moveStart:true,slot:([,lng])=>.65*ease(132.920,132.916,lng)}]]],
 [354,[[tracks.shizuShinkansen,{slot:([,lng])=>.4*ease(138.404,138.397,lng)-.42*ease(138.405,138.413,lng)}]]],
 [604,[[tracks.kobeJR,{slot:([,lng])=>.25*ease(135.178,135.184,lng)*ease(135.2166,135.211,lng)}]]],
 [256,[[tracks.okayamaMain],[tracks.kuraSanyo]]],
 [255,[[tracks.okayamaShinkansen,{slot:([,lng])=>-.55*ease(133.938,133.948,lng)*ease(134.011,134.001,lng)}],
  [tracks.kuraShinkansen,{slot:([,lng])=>-.28*ease(133.662,133.674,lng)*ease(133.701,133.691,lng)}]]],
 [261,[[tracks.okayamaAko,{from:[34.6856444,133.9873484],moveStart:true,slot:([,lng])=>.72*ease(134.000,133.994,lng)}]]],
 [96,[[tracks.furuMinami,{slot:([lat])=>.26*ease(34.5493,34.5518,lat)*ease(34.558,34.555,lat)}]]],
 [88,[[tracks.furuNagano,{moveStart:true,slot:([lat])=>.66*ease(34.5497,34.5524,lat)}]]],
]);

export function batch07Round3Routes(routes){
 return routes.map(route=>{
  const [line,begin,end,original]=route;
  let points=original;
  for(const [guide,options] of surveys.get(line)??[]){
   points=spliceSurveyedTrack(points,guide,options);
  }
  return points===original?route:[line,begin,end,points];
 });
}

const platforms={
 '004400':[[35.539119,136.151485],73,282,[[282],[247]]],
 '005111':[[35.302358,136.797263],68,355,[[355],[561],[558]]],
 '006128':[[34.97177,138.38893],147,355,[[354],[355]]],
 '006731':[[34.774255,132.913354],178,246,[[275],[246]]],
 '007173':[[34.685788,133.988129],174,256,[[261],[256]]],
 '007697':[[34.565016,133.678665],142,256,[[255],[256]]],
 '007718':[[34.554199,135.60917],115,96,[[96],[88]]],
};
export const batch07Round3Hubs=Object.fromEntries(Object.entries(platforms).map(([id,[point,angle,primary,lanes]])=>{
 const radians=angle*Math.PI/180;
 return [id,{point,axis:[Math.cos(radians),Math.sin(radians)],primary,lanes,lines:lanes.flat(),
  measured:true,zoomReach:true,reach:290}];
}));

const stationPoints={
 '006002':{355:[35.00221,138.44089]},
 '006085':{355:[34.984232,138.413077]},
 '007105':{604:[34.69486,135.195087]},
};
export function applyBatch07Round3Station(station,groups){
 const positions=stationPoints[station.id];
 if(!positions)return;
 for(const group of groups){
  const line=[...group.lines].find(id=>positions[id]);
  if(line!==undefined)group.point=positions[line];
 }
}
