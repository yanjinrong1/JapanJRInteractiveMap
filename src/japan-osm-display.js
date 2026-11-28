const root = '/japan/osm-2026-10-24';

export async function fetchOsmDisplay(file = 'overview') {
 const response = await fetch(`${root}/${file}.json`);
 if (!response.ok) throw new Error(`OSM display asset unavailable: ${file}`);
 return response.json();
}

export function osmTileKeys(bounds, scale, available) {
 const keys = [];
 for (let x = Math.floor(bounds.getWest() * scale); x <= Math.floor(bounds.getEast() * scale); x++) {
  for (let y = Math.floor(bounds.getSouth() * scale); y <= Math.floor(bounds.getNorth() * scale); y++) {
   const key = `${x}-${y}`;
   if (available.has(key)) keys.push(key);
  }
 }
 return keys;
}

export function decodeOsmTracks(sources, precision, bounds) {
 const tracks = new Map();
 const seen = new Set();
 for (const source of sources) for (const [color, lines] of Object.entries(source)) {
  if (!tracks.has(color)) tracks.set(color, []);
  for (const line of lines) {
   const latLngs = [];
   let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
   for (let i = 0; i < line.length; i += 2) {
    const lat = line[i] / precision, lng = line[i + 1] / precision;
    latLngs.push([lat, lng]);
    west = Math.min(west, lng); east = Math.max(east, lng);
    south = Math.min(south, lat); north = Math.max(north, lat);
   }
   if (west > bounds.getEast() || east < bounds.getWest() || south > bounds.getNorth() || north < bounds.getSouth()) continue;
   if (sources.length > 1) {
    const key = color + line.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
   }
   tracks.get(color).push(latLngs);
  }
 }
 return tracks;
}

export function osmStationPoint(group, anchors = []) {
 const operator = group.operator;
 const compatible = name => name && operator && name.split(';').some(part => part.includes(operator) || operator.includes(part));
 const distance = ([lat, lng]) => Math.hypot(
  (lat - group.point[0]) * 111320,
  (lng - group.point[1]) * 111320 * Math.cos(lat * Math.PI / 180)
 );
 const nearby = anchors.map(anchor => ({anchor, meters: distance(anchor)})).filter(a => a.meters <= 120);
 const known = nearby.filter(({anchor}) => compatible(anchor[2])).sort((a, b) => a.meters - b.meters);
 if (known.length) return known[0].anchor.slice(0, 2);
 const unnamed = nearby.filter(item => !item.anchor[2] && item.meters <= 65);
 return unnamed.length === 1 ? unnamed[0].anchor.slice(0, 2) : group.point;
}
