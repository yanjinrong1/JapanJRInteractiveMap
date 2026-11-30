// Geographic offsets stay independent of viewport clipping and vertex indices.
export const editRadius = 350;
const metresPerDegree = 111320;
const longitudeScale = latitude => metresPerDegree * Math.cos(latitude * Math.PI / 180);

export function validateDiagramEdits(value) {
 const pair = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
 if (value?.version !== 1 || !Array.isArray(value.edits) || value.edits.length > 500) {
  throw new Error('Invalid diagram edits document');
 }
 return {version: 1, edits: value.edits.map(edit => {
  const {line, anchor, delta, station, group, control} = edit;
  if (station !== undefined) {
   if (!Number.isInteger(station) || station < 0 || station > 100000 ||
       !Number.isInteger(group) || group < 0 || group > 100 ||
       !['position', 'a', 'b'].includes(control) || !pair(delta) || Math.hypot(...delta) > .004) {
    throw new Error('Invalid station control point');
   }
   return {station, group, control, delta: [...delta]};
  }
  if (!Number.isInteger(line) || line < 0 || line > 10000 ||
      !pair(anchor) || Math.abs(anchor[0]) > 85 || Math.abs(anchor[1]) > 180 ||
      !pair(delta) || Math.hypot(delta[0] * metresPerDegree, delta[1] * longitudeScale(anchor[0])) > editRadius) {
   throw new Error('Invalid diagram control point');
  }
  return {line, anchor: [...anchor], delta: [...delta]};
 })};
}

export const editKey = ({line, anchor, station, group, control}) => station === undefined
 ? [line, ...anchor.map(value => value.toFixed(7))].join(':')
 : [station, group, control].join('/');

export function adjustStationShape(shape, controls, project, unproject) {
 const shift = (point, ...keys) => {
  const {lat, lng} = unproject(point);
  const delta = keys.reduce(([y,x], key) => [y + (controls[key]?.[0] ?? 0), x + (controls[key]?.[1] ?? 0)], [0,0]);
  return {...point, ...project([lat + delta[0], lng + delta[1]])};
 };
 if (shape.a) {
  const a = shift(shape.a, 'position', 'a'), b = shift(shape.b, 'position', 'b');
  const distance = Math.hypot(a.x-b.x,a.y-b.y);
  return distance > .01 ? {...shape,a,b,distance} : {...shape,a:shift(shape.a,'position'),b:shift(shape.b,'position')};
 }
 return {...shape,point:shift(shape.point,'position')};
}

export function mergeDiagramEdits(base, patch) {
 const edits = new Map(base.edits.map(edit => [editKey(edit), edit]));
 for (const edit of patch.edits) {
  if (edit.delta.every(value => value === 0)) edits.delete(editKey(edit));
  else edits.set(editKey(edit), edit);
 }
 return validateDiagramEdits({version: 1, edits: [...edits.values()]});
}

