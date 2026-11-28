import {offsetRoute} from './route-display.js';

const endpointKey = point => point.join(',');

export function prepareJapanDisplay(network, geometry) {
  const owners = geometry.map(() => new Set());
  const stops = network.stations.map(() => new Map());

  for (const edge of network.edges) {
    if (!network.lines[edge.line].service || !edge.path.length) continue;
    for (const [id] of edge.path) owners[id].add(edge.line);

    for (const [station, [id, forward], isStart] of [
      [edge.a, edge.path[0], true],
      [edge.b, edge.path.at(-1), false]
    ]) {
      const end = forward === isStart ? 0 : 1;
      const key = id * 2 + end;
      if (!stops[station].has(key)) stops[station].set(key, new Set());
      stops[station].get(key).add(edge.line);
    }
  }

  const segments = geometry.map((segment, id) => {
    const lines = owners[id].size ? [...owners[id]].sort((a, b) => a - b) : [segment.line];
    return {points: segment.points, lanes: lines.map((line, i) => ({
      line,
      offset: i - (lines.length - 1) / 2
    }))};
  });
  return {segments, stops};
}

export function layoutJapanLines({segments}, spacing, project, unproject) {
  const joins = new Map();
  const paths = segments.map(({points, lanes}) => {
    const first = points[0], last = points.at(-1);
    const reverse = first[1] > last[1] || (first[1] === last[1] && first[0] < last[0]);
    return new Map(lanes.map(({line, offset}) => {
      let path = points.slice();
      if (offset && spacing) {
        path = offsetRoute(points, offset * spacing, project, unproject);
        if (reverse) path.reverse();
      }
      for (const index of [0, path.length - 1]) {
        const source = index === 0 ? first : last;
        const key = line + ':' + endpointKey(source);
        if (!joins.has(key)) joins.set(key, []);
        joins.get(key).push({path, index, fixed: !offset || !spacing});
      }
      return [line, path];
    }));
  });

  for (const entries of joins.values()) {
    if (entries.length < 2 || entries.every(entry => entry.fixed)) continue;
    const fixed = entries.find(entry => entry.fixed);
    const point = fixed ? fixed.path[fixed.index] : [
      entries.reduce((sum, {path, index}) => sum + path[index][0], 0) / entries.length,
      entries.reduce((sum, {path, index}) => sum + path[index][1], 0) / entries.length
    ];
    for (const {path, index} of entries) path[index] = point;
  }
  return paths;
}

export function sharedStationSpan(display, paths, station, project, minSpan) {
  let best = null;
  for (const [key, served] of display.stops[station]) {
    const id = Math.floor(key / 2), end = key % 2;
    const {lanes} = display.segments[id];
    let first = null;
    for (const {line} of lanes) {
      if (!served.has(line)) {
        first = null;
        continue;
      }
      const path = paths[id].get(line);
      const point = project(end ? path.at(-1) : path[0]);
      first ??= point;
      const distance = Math.hypot(point.x - first.x, point.y - first.y);
      if (distance >= minSpan && (!best || distance > best.distance)) {
        best = {a: first, b: point, distance};
      }
    }
  }
  return best;
}

export function priorityJapanStations(ranked, spacing) {
  const occupied = new Map();
  const visible = [];
  for (const {id, x, y, pinned} of ranked) {
    const col = Math.floor(x / spacing), row = Math.floor(y / spacing);
    let blocked = false;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const neighbors = occupied.get(`${col + dx}:${row + dy}`) || [];
        blocked ||= neighbors.some(p => Math.hypot(p.x - x, p.y - y) < spacing);
      }
    }
    if (blocked && !pinned) continue;
    const key = `${col}:${row}`;
    if (!occupied.has(key)) occupied.set(key, []);
    occupied.get(key).push({x, y});
    visible.push(id);
  }
  return visible;
}
