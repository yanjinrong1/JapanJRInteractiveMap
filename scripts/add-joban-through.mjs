import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../public-japan/japan/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,root)));
const network=read('network.json'),geometry=read('geometry.json');
const name='常磐線快速',existing=network.lines.find(line=>line.name===name);
const id=existing?.id??network.lines.length;
if(!existing)network.lines.push({id,name,operator:'東日本旅客鉄道',category:'2',service:true,code:'JJ',color:'#00b261',source:'jr-east'});
network.lines[id].sourceUrl='https://en.wikipedia.org/wiki/Ueno%E2%80%93Tokyo_Line';
network.edges=network.edges.filter(edge=>edge.line!==id);
for(const station of network.stations)station.lines=station.lines.filter(line=>line!==id);
const names='品川 新橋 東京 上野 日暮里 三河島 南千住 北千住 松戸 柏 我孫子 天王台 取手'.split(' ');
const stations=names.map(name=>network.stations.findIndex(station=>station.name===name&&station.lines.some(line=>[410,595,597].includes(line))));
const allPoints=[];
for(let i=1;i<stations.length;i++){
 const start=stations[i-1],end=stations[i],allowed=i<=3?597:i===4?595:410;
 const best=new Map([[start,0]]),queue=[{station:start,km:0,path:[]}];
 let route;
 while(queue.length){
  queue.sort((a,b)=>a.km-b.km);
  const current=queue.shift();
  if(current.km!==best.get(current.station))continue;
  if(current.station===end){route=current;break;}
  for(const edge of network.edges){
   if(edge.line!==allowed||edge.a!==current.station&&edge.b!==current.station)continue;
   const forward=edge.a===current.station,next=forward?edge.b:edge.a,km=current.km+edge.km;
   if(km>=(best.get(next)??Infinity))continue;
   best.set(next,km);
   const path=forward?edge.path:edge.path.toReversed().map(([id,direction])=>[id,!direction]);
   queue.push({station:next,km,path:[...current.path,...path]});
  }
 }
 if(!route)throw Error('Missing Joban through segment '+names[i-1]+'–'+names[i]);
 network.edges.push({a:start,b:end,line:id,km:route.km,path:route.path});
 for(const station of [start,end])if(!network.stations[station].lines.includes(id))network.stations[station].lines.push(id);
 for(const [raw,forward]of route.path){
  const points=geometry[raw].points;
  allPoints.push(...(forward?points:points.toReversed()).map(([lat,lng])=>[lat,lng,0]));
 }
}
network.metadata.lineCount=network.lines.length;
network.metadata.edgeCount=network.edges.length;
const diagram=read('diagram.json');
diagram.routes=diagram.routes.filter(route=>route[0]!==id);
diagram.routes.push([id,id*100000,id*100000+1,allPoints]);
for(const [name,payload]of [['network.json',network],['diagram.json',diagram]])writeFileSync(new URL(name,root),JSON.stringify(payload));
console.log({id,stops:stations.length,points:allPoints.length});
