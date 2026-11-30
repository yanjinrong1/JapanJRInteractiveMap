import test from 'node:test';
import assert from 'node:assert/strict';
import {adjustStationShape, applyDiagramEdits, mergeDiagramEdits, validateDiagramEdits} from './japan-diagram-edits.js';

test('a saved control point produces a smooth local deviation on a sparse track', () => {
 const path = [[35,139], [35,139.02]];
 const otherBranch = [[35.004,139], [35.004,139.02]];
 const byLine = new Map([[42,[path, otherBranch]]]);
 const edits = validateDiagramEdits({version: 1, edits: [{line: 42, anchor: [35,139.01], delta: [.001,0]}]});
 const originals = applyDiagramEdits(byLine, edits.edits, 16).originalPaths.get(path);
 assert.ok(originals.length > 10);
 const center = path.findIndex(([lat,lng]) => Math.abs(lng - 139.01) < 1e-8);
 assert.ok(Math.abs(path[center][0] - 35.001) < 1e-8);
 assert.deepEqual(path[0], [35,139]);
 assert.deepEqual(path.at(-1), [35,139.02]);
 assert.deepEqual(otherBranch, [[35.004,139], [35.004,139.02]]);
});

test('an exported diff updates changed points and preserves unrelated saved edits', () => {
 const a = {line: 5, anchor: [35,139], delta: [.001,0]};
 const b = {line: 6, anchor: [35,139], delta: [0,.001]};
 const base = {version: 1, edits: [a,b]};
 const update = {...a, delta: [0,.002]};
 assert.deepEqual(mergeDiagramEdits(base, {version:1, edits:[update]}).edits, [update,b]);
 assert.deepEqual(mergeDiagramEdits(base, {version:1, edits:[{...a,delta:[0,0]}]}).edits, [b]);
 assert.throws(() => validateDiagramEdits({version:1, edits:[{...a,delta:[1,0]}]}));
});

test('station position and end edits merge with line edits and transform the displayed bar', () => {
 const base = {version:1, edits:[{line:5, anchor:[35,139], delta:[.001,0]}]};
 const station = {station:37, group:0, control:'position', delta:[.001,.002]};
 const end = {station:37, group:0, control:'b', delta:[0,.001]};
 const result = mergeDiagramEdits(base, {version:1, edits:[station,end]});
 assert.deepEqual(result.edits,[...base.edits,station,end]);
 const project = ([lat,lng])=>({x:lng,y:lat});
 const unproject = ({x,y})=>({lat:y,lng:x});
 const shape = {a:{x:139,y:35},b:{x:139.02,y:35},distance:.02};
 const moved = adjustStationShape(shape,{position:station.delta,b:end.delta},project,unproject);
 assert.ok(Math.abs(moved.a.x-139.002)<1e-9);
 assert.ok(Math.abs(moved.b.x-139.023)<1e-9);
 assert.ok(Math.abs(moved.a.y-35.001)<1e-9);
 assert.ok(Math.abs(moved.distance-.021)<1e-9);
 assert.deepEqual(mergeDiagramEdits(result, {version:1, edits:[{...end,delta:[0,0]}]}).edits,[...base.edits,station]);
});

test('the curve passes through the dragged point without carrying over the source corner', () => {
 const path = [[35,139],[35,139.01],[35.01,139.01]];
 const edit = {line:42,anchor:[35,139.01],delta:[.0003,.0002]};
 const {controlLocations} = applyDiagramEdits(new Map([[42,[path]]]),[edit],18);
 const [{coordinate}] = controlLocations.get(path);
 const index = path.indexOf(coordinate);
 assert.ok(index > 0 && index < path.length-1);
 assert.deepEqual(coordinate,[35.0003,139.0102]);
 const direction = (a,b)=>Math.atan2(b[0]-a[0],(b[1]-a[1]) * Math.cos(35*Math.PI/180));
 const entry = direction(path[index-1],coordinate), exit = direction(coordinate,path[index+1]);
 assert.ok(Math.abs(entry-exit) < .3, 'both sides should approach the same tangent');
 assert.deepEqual(path[0],[35,139]);
 assert.deepEqual(path.at(-1),[35.01,139.01]);
});
