// Geographic guides for the reviewed station approaches. The two coordinates
// remain shared only through each platform or genuinely parallel corridor.
const smooth = value => {
 const t = Math.max(0, Math.min(1, value));
 return t * t * (3 - 2 * t);
};

function interpolate(points, value, axis) {
 const i = points.findIndex(point => point[axis] >= value);
 if (i < 1) return points[i === 0 ? 0 : points.length - 1].slice();
 const a = points[i - 1], b = points[i];
 const t = (value - a[axis]) / (b[axis] - a[axis]);
 return a.map((coordinate, j) => coordinate + t * (b[j] - coordinate));
}

export function blendGuide(points, guide, axis, range, lane, terminal) {
 const [from, fullFrom, fullTo, to] = range;
 const direction = Math.sign(points.at(-1)[axis] - points[0][axis]);
 const other = 1 - axis;
 const inside = point => point[axis] >= from && point[axis] <= to &&
  Math.abs(point[other] - interpolate(guide, point[axis], axis)[other]) < .012;
 let first = points.findIndex(inside);
 if (first < 0) return points;
 let last = first;
 while (points[last + 1] && inside(points[last + 1])) last++;
 // For routes that wind farther down the line, the route endpoints alone
 // do not determine the direction of this local approach.
 const localDirection = Math.sign(points[last][axis] - points[first][axis]) || direction;
 const ascending = localDirection > 0;
 if (terminal === (ascending ? 'low' : 'high')) first = 0;
 else if (first > 0) first--;
 if (terminal === (ascending ? 'high' : 'low')) last = points.length - 1;
 else if (last < points.length - 1) last++;
 const original = points.slice(first, last + 1).sort((a, b) => a[axis] - b[axis]);
 const low = terminal === 'low' ? fullFrom : original[0][axis];
 const high = terminal === 'high' ? fullTo : original.at(-1)[axis];
 const count = Math.ceil((high - low) / .00009);
 const samples = Array.from({length: count + 1}, (_, i) => {
  const value = low + (high - low) * i / count;
  const source = interpolate(original, value, axis);
  const target = interpolate(guide, value, axis);
  const amount = smooth((value - from) / (fullFrom - from)) *
   smooth((to - value) / (to - fullTo));
  source[axis] = value;
  source[other] += (target[other] - source[other]) * amount;
  const slot = typeof lane === 'function' ? lane(value) : lane;
  source[2] += (slot * localDirection - source[2]) * amount;
  return source;
 });
 return [...points.slice(0, first), ...(ascending ? samples : samples.reverse()), ...points.slice(last + 1)];
}

const hankyu = [
 [34.70554,135.49807], [34.70725,135.49777], [34.70825,135.49718],
 [34.70885,135.49585], [34.70935,135.49382], [34.70990,135.49253],
 [34.71061,135.49053], [34.71174,135.48913], [34.71497,135.48607],
 [34.71720,135.48418], [34.71955,135.48245], [34.72074,135.48208],
 [34.72165,135.48184], [34.72245,135.48166],
];
const obaku = [
 [34.90465,135.80624], [34.9083,135.80508], [34.9126,135.80351], [34.91400,135.80302],
 [34.91507,135.80252], [34.91625,135.80135],
];
const ookayama = [
 [35.60589,139.6806], [35.60625,139.6819], [35.60705,139.68477],
 [35.60758,139.68715], [35.60778,139.68878],
];
const fuchu = [
 [35.66589,139.47725], [35.66662,139.47700], [35.66742,139.47660],
 [35.6682,139.47606], [35.66915,139.47587],
];
const jingu = [
 [35.12255,136.91349], [35.12399,136.91291], [35.12550,136.91234],
 [35.12668,136.91189], [35.12830,136.91128], [35.13000,136.91063],
 [35.13200,136.90990], [35.13400,136.90909], [35.13600,136.90830],
 [35.13800,136.90715], [35.14000,136.90536], [35.14100,136.90416], [35.14200,136.90270],
];
const yokkaichi = [
 [34.9647,136.61824], [34.966395,136.61835],
 [34.9677,136.61854], [34.9690,136.61884],
];
const wakayama = [
 [34.23660,135.16691], [34.23750,135.16803],
 [34.23861,135.16954], [34.24017,135.17197],
];

// Platform positions and approach sides follow the N02 platform index and
// the corresponding OSM ways. The common platform is a diagram symbol.
const yoshiwara = [
 [35.14528,138.6948], [35.14499,138.69635], [35.14470,138.698],
 [35.14435,138.700], [35.14415,138.701], [35.14399,138.702],
 [35.14388,138.70264], [35.14367,138.7037],
];
const hanyu = [
 [36.1686,139.53437], [36.1694,139.53407], [36.17045,139.53365],
 [36.17115,139.53348], [36.17175,139.53332], [36.17255,139.53305],
];
const sayama = [
 [35.77157,139.42044], [35.77205,139.42101], [35.77259,139.42157],
 [35.7736,139.42243],
];
function yamaguchiApproach(points) {
 const turn=[35.77022,139.42224];
 const cut=points.findIndex(([lat,lng])=>Math.abs(lat-turn[0])<.00001&&Math.abs(lng-turn[1])<.00002);
 if(cut<1)return points;
 const [lat,lng]=points[cut];
 const corner=[35.77167,139.42155];
 const curves=[
  [[lat,lng],[lat+.00079,lng+.00002],[35.77170,139.42208],corner],
  [corner,[35.77164,139.42102],[35.77164,139.42075],sayama[0]],
 ];
 const approach=curves.flatMap(([a,b,c,d],part)=>Array.from({length:22},(_,index)=>{
  const t=index/22,u=1-t;
  const at=axis=>u**3*a[axis]+3*u*u*t*b[axis]+3*u*t*t*c[axis]+t**3*d[axis];
  const progress=(part+t)/2;
  return [at(0),at(1),-1.02*smooth((progress-.30)/.7)];
 }));
 return [...points.slice(0,cut),...approach,[...sayama[0],-1.02]];
}

