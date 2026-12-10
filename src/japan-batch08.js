import {spliceSurveyedTrack} from './japan-batch07-round2.js';
import {batch08SurveyedTracks} from './japan-batch08-tracks.js';

const trackEdits=new Map();
for(const [line,begin,end,from,to,moveStart,moveEnd,slot,guide] of batch08SurveyedTracks){
 const key=`${line}:${begin}:${end}`;
 const sections=trackEdits.get(key)??[];
 sections.push({from,to,moveStart,moveEnd,slot,guide});
 trackEdits.set(key,sections);
}

export function batch08Routes(routes){
 return routes.map(route=>{
  const [line,begin,end,source]=route;
  const sections=trackEdits.get(`${line}:${begin}:${end}`);
  if(!sections)return route;
  const points=sections.reduce((points,{guide,from,to,moveStart,moveEnd,slot})=>spliceSurveyedTrack(
   points,guide,{from:moveStart?points[0]:from,to:moveEnd?points.at(-1):to,moveStart,moveEnd,slot,maxDistance:260},
  ),source);
  return points===source?route:[line,begin,end,points];
 });
}
const platforms={
 "007810":[[34.5131717,135.8459862],-10.2,251,[[87],[251]],true], // 桜井 · OSM 839787138
 "007825":[[34.5085919,135.720808],-2.0,96,[[96],[80]],true], // 尺土 · OSM 877852982
 "007942":[[34.4455168,135.3575974],-44.2,474,[[474],[227]],false], // 貝塚 · OSM 25723146
 "007982":[[34.4207255,135.7504649],-78.2,285,[[285],[78]],true], // 吉野口 · OSM 764573337
 "007992":[[34.4111464,135.3173394],-19.8,474,[[469],[474]],true], // 泉佐野 · OSM 157339281
 "008163":[[34.3505549,134.0453379],-25.3,192,[[192],[185]],true], // 高松 · OSM 87472388
 "008232":[[34.3181859,135.6147588],-9.4,285,[[472],[285]],true], // 橋本 · OSM 1390614782
 "008419":[[34.1717985,132.225545],-71.0,256,[[242],[256]],true], // 岩国 · OSM 689055835
 "008529":[[34.0510493,131.8027727],56.7,256,[[256],[255]],true], // 徳山 · OSM 24463430
 "008902":[[33.6888603,130.4298297],51.8,110,[[110],[230]],true], // 和白 · OSM 24462896
 "009002":[[33.6071848,130.42377],-74.3,115,[[115],[116]],false], // 吉塚 · OSM 181919692
 "009245":[[33.5021607,130.5179205],62.0,232,[[231],[232]],false], // 西鉄二日市 · OSM 603331365
 "009273":[[33.4517343,130.5393976],-81.4,115,[[115],[119]],false], // 原田 · OSM 400044906
 "009375":[[33.3290654,130.5305864],-57.7,232,[[232],[229]],false], // 宮の陣 · OSM 603469570
 "009494":[[33.2191658,130.1611147],4.0,120,[[111],[120]],false], // 江北 · OSM 403107831
 "009518":[[33.1966875,130.023477],-33.4,111,[[111],[594]],true], // 武雄温泉 · OSM 458032625
 "009546":[[33.1779062,130.4916303],87.5,115,[[108],[115]],true], // 筑後船小屋 · OSM 732342486
 "009648":[[32.9330318,129.9571411],65.0,594,[[594],[117]],true], // 新大村 · OSM 770911339
 "009822":[[32.7524234,129.868728],-88.8,120,[[120],[594]],true], // 長崎 · OSM 785406355
 "009918":[[32.2106377,130.428773],-43.0,108,[[108],[487]],true], // 新水俣 · OSM 190337888
 "009929":[[32.0895497,130.3582821],65.7,108,[[108],[487]],true], // 出水 · OSM 190337889
 "010009":[[31.7365963,131.0740098],3.3,124,[[105],[124]],true], // 都城 · OSM 24460131
 "000477":[[41.677878,140.4334587],-50.0,592,[[592],[511]],true], // 木古内 · OSM 1375696552
 "000626":[[40.5094209,141.4310058],-53.1,435,[[435],[298],[441]],true], // 八戸 · OSM 671291993
 "000912":[[39.2823731,141.1220466],-70.8,612,[[448],[612],[435]],false], // 北上 · OSM 609882348
 "000975":[[38.9266143,141.1381232],-71.8,612,[[612],[425],[435]],true], // 一ノ関 · OSM 610533355
 "001060":[[38.5406602,141.0644188],85.6,612,[[417],[612],[452]],false], // 小牛田 · OSM 614855652
 "001643":[[37.0815229,138.2483348],50.2,449,[[449,588],[279]],true], // 上越妙高 · OSM 1370323181
 "002319":[[36.370897,140.4772061],-5.7,410,[[413],[410],[198]],true], // 水戸 · OSM 587667738
 "002493":[[36.2466048,139.5278692],78.2,454,[[460],[454],[461]],false], // 館林 · OSM 454779390
 "002506":[[36.2314594,137.9638798],74.7,406,[[406],[424],[208]],false], // 松本 · OSM 1165241870
 "002611":[[36.1178763,139.1934891],-13.8,442,[[442],[326],[463]],true], // 寄居 · OSM 495568419
 "002688":[[36.0621946,136.223851],-60.8,588,[[4],[588],[282]],true], // 福井 · OSM 617194543
 "003220":[[35.7599623,139.4660128],-88.7,289,[[287],[290],[289]],false], // 東村山 · OSM 233712937
 "003589":[[35.7016866,139.9846698],5.1,599,[[465],[602],[599]],true], // 船橋 · OSM 215564295
 "003947":[[35.65516,139.34057],11.3,598,[[442],[598],[391]],true], // 八王子 · OSM 1314164071
};

export const batch08Hubs=Object.fromEntries(Object.entries(platforms).map(([id,[point,degrees,primary,lanes,measured]])=>{
 const radians=degrees*Math.PI/180;
 return [id,{point,axis:[Math.cos(radians),Math.sin(radians)],primary,lanes,lines:lanes.flat(),
  measured,retainSpacing:true,zoomReach:true,reach:250}];
}));

export function batch08StationGroups(station,groups){
 if(station.id==='008707'){
  const platform=groups.find(group=>group.lines.has(115)&&group.point[1]>130.713);
  if(platform)return groups.filter(group=>group===platform||!group.lines.delete(115)||group.lines.size);
 }
 // Conventional passenger trains from the Kaikyo Line no longer stop here.
 if(station.id==='000477'){
  station.lines=station.lines.filter(line=>line!==509);
  return groups.filter(group=>!group.lines.delete(509)||group.lines.size);
 }
 // The two infrastructure owners use the same passenger platforms.
 const shinkansen=station.id==='001643'?[449,588]:station.id==='000531'?[435,592]:null;
 if(!shinkansen)return groups;
 const shared=groups.find(group=>group.lines.has(shinkansen[0]));
 if(!shared)return groups;
 return groups.filter(group=>{
  if(group===shared||!group.lines.has(shinkansen[1]))return true;
  shared.lines.add(shinkansen[1]);
  group.lines.delete(shinkansen[1]);
  return group.lines.size>0;
 });
}
