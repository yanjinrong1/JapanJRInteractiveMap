import {offsetRoute} from './route-display.js';

const endpointKey = point => point.join(',');
const endpoint = (points, end) => end ? points.at(-1) : points[0];
const metersBetween = (a, b) => Math.hypot(
  (a[0] - b[0]) * 111320,
  (a[1] - b[1]) * 111320 * Math.cos((a[0] + b[0]) * Math.PI / 360)
);

export function prepareJapanDisplay(network, geometry) {
  const owners = geometry.map(() => new Set());
  const stops = network.stations.map(() => new Map());
  const platforms = network.stations.map(() => new Map());

  // N02 can list the very same centerline under two legal railway names.
  // Only exact matches used by service overlays share display geometry.
  const aliases = new Map();
  const centerlines = new Map();
  for (const edge of network.edges) {
    if (!network.lines[edge.line].service) continue;
    for (const [id] of edge.path) {
      if (aliases.has(id)) continue;
      const points = geometry[id].points;
      const forward = points.map(endpointKey).join(';');
      const backward = points.toReversed().map(endpointKey).join(';');
      const match = centerlines.get(forward);
      aliases.set(id, match || {id, reversed: false});
      if (!match) {
        centerlines.set(forward, {id, reversed: false});
        if (backward !== forward) centerlines.set(backward, {id, reversed: true});
      }
    }
  }

  for (const edge of network.edges) {
    if (!edge.path.length) continue;
    const service = network.lines[edge.line].service;
    if (service) for (const [id] of edge.path) owners[aliases.get(id).id].add(edge.line);

    for (const [station, [id, forward], isStart] of [
      [edge.a, edge.path[0], true],
      [edge.b, edge.path.at(-1), false]
    ]) {
      const alias = service ? aliases.get(id) : {id, reversed: false};
      const end = (forward !== alias.reversed) === isStart ? 0 : 1;
      const key = alias.id * 2 + end;
      const entries = service ? stops[station] : platforms[station];
      if (!entries.has(key)) entries.set(key, new Set());
      entries.get(key).add(edge.line);
    }
  }

  const segments = geometry.map((segment, id) => {
    const lines = owners[id].size ? [...owners[id]].sort((a, b) => a - b) : [segment.line];
    return {points: segment.points, service: owners[id].size > 0, lanes: lines.map((line, i) => ({
      line,
      offset: i - (lines.length - 1) / 2
    }))};
  });
  // Join endpoints only where at least one service continues through both.
  const parents = new Map();
  const root = key => {
    if (!parents.has(key)) parents.set(key, key);
    let parent = key;
    while (parents.get(parent) !== parent) parent = parents.get(parent);
    return parent;
  };
  const join = (a, b) => {
    const left = root(a), right = root(b);
    if (left !== right) parents.set(right, left);
  };
  const pointAt = key => endpoint(segments[Math.floor(key / 2)].points, key % 2);

  const atCoordinate = new Map();
  segments.forEach(({service, lanes}, id) => {
    if (!service) return;
    for (const end of [0, 1]) for (const {line} of lanes) {
      const key = id * 2 + end;
      root(key);
      const coordinate = line + ':' + endpointKey(pointAt(key));
      if (atCoordinate.has(coordinate)) join(atCoordinate.get(coordinate), key);
      else atCoordinate.set(coordinate, key);
    }
  });

  for (const entries of stops) {
    const byLine = new Map();
    for (const [key, lines] of entries) for (const line of lines) {
      if (!byLine.has(line)) byLine.set(line, []);
      byLine.get(line).push(key);
    }
    for (const keys of byLine.values()) {
      if (keys.length === 2 && metersBetween(pointAt(keys[0]), pointAt(keys[1])) <= 250) {
        join(...keys);
      }
    }
  }

  const joins = new Map();
  for (const key of parents.keys()) {
    const id = root(key);
    if (!joins.has(id)) joins.set(id, []);
    joins.get(id).push(key);
  }
  return {segments, stops, platforms, aliases, joins: [...joins.values()], joinId: new Map([...parents.keys()].map(key => [key, root(key)]))};
}

function unitTangent(points, end) {
  const origin = endpoint(points, end);
  const interior = (end ? points.findLast(p => p !== origin && Math.hypot(p.x - origin.x, p.y - origin.y) > 1e-6)
    : points.find(p => Math.hypot(p.x - origin.x, p.y - origin.y) > 1e-6)) || origin;
  const x = interior.x - origin.x, y = interior.y - origin.y;
  const length = Math.hypot(x, y) || 1;
  const forward = Math.abs(y) > Math.abs(x) ? y >= 0 : x >= 0;
  return {x: x / length * (forward ? 1 : -1), y: y / length * (forward ? 1 : -1)};
}

