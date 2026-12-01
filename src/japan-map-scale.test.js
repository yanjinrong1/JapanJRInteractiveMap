import test from 'node:test';
import assert from 'node:assert/strict';
import {mapStroke, routePriority, stationRank, stationSymbolSize} from './japan-map-scale.js';

test('an overlay on one physical line does not turn a local stop into a hub', () => {
 const lines=[
  {category:'2',operator:'東日本旅客鉄道'},
  {category:'2',operator:'東日本旅客鉄道',service:true},
  {category:'1',operator:'東日本旅客鉄道'},
  {category:'4',operator:'東京地下鉄',name:'銀座線'}
 ];
 assert.equal(stationRank({lines:[0,1]},lines).interchange,false);
 assert.equal(stationRank({lines:[0,2]},lines).interchange,true);
 assert.ok(routePriority(lines[0])>routePriority(lines[3]));
});

test('parallel lane clearance scales together with the station and line diameter', () => {
 for(const base of [2.5,5]){
  const regular=mapStroke(base,14);
  for(let zoom=15;zoom<=18;zoom++){
   const {weight,gap}=mapStroke(base,zoom);
   assert.ok(weight>mapStroke(base,zoom-1).weight);
   assert.ok(gap-weight>regular.gap-regular.weight);
  }
 }
});

test('line width grows by 43 percent per level from zoom 11, including fractional zoom',()=>{
 for(const base of [2.5,5]){
  const start=mapStroke(base,11);
  assert.equal(start.weight,base/2);
  for(const zoom of [11.5,12,12.6,14,18]){
   const {weight,gap}=mapStroke(base,zoom);
   assert.ok(Math.abs(weight/start.weight-1.43**(zoom-11))<1e-12);
   assert.ok(Math.abs(gap/weight-start.gap/start.weight)<1e-12);
  }
 }
 assert.ok(Math.abs(mapStroke(5,18).weight-30.57)<.01);
});

test('round stations start at 5.1 pixels and grow slightly wider than the line before the block minimum',()=>{
 assert.equal(stationSymbolSize(2.5,true,false).diameter,5.1);
 assert.equal(stationSymbolSize(1.25,false,false).diameter,2.55);
 for(let step=110;step<=180;step++){
  const {weight}=mapStroke(5,step/10);
  const ordinary=stationSymbolSize(weight,true,false);
  const fine=stationSymbolSize(weight/2,false,false);
  assert.ok(ordinary.diameter>weight);
  assert.ok(ordinary.blockMinimum>ordinary.diameter);
  assert.equal(fine.diameter,ordinary.diameter/2);
  if(weight>=5.1)assert.ok(Math.abs(ordinary.diameter-weight-.35)<1e-12);
 }
});
