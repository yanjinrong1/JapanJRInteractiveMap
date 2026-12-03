import survey from './japan-regional-survey-data.json' with {type:'json'};

const HOKURIKU = 588;

// Freight trains use the original main line to JR Tomida. The source
// snapshot omits the freight-only link, so this is a schematic connection.
const tomidaFreightLink = [
 survey.kintetsuLink[0].slice(0,2),
 [35.01544,136.64931], [35.01529,136.64962],
 [35.01507,136.64991], [35.01479,136.65016],
 [35.01444,136.65038], [35.01401,136.65057],
 [35.01345,136.65076], [35.0127,136.65099],
 [35.01172,136.65127], [35.0107,136.65156],
 [35.0096,136.65186], [35.00816,136.65228],
];

// Coordinates follow the October 2026 OSM rail snapshot (ODbL).
const extensionStops = new Map([
 ['002267', [36.40269, 136.45294]], // 小松
 ['002392', [36.32057, 136.350365]], // 加賀温泉
 ['002529', [36.21541, 136.235195]], // 芦原温泉
 ['002688', [36.0621, 136.22406]], // 福井
 ['hokuriku-echizen-takefu', [35.895514, 136.198905]],
 ['004003', survey.hokuriku.at(-1).slice(0,2)], // 敦賀
]);

function splice(points, {start, end, points: surveyed}) {
 const first = points[start], last = points[end - 1];
 const blend = surveyed.map((point, index) => {
  const t = Math.min(1, Math.min(index, surveyed.length - 1 - index) / 4);
  const taper = 1 - t * t * (3 - 2 * t);
  const before = index < surveyed.length / 2;
  const source = before ? first : last;
  const anchor = before ? surveyed[0] : surveyed.at(-1);
  return [point[0] + (source[0] - anchor[0]) * taper,
   point[1] + (source[1] - anchor[1]) * taper, source[2] * taper];
 });
 return [...points.slice(0, start), ...blend, ...points.slice(end)];
}

function biwajimaTaper(lng) {
 const t = Math.max(0, Math.min(1, (.009 - Math.abs(lng - 136.861)) / .007));
 return t * t * (3 - 2 * t);
}

export function regionalSurveyRoutes(routes) {
 const revisedRoutes = routes.map(route => {
  const [line, begin, end, points] = route;
  let revised;
  if (line === 346 && begin === 34897) revised = splice(points, survey.kansai);
  if (line === 354 && begin === 36336) revised = splice(points, survey.tokaidoShinkansen);
  if (line === 355 && begin === 36480) revised = splice(points, survey.tokaido).map(point => {
   const [lat, lng, slot] = point;
   const t = biwajimaTaper(lng);
   return t ? [lat, lng, slot + .28 * t] : point;
  });
  if (line === 345) revised = survey.johoku.map(([lat, lng]) => {
   const t = biwajimaTaper(lng);
   return [lat + .00025 * t, lng + .0002 * t, -.78 * t];
  });
  if (line === 176) revised = [...survey.sangi, ...points.slice(1)];
  if (line === 175) revised = survey.kintetsuLink.map(([lat, lng], index, path) => {
   const t = Math.max(0, 1 - (path.length - 1 - index) / 12);
   return [lat, lng, .5 * t * t * (3 - 2 * t)];
  });
  if (line === HOKURIKU && begin === 64095) {
   revised = [...survey.hokuriku.slice().reverse(), ...points.slice(1)];
  }
  return revised ? [line === 175 ? 176 : line, begin, end, revised] : route;
 });
 const branch = tomidaFreightLink.map(([lat, lng], index) => {
  const t = Math.min(1, Math.max(0, (index - 4) / 5));
  return [lat, lng, .5 * t * t * (3 - 2 * t)];
 });
 return [...revisedRoutes, [176, null, null, branch]];
}

export function addHokurikuExtensionStation(network) {
 const id = 'hokuriku-echizen-takefu';
 const [lat, lng] = extensionStops.get(id);
 network.stations.push({id, name:'越前たけふ', lat, lng, lines:[]});
}

export function hokurikuExtensionPlatforms(station, groups, line) {
 const target = extensionStops.get(station.id);
 if (!target) return groups;
 const closest = survey.hokuriku.reduce((best, point) =>
  distanceSquared(point, target) < distanceSquared(best, target) ? point : best);
 station.lines = [...new Set([...station.lines, HOKURIKU])];
 return [...groups, {point:closest.slice(0,2), operator:line.operator,
  kind:'shinkansen', lines:new Set([HOKURIKU]), stops:new Map()}];
}

function distanceSquared([lat, lng], [targetLat, targetLng]) {
 return (lat - targetLat) ** 2 + ((lng - targetLng) * .81) ** 2;
}

export function unifySangiPlatforms(station, groups) {
 if (station.id === '005982') {
  station.lines = station.lines.map(line => line === 175 ? 176 : line);
  for (const group of groups) if (group.lines.delete(175)) group.lines.add(176);
 }
 if (station.id === '005977') {
  station.lines = [...station.lines, 176];
  const platform = groups.find(group => group.lines.has(346));
  platform?.lines.add(176);
 }
}
