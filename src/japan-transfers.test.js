import assert from 'node:assert/strict';
import test from 'node:test';
import {indexJapanTransfers, drawJapanTransfers} from './japan-transfers.js';

test('Iidabashi links its separate platforms without joining an unrelated nearby station', () => {
 const stations = [{name:'飯田橋'}, {name:'神楽坂'}];
 const group = (operator, lng) => ({point:[35.70, lng], operator});
 const groups = [[group('東京地下鉄',139.741), group('東京都',139.742), group('東日本旅客鉄道',139.743)],
  [group('東京地下鉄',139.7415)]];
 const links = indexJapanTransfers({stations}, groups);
 assert.deepEqual(links, [{from:groups[0][0],to:groups[0][1],outdoor:false}, {from:groups[0][1],to:groups[0][2],outdoor:false}]);
});

test('a transfer terminates on the displayed platform bar and stays hidden at hub-only zooms', () => {
 const paths = [];
 const L = {latLngBounds:() => ({}), polyline:(line, style) => ({addTo:() => paths.push({line, style})})};
 const from = {point:[2,3],lines:new Set([1])}, to = {point:[20,35],lines:new Set()};
 const options = {links:[{from,to}], bounds:{intersects:() => true}, weight:5,
  project:([x,y]) => ({x,y}), unproject:({x,y}) => [x,y],
  diagramStations:(_,lines) => lines.size ? {a:{x:2,y:3}, b:{x:8,y:3}} : undefined};
 drawJapanTransfers(L, {}, {...options, zoom:15.9});
 assert.equal(paths.length, 0);
 drawJapanTransfers(L, {}, {...options, zoom:16});
 assert.equal(paths.length, 1);
 assert.deepEqual(paths[0].line, [[[5,3],[20,35]]]);
 assert.equal(paths[0].style.weight,2);
 assert.equal(paths[0].style.color,'#8b9298');
});

test('Tokyo cross-operator groups connect, outdoor aliases are gray, and remote namesakes stay separate',()=>{
 const group=(operator,lat,lng)=>({operator,point:[lat,lng]});
 const stations=[{name:'新木場'},{name:'浜松町'},{name:'大門'},{name:'大門'},{name:'浅草'},{name:'浅草'}];
 const groups=[
  [group('東日本旅客鉄道',35.646,139.827),group('東京地下鉄',35.6458,139.827),group('東京臨海高速鉄道',35.6456,139.827)],
  [group('東日本旅客鉄道',35.6554,139.7571)],
  [group('東京都',35.6566,139.7547)],
  [group('愛知環状鉄道',34.98,137.15)],
  [group('首都圏新都市鉄道',35.714,139.792)],
  [group('東京都',35.711,139.798),group('東京地下鉄',35.7112,139.798)]
 ];
 const links=indexJapanTransfers({stations},groups);
 assert.equal(links.filter(link=>groups[0].includes(link.from)).length,2);
 assert.ok(links.some(link=>link.from===groups[1][0]&&link.to===groups[2][0]&&link.outdoor));
 assert.ok(!links.some(link=>[link.from,link.to].some(g=>g===groups[3][0]||g===groups[4][0])));
});

test('Akihabara keeps the TX platform separate while retaining its transfer',()=>{
 const jr={operator:'東日本旅客鉄道',point:[35.69832,139.77321]};
 const tx={operator:'首都圏新都市鉄道',point:[35.69904,139.77438]};
 const metro={operator:'東京地下鉄',point:[35.69796,139.77553]};
 const links=indexJapanTransfers({stations:[{name:'秋葉原'}]},[[jr,tx,metro]]);
 assert.ok(links.some(({from,to})=>from===tx||to===tx));
 assert.ok(links.every(({from,to,outdoor})=>outdoor===(from===tx||to===tx)));
});

test('Shinjuku marks the Toei and Keio New Line platform as a shared stop',()=>{
 const toei={point:[35.68843,139.69862],lines:new Set([380])};
 const keio={point:[35.68843,139.69862],lines:new Set([608])};
 const oedo={point:[35.68762,139.69935],lines:new Set([381])};
 const stations=[{name:'新宿'},{name:'新線新宿'}];
 const links=indexJapanTransfers({stations},[[toei,oedo],[keio]]);
 assert.deepEqual(links.find(link=>link.sharedStation),{from:toei,to:keio,outdoor:false,sharedStation:true});
 assert.ok(links.some(link=>link.to===oedo&&!link.sharedStation));
});

test('N02 station groups generate transfer links throughout Japan without linking nearby namesakes',()=>{
 const coordinates=[[43.06,141.35],[35.17,136.88],[34.70,135.49],[33.59,130.42]];
 const grouped=coordinates.map(([lat,lng])=>[
  {point:[lat,lng],operator:'JR'},
  {point:[lat+.0008,lng],operator:'地鉄'}
 ]);
 const namesake={point:[43.0604,141.35],operator:'地鉄'};
 const groups=[...grouped,[namesake]];
 const stations=groups.map(()=>({name:'中央'}));
 const links=indexJapanTransfers({stations},groups);
 assert.deepEqual(links,grouped.map(([from,to])=>({from,to,outdoor:false})));
});
