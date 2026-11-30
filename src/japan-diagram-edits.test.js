import test from 'node:test';
import assert from 'node:assert/strict';
import {applyDiagramEdits, mergeDiagramEdits, validateDiagramEdits} from './japan-diagram-edits.js';

test('a saved control point produces a smooth local deviation on a sparse track', () => {
 const path = [[35,139], [35,139.02]];
 const otherBranch = [[35.004,139], [35.004,139.02]];
 const byLine = new Map([[42,[path, otherBranch]]]);
 const edits = validateDiagramEdits({version: 1, edits: [{line: 42, anchor: [35,139.01], delta: [.001,0]}]});
 const originals = applyDiagramEdits(byLine, edits.edits, 16).get(path);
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
