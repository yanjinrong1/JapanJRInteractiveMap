import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alignShinagawa} from './japan-shinagawa.js';
test('the Shinagawa adjustment preserves the Yamanote ring outside the station approach',()=>{
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const byLine=new Map([72,601,597,596,595,354].map(id=>[id,routes.filter(r=>r[0]===id).map(r=>r[3].map(p=>p.slice(0,2)))]));
 const original=structuredClone(byLine.get(595)[0]);
 const project=([lat,lng])=>({x:lng*100000,y:-lat*100000}),unproject=({x,y})=>[-y/100000,x/100000];
 alignShinagawa(byLine,8,project,unproject);
 const changed=byLine.get(595)[0];
 assert.deepEqual(changed[0],changed.at(-1));
 for(const point of original.filter(([lat,lng])=>lat>35.64||lng<139.73)){
  assert.ok(changed.some(p=>p[0]===point[0]&&p[1]===point[1]),'stations outside Shinagawa retain their path');
 }
 assert.ok(changed.length>original.length*.8);
});
