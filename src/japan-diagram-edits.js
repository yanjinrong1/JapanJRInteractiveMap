// Geographic offsets stay independent of viewport clipping and vertex indices.
export const editRadius = 350;
const metresPerDegree = 111320;
const longitudeScale = latitude => metresPerDegree * Math.cos(latitude * Math.PI / 180);

export function validateDiagramEdits(value) {
 const pair = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
 if (value?.version !== 1 || !Array.isArray(value.edits) || value.edits.length > 500) {
  throw new Error('Invalid diagram edits document');
 }
 return {version: 1, edits: value.edits.map(({line, anchor, delta}) => {
  if (!Number.isInteger(line) || line < 0 || line > 10000 ||
      !pair(anchor) || Math.abs(anchor[0]) > 85 || Math.abs(anchor[1]) > 180 ||
      !pair(delta) || Math.hypot(delta[0] * metresPerDegree, delta[1] * longitudeScale(anchor[0])) > editRadius) {
   throw new Error('Invalid diagram control point');
  }
  return {line, anchor: [...anchor], delta: [...delta]};
 })};
}

export const editKey = ({line, anchor}) => [line, ...anchor.map(value => value.toFixed(7))].join(':');

export function mergeDiagramEdits(base, patch) {
 const edits = new Map(base.edits.map(edit => [editKey(edit), edit]));
 for (const edit of patch.edits) {
  if (edit.delta.every(value => value === 0)) edits.delete(editKey(edit));
  else edits.set(editKey(edit), edit);
 }
 return validateDiagramEdits({version: 1, edits: [...edits.values()]});
}

export function applyDiagramEdits(byLine, edits, zoom) {
 const originalPaths = new WeakMap();
 const jobs = new Map();
 for (const edit of edits) {
  const [lat, lng] = edit.anchor;
  let best;
  for (const path of byLine.get(edit.line) || []) {
   const east = longitudeScale(path[Math.floor(path.length / 2)][0]);
   let travelled = 0;
   for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const x = (a[1] - lng) * east, y = (a[0] - lat) * metresPerDegree;
    const dx = (b[1] - a[1]) * east, dy = (b[0] - a[0]) * metresPerDegree;
    const length = Math.hypot(dx, dy);
    if (!length) continue;
    const fraction = Math.max(0, Math.min(1, -(x * dx + y * dy) / (length * length)));
    const distance = Math.hypot(x + dx * fraction, y + dy * fraction);
    if (!best || distance < best.distance) best = {path, distance, station: travelled + length * fraction};
    travelled += length;
   }
  }
  // Parallel service lanes move farther from the physical center at low zoom.
  if (!best || best.distance > Math.max(130, 900 * 2 ** ((11 - zoom) / 2))) continue;
  if (!jobs.has(best.path)) jobs.set(best.path, []);
  jobs.get(best.path).push({...edit, station: best.station});
 }
 for (const [path, controls] of jobs) {
  const east = longitudeScale(path[Math.floor(path.length / 2)][0]);
  const distance = (a, b) => Math.hypot((a[0] - b[0]) * metresPerDegree, (a[1] - b[1]) * east);
  const chain = [0];
  for (let i = 1; i < path.length; i++) chain.push(chain.at(-1) + distance(path[i], path[i-1]));
  const total = chain.at(-1);
  const samples = new Set(chain);
  for (const control of controls) {
   // Add enough samples for the curve even on sparsely sampled source segments.
   for (let i = -12; i <= 12; i++) {
    const position = control.station + editRadius * i / 12;
    if (position > 0 && position < total) samples.add(position);
   }
  }
  let next = 1;
  const originals = [], result = [];
  for (const position of [...samples].sort((a,b) => a-b)) {
   while (next < chain.length - 1 && chain[next] < position) next++;
   const a = path[next-1], b = path[next];
   const t = (position - chain[next-1]) / (chain[next] - chain[next-1] || 1);
   const point = [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t];
   originals.push(point);
   let lat = point[0], lng = point[1];
   for (const control of controls) {
    const u = Math.max(0, 1 - Math.abs(position-control.station)/editRadius);
    const ends = Math.min(1, position/35, (total-position)/35);
    const influence = u*u*(3-2*u) * ends*ends*(3-2*ends);
    lat += control.delta[0] * influence;
    lng += control.delta[1] * influence;
   }
   result.push([lat, lng]);
  }
  path.splice(0, path.length, ...result);
  originalPaths.set(path, originals);
 }
 return originalPaths;
}
