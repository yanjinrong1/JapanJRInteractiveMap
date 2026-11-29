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
 for(const point of original.filter(([lat,lng])=>lat>35.65||lng<139.73)){
  assert.ok(changed.some(p=>p[0]===point[0]&&p[1]===point[1]),'stations outside Shinagawa retain their path');
 }
 assert.ok(changed.length>original.length*.8);
});

test('the Keikyu approach does not reverse northward between Shinagawa and Sengakuji',()=>{
 const {routes}=JSON.parse(readFileSync(new URL('../public-japan/japan/diagram.json',import.meta.url)));
 const byLine=new Map([72,601,597,596,595,354].map(id=>[id,routes.filter(r=>r[0]===id).map(r=>r[3].map(p=>p.slice(0,2)))]));
 const project=([lat,lng])=>({x:lng*100000,y:-lat*100000}),unproject=({x,y})=>[-y/100000,x/100000];
 alignShinagawa(byLine,25,project,unproject);
 const path=byLine.get(72)[0];
 const closest=lat=>path.reduce((best,p,i)=>Math.abs(p[0]-lat)<Math.abs(path[best][0]-lat)?i:best,0);
 const north=closest(35.63813),south=closest(35.62768);
 const segment=path.slice(Math.min(north,south),Math.max(north,south)+1);
 if(north>south)segment.reverse();
 assert.ok(segment.slice(1).every((p,i)=>p[0]<=segment[i][0]+.00001));
});
