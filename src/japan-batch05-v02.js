import {blendGuide} from './japan-reviewed-corridors.js';

const smooth = value => {
 const t=Math.max(0,Math.min(1,value));
 return t*t*(3-2*t);
};

// Each guide is surveyed in increasing latitude or longitude. Lane numbers
// are measured to the right of the guide, independent of the route direction.
const yokogawa = [[34.40956,132.445],[34.40982,132.4473],[34.41004,132.4495],
 [34.41023,132.451],[34.41037,132.453],[34.41038,132.455]];
const kabe = [[34.41138,132.4471],[34.41092,132.4478],[34.41061,132.4486],
 [34.41044,132.4496],[34.41023,132.45075]];
const muikamachi = [[37.06413,138.87393],[37.06593,138.87499],[37.06674,138.87559],
 [37.06776,138.87648],[37.0694,138.87813],[37.0718,138.88045],[37.0738,138.88218]];
const ebina = [[35.45176,139.38965],[35.45283,139.39096],[35.45362,139.39196],
 [35.45517,139.39386],[35.45665,139.39528],[35.458,139.39622]];
const nagamachi = [[38.2215,140.88417],[38.2236,140.88469],[38.2256,140.88520],
 [38.2271,140.88562],[38.2286,140.8860],[38.2305,140.8865],[38.232,140.88721],[38.234,140.88892]];
const nagamachiMetro = [[38.2249,140.8789],[38.22565,140.8819],[38.22630,140.88421],
 [38.22716,140.88478],[38.22847,140.88483],[38.230,140.88516],[38.2318,140.88614],
 [38.2338,140.88728]];
const ojiStation=[34.59746,135.70378];
const oji = [[34.59707,135.69984],[34.59720,135.70008],[34.59734,135.70045],[34.59749,135.70113],
 [34.59751,135.70215],ojiStation,[34.59740,135.70536],[34.59731,135.70649],
 [34.597086,135.707481]];
const ojiWest = [oji[0],[34.59692,135.69960],[34.59661,135.69917],
 [34.59629,135.69880],[34.59585,135.69829],[34.59524,135.69765],[34.59450,135.69689]];
const ikoma = [[34.59833,135.69719],[34.59810,135.69762],[34.59789,135.69824],
 [34.59776,135.69901],[34.59765,135.69993],[34.59752,135.70085],
 [34.59751,135.70215],ojiStation];
const tawaramoto = [ojiStation,[34.59740,135.70536],[34.59748,135.70647],
 [34.59729,135.70730],[34.59693,135.70836],[34.59654,135.70921],
 [34.59599,135.70984],[34.59528,135.70995]];
const wakayamaAtOji = [ojiStation,[34.59740,135.70536],[34.59716,135.70655],
 [34.59694,135.70750],[34.59648,135.70834],[34.59583,135.70917],
 [34.59506,135.70975],[34.59427,135.70990]];
const fukuchiyama = [[35.29838,135.1122],[35.29791,135.1137],[35.29744,135.1151],
 [35.29699,135.11683],[35.29657,135.11856],[35.29623,135.11996],[35.29586,135.12150]];
const hashimoto = [[35.59734,139.3404],[35.59636,139.3422],[35.59528,139.34423],
 [35.59484,139.34509],[35.59421,139.34631],[35.59355,139.34769],[35.59283,139.34896]];
const ogakiStation=[35.36709,136.61826];
const ogaki = [[35.36934,136.6074],[35.36854,136.60860],[35.36791,136.60995],
 [35.36756,136.6111],[35.36734,136.61236],[35.36722,136.6141],
 [35.36715,136.61656],ogakiStation,[35.36705,136.6200],
 [35.3670,136.6226],[35.36707,136.625]];
const yoroAtOgaki = [[35.36717,136.6091],[35.36710,136.6111],[35.36700,136.61346],
 [35.36686,136.61453],[35.36684,136.61568],[35.36697,136.61691],ogakiStation];
const haijima = [[35.71810,139.34657],[35.7192,139.34548],[35.7202,139.34451],
 [35.72119,139.34352],[35.72203,139.34288],[35.72289,139.34226],
 [35.72363,139.34168],[35.72427,139.34124],[35.72531,139.34048],
 [35.72606,139.33993],[35.72790,139.33855],[35.72955,139.33734]];
