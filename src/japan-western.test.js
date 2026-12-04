import {alignYokohamaCorridors,southernHubs} from './japan-yokohama.js';
import {alignSouthernCorridors} from './japan-southern.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {alignWesternCorridor,westernStations,westernPlatformGroups} from './japan-western.js';
import {alignUenoCorridor} from './japan-ueno.js';
import {alignShinagawa} from './japan-shinagawa.js';
import {alignTokyoPlatform} from './japan-tokyo-platform.js';
import {extendJobanThrough} from './japan-joban.js';
import {mapStroke} from './japan-map-scale.js';
const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name,import.meta.url)));
const source=indexJapanDiagram(read('diagram.json').routes),network=read('network.json');
export function scene(zoom,bounds){
 const size=256*2**zoom;
 const project=([lat,lng])=>({x:(lng+180)/360*size,y:(1-Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))/Math.PI)/2*size});
 const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI,x/size*360-180];
 const stationLines=Object.values({...westernStations,...southernHubs}).flatMap(station=>station.lines);
 const {gap}=mapStroke(5,zoom),filtered=source.filter(r=>stationLines.includes(r.line)||
  [35,304,365,391,431,438,433,593,610,367,373,379,380,381,608,609,48,204,289,295,463,595,596,597,598,599,600,601,607,606,354,435,65,72,602,384].includes(r.line));
 const paths=layoutJapanDiagram(bounds?selectJapanDiagram(filtered,bounds):filtered,gap,project,unproject);
 const nippori=alignUenoCorridor(paths,gap,project,unproject);
 const shinagawa=alignShinagawa(paths,gap,project,unproject);
 const tokyo=alignTokyoPlatform(paths,gap,project,unproject);
 extendJobanThrough(paths,gap,project,unproject,{tokyo,shinagawa,ueno:nippori?.ueno,nippori});
 const spans=alignWesternCorridor(paths,gap,project,unproject,source);
 spans.大崎=alignSouthernCorridors(paths,gap,project,unproject,source);
 Object.assign(spans,alignYokohamaCorridors(paths,gap,project,unproject,source));
 return {paths,spans,project,gap};
}
test('Ikebukuro and Shinjuku use their drawn platform lane counts',()=>{
 for(const zoom of [14,16,18]){
  const {spans,gap}=scene(zoom);
  for(const [name,count] of [['池袋',5],['新宿',7]]){
   const {a,b,laneCount,platformNormal,distance}=spans[name];
   assert.equal(laneCount,count);
   assert.deepEqual(platformNormal,{x:b.x-a.x,y:b.y-a.y});
   assert.ok(Math.abs(distance-(count-1)*gap)<1e-6);
  }
 }
});
test('the Osaki capsule crosses all four lanes and the three outbound tracks run in order',()=>{
 for(const zoom of [14,16,18]){
  const {paths,spans,project,gap}=scene(zoom);
  const {a,b,platformNormal}=spans.大崎;
  const sides=(p)=>((p.x-a.x)*platformNormal.y-(p.y-a.y)*platformNormal.x);
  const atStation=id=>paths.get(id).flatMap(path=>path.map(project)).some(point=>
   Math.abs(sides(point))<.02&&
   (point.x-a.x)*platformNormal.x+(point.y-a.y)*platformNormal.y>=-.02&&
   (point.x-b.x)*platformNormal.x+(point.y-b.y)*platformNormal.y<=.02);
  for(const line of [600,609,607,384,595])assert.ok(atStation(line),`Osaki lane ${line} at zoom ${zoom}`);
  for(const lat of [35.62145,35.6226,35.623]){
   const crossing=line=>paths.get(line).flatMap(path=>path.slice(1).flatMap(([endLat,endLng],index)=>{
    const [startLat,startLng]=path[index];
    const t=(lat-startLat)/(endLat-startLat);
    return t>=0&&t<=1?[startLng+t*(endLng-startLng)]:[];
   })).filter(lng=>lng>139.72&&lng<139.73);
   const tracks=[600,607,595].map(crossing);
   assert.ok(tracks.every(hits=>hits.length===1),`Osaki northbound tracks at ${lat}, zoom ${zoom}`);
   const [left,middle,right]=tracks.map(([lng])=>project([lat,lng]).x);
   assert.ok(middle-left>=gap&&right-middle>=gap);
   assert.ok(Math.abs((middle-left)-(right-middle))<gap*.3);
  }
 }
});
for(let zoom=11;zoom<=18;zoom++)test(`western lanes and shared station attachments at zoom ${zoom}`,()=>{
 const {paths,spans,project,gap}=scene(zoom);
 for(const [name,definition]of Object.entries({...westernStations,...southernHubs})){
  const span=spans[name],width=Math.max(1,definition.slots.at(-1)-definition.slots[0]);
  assert.ok(Math.abs(span.distance-width*gap)<.0001);
  for(let i=0;i<definition.lines.length;i++){
   const t=definition.slots[0]===definition.slots.at(-1)?.5:(definition.slots[i]-definition.slots[0])/width;
   const target={x:span.a.x+(span.b.x-span.a.x)*t,y:span.a.y+(span.b.y-span.a.y)*t};
   const error=Math.min(...paths.get(definition.lines[i]).flat().map(point=>{const p=project(point);return Math.hypot(p.x-target.x,p.y-target.y);}));
   assert.ok(error<gap*.025,`${name} line ${definition.lines[i]} misses shared block by ${error}`);
   const id=definition.lines[i],terminal=name==='大船'&&[596,391].includes(id)||name==='横浜'&&[304,365,35].includes(id)||name==='川崎'&&id===438||name==='鶴見'&&id===431||name==='羽沢横浜国大'&&[609,610].includes(id);
   if(terminal){const endpoints=paths.get(id).flatMap(path=>[path[0],path.at(-1)]).map(project);assert.ok(Math.min(...endpoints.map(p=>Math.hypot(p.x-target.x,p.y-target.y)))<gap*.025,`${name} terminal ${id} has a stub beyond the platform`);}

  }
 }
 // Kawasaki's terminal track must stay on the south face of the block.
 const kawasaki=spans.川崎.a;
 const branch=paths.get(438).find(path=>[path[0],path.at(-1)].some(p=>{
  const q=project(p);return Math.hypot(q.x-kawasaki.x,q.y-kawasaki.y)<.001;
 }));
 const points=branch.map(project);
 const startsAtStation=Math.hypot(points[0].x-kawasaki.x,points[0].y-kawasaki.y)<.001;
 if(startsAtStation)points.reverse();
 const arrival=points.at(-2);
 assert.ok(arrival.y>kawasaki.y,'JN must enter Kawasaki from the south');
 const xAt=(line,latitude)=>{
  const hits=[];
  for(const path of paths.get(line))for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];if((a[0]-latitude)*(b[0]-latitude)>0||a[0]===b[0])continue;
   const lng=a[1]+(b[1]-a[1])*(latitude-a[0])/(b[0]-a[0]);if(lng<(latitude<35.625?139.76:139.735))hits.push(lng);
  }
  return Math.min(...hits);
 };
 for(const [lat,order]of [[35.470,[607,601,597,596,391,72]],[35.495,[607,601,597,596,72]],[35.440,[596,391]],[35.6185,[609,607,384,595]],[35.600,[609,607,601,354]],[35.550,[609,607,601]],[35.53,[597,596]],[35.503,[609,607,601,597,596,72]],[35.705,[595,600,607]],[35.665,[595,600,607]],[35.639,[600,607,595]],[35.687,[595,599,598,600,607]]]){
  const xs=order.map(id=>xAt(id,lat));assert.ok(xs.every(Number.isFinite),`${lat} missing: ${order} / ${xs}`);
  assert.ok(xs.every((x,i)=>!i||x>xs[i-1]),`${lat}: ${xs}`);
 }
 const segments=id=>(paths.get(id)||[]).flatMap(path=>path.slice(1).map((p,i)=>[project(path[i]),project(p)]));
 const pointDistance=(p,edges)=>Math.min(...edges.map(([a,b])=>{const x=b.x-a.x,y=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));return Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y);}));
 const metres=Math.abs(project([35.401,139.6]).y-project([35.400,139.6]).y)/111.32;
 // Compare with the complete source track, rather than only the previous
 // synthetic latitude profile: this catches kilometre-long straight shortcuts.
 for(const id of [597,596]){
  const edges=segments(id),samples=source.filter(r=>r.line===id).flatMap(r=>r.points).filter((p,i)=>i%7===0&&p[0]>35.358&&p[0]<35.450&&p[1]>139.52&&p[1]<139.65);
  assert.ok(samples.length>20);
  for(const p of samples)assert.ok(pointDistance(project(p),edges)<gap*4+100*metres,`${id} leaves its source railway south of Yokohama at zoom ${zoom}: ${p}`);
 }
 for(const [other,inside]of [[433,p=>p[1]>139.2&&p[1]<139.45&&p[0]<35.34],[601,p=>p[0]>35.31&&p[0]<35.34&&p[1]>139.54&&p[1]<139.59]]){
  const edges=segments(other),samples=(paths.get(607)||[]).flat().filter((p,i)=>i%9===0&&inside(p));assert.ok(samples.length>5);
  for(const p of samples){const d=pointDistance(project(p),edges);assert.ok(d>gap*.65&&d<gap*1.35,`JS and ${other} overlap or diverge south of Ofuna at zoom ${zoom}: ${d/gap}`);}
 }
 const nishi=spans.西横浜?.point;
 assert.ok(nishi,'Nishi-Yokohama is pinned to the displayed SO line');
 assert.ok(pointDistance(nishi,segments(304)) < .0001);
 const junctionSegments=id=>(paths.get(id)||[]).flatMap(path=>path.slice(1).flatMap((b,i)=>{
  const a=path[i], inside=p=>p[0]>35.447&&p[0]<35.464&&p[1]>139.595&&p[1]<139.625;
  return inside(a)&&inside(b) ? [[a,b]] : [];
 }));
 const side=(a,b,p)=>(b[1]-a[1])*(p[0]-a[0])-(b[0]-a[0])*(p[1]-a[1]);
 const so=junctionSegments(304);
 assert.ok(so.length>10);
 for(const id of [597,601,607])for(const [a,b] of junctionSegments(id))for(const [c,d] of so){
  assert.ok(!(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0),`SO crosses JR line ${id} near Nishi-Yokohama at zoom ${zoom}`);
 }
 // The two Negishi strokes straddle the source track rather than stacking on one side.
 for(const point of [[35.44577,139.63602],[35.41586,139.636095],[35.367855,139.550115]]){
  const raw=source.find(route=>route.line===596).points;
  const target=project(point);
  const nearest=raw.reduce((best,p,i)=>Math.hypot(project(p).x-target.x,project(p).y-target.y)<Math.hypot(project(raw[best]).x-target.x,project(raw[best]).y-target.y)?i:best,0);
  const p=project(raw[nearest]),distances=[596,391].map(id=>pointDistance(p,segments(id)));
  assert.ok(Math.max(...distances)<gap+45*metres,`Negishi service strokes drift from the source at ${point}`);
 }
 // South of Yokohama the inland services remain parallel through Hodogaya,
 // and SO stays on their northwest side rather than crossing the bundle twice.
 for(const lat of [35.435,35.445,35.456,35.460]){
  const order=lat>=35.456?[304,607,601,597]:[607,601,597],xs=order.map(id=>xAt(id,lat));
  assert.ok(xs.every((x,i)=>Number.isFinite(x)&&(!i||x>xs[i-1])),`Yokohama inland order ${lat}: ${xs}`);
 }
 for(const id of [607,601,597,72,596,391])for(const path of paths.get(id)||[])for(let i=1;i<path.length-1;i++){
  const [a,b,c]=[path[i-1],path[i],path[i+1]];
  const local=[72,596,391].includes(id)?b[0]>35.455&&b[0]<35.466&&b[1]>139.61&&b[1]<139.64:b[0]>35.425&&b[0]<35.452&&b[1]>139.54&&b[1]<139.62;
  if(!local)continue;
  const u=[(b[1]-a[1])*87500,(b[0]-a[0])*111320],v=[(c[1]-b[1])*87500,(c[0]-b[0])*111320];
  const d=Math.hypot(...u)*Math.hypot(...v);if(d>.1)assert.ok((u[0]*v[0]+u[1]*v[1])/d>.5,`${id} has a sharp turn near Hodogaya/Tobe at zoom ${zoom}`);
 }
 assert.ok(xAt(463,35.735)<xAt(600,35.735),'Kita-Ikebukuro must stay west of Saikyo');
 assert.ok(xAt(289,35.706)>xAt(607,35.706),'Seibu-Shinjuku must stay east of JS');
 assert.ok(xAt(204,35.686)<xAt(595,35.686),'Odakyu must stay west of JR');
 for(const lat of [35.550,35.600]){
  const xs=[609,607,601].map(id=>project([lat,xAt(id,lat)]).x);
  for(let i=1;i<xs.length;i++)assert.ok(xs[i]-xs[i-1]>gap*.65&&xs[i]-xs[i-1]<gap*2.5,`freight lane pitch at ${lat}: ${xs}`);
 }
 for(const path of paths.get(384)||[])for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];if(a[1]>139.746||b[1]>139.746||a[0]<35.600||b[0]<35.600)continue;
  assert.ok(Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500)<250,'R has a splice jump near Osaki');
 }
 for(const lat of [35.506669,35.508,35.510]){
  const separation=project([lat,xAt(72,lat)]).x-project([lat,xAt(596,lat)]).x;
  assert.ok(separation>gap*1.05,`KK joins too close to Tsurumi at latitude ${lat}`);
 }
 assert.ok(xAt(72,35.515)-xAt(596,35.515)>.0015,'KK must retain its separate route north of Tsurumi');
 for(const path of paths.get(354)||[])for(let i=1;i<path.length-1;i++){
  const [a,b,c]=[path[i-1],path[i],path[i+1]];
  if(b[0]<35.623||b[0]>35.629||b[1]<139.725||b[1]>139.75)continue;
  const u=[(b[0]-a[0])*111320,(b[1]-a[1])*87500],v=[(c[0]-b[0])*111320,(c[1]-b[1])*87500];
  if(Math.hypot(...u)>10&&Math.hypot(...v)>10)assert.ok((u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v))>-.1,'Shinkansen reverses south of Shinagawa');
 }

 const orient=(a,b,c)=>(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
 for(const path of paths.get(438)||[]){
  const segments=[];
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(a[0]>35.530&&a[0]<35.538&&b[0]>35.530&&b[0]<35.538&&a[1]>139.689&&a[1]<139.701&&b[1]>139.689&&b[1]<139.701)segments.push({a,b,i});}
  for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
   const a=segments[i],b=segments[j];if(Math.abs(a.i-b.i)<3)continue;
   assert.ok(!(orient(a.a,a.b,b.a)*orient(a.a,a.b,b.b)<-1e-22&&orient(b.a,b.b,a.a)*orient(b.a,b.b,a.b)<-1e-22),'JN crosses itself at Kawasaki');
  }
 }

 const localSegments=id=>paths.get(id).flatMap(path=>path.slice(1).map((b,i)=>({a:path[i],b})).filter(({a,b})=>a[0]>35.492&&a[0]<35.504&&b[0]>35.492&&b[0]<35.504&&a[1]>139.65&&b[1]>139.65));
 for(const a of localSegments(609))for(const b of localSegments(607))assert.ok(!(orient(a.a,a.b,b.a)*orient(a.a,a.b,b.b)<-1e-22&&orient(b.a,b.b,a.a)*orient(b.a,b.b,a.b)<-1e-22),'JA crosses JS near Namamugi');
 const yAt=(line,lng)=>{
  const hits=[];
  for(const path of paths.get(line))for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];if((a[1]-lng)*(b[1]-lng)>0||a[1]===b[1])continue;
   const lat=a[0]+(b[0]-a[0])*(lng-a[1])/(b[1]-a[1]);if(lat>35.726&&lat<35.741)hits.push(lat);
  }
  return Math.min(...hits);
 };
 for(const lng of [139.725,139.74])assert.ok(yAt(607,lng)<yAt(595,lng),`JS must lie south of JY at ${lng}`);
});
test('Keio main and New Line have distinct endpoints and stop memberships',()=>{
 const id=network.lines.find(l=>l.name==='京王新線').id;
 const named=name=>network.stations.filter(s=>s.name===name);
 assert.ok(named('初台').some(s=>s.lines.includes(id)&&!s.lines.includes(48)));
 assert.ok(named('幡ヶ谷').some(s=>s.lines.includes(id)&&!s.lines.includes(48)));
 assert.ok(named('新線新宿').some(s=>s.lines.includes(id)&&!s.lines.includes(48)));
 assert.ok(network.edges.some(e=>e.line===48&&new Set([network.stations[e.a].name,network.stations[e.b].name]).has('新宿')&&new Set([network.stations[e.a].name,network.stations[e.b].name]).has('笹塚')));
});
test('the Keio New Line and Toei meet on one tangent while the main line approaches from the south',()=>{
 for(const zoom of [14,16,18]){
  const {paths,spans,project}=scene(zoom);
  const through=spans.新宿地下.point;
  const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<.01;
  const approach=(line,target)=>{
   const path=paths.get(line).map(path=>path.map(project))
    .find(path=>near(path[0],target)||near(path.at(-1),target));
   assert.ok(path,`Missing line ${line} at Shinjuku at zoom ${zoom}`);
   const neighbor=near(path[0],target)?path[1]:path.at(-2);
   return {x:neighbor.x-target.x,y:neighbor.y-target.y};
  };
  const west=approach(608,through),east=approach(380,through);
  assert.ok(west.x<0&&east.x>0);
  const alignment=(west.x*east.x+west.y*east.y)/(Math.hypot(west.x,west.y)*Math.hypot(east.x,east.y));
  assert.ok(alignment<-.99,`Through tracks kink at Shinjuku at zoom ${zoom}`);
  assert.ok(approach(48,spans.新宿.a).y>0);
  for(const lng of [139.694,139.6956,139.697]){
   const latitudes=line=>paths.get(line).flatMap(path=>path.slice(1).flatMap(([lat,lon],i)=>{
    const [startLat,startLon]=path[i],t=(lng-startLon)/(lon-startLon);
    return t>=0&&t<=1?[startLat+t*(lat-startLat)]:[];
   })).filter(lat=>lat>35.68&&lat<35.69);
   const main=latitudes(48),newLine=latitudes(608);
   assert.equal(main.length,1);
   assert.equal(newLine.length,1);
   assert.ok(main[0]<newLine[0],`Keio approaches cross west of Shinjuku at zoom ${zoom}`);
  }
 }
});
test('JR Sotetsu through geography joins the freight branch and retains JA identity',()=>{
 const route=network.lines.find(l=>l.name==='JR相鉄線直通');assert.equal(route.code,'JA');assert.equal(route.color,'#14a676');
 const edges=network.edges.filter(e=>e.line===route.id);
 const names=new Set(edges.flatMap(e=>[network.stations[e.a].name,network.stations[e.b].name]));
 for(const name of ['大崎','西大井','武蔵小杉','羽沢横浜国大'])assert.ok(names.has(name));
 assert.ok(!names.has('横浜'));assert.ok(!names.has('西谷'));
 const branch=edges.find(e=>network.stations[e.a].name==='武蔵小杉');assert.ok(branch.km>15&&branch.km<20);
});
test('Meguro keeps the merged metro platform even when JR is the first group',()=>{
 const groups=[{lines:new Set([595])},{lines:new Set([367])},{lines:new Set([373])},{lines:new Set([379])}];
 assert.deepEqual(westernPlatformGroups('目黒',groups),groups.slice(0,2));
});
test('both Shin-Yokohama lines remain drawable and freight stations do not advertise JT',()=>{
 for(const name of ['東急新横浜線','相鉄新横浜線']){
  const line=network.lines.find(l=>l.name===name);assert.ok(line,name);assert.ok(source.some(r=>r.line===line.id),name);
 }
 for(const station of network.stations.filter(s=>['西大井','武蔵小杉','新川崎'].includes(s.name)&&s.lines.includes(601)))assert.ok(!station.lines.includes(433),station.name);
 assert.ok(!network.stations.find(s=>s.name==='新川崎').lines.includes(609),'through service passes Shin-Kawasaki without stopping');
});
test('JH serves the Negishi corridor to Ofuna and SH joins Hazawa',()=>{
 const jh=network.stations.filter(s=>s.lines.includes(391)).map(s=>s.name);
 for(const name of ['東神奈川','横浜','桜木町','関内','根岸','磯子','大船'])assert.ok(jh.includes(name),name);
 const hazawa=network.stations.find(s=>s.name==='羽沢横浜国大');for(const id of [593,609,610])assert.ok(hazawa.lines.includes(id));
 assert.ok(network.edges.some(e=>e.line===610&&[network.stations[e.a].name,network.stations[e.b].name].includes('羽沢横浜国大')));
});
for(const zoom of [11,13,14,15,16,18])test(`Shinagawa viewport clipping retains the Shinkansen correction at zoom ${zoom}`,()=>{
 const size=256*2**zoom,latSpan=900/size*360*.82/2,lngSpan=1300/size*360/2;
 const bounds={getSouth:()=>35.62768-latSpan,getNorth:()=>35.62768+latSpan,getWest:()=>139.737982-lngSpan,getEast:()=>139.737982+lngSpan};
 const visible=scene(zoom,bounds),complete=scene(zoom);
 const crossing=(paths,lat)=>paths.flatMap(path=>path.slice(1).flatMap((b,i)=>{
  const a=path[i];if((a[0]-lat)*(b[0]-lat)>0||a[0]===b[0])return [];
  return [a[1]+(b[1]-a[1])*(lat-a[0])/(b[0]-a[0])];})).filter(lng=>lng>139.7&&lng<139.76).sort((a,b)=>a-b);
 for(const lat of [35.624,35.600]){
  const a=crossing(visible.paths.get(354),lat)[0],b=crossing(complete.paths.get(354),lat)[0];
  assert.ok(Number.isFinite(a)&&Number.isFinite(b));
  assert.ok(Math.abs(visible.project([lat,a]).x-visible.project([lat,b]).x)<visible.gap,'viewport clipping changes the corrected Shinkansen route');
 }
});
