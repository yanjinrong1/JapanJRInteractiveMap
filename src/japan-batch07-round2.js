import {surveyedTracks as tracks} from './japan-batch07-round2-tracks.js';

export const WADAMISAKI=614;
const KOBE_LOCAL=615;
const zushi=[35.29748,139.57845];
const hankyuSannomiya=[34.69316,135.192865];
const hanshinSannomiya=[34.693657,135.195429];
const motomachi=[34.68955,135.18735];
const hanshinMotomachi=[34.689154,135.186819];

const distance=([a,b],[c,d])=>111320*Math.hypot(a-c,(b-d)*Math.cos(a*Math.PI/180));
function nearest(path,anchor){
 let best=0,gap=Infinity;
 for(let i=0;i<path.length;i++){
  const d=distance(path[i],anchor);
  if(d<gap){gap=d;best=i;}
 }
 return best;
}

function splice(points,guide,{from=guide[0],to=guide.at(-1),moveStart=false,moveEnd=false,slot=0}={}){
 const first=nearest(points,from),last=nearest(points,to);
 if(first===last||distance(points[first],from)>180||distance(points[last],to)>180)return points;
 const reversed=first>last;
 const a=Math.min(first,last),b=Math.max(first,last);
 const ordered=reversed?guide.toReversed():guide;
 const arc=[0];
 for(let i=1;i<ordered.length;i++)arc.push(arc.at(-1)+distance(ordered[i-1],ordered[i]));
 const length=arc.at(-1);
 const startMoves=reversed?moveEnd:moveStart,endMoves=reversed?moveStart:moveEnd;
 const influence=metres=>1-ease(metres/Math.min(210,length*.4));
 const adjust=(point,i)=>{
  const start=startMoves?0:influence(arc[i]);
  const end=endMoves?0:influence(length-arc[i]);
  return [
   point[0]+start*(points[a][0]-ordered[0][0])+end*(points[b][0]-ordered.at(-1)[0]),
   point[1]+start*(points[a][1]-ordered[0][1])+end*(points[b][1]-ordered.at(-1)[1]),
   (reversed?-slot:slot)*(1-start-end)+start*points[a][2]+end*points[b][2],
  ];
 };
 return [...points.slice(0,a),...ordered.map(adjust),...points.slice(b+1)];
}
function ease(t){
 t=Math.max(0,Math.min(1,t));
 return t*t*(3-2*t);
}
const surveys=new Map([
 [69,[tracks.keikyuAirport]],[359,[tracks.hanedaMonorail]],
 [72,[tracks.kamiookaKeikyu,{slot:-.35}]],[36,[tracks.kamiookaBlue,{slot:.4}]],
 [355,[tracks.kusanagiTokaido,{slot:.28}]],[354,[tracks.kusanagiShinkansen,{slot:-.18}]],
 [56,[tracks.yamashinaKeishin]],[67,[tracks.yamashinaSubway]],[315,[tracks.sennichimae,{slot:.25}]],
 [558,[tracks.ichinomiyaBisai,{slot:.55}]],
 [603,[tracks.yamashinaBiwako,{slot:-.35}]],
 [572,[tracks.kobePort,{moveEnd:true}]],
 [601,[tracks.zushiYokosuka]],
 [247,[tracks.omishiotsuKosei,{from:[35.53971,136.15139],slot:.45}]],
 [556,[tracks.kasamatsuTakehana,{moveStart:true,slot:.35}]],
 [524,[tracks.miyazuMiyafuku,{moveEnd:true,slot:-.5}]],
 [93,[tracks.kashiwaraDomyoji,{moveEnd:true}]],
 [103,[tracks.yokaichiBranch,{slot:-.55,moveEnd:true}]],
 [104,[tracks.yokaichiMain,{slot:-.45}]],
 [241,[tracks.kashiwaraYamatoji]],
 [256,[tracks.higashiOkayamaSanyo,{slot:-.18}]],
 [261,[tracks.higashiOkayamaAko,{slot:.55,to:[34.685903,133.987148],moveEnd:true}]],
]);

