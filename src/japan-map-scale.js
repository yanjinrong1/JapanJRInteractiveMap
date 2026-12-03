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
 const scale = 2 ** (Math.min(0,zoom-13)*.5 + Math.max(0, zoom - 14) * .65);
 return {weight: base * scale, gap: (base + 1.0) * scale};
}

export function stationSymbolSize(lineWidth, bold) {
 return {
  diameter: Math.max(5.1,lineWidth+.35),
  border: bold ? 1.1 : .55
 };
}
