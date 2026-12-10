import {spliceSurveyedTrack} from './japan-batch07-round2.js';
import {tokaidoSurveys as survey} from './japan-batch07-round4-tracks.js';

const MINO_AKASAKA=615;
const MOTO=[34.68957,135.18718];
const ATAMI=[35.10394,139.07812];
// The JR platform runs alongside the eastern end of the Gakunan tracks.
const YOSHIWARA=[35.144035,138.7014];
const KANAYA=[34.81949,138.126087];
const atamiItoApproach=[...survey.atamiIto,[35.10384,139.07834]];
const akasakaJunction=[35.37260,136.58535];
const kakegawa=[34.76937,138.01422];
const ease=(from,to,value)=>{
 const t=Math.max(0,Math.min(1,(value-from)/(to-from)));
 return t*t*(3-2*t);
};

// Bends follow the geographic tracks. Extra spacing is limited to the
// run alongside another route, with no offset at the outer joins.
const trackSlot=(point)=>point[2]??0;
const caSections=['obu','mikawa','toyohashi','hamanako','hamamatsu','kanaya','yaizu','fuji','numazu'];
const shinkansenSections=['toyohashiShinkansen','hamanakoShinkansen','hamamatsuShinkansen','yaizuShinkansen'];
const approaches=new Map([
 [357,['taketoyo',{from:[35.0087,136.9618],moveStart:true,slot:([lat])=>.68*ease(34.997,35.005,lat)}]],
 [351,['minobu',{to:[35.15163,138.65211],moveEnd:true,slot:([lat])=>-.55*ease(35.157,35.152,lat)}]],
 [348,['gotemba',{from:[35.10303,138.86056],moveStart:true,slot:([lat])=>-.68*ease(35.111,35.104,lat)}]],
 [336,['kakegawaTenhama',{to:[34.76941,138.01456],moveEnd:true,slot:([,lng])=>-.62*ease(138.004,138.013,lng)}]],
 [385,['atamiIto',{to:[35.10356,139.07783],moveEnd:true,slot:([,lng])=>.80*ease(139.0623,139.0652,lng)}]],
]);

export function batch07Round4Routes(routes){
 const maibara=routes.find(([line,begin,end])=>line===355&&begin===36980&&end===37034);
 return routes.flatMap(route=>{
  const [line,begin,end,source]=route;
  if(line===355&&begin===36999&&end===37011){
   return [[MINO_AKASAKA,begin,end,[akasakaJunction,...survey.akasaka.slice(1)].map(point=>[...point,0])]];
  }
  if(line===355&&maibara&&[36980,36983].includes(begin)&&[36980,36983,36999,37034].includes(end))return [];

  let points=source;
  let tail=end;
  if(line===355&&begin===36480){
   if(maibara){
    points=spliceSurveyedTrack([...source,...maibara[3]],survey.tarui,{maxDistance:420});
    tail=maibara[2];
   }
   for(const section of caSections){
    points=spliceSurveyedTrack(points,survey[section],{maxDistance:440});
   }
   const atami=[...survey.atami.slice(0,-1),ATAMI];
   points=spliceSurveyedTrack(points,atami,{to:source[0],moveEnd:true,maxDistance:440});
  }
  if(line===433&&end===48829){
   points=spliceSurveyedTrack(points,[ATAMI,...survey.yugawara.slice(1)],{from:source.at(-1),moveStart:true,maxDistance:420});
  }
  if(line===354){
   for(const section of shinkansenSections){
    points=spliceSurveyedTrack(points,survey[section],{slot:trackSlot,maxDistance:430});
   }
   points=spliceSurveyedTrack(points,survey.atamiShinkansen,{
    slot:([,lng])=>-.40*ease(139.071,139.075,lng)*ease(139.084,139.080,lng),maxDistance:430,
   });
  }
  if(line===42&&begin===3147){
   points=spliceSurveyedTrack(points,survey.gakunan,{
    from:source[0],moveStart:true,maxDistance:440,
    slot:([lat,lng])=>.84*ease(138.6905,138.6954,lng)*ease(35.150,35.146,lat),
   });
  }
  if(line===308&&begin===31380){
   points=spliceSurveyedTrack(points,survey.kanayaOigawa,{
    from:source[0],moveStart:true,maxDistance:180,
    slot:([,lng])=>-.83*ease(138.14075,138.137,lng),
   });
  }
  const approach=approaches.get(line);
  if(approach&&(line!==351||end===35906)){
   const [section,options]=approach;
   const guide=line===385?atamiItoApproach:survey[section];
   points=spliceSurveyedTrack(points,guide,{...options,maxDistance:440});
  }
  if(line===164||line===166){
   points=points.map(([lat,lng,slot])=>{
    const offset=1.10*ease(135.176,135.186,lng)*ease(135.197,135.189,lng);
    return offset?[lat,lng,slot-offset]:[lat,lng,slot];
   });
  }

  return points===source?[route]:[[line,begin,tail,points]];
 });
}