export function batch07Round2Routes(routes){
 const updated=routes.flatMap(route=>{
  const [line,begin,end,points]=route;
  if(line===256&&begin===25272&&end===25320)return [[WADAMISAKI,begin,end,points]];
  if(line===549&&begin===61293){
   if(end===61363)return [];
   if(end===61385){
    const chiryu=splice(points,tracks.chiryuMikawa,{from:points[0],moveStart:true});
    return [[line,begin,end,splice(chiryu,tracks.kariyaMikawa)]];
   }
   if(end===61349)return [[line,begin,end,splice(points,tracks.chiryuNorth,{from:points[0],moveStart:true})]];
  }
  if(line===157&&end===13903){
   const guide=[...tracks.hankyuKobe.slice(0,-1),hankyuSannomiya];
   return [[line,begin,end,splice(points,guide,{moveEnd:true,slot:.35})]];
  }
  if(line===156&&begin===13818){
   const guide=[hankyuSannomiya,...tracks.hankyuKobeKosoku];
   return [[line,begin,end,splice(points,guide,{moveStart:true,slot:.35})]];
  }
  if(line===166&&end===14641){
   const guide=[...tracks.hanshinKobe.slice(0,-1),hanshinMotomachi];
   return [[line,begin,end,splice(points,guide,{to:points.at(-1),moveEnd:true})]];
  }
  if(line===164&&begin===14432){
   const guide=[hanshinMotomachi,...tracks.hanshinKobeKosoku];
   return [[line,begin,end,splice(points,guide,{from:points[0],moveStart:true})]];
  }
  if(line===607&&begin===42064){
   const guide=tracks.zushiYokosuka.slice(0,nearest(tracks.zushiYokosuka,zushi)+1);
   return [[line,begin,end,splice(points,guide,{to:points[0],moveEnd:true,slot:.85})]];
  }
  if(line===247&&end===23303){
   const yamashina=splice(points,tracks.yamashinaKosei,{to:points.at(-1),moveEnd:true,slot:.55});
   return [[line,begin,end,yamashina]];
  }
  const survey=surveys.get(line);
  const adjusted=survey?splice(points,...survey):points;
  const surveyed=line===355?splice(adjusted,tracks.kariyaTokaido):adjusted;
  return [surveyed===points?route:[line,begin,end,surveyed]];
 });
 // Motomachi has two JR island platforms. The second JR lane follows its
 // own track through the station and rejoins the JR diagram route outside it.
 const trunk=updated.find(([line,begin,end])=>line===604&&begin===27310&&end===25313)?.[3];
 if(trunk){
  // OSM 24604158 / 24604172 / 24604196. Offset the two JR track
  // pairs from the same running axis so their paths remain parallel.
  const limits=[[34.693,135.192],[34.685,135.181]].map(point=>nearest(trunk,point));
  const local=trunk.slice(limits[0],limits[1]+1);
  const branch=local.map(([lat,lng,slot],i)=>{
   const offset=1.06*ease(distance(local[i],local[0])/370)*ease(distance(local[i],local.at(-1))/370);
   return [lat,lng,slot+offset];
  });
  if(branch.length>1)updated.push([KOBE_LOCAL,null,null,branch]);
 }
 return updated;
}

