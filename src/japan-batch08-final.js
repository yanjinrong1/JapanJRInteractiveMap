import {spliceSurveyedTrack} from './japan-batch07-round2.js';
import {finalApproaches,hapi,ishikawa,tramEast,tramStation,tramWest} from './japan-batch08-final-tracks.js';

const HAPI=639, TOYAMA_TRAM_MAIN=640, IR=281, HOKURIKU=282;
const toyamaTramMainStops=new Set([
 '001929','001939','001942','001950','001960','001962','001964','001971',
 '001973','001975','001978','001984','001985','001991',
]);
const daishoji='002425',tsuruga='004003';
const interchange=[36.30045,136.314367];
const hiyoshi=[35.55357,139.64692];
const dentetsu=[36.7004007,137.2149044];
const distance=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*Math.cos(a[0]*Math.PI/180));
const nearest=(path,point)=>path.reduce((best,p,index)=>distance(p,point)<distance(path[best],point)?index:best,0);
const lane=points=>points.map(p=>[...p,0]);
const sharedMainSurveys=finalApproaches
 .filter(([line])=>line===611||line===400)
 .map(([line, , , ,path])=>[line,path]);

// Both third-sector services call at Daishoji. The JR line starts at Tsuruga.
export function addBatch08FinalNetwork(network){
 network.lines[HAPI]={id:HAPI,name:'ハピラインふくい線',operator:'ハピラインふくい',category:'5',color:'#e65083'};
 network.lines[TOYAMA_TRAM_MAIN]={...network.lines[493],id:TOYAMA_TRAM_MAIN,name:'市内軌道線 本線',tram:true};
 for(const edge of network.edges){
  if(edge.line!==493&&edge.line!==HOKURIKU)continue;
  const a=network.stations[edge.a],b=network.stations[edge.b];
  if(edge.line===493){
   if(toyamaTramMainStops.has(a.id)&&toyamaTramMainStops.has(b.id))edge.line=TOYAMA_TRAM_MAIN;
   continue;
  }
  const latitude=(a.lat+b.lat)/2;
  if(latitude>36.300338)edge.line=IR;
  else if(latitude>35.644814)edge.line=HAPI;
 }
}

export function batch08FinalRoutes(routes){
 return routes.flatMap(route=>{
  const [line,begin,end,original]=route;
  const transition=line===588||line===449||line===280||line===278?520:280;
  if(line===IR)return [];
  if(line===589){
   if(begin===64102)return [[line,begin,end,lane(tramStation)]];
   if(end===64109)return [[line,begin,end,lane(tramEast)]];
   if(end===64111)return [[line,begin,end,lane(tramWest)]];
  }
  if(line===493&&begin===55445)return [[TOYAMA_TRAM_MAIN,begin,end,original]];
  if(line===HOKURIKU&&begin===29132&&end===29462){
   const joint=nearest(original,hapi[0]);
   const oldJr=[...lane([hapi[0]]),...original.slice(joint+1)];
   const ir=lane([interchange,...ishikawa.slice(1)]);
   const fukui=lane([...hapi.slice(0,-1),interchange]);
   return [[IR,29124,29132,ir],[HAPI,null,null,fukui],[line,begin,end,oldJr]];
  }
  let points=original;
  for(const [id,a,b,terminus,path] of finalApproaches){
   if(id!==line||a!==begin||b!==end)continue;
   if(!terminus)points=spliceSurveyedTrack(points,path,{maxDistance:310,transition});
   else{
    const endpoint=terminus==='start'?points[0]:points.at(-1);
    const guide=distance(path[0],endpoint)<distance(path.at(-1),endpoint)?path:path.toReversed();
    points=spliceSurveyedTrack(points,guide,{from:endpoint,moveStart:true,maxDistance:310,transition});
   }
  }
  if(line===607)for(const [base,guide] of sharedMainSurveys){
   const servesSameTrack=base===611?begin===49669:begin===43296;
   if(servesSameTrack)points=spliceSurveyedTrack(points,guide,{maxDistance:260,transition:420});
  }
  return [points===original?route:[line,begin,end,points]];
 });
}

