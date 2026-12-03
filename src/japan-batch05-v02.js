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
const oji = [[34.59718,135.69984],[34.59741,135.7014],[34.59746,135.70378],
 [34.59751,135.7048],[34.59750,135.706],[34.597086,135.707481]];
const fukuchiyama = [[35.29838,135.1122],[35.29791,135.1137],[35.29744,135.1151],
 [35.29699,135.11683],[35.29657,135.11856],[35.29623,135.11996],[35.29586,135.12150]];
const hashimoto = [[35.59734,139.3404],[35.59636,139.3422],[35.59528,139.34423],
 [35.59484,139.34509],[35.59421,139.34631],[35.59355,139.34769],[35.59283,139.34896]];
const ogaki = [[35.36767,136.6111],[35.36736,136.6133],[35.36717,136.6154],
 [35.36709,136.61826],[35.36705,136.6200],[35.3670,136.6226],[35.36707,136.625]];
const haijima = [[35.71810,139.34657],[35.7192,139.34548],[35.7202,139.34451],
 [35.72119,139.34352],[35.7228,139.34223],[35.72412,139.34128],[35.7254,139.3404]];
const takarazuka = [[34.81049,135.34089],[34.81043,135.34155],[34.81026,135.3423],[34.80998,135.3432]];
const kumamoto = [[32.81599,130.69903],[32.81702,130.69932],[32.81802,130.69953],
 [32.81910,130.69969],[32.82047,130.69962],[32.8220,130.70062]];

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
 [85,[[oji,1,[135.699,135.7005,135.70378,135.7042],-1.06,'high']]],
 [241,[[oji,1,[135.69984,135.70122,135.7069,135.707481],0]]],
 [285,[[oji,1,[135.70336,135.70378,135.7073,135.7096],1.01,'low']]],
 [253,[[fukuchiyama,1,[135.1121,135.114,135.12005,135.1217],0]]],
 [276,[[fukuchiyama,1,[135.1181,135.11856,135.12005,135.12175],0,'low']]],
 [524,[[fukuchiyama,1,[135.1121,135.114,135.11856,135.119],-1.07,'high']]],
 [391,[[hashimoto,1,[139.3400,139.3425,139.3472,139.3495],0]]],
 [422,[[hashimoto,1,[139.3446,139.34509,139.3470,139.3495],1.05,'low']]],
 [51,[[hashimoto,1,[139.3446,139.34509,139.34715,139.3510],-1.05,'low']]],
 [355,[[ogaki,1,[136.6110,136.614,136.6227,136.626],-.55]]],
 [321,[[ogaki,1,[136.6178,136.61826,136.6227,136.626],.55,'low']]],
 [584,[[ogaki,1,[136.6110,136.614,136.61826,136.6187],.55,'high']]],
 [416,[[haijima,0,[35.7179,35.7200,35.72418,35.7256],-1]]],
 [397,[[haijima,0,[35.7208,35.72119,35.72418,35.7256],-1,'low']]],
 [442,[[haijima,0,[35.7181,35.7198,35.72418,35.7264],0]]],
 [296,[[haijima,0,[35.7183,35.71970,35.72119,35.72155],1,'high']]],
 [155,[[takarazuka,1,[135.3404,135.34089,135.34223,135.3437],.56,'low']]],
 [159,[[takarazuka,1,[135.3404,135.34089,135.34223,135.3437],-.56,'low']]],
 [129,[[kumamoto,0,[32.8160,32.81714,32.81802,32.81855],0,'high']]],
 [132,[[kumamoto,0,[32.8176,32.81802,32.81994,32.822],0,'low']]],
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
 '007616':platform([34.59746,135.70378],[.998,-.06],241,[241,285,85],{terminals:[85,285]}),
 '005124':platform([35.29657,135.11856],[.96,.28],253,[253,276,524],{terminals:[276,524]}),
 '004253':platform([35.59484,139.34509],[.84,.542],391,[422,391,51],{terminals:[422,51]}),
 '004923':platform([35.36709,136.61826],[1,.02],355,[355,321,584],{joined:[321,584],terminals:[321,584]}),
 '009740':platform([32.81802,130.69953],[.36,-.93],129,[129,132],{joined:[129,132],terminals:[129,132]}),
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
  if(station.id==='008030')station.lines.push(140);
  if(koyaOnlyStops.has(station.id))station.lines=station.lines.filter(line=>line!==474);
  if(koyaStops.has(station.id))station.lines.push(472);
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
   if(line===241&&!(begin===22096&&end===22121))continue;
   if(line===155&&spec[0]===takarazuka&&begin!==13750)continue;
   revised=blendGuide(revised,...spec);
  }
  amended.push(revised===points?route:[line,begin,end,revised]);
 }
 return amended;
}