// Interpolate the moved knots with one tangent per knot. A displacement
// taper alone leaves the underlying polyline's incoming and outgoing angles.
function smoothEditedSegments(points, originals, positions, controls, distance) {
 const affected = positions.slice(1).map((end, i) => {
  const center = (positions[i] + end) / 2;
  return controls.some(control => Math.abs(center - control.station) < control.radius);
 });
 const slope = (i, j) => points[i].map((value, axis) =>
  (points[j][axis] - value) / (positions[j] - positions[i])
 );
 const derivatives = points.map((_, i) => {
  if (i === 0) return slope(0,1);
  if (i === points.length-1 || !affected[i-1]) return slope(i-1,i);
  if (!affected[i]) return slope(i,i+1);
  const incoming = slope(i-1,i), outgoing = slope(i,i+1);
  const incomingRate = distance(points[i-1],points[i]) / (positions[i]-positions[i-1]);
  const outgoingRate = distance(points[i],points[i+1]) / (positions[i+1]-positions[i]);
  const tangent = incoming.map((component, axis) => (component + outgoing[axis]) / 2);
  const rate = distance([0,0],tangent);
  const scale = rate ? Math.min(1, Math.min(incomingRate,outgoingRate) * 1.5 / rate) : 1;
  return tangent.map(component => component * scale);
 });
 const curve = [points[0]], references = [originals[0]];
 for (let i=0; i<affected.length; i++) {
  if (affected[i]) {
   const span = positions[i+1] - positions[i];
   const a = points[i], b = points[i+1];
   const steps = span > 2 ? 18 : 2;
   for (let j=1; j<steps; j++) {
    const t = j / steps, t2 = t*t, t3 = t2*t;
    curve.push(a.map((value, axis) => (2*t3-3*t2+1)*value + (-2*t3+3*t2)*b[axis] +
      span*((t3-2*t2+t)*derivatives[i][axis] + (t3-t2)*derivatives[i+1][axis])));
    references.push(originals[i].map((value, axis) => value + (originals[i+1][axis]-value)*t));
   }
  }
  curve.push(points[i+1]);
  references.push(originals[i+1]);
 }
 return {curve, references};
}

export function applyDiagramEdits(byLine, edits, zoom) {
 const originalPaths = new WeakMap();
 const controlLocations = new WeakMap();
 const jobs = new Map();
 for (const edit of edits) {
  if (edit.station !== undefined) continue;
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
  const displacement = Math.hypot(edit.delta[0] * metresPerDegree, edit.delta[1] * longitudeScale(lat));
  jobs.get(best.path).push({...edit, station: best.station, radius: Math.max(editRadius, displacement * 4)});
 }
 for (const [path, controls] of jobs) {
  const east = longitudeScale(path[Math.floor(path.length / 2)][0]);
  const distance = (a, b) => Math.hypot((a[0] - b[0]) * metresPerDegree, (a[1] - b[1]) * east);
  const chain = [0];
  for (let i = 1; i < path.length; i++) chain.push(chain.at(-1) + distance(path[i], path[i-1]));
  const total = chain.at(-1);
  if (total < .0001) continue;
  const samples = new Set(chain);
  for (const control of controls) {
   samples.add(control.station);
   // Add enough samples for the curve even on sparsely sampled source segments.
   for (let i = -12; i <= 12; i++) {
    const position = control.station + control.radius * i / 12;
    if (position > 0 && position < total) samples.add(position);
   }
  }
  let next = 1;
  const originals = [], result = [];
  const positions = [...samples].sort((a,b) => a-b).filter((position, i, sorted) => !i || position-sorted[i-1] > .0001);
  for (const position of positions) {
   while (next < chain.length - 1 && chain[next] < position) next++;
   const a = path[next-1], b = path[next];
   const t = (position - chain[next-1]) / (chain[next] - chain[next-1] || 1);
   const point = [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t];
   originals.push(point);
   let lat = point[0], lng = point[1];
   for (const control of controls) {
    const u = Math.max(0, 1 - Math.abs(position-control.station)/control.radius);
    const ends = Math.min(1, position/35, (total-position)/35);
    const influence = u*u*u*(10-15*u+6*u*u) * ends*ends*ends*(10-15*ends+6*ends*ends);
    lat += control.delta[0] * influence;
    lng += control.delta[1] * influence;
   }
   result.push([lat, lng]);
  }
  controlLocations.set(path, controls.map(control => {
   const index = positions.findIndex(position => Math.abs(position - control.station) <= .0001);
   const {line, anchor, delta} = control;
   return {reference:{line,anchor,delta}, coordinate:result[index]};
  }).filter(({coordinate}) => coordinate));
  const {curve, references} = smoothEditedSegments(result, originals, positions, controls, distance);
  path.splice(0, path.length, ...curve);
  originalPaths.set(path, references);
 }
 return {originalPaths, controlLocations};
}