const locations={
 '001666':[[37.04372,137.86255],-19.6,278,[[278],[588],[264]],{
  reach:205,retainSpacing:true,joinTerminiSlot:2,clearanceFrom:[[264,588,1.25,-1050,130]]}],
 '001925':[[36.70174,137.21333],27.6,280,[[280],[249],[588]],{
  reach:185,retainSpacing:true,joinTerminiSlot:1,clearanceFrom:[[249,280,1.23,-1650,145],[588,280,2.18,-810,790]]}],
 '001928':[dentetsu,24.4,493,[[493]],{stopOnly:true}],
 '002092':[[36.57822,136.64793],-58.9,IR,[[IR],[588]],{
  reach:140,retainSpacing:true,clearanceFrom:[[588,IR,1.34,-1500,1650]]}],
 '002275':[[36.39584,138.2501],47.4,6,[[449],[6]],{
  reach:160,retainSpacing:true,clearanceFrom:[[6,449,1.26,-575,525]]}],
 '002275-bessho':[[36.3967869,138.2486998],0,211,[[211]],{stopOnly:true}],
 '002407':[[36.31224,139.80615],-59,611,[[435],[453],[611,607],[414]],{
  reach:220,retainSpacing:true,joinTerminiSlots:[1,3],parallel:[-230,315]}],
 '002589':[[36.13954,139.38955],30,400,[[400,607],[408],[326]],{
  reach:185,retainSpacing:true,clearanceFrom:[[408,400,1.32,-710,485],[326,408,1.26,-173,635]]}],
 '002592':[[36.13576,139.69385],-78,611,[[464],[611,607]],{
  reach:168,retainSpacing:true,clearanceFrom:[[464,611,-1.35,-820,745]]}],
 '002611':[[36.11776,139.19341],-13.8,326,[[442],[326],[463]],{
  reach:175,retainSpacing:true,joinTerminiSlot:2,parallel:[-220,200]}],
 '002683':[[36.06573,139.67743],-63,611,[[611,607],[454]],{
  reach:160,retainSpacing:true,clearanceFrom:[[454,611,1.35,-820,740],[435,454,1.45,-445,930]]}],
 '002688':[[36.06219,136.22374],-60.7,588,[[HAPI],[588],[4]],{
  reach:170,retainSpacing:true,joinTerminiSlot:2,clearanceFrom:[[HAPI,588,-1.4,-1090,900],[4,588,1.35,-200,410]]}],
 '003220':[[35.75996,139.46601],-88.7,289,[[287,290],[289]],{
  joinTerminiSlot:0,reach:160,parallel:[-105,105]}],
 '003248':[[35.75089,139.86681],4,65,[[61],[65],[528,583]],{
  reach:190,retainSpacing:true,joinTerminiSlots:[0,2],parallel:[-120,280]}],
 '003615-marunouchi':[[35.7004266,139.764403],27,370,[[370]],{stopOnly:true}],
 '003947':[[35.65516,139.34027],11.3,598,[[442],[598],[391]],{
  reach:190,retainSpacing:true,joinTerminiSlot:2,clearanceFrom:[[391,598,1.33,-140,710]]}],
 '004197':[[35.60775,139.73399],7,384,[[362],[384]],{
  reach:128,retainSpacing:true,joinTerminiSlot:0}],
 '004197-jk':[[35.60716,139.73478],-82,596,[[596]],{stopOnly:true}],
 '004351':[hiyoshi,113,365,[[365],[367,610]],{reach:162,retainSpacing:true}],
};
export const batch08FinalHubs=Object.fromEntries(Object.entries(locations).map(([id,[point,degrees,primary,lanes,options]])=>{
 const angle=degrees*Math.PI/180;
 return [id,{point,axis:[Math.cos(angle),Math.sin(angle)],primary,lanes,lines:lanes.flat(),reach:240,...options}];
}));

export const batch08FinalAliases=[['001923','001925']];

const unified=new Set(['001925','002092','002407','002589','002592','002611','002683','002688','003220','003248','003947']);

export function batch08FinalStationGroups(station,groups){
 const {id,lat}=station;
 if(toyamaTramMainStops.has(id)){
  station.lines=station.lines.map(line=>line===493?TOYAMA_TRAM_MAIN:line);
  for(const group of groups)if(group.lines.delete(493))group.lines.add(TOYAMA_TRAM_MAIN);
 }
 if(station.lines.includes(HOKURIKU)&&lat>=35.644814){
  const replacements=id===tsuruga?[HOKURIKU,HAPI]:id===daishoji?[IR,HAPI]:lat>36.300338?[IR]:[HAPI];
  station.lines=[...new Set(station.lines.filter(line=>line!==HOKURIKU).concat(replacements))];
  for(const group of groups)if(group.lines.delete(HOKURIKU))for(const line of replacements)group.lines.add(line);
 }
 const hub=batch08FinalHubs[id];
 if(unified.has(id)){
  const additional=id==='001925'?[573,589]:[];
  station.lines=[...new Set(station.lines.concat(hub.lines,additional))];
  const primary=groups.find(group=>group.lines.has(hub.primary))??groups[0];
  return [{...primary,point:hub.point,lines:new Set(station.lines)}];
 }
 if(id==='002275'){
  const jr=groups.find(group=>group.lines.has(6))??groups[0];
  const bessho=groups.find(group=>group.lines.has(211))??groups[0];
  return [
   {...jr,point:hub.point,lines:new Set(hub.lines)},
   {...bessho,point:batch08FinalHubs['002275-bessho'].point,lines:new Set([211]),
    diagramDock:'002275-bessho',separateLabel:'上田（別所線）'},
  ];
 }
 if(id==='003615'){
  return groups.map(group=>group.lines.has(370)
   ?{...group,point:batch08FinalHubs['003615-marunouchi'].point,diagramDock:'003615-marunouchi'}
   :group);
 }
 if(id==='004351'){
  const primary=groups.find(group=>group.lines.has(365))??groups[0];
  const subway=groups.find(group=>group.lines.has(579))??groups[0];
  station.lines=[...new Set(station.lines.concat(hub.lines))];
  return [
   {...primary,point:hub.point,lines:new Set(hub.lines)},
   {...subway,point:[35.55333,139.64684],lines:new Set([579]),separateLabel:'日吉（グリーンライン）'},
  ];
 }
 if(id==='004197'){
  const rinkai=groups.find(group=>group.lines.has(384))??groups[0];
  const jr=groups.find(group=>group.lines.has(596))??groups[0];
  return [
   {...rinkai,point:hub.point,lines:new Set([362,384])},
   {...jr,point:batch08FinalHubs['004197-jk'].point,lines:new Set([596]),diagramDock:'004197-jk',separateLabel:'大井町 (JK)'},
  ];
 }
 return groups;
}
