// Higher values are painted later and get first choice of label position.
export function routePriority(line) {
 if (line.category === '1') return 5;
 if (line.service && line.category === '2') return 4;
 if (line.category === '2' || /旅客鉄道$/.test(line.operator)) return 3;
 if (/地下鉄|高速電気軌道/.test(line.operator) || /号線/.test(line.name)) return 0;
 return 1;
}

export function stationRank(station, lines) {
 const served = station.lines.map(id => lines[id]);
 const operators = new Set(served.map(line => line.operator)).size;
 const physical = served.filter(line => !line.service);
 const shinkansen = physical.some(line => line.category === '1');
 const interchange = physical.length >= 3 || (shinkansen && physical.length >= 2);
 return {interchange, score: (shinkansen ? 10 : 0) + physical.length * 3 + operators * 2 + served.length / 10};
}

export function mapStroke(base, zoom) {
 const scale = .5 * 2 ** (Math.min(0,zoom-11)*.5) * 1.43 ** Math.max(0,zoom-11);
 return {weight: base * scale, gap: (base + 1) * scale};
}

export function stationSymbolSize(lineWidth, bold, selected) {
 const scale = bold ? 1 : .5;
 const diameter = Math.max(5.1 * scale, lineWidth + .35 * scale,
  selected ? Math.max(9.8,lineWidth * 1.1) : 0);
 return {
  diameter,
  border: selected ? 1.8 : 1.1 * scale,
  blockMinimum: diameter * 1.15
 };
}
