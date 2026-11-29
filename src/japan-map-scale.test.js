import test from 'node:test';
import assert from 'node:assert/strict';
import {mapStroke, routePriority, stationRank} from './japan-map-scale.js';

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

test('overview line width and lane spacing shrink by the same factor at zoom 11 and 12',()=>{
 for(const base of [2.5,5]){
  const full=mapStroke(base,13);
  for(const zoom of [11,12]){
   const overview=mapStroke(base,zoom);
   assert.ok(overview.weight<full.weight);
   assert.equal(overview.weight/full.weight,overview.gap/full.gap);
  }
 }
});