const haijimaHachiko = [[35.71723,139.35081],[35.71802,139.34963],[35.71828,139.34892],
 [35.71862,139.34775],[35.71919,139.34615],[35.71966,139.34541],[35.72020,139.34465],
 ...haijima.slice(3,6),[35.72289,139.34240],
 [35.72372,139.34198],[35.72469,139.34133],[35.72572,139.34080],
 [35.72669,139.34041],[35.72833,139.33989],[35.72956,139.33951]];
const haijimaItsukaichi = [...haijima.slice(0,7),[35.72361,139.34159],
 [35.72403,139.34122],[35.72444,139.34075],[35.72540,139.33961],
 [35.72621,139.33864],[35.72711,139.33757],[35.72785,139.33667]];
const haijimaSeibu = [haijima[3],[35.72043,139.34467],[35.71997,139.34533],
 [35.71948,139.34597],[35.71902,139.34686],[35.71879,139.34757],
 [35.71866,139.34855],[35.71873,139.34940],[35.71916,139.35058]];
const haijimaSpacing = lat=>-1+0.55*smooth((lat-35.723)/.0032);
const takarazuka = [[34.81049,135.34089],[34.81043,135.34155],[34.81026,135.3423],[34.80998,135.3432]];
// Use the conventional rail alignment as the shared reference for the two JR
// lines. For the tram and Kikuchi Line, keep their ordered OSM approaches.
const kamiKumamoto=[32.81802,130.69933];
const kumamoto = [[32.79797,130.69386],[32.79953,130.69419],[32.80110,130.69433],
 [32.80272,130.69442],[32.80494,130.69452],[32.80601,130.69466],
 [32.80719,130.69500],[32.80929,130.69584],[32.81135,130.69668],
 [32.81264,130.69720],[32.81424,130.69784],[32.81538,130.69831],
 [32.81735,130.69907],kamiKumamoto,[32.81904,130.69959],
 [32.82032,130.69972],[32.82148,130.69960],[32.82223,130.69938],
 [32.82360,130.69864],[32.82508,130.69788],[32.82627,130.69719],
 [32.82865,130.69580],[32.82969,130.69520],[32.83094,130.69484]];
const kumamotoTram = [kamiKumamoto,[32.81738,130.69939],[32.81693,130.69921],
 [32.81653,130.69920],[32.81618,130.69926],[32.81545,130.69921],
 [32.81494,130.69899],[32.81375,130.69849],[32.81215,130.69776],
 [32.81049,130.69710],[32.80857,130.69633],[32.80660,130.69552],
 [32.80617,130.69537],[32.80592,130.69538],[32.80575,130.69553],
 [32.80543,130.69615],[32.80513,130.69680],[32.80496,130.69697],
 [32.80402,130.69698]];
const kumamotoKikuchi = [kamiKumamoto,[32.81903,130.69968],[32.82036,130.70000],
 [32.82099,130.70011],[32.82115,130.70015],[32.82221,130.70076],
 [32.82385,130.70170],[32.82408,130.70183],[32.82474,130.70222]];

