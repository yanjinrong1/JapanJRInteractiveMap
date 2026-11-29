import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alignUenoCorridor} from './japan-ueno.js';
import {indexJapanDiagram,selectJapanDiagram,layoutJapanDiagram} from './japan-diagram.js';
test('Nippori has six aligned lanes while source backing tracks are removed locally',()=>{
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const project=([lat,lng])=>({x:lng*100000,y:-lat*100000}),unproject=({x,y})=>[-y/100000,x/100000];
 const byLine=layoutJapanDiagram(indexJapanDiagram(routes),8,project,unproject);
 const keisei=structuredClone(byLine.get(65));
 const span=alignUenoCorridor(byLine,8,project,unproject);
 assert.ok(span?.ueno);
 for(const point of keisei.flat().filter(([lat])=>lat<35.724)){
  assert.ok(byLine.get(65).flat().some(p=>p[0]===point[0]&&p[1]===point[1]),'Keisei retains its independent Ueno approach');
 }
 const center={x:(span.a.x+span.b.x)/2,y:(span.a.y+span.b.y)/2};
 const xs=[435,597,596,595,606,65].map(id=>{
  const nearest=byLine.get(id).flat().map(project).reduce((a,b)=>Math.hypot(a.x-center.x,a.y-center.y)<Math.hypot(b.x-center.x,b.y-center.y)?a:b);
  assert.ok(Math.hypot(nearest.x-center.x,nearest.y-center.y)<25);
  return nearest.x;
 });
 assert.ok(xs.every((x,i)=>i===0||x>xs[i-1]));
 assert.ok(!byLine.get(436).flat().some(([lat,lng])=>lat>35.697&&lat<35.753&&lng>139.748&&lng<139.792));
});
