import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alignShiodome} from './japan-shiodome.js';
test('Shiodome shares a platform across Yurikamome and Oedo beside the JR corridor',()=>{
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const byLine=new Map([595,570,381].map(id=>[id,routes.filter(r=>r[0]===id).map(r=>r[3].map(p=>p.slice(0,2)))]));
 const project=([lat,lng])=>({x:lng*100000,y:-lat*100000}),unproject=({x,y})=>[-y/100000,x/100000];
 const original=structuredClone(byLine.get(570)[0]);
 const span=alignShiodome(byLine,8,project,unproject);
 assert.ok(span);
 const changed=byLine.get(570)[0];
 assert.deepEqual(changed[0],original[0]);
 assert.equal(changed[1][1],changed[2][1]);
 assert.equal(changed[0][0],changed[1][0]);
 for(const point of original.filter(([lat])=>lat<35.6585)){
  assert.ok(changed.some(p=>p[0]===point[0]&&p[1]===point[1]),'southern geometry is preserved');
 }
 assert.ok(Math.abs(span.distance-8)<.001);
 for(const [id,target]of [[570,span.a],[381,span.b]]){
  assert.ok(byLine.get(id).flat().map(project).some(p=>Math.hypot(p.x-target.x,p.y-target.y)<.001));
 }
});