export function layoutJapanLines({segments, joins, aliases}, spacing, project, unproject) {
  const screen = new Map();
  const projected = id => {
    if (!screen.has(id)) screen.set(id, segments[id].points.map(project));
    return screen.get(id);
  };
  const joints = [];
  const jointAt = new Map();
  for (const keys of joins) {
    const ends = keys.map(key => {
      const id = Math.floor(key / 2), end = key % 2, points = projected(id);
      return {key, id, point: endpoint(points, end), tangent: unitTangent(points, end)};
    });
    const center = {
      x: ends.reduce((sum, e) => sum + e.point.x, 0) / ends.length,
      y: ends.reduce((sum, e) => sum + e.point.y, 0) / ends.length
    };
    const direction = ends[0].tangent;
    let dx = 0, dy = 0;
    for (const {tangent} of ends) {
      const sign = tangent.x * direction.x + tangent.y * direction.y < 0 ? -1 : 1;
      dx += tangent.x * sign;
      dy += tangent.y * sign;
    }
    const length = Math.hypot(dx, dy) || 1;
    const joint = {ends, center, x: dx / length, y: dy / length, links: [], sign: 0};
    joints.push(joint);
    for (const {key} of ends) jointAt.set(key, joint);
  }

  // Carry the same lane ordering around curves and through station throats.
  // A segment's forward direction can face opposite compass directions at its ends.
  const agrees = (joint, from, to) => joint.x * (to.x - from.x) + joint.y * (to.y - from.y) >= 0 ? 1 : -1;
  segments.forEach(({lanes}, id) => {
    if (lanes.length < 2) return;
    const points = projected(id), a = jointAt.get(id * 2), b = jointAt.get(id * 2 + 1);
    const relation = agrees(a, points[0], points[1]) * agrees(b, points.at(-2), points.at(-1));
    a.links.push([b, relation]);
    b.links.push([a, relation]);
  });
  for (const first of joints) {
    if (first.sign) continue;
    first.sign = 1;
    const queue = [first];
    for (let i = 0; i < queue.length; i++) {
      const joint = queue[i];
      for (const [next, relation] of joint.links) {
        if (next.sign) continue;
        next.sign = joint.sign * relation;
        queue.push(next);
      }
    }
  }

  for (const joint of joints) {
    const {ends, center, x, y, sign} = joint;
    if (ends.length < 2) continue;
    const lines = [...new Set(ends.flatMap(({id}) => segments[id].lanes.map(lane => lane.line)))].sort((a, b) => a - b);
    joint.positions = new Map(lines.map((line, i) => {
      const offset = (i - (lines.length - 1) / 2) * spacing * sign;
      return [line, {x: center.x - y * offset, y: center.y + x * offset}];
    }));
  }

  const paths = segments.map(({points, lanes, service}, id) => {
    if (aliases.has(id) && aliases.get(id).id !== id) return new Map();
    if (!service) return new Map([[lanes[0].line, points]]);
    const source = projected(id);
    const projectedFirst = source[0], projectedLast = source.at(-1);
    const reverse = projectedFirst.x > projectedLast.x || (projectedFirst.x === projectedLast.x && projectedFirst.y > projectedLast.y);
    const startJoint = jointAt.get(id * 2), endJoint = jointAt.get(id * 2 + 1);
    const canonicalSign = (reverse ? -1 : 1) * startJoint.sign * agrees(startJoint, source[0], source[1]);
    return new Map(lanes.map(({line, offset}) => {
      let path = source;
      if (offset && spacing) {
        path = offsetRoute(source, offset * spacing * canonicalSign, point => point, point => point);
        if (reverse) path.reverse();
      }
      const start = startJoint.positions?.get(line), end = endJoint.positions?.get(line);
      // An approaching branch can run alongside the trunk before actually
      // curving away. Hold the outside lane through that shallow transition.
      const hold = joint => lanes.length === 1 && joint.positions?.size > 1;
      return [line, easeJapanEndpoints(path, start, end, hold(startJoint), hold(endJoint)).map(unproject)];
    }));
  });
  return paths;
}

function easeJapanEndpoints(path, start, end, holdStart, holdEnd) {
  const a = path[0], b = path.at(-1);
  const from = start ? {x: start.x - a.x, y: start.y - a.y} : {x: 0, y: 0};
  const to = end ? {x: end.x - b.x, y: end.y - b.y} : {x: 0, y: 0};
  const displacement = Math.max(Math.hypot(from.x, from.y), Math.hypot(to.x, to.y));
  if (displacement < 1e-6) return path;

  let length = 0;
  const distances = path.map((point, i) => {
    if (i) length += Math.hypot(point.x - path[i - 1].x, point.y - path[i - 1].y);
    return length;
  });
  const reach = Math.min(length / 2, Math.max(12, displacement * 2.5));
  if (!reach) return [start || a, end || b];
  const startReach = holdStart ? (holdEnd ? length / 2 : length) : reach;
  const endReach = holdEnd ? (holdStart ? length / 2 : length) : reach;
  const startHold = holdStart ? startReach / 3 : 0;
  const endHold = holdEnd ? endReach / 3 : 0;
  const samples = [...new Set([...distances, startHold, (startHold + startReach) / 2, startReach,
    length - endReach, length - (endHold + endReach) / 2, length - endHold])].sort((x, y) => x - y);
  const taper = (distance, extent, hold) => {
    const t = Math.max(0, 1 - Math.max(0, distance - hold) / (extent - hold));
    return t * t * (3 - 2 * t);
  };
  let i = 1;
  return samples.map(distance => {
    while (distances[i] < distance) i++;
    const p = path[i - 1], q = path[i];
    const ratio = (distance - distances[i - 1]) / (distances[i] - distances[i - 1] || 1);
    const f = taper(distance, startReach, startHold), t = taper(length - distance, endReach, endHold);
    return {
      x: p.x + (q.x - p.x) * ratio + from.x * f + to.x * t,
      y: p.y + (q.y - p.y) * ratio + from.y * f + to.y * t
    };
  });
}