const guides = new Map([
 [239,[[kabe,1,[132.4468,132.4484,132.45075,132.4514],-.80,'high']]],
 [256,[[yokogawa,1,[132.4433,132.4475,132.454,132.4564],0]]],
 [255,[[yokogawa,1,[132.445,132.4485,132.4539,132.4564],1.05]]],
 [409,[[muikamachi,0,[37.0642,37.066,37.0728,37.075],.32]]],
 [508,[[muikamachi,0,[37.0663,37.06674,37.0728,37.075],-.78,'low']]],
 [204,[[ebina,1,[139.3893,139.39055,139.396,139.398],.51]]],
 [304,[[ebina,1,[139.3905,139.39096,139.3959,139.398],-.57,'low']]],
 [612,[[nagamachi,0,[38.2212,38.2245,38.232,38.235],.80]]],
 [435,[[nagamachi,0,[38.2212,38.2245,38.232,38.235],-.62]]],
 [300,[[nagamachiMetro,0,[38.2246,38.2268,38.2313,38.2348],-.60]]],
 [253,[[fukuchiyama,1,[135.1121,135.114,135.12005,135.1217],0]]],
 [276,[[fukuchiyama,1,[135.1181,135.11856,135.12005,135.12175],0,'low']]],
 [524,[[fukuchiyama,1,[135.1121,135.114,135.11856,135.119],-1.07,'high']]],
 [391,[[hashimoto,1,[139.3400,139.3425,139.3472,139.3495],0]]],
 [422,[[hashimoto,1,[139.3446,139.34509,139.3470,139.3495],1.05,'low']]],
 [51,[[hashimoto,1,[139.3446,139.34509,139.34715,139.3510],-1.05,'low']]],
 [355,[[ogaki,1,[136.6070,136.6091,136.6227,136.626],lng=>-.55*smooth((lng-136.611)/.0063)]]],
 [321,[[ogaki,1,[136.6178,136.61826,136.6227,136.626],.55,'low']]],
 [584,[[yoroAtOgaki,1,[136.6089,136.6104,136.61826,136.6187],lng=>.55*smooth((lng-136.6159)/.00236),'high']]],
 [416,[[haijima,0,[35.7179,35.7200,35.72870,35.73040],haijimaSpacing]]],
 [397,[[haijimaItsukaichi,0,[35.7208,35.72119,35.7263,35.7281],lat=>-1+smooth((lat-35.723)/.0028),'low']]],
 [442,[[haijimaHachiko,0,[35.7171,35.7180,35.7288,35.7303],0]]],
 [155,[[takarazuka,1,[135.3404,135.34089,135.34223,135.3437],.56,'low']]],
 [159,[[takarazuka,1,[135.3404,135.34089,135.34223,135.3437],-.56,'low']]],
 [115,[[kumamoto,0,[32.7977,32.802,32.829,32.832],0]]],
 [108,[[kumamoto,0,[32.7977,32.802,32.829,32.832],-1.45]]],
]);

const platform=(point,axis,primary,lines,extra={})=>({point,axis,primary,lines,...extra});
export const batch05V02Hubs={
 '007998':platform([34.41022,132.45075],[.992,-.126],256,[256,239],{terminals:[239]}),
 '008030':platform([34.39713,132.44701],[.55,-.835],142,[142,137,140],{crossing:true}),
 '008052':platform([34.39451,132.44634],[.72,-.69],142,[142,140]),
 '005231':platform([35.25078,139.04809],[.92,-.39],484,[484,483],{joined:[484,483],terminals:[484,483]}),
 '001654':platform([37.06674,138.87559],[.55,-.835],409,[409,508],{terminals:[508]}),
 '004672':platform([35.45283,139.39096],[.68,-.73],204,[204,304],{terminals:[304]}),
 '001200':platform([38.22696,140.88562],[.20,-.98],612,[612,410]),
 '004842':platform([35.39654,139.46647],[.34,.94],203,[203,36,303],{terminalLanes:[[36,-.95],[303,-1.95]]}),
 '006852':platform([34.74591,135.35645],[.985,-.17],157,[157,155],{crossing:true}),
 '007616':platform(ojiStation,[.999,.025],241,[85,91,241,285],{terminalLanes:[[85,-1.06],[91,-1.06],[285,1.06]]}),
 '005124':platform([35.29657,135.11856],[.96,.28],253,[253,276,524],{terminals:[276,524]}),
 '004253':platform([35.59484,139.34509],[.84,.542],391,[422,391,51],{terminals:[422,51]}),
 '004923':platform([35.36709,136.61826],[1,.02],355,[355,321,584],{joined:[321,584],terminals:[321,584]}),
 '009740':platform(kamiKumamoto,[.27,-.96],129,[129,132],{terminalLanes:[[129,1.1],[132,1.1]]}),
 '003462':platform([35.72119,139.34352],[-.613,-.790],416,[296,442,416,397],{terminals:[296,397]}),
 '006585':platform([34.81049,135.34089],[.97,.24],159,[155,159],{terminals:[155,159]}),
};