const platforms={
 '004400':[[35.53971,136.15139],73,282,[[282],[247]],{parallel:[-100,860],reach:315}],
 '004419':[[35.53444,135.19997],140,523,[[524],[523]],{parallel:[-145,850],reach:290}],
 '004541':[[35.49422,134.22609],26,253,[[253],[234]],{parallel:[-120,735]}],
 '004790':[[35.40935,139.59661],90,72,[[72],[36]],{reach:340}],
 '004848':[[35.39514,132.77641],132,31,[[30],[31]],{parallel:[-120,360]}],
 '004902':[[35.37467,136.76465],108,561,[[561],[556]]],
 '005055':[[35.31893,139.55039],89,601,[[601],[607],[145]],{reach:320}],
 '005111':[[35.302,136.79738],68,355,[[355],[561],[558]],{reach:310,parallel:[-650,650]}],
 '005121':[zushi,169,601,[[607],[601]],{reach:315,parallel:[-725,160]}],
 '005652':[[35.11418,136.19454],107,104,[[104],[103]],{parallel:[-140,635]}],
 '005974':[[35.0087,136.9618],64,355,[[355],[357]],{parallel:[-130,485]}],
 '005984':[[35.00586,137.03981],40,561,[[561],[549]],{reach:275,lanePitch:1.08}],
 '006043':[[34.99259,135.81663],4,603,[[247],[603],[56]],{reach:275,parallel:[-565,560]}],
 '006052':[[34.99081,137.00971],26,355,[[355],[549]],{reach:290,parallel:[-580,285]}],
 '006128':[[34.97177,138.38893],147,355,[[354],[355]],{parallel:[-615,585]}],
 '006340':[[34.88869,135.22992],21,605,[[605],[224]],{reach:275}],
 '006501':[[34.82746,135.4134],7,159,[[478],[159]]],
 '006631':[[34.79971,134.67547],21,182,[[183],[182]],{reach:265}],
 '006656':[[34.79465,135.44923],62,159,[[159],[310]],{reach:290}],
 '006659':[[34.79429,137.07121],55,545,[[545],[553]]],
 '006731':[[34.77424,132.91344],178,246,[[275],[246]],{parallel:[-390,140]}],
 '006974':[[34.71974,135.26259],162,604,[[221],[604]]],
 '007160':[motomachi,132,604,[[164,166],[604],[KOBE_LOCAL]],{measured:true,reach:300,screenReachScale:3.5}],
 '007173':[[34.68559,133.98719],174,256,[[261],[256]],{reach:290,lanePitch:1.1,parallel:[-850,170],passing:[[255,2,-800,800]]}],
 '007298':[[34.66808,135.16463],146,604,[[WADAMISAKI],[604]],{reach:260}],
 '007535':[[34.62234,135.58443],21,241,[[581],[241]],{parallel:[-510,155]}],
 '007598':[[34.60172,133.76551],138,256,[[256],[269]],{parallel:[-110,490]}],
 '007636':[[34.58739,135.62286],56,241,[[241],[93]],{reach:280,parallel:[-105,495]}],
 '007697':[[34.56491,133.67883],142,256,[[255],[256]],{parallel:[-680,710]}],
 '007718':[[34.55418,135.60917],115,96,[[96],[88]],{parallel:[-100,420]}],
};

export const batch07Round2Hubs=Object.fromEntries(Object.entries(platforms).map(([id,[point,angle,primary,lanes,options]])=>{
 const radians=angle*Math.PI/180;
 return [id,{point,axis:[Math.cos(radians),Math.sin(radians)],primary,lanes,lines:lanes.flat(),
  retainSpacing:true,zoomReach:true,reach:240,...options}];
}));

export const batch07Round2Aliases=[
 ['005109','005111'],['006046','006043'],
];
const pointsByLine={
 '004373':{69:[35.54821,139.75453],359:[35.548969,139.754377]},
 '004382':{69:[35.544994,139.767034],359:[35.543887,139.768652]},
 '005121':{601:zushi},
 '007024':{157:[34.710184,135.218468]},
 '007105':{604:[34.69486,135.195087]},
 '007108':{572:[34.694522,135.19529]},
 '007120':{156:hankyuSannomiya,157:hankyuSannomiya,166:hanshinSannomiya},
 '007160':{164:hanshinMotomachi,166:hanshinMotomachi},
};
const additions={
 '005111':{355:[558,561]},
 '006043':{247:[56,603]},
 '007160':{604:[KOBE_LOCAL]},
 '007298':{256:[WADAMISAKI]},
 '007385':{256:[WADAMISAKI]},
};
export function addBatch07Round2Lines(lines){
 lines[WADAMISAKI]={...lines[256],id:WADAMISAKI,name:'和田岬線',color:'#4086b3'};
 lines[KOBE_LOCAL]={...lines[604],id:KOBE_LOCAL,name:'JR神戸線（普通）',code:undefined,color:'#3d8ec6'};
}
export function applyBatch07Round2Station(station,groups){
 const positions=pointsByLine[station.id];
 const added=additions[station.id];
 for(const group of groups){
  const line=[...group.lines].find(line=>positions?.[line]);
  if(line!==undefined)group.point=positions[line];
  for(const root of group.lines){
   const extra=added?.[root];
   if(extra)for(const service of extra)group.lines.add(service);
  }
 }
 if(added)station.lines=[...new Set([...station.lines,...Object.values(added).flat()])];
 if(station.id==='007385'){
  station.lines=station.lines.filter(line=>line!==256);
  for(const group of groups)group.lines.delete(256);
 }
}
export function batch07Round2Label(id,lines){
 if(id==='005111')return '尾張一宮・名鉄一宮';
 if(id==='006043'&&lines.has(247))return '山科・京阪山科';
 if(id==='007120')return lines.has(166)?'神戸三宮（阪神）':'神戸三宮（阪急）';
}