export function stationPlatformGroups(display, network, id) {
  const groups = [];
  const add = (point, lineId, serviceKey) => {
    const line = network.lines[lineId];
    const kind = line.category === '1' ? 'shinkansen' : 'other';
    const threshold = serviceKey === undefined ? 40 : 130;
    const nearby = groups.filter(group => group.operator === line.operator && group.kind === kind)
      .map(group => ({group, distance: metersBetween(group.point, point)}))
      .sort((a, b) => a.distance - b.distance)[0];
    let group = nearby?.distance <= threshold ? nearby.group : null;
    if (!group) {
      group = {point, operator: line.operator, kind, lines: new Set(), stops: new Map()};
      groups.push(group);
    }
    group.lines.add(lineId);
    if (serviceKey !== undefined) {
      if (!group.stops.has(serviceKey)) group.stops.set(serviceKey, new Set());
      group.stops.get(serviceKey).add(lineId);
    }
  };
  for (const [key, lines] of display.platforms[id]) {
    const point = endpoint(display.segments[Math.floor(key / 2)].points, key % 2);
    for (const line of lines) add(point, line);
  }
  for (const [key, lines] of display.stops[id]) {
    const point = endpoint(display.segments[Math.floor(key / 2)].points, key % 2);
    for (const line of lines) add(point, line, key);
  }
  // The same through platforms may have separate N02 points at either end.
  for (let i = 0; i < groups.length; i++) {
    const a = groups[i];
    for (let j = groups.length - 1; j > i; j--) {
      const b = groups[j];
      if (a.operator !== b.operator || a.kind !== b.kind) continue;
      const samePlatforms = [...a.stops].some(([aKey, aLines]) => [...b.stops].some(([bKey, bLines]) =>
        display.joinId.has(aKey) && display.joinId.get(aKey) === display.joinId.get(bKey) &&
        [...aLines].filter(line => bLines.has(line)).length >= 2
      ));
      if (!samePlatforms) continue;
      for (const line of b.lines) a.lines.add(line);
      for (const [key, lines] of b.stops) a.stops.set(key, lines);
      groups.splice(j, 1);
    }
  }
  if (!groups.length) {
    const {lat, lng} = network.stations[id];
    groups.push({point: [lat, lng], operator: '', lines: new Set(), stops: new Map()});
  }
  return groups.sort((a, b) => b.lines.size - a.lines.size);
}

export function decodeStationPlatforms({version, stations}, network) {
  if (version !== 1 || stations?.length !== network.stations.length) {
    throw Error('Station platform index does not match the railway network');
  }
  return stations.map(groups => groups.map(([point, lines, stops = []]) => {
    const line = network.lines[lines[0]];
    return {
      point,
      operator: line?.operator ?? '',
      kind: line && (line.category === '1' ? 'shinkansen' : 'other'),
      lines: new Set(lines),
      stops: new Map(stops.map(([key, stopLines]) => [key, new Set(stopLines)]))
    };
  }));
}

export function sharedStationSpan(display, paths, station, project, minSpan, stops = display.stops[station]) {
  let best = null;
  for (const [key, served] of stops) {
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

export function denseJapanStations(stations, radius = 64, denseCount = 18) {
  const buckets = new Map();
  const cell = ({x, y}) => [Math.floor(x / radius), Math.floor(y / radius)];
  for (const station of stations) {
    const key = cell(station).join(':');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(station);
  }
  const dense = new Set();
  for (const station of stations) {
    const [col, row] = cell(station);
    let count = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const neighbor of buckets.get(`${col + dx}:${row + dy}`) ?? []) {
          if ((station.x - neighbor.x) ** 2 + (station.y - neighbor.y) ** 2 <= radius ** 2) count++;
        }
      }
    }
    if (count >= denseCount) dense.add(station.id);
  }
  return dense;
}

export function overviewJapanStations(stations, level) {
  const dense = denseJapanStations(stations);
  const ranked = stations.toSorted((a, b) =>
    Number(b.pinned) - Number(a.pinned) || Number(b.hub) - Number(a.hub) ||
    b.priority - a.priority || a.id - b.id
  );
  // Keep the wider interchange spacing only where there are many nearby stations.
  const interchanges = new Set(priorityJapanStations(
    ranked.filter(station => station.hub && dense.has(station.id)), level === 11 ? 76 : 55
  ));
  return new Set(priorityJapanStations(
    ranked.filter(station => station.pinned || !dense.has(station.id) || interchanges.has(station.id)), 12
  ));
}