const guides = new Map([
 [42,[yoshiwara,1,[138.695,138.697,138.70264,138.7030],-1.12,'high']],
 [326,[hanyu,0,[36.17005,36.17045,36.17135,36.1732],-.12,'low']],
 [454,[hanyu,0,[36.1687,36.16895,36.17142,36.1740],1.48]],
 [286,[sayama,1,[139.42005,139.42044,139.42137,139.4228],0,'low']],
 [157,[hankyu,0,[34.7053,34.70554,34.7211,34.7236],-1,'low']],
 [159,[hankyu,0,[34.7053,34.70554,34.7211,34.7236],0,'low']],
 [153,[hankyu,0,[34.7053,34.70554,34.7211,34.7242],1,'low']],
 [53,[obaku,0,[34.90385,34.90530,34.91455,34.9169],-.55]],
 [267,[obaku,0,[34.90385,34.90530,34.91455,34.9169],.55]],
 [362,[ookayama,1,[139.67965,139.6821,139.68715,139.6895],-.66]],
 [367,[ookayama,1,[139.67965,139.6821,139.68715,139.6895],.66]],
 [438,[fuchu,0,[35.66455,35.66571,35.6671,35.66822],-.73]],
 [446,[fuchu,0,[35.66555,35.66589,35.6671,35.66935],.83,'low']],
 [355,[jingu,0,[35.1201,35.12346,35.13925,35.14185],lat=>-2+1.45*smooth((lat-35.1255)/.0026)]],
 [551,[jingu,0,[35.1216,35.12346,35.12550,35.1259],-.77,'high']],
 [561,[jingu,0,[35.1216,35.12346,35.13925,35.14185],.65]],
 [92,[yokkaichi,0,[34.9660,34.966395,34.96765,34.9697],-.75,'low']],
 [95,[yokkaichi,0,[34.96365,34.9657,34.966395,34.9668],-.75,'high']],
 [100,[yokkaichi,0,[34.9640,34.9657,34.96765,34.9697],.60]],
 [243,[wakayama,0,[34.2362,34.23660,34.23845,34.2407],.55,'low']],
 [474,[wakayama,0,[34.2354,34.23660,34.23845,34.2411],-.55,'low']],
]);

const platform = (point, axis, primary, lines) => ({point,axis,primary,lines});

export const reviewedCorridorHubs = {
 '005543':{...platform(yoshiwara[6],[.97,.22],355,[355,42]),terminals:[42]},
 '003181':{...platform(sayama[0],[.74,-.67],286,[286,288]),terminals:[286,288],terminalLane:{line:288,slot:1.02}},
 '002565':{...platform(hanyu[2],[-.26,-.97],326,[326,454]),terminals:[326]},
 '007048':{...platform(hankyu[0],[-.185,-.983],157,[157,159,153]),terminals:[157,159,153]},
 '007026':platform(hankyu[5],[-.91,-.41],157,[157,159]),
 '006967':platform(hankyu[11],[-.24,-.97],157,[157,159,153]),
 '006276':platform(obaku[2],[-.34,-.94],267,[53,267]),
 '004200':platform(ookayama[2],[.96,-.27],362,[362,367]),
 '003876':platform(fuchu[0],[-.32,-.95],438,[446,438]),
 '005605':platform(jingu[2],[-.30,-.95],561,[551,561]),
 '006143':{...platform(yokkaichi[1],[.10,-.995],100,[92,100,95]),joined:[92,95]},
 '008358':{...platform(wakayama[0],[.71,-.70],474,[474,243,475]),joined:[474,475]},
};

export const reviewedStationAliases = new Map([['006144','006143'], ['007615','007616']]);
export const reviewedAddedLines = new Map([
 ['007048',[153]], ['006143',[95]],
]);

export function reviewedCorridorRoutes(routes) {
 return routes.map(route => {
  const [line, begin, end, points] = route;
  if ((line === 355 && begin !== 36480) || (line === 438 && begin !== 50424) || (line === 446 && end !== 51676)) return route;
  if (line === 355 && points.some(([lat,lng])=>lat>35.143&&lat<35.145&&lng>138.700&&lng<138.704)) {
   const yoshiwaraApproach=blendGuide(points,yoshiwara,1,[138.6948,138.697,138.70305,138.7041],0);
   return [line,begin,end,blendGuide(yoshiwaraApproach,...guides.get(line))];
  }
  if (line === 288 && end === 29897) return [line,begin,end,yamaguchiApproach(points)];
  const spec = guides.get(line);
  if (line === 475) {
   // Match the through-running Nankai main line at its platform endpoint.
   const extension = [[...wakayama[0],.55],[34.23629,135.16652,.55],
    [34.23602,135.16608,.38],[34.23570,135.16557,.15]];
   const cut = points.findIndex(point => point[0] < 34.23555);
   return [line,begin,end,[...extension,...points.slice(cut)]];
  }
  if (!spec) return route;
  if (line === 153) return [line,begin,null,blendGuide([...points,...hankyu.slice(0,-1).reverse()
   .filter(point => point[0] < points.at(-1)[0]).map(point => [...point,-1])],...spec)];
  return [line,begin,end,blendGuide(points,...spec)];
 });
}