// The Nankai main tracks are the surveyed reference between the terminal and
// Tengachaya. South of Tengachaya the two Kishinosato-Tamade platforms diverge.
export const SHIOMIBASHI=614;
const namba=[34.66299,135.50235], tengachaya=[34.63713,135.49666];
const westKishinosato=[34.62813,135.4943], eastKishinosato=[34.62866,135.496135];
const nankai = [[34.6236,135.49342],[34.6262,135.49401],westKishinosato,[34.6314,135.49515],
 [34.6349,135.49610],tengachaya,[34.6404,135.49755],[34.644,135.49862],[34.650,135.50046],
 [34.654,135.5013],[34.6581,135.50239],[34.6605,135.50297],[34.6614,135.50298],namba];
const shiomibashiApproach=[[34.62813,135.4943],[34.62886,135.49420],[34.62983,135.49408],
 [34.6307,135.49408],[34.63185,135.49391],[34.63325,135.49298]];
const koyaApproach=[[34.6218,135.4983],[34.6258,135.4982],eastKishinosato,
 [34.631,135.49545],[34.634,135.49594],tengachaya];
const nishinomiyaKobe=[[34.74555,135.3534],[34.74591,135.35645],[34.74625,135.35868],[34.74676,135.3612]];
const nishinomiya=[[34.7427,135.35763],[34.7440,135.35738],[34.74591,135.35645],
 [34.74735,135.35658],[34.7487,135.35693],[34.7506,135.3572]];

Object.assign(batch05V02Hubs,{
 '007356':platform(namba,[-.31,-.95],474,[474,472],{terminals:[474,472]}),
 '007483':platform(tengachaya,[.24,-.97],474,[474,472,316],{terminals:[316]}),
 '007517':platform(westKishinosato,[.24,-.97],474,[474,SHIOMIBASHI],
  {terminals:[SHIOMIBASHI]}),
});
guides.set(410,[[nagamachi,0,[38.2212,38.2245,38.232,38.235],.80]]);
guides.set(157,[[nishinomiyaKobe,1,[135.3534,135.355,135.3583,135.3612],0]]);
guides.get(155).push([nishinomiya,0,[34.7428,34.7451,34.747,34.7504],0]);
guides.set(316,[[nankai,0,[34.6367,34.63713,34.6404,34.6431],2,'low']]);

const shiomibashiStops=new Set(['007303','007371','007406','007442','007476']);
const koyaStops=new Set(['007356','007402','007423','007452','007483']);
const koyaOnlyStops=new Set(['007402','007452']);
export const batch05NoTransfer=new Set(['009168','009185']);
function splitAsakura(network,platforms) {
 const index=network.stations.findIndex(station=>station.id==='009168');
 const groups=platforms[index];
 const tram=groups.find(group=>group.lines.has(340));
 if(!tram)return;
 const tramIndex=network.stations.length,station=network.stations[index];
 const [lat,lng]=tram.point;
 network.stations.push({...station,id:'009168-tram',lat,lng,lines:[340]});
 station.lines=station.lines.filter(line=>line!==340);
 platforms[index]=groups.filter(group=>group!==tram);
 platforms.push([tram]);
 for(const edge of network.edges){
  if(edge.line!==340)continue;
  if(edge.a===index)edge.a=tramIndex;
  if(edge.b===index)edge.b=tramIndex;
 }
}

export function applyBatch05V02Network(network,platforms) {
 if(platforms)splitAsakura(network,platforms);
 network.lines[SHIOMIBASHI]={...network.lines[472],id:SHIOMIBASHI,name:'汐見橋線'};
 for(const station of network.stations){
  if(shiomibashiStops.has(station.id))station.lines=station.lines.map(line=>line===472?SHIOMIBASHI:line);
  if(station.id==='007517')station.lines.push(SHIOMIBASHI);
  if(station.id==='007616')station.lines.push(91);
  if(station.id==='008030')station.lines.push(140);
  if(koyaOnlyStops.has(station.id))station.lines=station.lines.filter(line=>line!==474);
  if(koyaStops.has(station.id))station.lines.push(472);
 }
 const ojiIndex=network.stations.findIndex(station=>station.id==='007616');
 const shinOjiIndex=network.stations.findIndex(station=>station.id==='007615');
 for(const edge of network.edges){
  if(edge.line!==91)continue;
  if(edge.a===shinOjiIndex)edge.a=ojiIndex;
  if(edge.b===shinOjiIndex)edge.b=ojiIndex;
 }
 // The original N02 graph used one line ID on both sides of the split.
 network.edges=network.edges.map(edge=>edge.line===472&&
  [edge.a,edge.b].some(i=>shiomibashiStops.has(network.stations[i].id))
  ? {...edge,line:SHIOMIBASHI}:edge);
 const northStops=new Set([...koyaStops,'007517']);
 network.edges.push(...network.edges.filter(edge=>edge.line===474&&
  [edge.a,edge.b].every(i=>northStops.has(network.stations[i].id))).map(edge=>({...edge,line:472})));
}

