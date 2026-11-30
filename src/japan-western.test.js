import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexJapanDiagram,layoutJapanDiagram} from './japan-diagram.js';
import {alignWesternCorridor,westernStations} from './japan-western.js';
import {alignUenoCorridor} from './japan-ueno.js';
import {alignShinagawa} from './japan-shinagawa.js';
import {alignTokyoPlatform} from './japan-tokyo-platform.js';
import {extendJobanThrough} from './japan-joban.js';
import {mapStroke} from './japan-map-scale.js';
const read=name=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+name,import.meta.url)));
const source=indexJapanDiagram(read('diagram.json').routes),network=read('network.json');
export function scene(zoom){
 const size=256*2**zoom;
 const project=([lat,lng])=>({x:(lng+180)/360*size,y:(1-Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))/Math.PI)/2*size});
 const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI,x/size*360-180];
 const {gap}=mapStroke(5,zoom),paths=layoutJapanDiagram(source.filter(r=>[367,373,379,380,381,608,609,48,204,289,295,463,595,596,597,598,599,600,601,607,606,354,435,65,72,602,384].includes(r.line)),gap,project,unproject);
 const nippori=alignUenoCorridor(paths,gap,project,unproject);
 const shinagawa=alignShinagawa(paths,gap,project,unproject);
 const tokyo=alignTokyoPlatform(paths,gap,project,unproject);
 extendJobanThrough(paths,gap,project,unproject,{tokyo,shinagawa,ueno:nippori?.ueno,nippori});
 const spans=alignWesternCorridor(paths,gap,project,unproject,source);
 return {paths,spans,project,gap};
}
for(let zoom=11;zoom<=18;zoom++)test(`western lanes and shared station attachments at zoom ${zoom}`,()=>{
 const {paths,spans,project,gap}=scene(zoom);
 for(const [name,definition]of Object.entries(westernStations)){
  const span=spans[name],width=Math.max(1,definition.slots.at(-1)-definition.slots[0]);
  assert.ok(Math.abs(span.distance-width*gap)<.0001);
  for(let i=0;i<definition.lines.length;i++){
   const t=definition.slots[0]===definition.slots.at(-1)?.5:(definition.slots[i]-definition.slots[0])/width;
   const target={x:span.a.x+(span.b.x-span.a.x)*t,y:span.a.y+(span.b.y-span.a.y)*t};
   const error=Math.min(...paths.get(definition.lines[i]).flat().map(point=>{const p=project(point);return Math.hypot(p.x-target.x,p.y-target.y);}));
   assert.ok(error<gap*.025,`${name} line ${definition.lines[i]} misses shared block by ${error}`);
  }
 }
 const xAt=(line,latitude)=>{
  const hits=[];
  for(const path of paths.get(line))for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];if((a[0]-latitude)*(b[0]-latitude)>0||a[0]===b[0])continue;
   const lng=a[1]+(b[1]-a[1])*(latitude-a[0])/(b[0]-a[0]);if(lng<139.735)hits.push(lng);
  }
  return Math.min(...hits);
 };
 for(const [lat,order]of [[35.705,[595,600,607]],[35.665,[595,600,607]],[35.639,[600,607,595]],[35.687,[595,599,598,600,607]]]){
  const xs=order.map(id=>xAt(id,lat));assert.ok(xs.every(Number.isFinite));
  assert.ok(xs.every((x,i)=>!i||x>xs[i-1]),`${lat}: ${xs}`);
 }
 assert.ok(xAt(463,35.735)<xAt(600,35.735),'Kita-Ikebukuro must stay west of Saikyo');
 assert.ok(xAt(289,35.706)>xAt(607,35.706),'Seibu-Shinjuku must stay east of JS');
 assert.ok(xAt(204,35.686)<xAt(595,35.686),'Odakyu must stay west of JR');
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
test('JR Sotetsu through geography joins the freight branch and retains JA identity',()=>{
 const route=network.lines.find(l=>l.name==='JR相鉄線直通');assert.equal(route.code,'JA');assert.equal(route.color,'#14a676');
 const edges=network.edges.filter(e=>e.line===route.id);
 const names=new Set(edges.flatMap(e=>[network.stations[e.a].name,network.stations[e.b].name]));
 for(const name of ['大崎','西大井','武蔵小杉','羽沢横浜国大','西谷'])assert.ok(names.has(name));
 assert.ok(!names.has('横浜'));
 const branch=edges.find(e=>network.stations[e.a].name==='武蔵小杉');assert.ok(branch.km>15&&branch.km<20);
});
