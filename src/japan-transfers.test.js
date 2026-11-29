import assert from 'node:assert/strict';
import test from 'node:test';
import {indexJapanTransfers, drawJapanTransfers} from './japan-transfers.js';

test('Iidabashi links its separate platforms without joining an unrelated nearby station', () => {
 const stations = [{name:'飯田橋'}, {name:'神楽坂'}];
 const group = (operator, lng) => ({point:[35.70, lng], operator});
 const groups = [[group('東京地下鉄',139.741), group('東京都',139.742), group('東日本旅客鉄道',139.743)],
  [group('東京地下鉄',139.7415)]];
 const links = indexJapanTransfers({stations}, groups);
 assert.deepEqual(links, [{from:groups[0][0],to:groups[0][1]}, {from:groups[0][1],to:groups[0][2]}]);
});

test('a transfer terminates on the displayed platform bar and stays hidden at hub-only zooms', () => {
 const paths = [];
 const L = {latLngBounds:() => ({}), polyline:(line, style) => ({addTo:() => paths.push({line, style})})};
 const from = {point:[2,3],lines:new Set([1])}, to = {point:[20,35],lines:new Set()};
 const options = {links:[{from,to}], bounds:{intersects:() => true}, weight:5,
  project:([x,y]) => ({x,y}), unproject:({x,y}) => [x,y],
  diagramStations:(_,lines) => lines.size ? {a:{x:2,y:3}, b:{x:8,y:3}} : undefined};
 drawJapanTransfers(L, {}, {...options, zoom:12});
 assert.equal(paths.length, 0);
 drawJapanTransfers(L, {}, {...options, zoom:13});
 assert.equal(paths.length, 2);
 assert.deepEqual(paths[0].line, [[[5,3],[20,18],[20,35]]]);
 assert.ok(paths[0].style.weight > paths[1].style.weight);
});