export function batch05V02StationGroups(station,groups) {
 if(shiomibashiStops.has(station.id)){
  for(const group of groups)if(group.lines.delete(472))group.lines.add(SHIOMIBASHI);
 }
 if(koyaStops.has(station.id)){
  for(const group of groups){
   if(!group.lines.has(474))continue;
   if(koyaOnlyStops.has(station.id))group.lines.delete(474);
   group.lines.add(472);
  }
 }
 if(station.id==='007517'){
  const sorted=groups.toSorted((a,b)=>a.point[1]-b.point[1]);
  if(sorted.length===2){
   sorted[0].lines=new Set([474,SHIOMIBASHI]);
   sorted[1].lines=new Set([472]);
  }
 }
 if(station.id==='006852'){
  const primary=groups.find(group=>group.lines.has(157));
  if(primary){
   primary.lines.add(155);
   return groups.filter(group=>group===primary||!group.lines.has(155));
  }
 }
 if(station.id==='009740'){
  const tram=groups.find(group=>group.lines.has(129));
  const kikuchi=groups.find(group=>group.lines.has(132));
  if(tram&&kikuchi){
   tram.lines.add(132);
   return groups.filter(group=>group!==kikuchi);
  }
 }
 return groups;
}

const tramTop=[34.39713,132.44701],tramBottom=[34.39451,132.446335];
const hiroshima = [[34.39446,132.44453],[34.39434,132.44570],[34.39437,132.44618],tramBottom,
 [34.39523,132.44649],[34.39631,132.44683],tramTop,[34.39726,132.44762],
 [34.39721,132.44832],[34.39700,132.4495]];
const hirosouth = [tramBottom,[34.39398,132.44627],[34.3933,132.44618],[34.3927,132.44610]];

function distance(a,b) {return Math.hypot(a[0]-b[0],.82*(a[1]-b[1]));}
function nearest(points,target) {
 return points.reduce((best,p,i)=>distance(p,target)<distance(points[best],target)?i:best,0);
}

// Sample the street bends in route order. Catmull-Rom tangents let the north
// and south legs share a continuous curve at each road corner.
function curve(knots, slot=0) {
 const points=[];
 for(let i=0;i+1<knots.length;i++){
  const a=knots[Math.max(0,i-1)], b=knots[i],c=knots[i+1],d=knots[Math.min(knots.length-1,i+2)];
  const count=Math.max(3,Math.ceil(distance(b,c)/.00012));
  for(let j=0;j<count;j++){
   const t=j/count,t2=t*t,t3=t2*t;
   const at=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3);
   points.push([at(0),at(1),typeof slot==='function'?slot(i,t):slot]);
  }
 }
 points.push([...knots.at(-1),typeof slot==='function'?slot(knots.length-2,1):slot]);
 return points;
}

function hiroshimaTram(route){
 const [line,begin,end,points]=route;
 if(line===142&&begin===12754){
  const a=nearest(points,hiroshima[0]),b=nearest(points,hiroshima.at(-1));
  if(a>=b)return route;
  const replacement=curve([points[a].slice(0,2),...hiroshima.slice(1,-1),points[b].slice(0,2)],
   (i,t)=>-.55*smooth((i+t)/2)*smooth((hiroshima.length-1-i-t)/2));
  return [line,begin,end,[...points.slice(0,a),...replacement,...points.slice(b+1)]];
 }
 if(line===140&&end===12707){
  const a=nearest(points,hirosouth.at(-1));
  const replacement=curve([points[a].slice(0,2),...hirosouth.slice(0,-1).reverse(),...hiroshima.slice(4,7)],
   (i,t)=>.55*smooth((i+t)/3));
  return [line,begin,null,[...points.slice(0,a),...replacement]];
 }
 return route;
}
batch05V02Hubs['008030'].joined=[137,140];
batch05V02Hubs['008030'].terminals=[137,140];

