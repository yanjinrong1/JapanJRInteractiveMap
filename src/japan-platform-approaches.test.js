import test from 'node:test';
import assert from 'node:assert/strict';
import {alignPlatformApproaches} from './japan-platform-approaches.js';
const project=([x,y])=>({x,y}),unproject=({x,y})=>[x,y];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const angle of [0,.6,1.8])test(`shared platform exits follow the bar normal at angle ${angle}`,()=>{
 const rotate=([x,y])=>[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)];
 const paths=new Map([[4,[[[-70,-100],[-25,-55],[-8,0],[40,50],[75,100]].map(rotate)]],[7,[[[-45,-100],[-15,-45],[8,0],[55,45],[95,100]].map(rotate)]]]);
 const span={a:project(rotate([-20,0])),b:project(rotate([20,0]))};
 const changed=alignPlatformApproaches(paths,[{span,lines:[4,7],depth:24}],8,project,unproject);
 assert.equal(changed.length,2);
 for(const exit of changed){
  for(const end of [exit.before,exit.after]){
   const vector={x:end.x-exit.pin.x,y:end.y-exit.pin.y};
   assert.ok(Math.abs(vector.x*(span.b.x-span.a.x)+vector.y*(span.b.y-span.a.y))<1e-8);
   assert.ok(Math.hypot(vector.x,vector.y)>12+8*.7,'straight section must reach beyond the station face');
  }
 }
 for(const [id,path]of paths){assert.deepEqual(path[0][0],rotate(id===4?[-70,-100]:[-45,-100]));assert.deepEqual(path[0].at(-1),rotate(id===4?[75,100]:[95,100]));}
});
test('terminal branches leave one shared bar without creating a track behind the terminus',()=>{
 const paths=new Map([[1,[[[-8,0],[-12,30],[-50,90],[-100,150]]]],[2,[[[8,0],[12,30],[50,90],[100,150]]]]]);
 const changed=alignPlatformApproaches(paths,[{span:{a:{x:-15,y:0},b:{x:15,y:0}},lines:[1,2],depth:20}],6,project,unproject);
 assert.equal(changed.length,2);
 for(const exit of changed){assert.equal(exit.before,null);assert.ok(distance(exit.pin,exit.after)>=14);}
 for(const path of paths.values()){assert.equal(path[0][0][1],0);assert.ok(path[0].every(p=>p[1]>=-1e-8));}
});
test('nearby platforms preserve both pins and retain the intervening railway',()=>{
 const paths=new Map([[1,[[[0,-40],[0,0],[4,15],[0,30],[0,70]]]]]);
 const platforms=[0,30].map(y=>({span:{a:{x:-8,y},b:{x:8,y}},lines:[1],depth:6}));
 alignPlatformApproaches(paths,platforms,3,project,unproject);
 for(const y of [0,30])assert.ok(paths.get(1)[0].some(p=>Math.abs(p[0])<1e-8&&Math.abs(p[1]-y)<1e-8));
 assert.deepEqual(paths.get(1)[0][0],[0,-40]);assert.deepEqual(paths.get(1)[0].at(-1),[0,70]);
});
test('a loop beside a station uses its pinned stop and leaves through opposite faces',()=>{
 const angle=.37,origin={x:59600000,y:26400000},rotate=([x,y])=>[origin.x+x*Math.cos(angle)-y*Math.sin(angle),origin.y+x*Math.sin(angle)+y*Math.cos(angle)];
 const pin=rotate([10,0]);
 const paths=new Map([[99,[[[-50,-100],[10,0],[60,-40],[-30,20],[-70,-100]].map(rotate)]]]);
 const span={a:project(rotate([-20,0])),b:project(rotate([20,0]))};
 const changed=alignPlatformApproaches(paths,[{span,lines:[99],depth:20}],6,project,unproject);
 assert.equal(changed.length,1);const exit=changed[0];
 assert.ok(Math.hypot(exit.pin.x-pin[0],exit.pin.y-pin[1])<.00001,'nearby loop must not replace the actual platform pin');
 const a={x:exit.before.x-exit.pin.x,y:exit.before.y-exit.pin.y},b={x:exit.after.x-exit.pin.x,y:exit.after.y-exit.pin.y};
 assert.ok(a.x*b.x+a.y*b.y<0,'through tracks need a straight on both faces of the block');
});