const platforms={
 '007160':[MOTO,142,604,[[604],[164,166]],true],
 '005974':[[35.00870,136.96176],64,355,[[355],[357]],false],
 '007059':[[34.70401,137.73481],143,355,[[354],[355]],false],
 '006746':[kakegawa,173,355,[[354],[355],[336]],false],
 '006547':[KANAYA,-49,355,[[308],[355]],true],
 '005522':[[35.15137,138.65092],4,355,[[351],[355]],true],
 '005543':[YOSHIWARA,12,355,[[42],[355]],true],
 '005689':[[35.10312,138.85934],0,355,[[348],[355]],false],
 '005685':[ATAMI,-43,355,[[354],[355,433],[385]],true],
};
export const batch07Round4Hubs=Object.fromEntries(Object.entries(platforms).map(([id,[point,angle,primary,lanes,measured]])=>{
 const radians=angle*Math.PI/180;
 return [id,{point,axis:[Math.cos(radians),Math.sin(radians)],primary,lanes,lines:lanes.flat(),
  measured,retainSpacing:true,zoomReach:true,reach:270}];
}));

export function addBatch07Round4Lines(lines){
 lines[MINO_AKASAKA]={...lines[355],id:MINO_AKASAKA,name:'美濃赤坂線',code:undefined};
}

const stopPoints={
 '004914':[355,[35.369754,136.531415]],
 '004934':[355,[35.363867,136.470574]],
 '006549':[355,[34.818327,137.249302]],
 '006566':[355,[34.815756,137.282782]],
 '006649':[355,[34.796869,137.353026]],
 '006960':[355,[34.723319,137.48441]],
 '006993':[355,[34.71684,137.546026]],
 '007172':[355,[34.685716,137.627139]],
 '006979':[355,[34.718434,137.885234]],
 '006867':[355,[34.741394,137.925774]],
 '006382':[355,[34.872318,138.318173]],
 '006259':[355,[34.92217,138.359621]],
 '005668':[355,[35.108727,138.97099]],
 '005541':[433,[35.146198,139.10223]],
};
function replaceLine(station,groups,oldLine,service){
 station.lines=[...new Set(station.lines.map(line=>line===oldLine?service:line))];
 for(const group of groups)if(group.lines.delete(oldLine))group.lines.add(service);
}

export function applyBatch07Round4Station(station,groups){
 if(station.lines.includes(266)){
  const service=station.lng<135.495876?604:603;
  replaceLine(station,groups,266,service);
 }
 if(['004873','004907'].includes(station.id))replaceLine(station,groups,355,MINO_AKASAKA);
 if(station.id==='004923'){
  station.lines=[...new Set([...station.lines,MINO_AKASAKA])];
  groups.find(group=>group.lines.has(355))?.lines.add(MINO_AKASAKA);
 }
 const stop=stopPoints[station.id];
 if(stop){
  const [line,point]=stop;
  for(const group of groups)if(group.lines.has(line))group.point=point;
 }
}