// These terminal leads follow their own alignment beyond the shared platform.
function replaceLead(points,knots,slot,atEnd=false,fadeKnots=knots.length-1){
 const source=atEnd?points.toReversed():points;
 const boundary=nearest(source,knots.at(-1));
 const control=[...knots.slice(0,-1),source[boundary].slice(0,2)];
 const stationSlot=atEnd?-slot:slot;
 const outerSlot=source[boundary][2];
 const lead=curve(control,(i,t)=>stationSlot+(outerSlot-stationSlot)*
  smooth((i+t)/fadeKnots));
 const revised=[...lead,...source.slice(boundary+1)];
 return atEnd?revised.reverse():revised;
}

export function batch05V02Routes(routes) {
 const amended=[];
 let ojiMain=false;
 for(const route of routes){
  const [line,begin,end,points]=route;
  if(line===241&&begin===22096&&end===22121){
   // Two diagram traces span the same graph nodes. Keep one continuous main
   // line through the station rather than painting the old duplicate.
   if(ojiMain)continue;
   ojiMain=true;
   amended.push([line,begin,end,curve(oji.toReversed())]);
   continue;
  }
  if(line===241&&begin===22121&&end===22302){
   amended.push([line,begin,end,replaceLead(points,ojiWest,0)]);
   continue;
  }
  if(line===85&&end===6373){
   amended.push([line,begin,end,replaceLead(points,ikoma.toReversed(),1.06,true)]);
   continue;
  }
  if(line===91&&begin===6858){
   amended.push([line,begin,end,replaceLead(points,tawaramoto,-1.06)]);
   continue;
  }
  if(line===285&&begin===29716){
   amended.push([line,begin,end,replaceLead(points,wakayamaAtOji,1.06)]);
   continue;
  }
  if(line===296&&end===30470){
   amended.push([line,begin,end,replaceLead(points,haijimaSeibu,-1,true)]);
   continue;
  }
  if(line===129&&end===11997){
   amended.push([line,begin,end,replaceLead(points,kumamotoTram,-1.1,true,4)]);
   continue;
  }
  if(line===132&&end===12174){
   // This route passes the same latitude twice around Ikeda. The splice
   // follows route order and leaves the curve beyond Kankanzaka intact.
   amended.push([line,begin,end,replaceLead(points,kumamotoKikuchi,1.1,true,3)]);
   continue;
  }
  if(line===472&&begin===54077){
   const split=nearest(points,[34.62973,135.495]);
   const old=points.slice(0,split+1);
   const cut=nearest(old,shiomibashiApproach.at(-1));
   amended.push([SHIOMIBASHI,begin,null,[...old.slice(0,cut),
    ...curve([old[cut].slice(0,2),...shiomibashiApproach.slice(0,-1).reverse()],(i,t)=>.95*smooth((i+t)/4))]]);
   const lower=points.slice(split);
   const south=nearest(lower,koyaApproach[0]);
   const bridge=[...nankai.filter(p=>p[0]>tengachaya[0]).reverse(),...koyaApproach.slice(1).reverse(),lower[south].slice(0,2)];
   amended.push([472,null,end,[...curve(bridge,(i,t)=>-smooth((bridge.length-1-i-t)/3)),...lower.slice(south+1)]]);
   continue;
  }
  if(line===474&&begin===54257){
   amended.push([line,begin,end,blendGuide(points,nankai,0,[34.6232,34.6272,34.66299,34.6634],0,'high')]);
   continue;
  }
  if([137,140,142].includes(line)){
   amended.push(hiroshimaTram(route));continue;
  }
  let revised=points;
  for(const spec of guides.get(line)??[]){
   // Guides can share the same route but only the named geographic window is edited.
   if(line===584&&begin!==63902)continue;
   if(line===155&&spec[0]===takarazuka&&begin!==13750)continue;
   revised=blendGuide(revised,...spec);
  }
  amended.push(revised===points?route:[line,begin,end,revised]);
 }
 return amended;
}
