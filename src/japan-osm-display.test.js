import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {decodeOsmTracks, osmStationPoint, osmTileKeys} from './japan-osm-display.js';

const root = new URL('../public-japan/japan/osm-2026-10-24/', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file + '.json', root)));
const box = (west, south, east, north) => ({
 getWest: () => west, getSouth: () => south, getEast: () => east, getNorth: () => north
});

test('the published OSM snapshot has detailed railway geometry in Kanda and Shinjuku', () => {
 const snapshot = read('overview');
 assert.match(snapshot.snapshot, /^2026-10-24/);
 for (const bounds of [box(139.76, 35.68, 139.78, 35.70), box(139.69, 35.68, 139.71, 35.70)]) {
  const keys = osmTileKeys(bounds, snapshot.tileScale, new Set(snapshot.tiles));
  assert.ok(keys.length > 0);
  const display = decodeOsmTracks(keys.map(read), snapshot.precision, bounds);
  assert.ok(display.get('#f15a22').length > 0);
  assert.ok(display.get('#80c241').length > 0);
 }
 const metro = osmStationPoint({operator:'東京地下鉄',point:[35.69371,139.77089]}, snapshot.stations['神田']);
 const jr = osmStationPoint({operator:'東日本旅客鉄道',point:[35.69177,139.77087]}, snapshot.stations['神田']);
 assert.deepEqual(metro,[35.693715,139.77089]);
 assert.deepEqual(jr,[35.691769,139.771013]);
});

test('overlapping OSM tiles draw a shared path once and keep nearby operator stops separate', () => {
 const line = [3569200,13977100,3569250,13977150];
 const bounds = box(139.76,35.69,139.78,35.70);
 const tile = {'#f15a22':[line,[3600000,14000000,3600010,14000010]]};
 const decoded = decodeOsmTracks([tile,tile],100000,bounds);
 assert.deepEqual(decoded.get('#f15a22'), [[[35.692,139.771],[35.6925,139.7715]]]);
 const group = {point:[35.692,139.771],operator:'JR'};
 assert.deepEqual(osmStationPoint(group, [[35.6921,139.771,'Metro']]), group.point);
});
