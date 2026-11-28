import assert from 'node:assert/strict';
import test from 'node:test';
import {prepareJapanDisplay, layoutJapanLines, sharedStationSpan, priorityJapanStations} from './japan-display.js';

const project = ([y, x]) => ({x, y});
const unproject = ({x, y}) => [y, x];

test('a service remains connected where a parallel corridor becomes a single lane', () => {
 const network = {
  lines: [{}, {service: true}, {service: true}],
  stations: [{}, {}, {}],
  edges: [
   {line: 1, a: 0, b: 2, path: [[0, true], [1, false]]},
   {line: 2, a: 0, b: 1, path: [[0, true]]}
  ]
 };
 const display = prepareJapanDisplay(network, [
  {line: 0, points: [[0, 0], [0, 20]]},
  {line: 0, points: [[0, 40], [0, 20]]}
 ]);
 const paths = layoutJapanLines(display, 6, project, unproject);
 assert.deepEqual(paths[0].get(1).at(-1), paths[1].get(1).at(-1));
 assert.equal(sharedStationSpan(display, paths, 0, project, 5).distance, 6);
 assert.equal(sharedStationSpan(display, paths, 1, project, 5), null);
});

test('station thinning keeps the first ranked stop and allows overlapping itinerary stops', () => {
 assert.deepEqual(priorityJapanStations([
  {id: 4, x: 4, y: 0, pinned: true},
  {id: 8, x: 5, y: 0, pinned: true},
  {id: 1, x: 18, y: 0},
  {id: 2, x: 20, y: 0},
  {id: 3, x: 29, y: 0}
 ], 7), [4, 8, 1, 3]);
});
