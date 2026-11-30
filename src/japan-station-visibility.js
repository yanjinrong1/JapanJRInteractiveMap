// Initial values for the transfer-symbol trial.
export const transferDisplayDefaults = {angle:45, distance:150};

export function transferDisplaySettings(params) {
 const read = (key, fallback, max) => {
  const raw = params.get(key), value = Number(raw);
  return raw?.trim() && Number.isFinite(value) && value >= 0 && value <= max ? value : fallback;
 };
 return {
  angle:read('transferAngle',transferDisplayDefaults.angle,90),
  distance:read('transferDistance',transferDisplayDefaults.distance,1000)
 };
}

const cross=(a,b)=>a.x*b.y-a.y*b.x;
const minus=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const magnitude=v=>Math.hypot(v.x,v.y);
const metresBetween=(a,b)=>Math.hypot(b[0]-a[0],(b[1]-a[1])*Math.cos((a[0]+b[0])*Math.PI/360))*111320;

export function mergeCrossingStations(candidates, links, settings, newSymbol) {
 const byGroup = new Map(candidates.map(candidate=>[candidate.group,candidate]));
 const matches = [];
 for (const {from,to,outdoor} of links) {
  const a=byGroup.get(from),b=byGroup.get(to);
  if(outdoor||!a||!b||a.protected&&b.protected) continue;
  const distance=metresBetween(from.point,to.point);
  if(distance>settings.distance)continue;
  let best;
  const tracksA=a.directions(),tracksB=b.directions();
  for(const trackA of tracksA)for(const trackB of tracksB){
   if(trackA.line===trackB.line)continue;
   const u={x:trackA.dx,y:trackA.dy},v={x:trackB.dx,y:trackB.dy};
   const angle=Math.atan2(Math.abs(cross(u,v)),Math.abs(u.x*v.x+u.y*v.y))*180/Math.PI;
   if(angle<=settings.angle||angle<=0||best&&angle<=best.angle)continue;
   const t=cross(minus(trackB,trackA),v)/cross(u,v);
   const intersection={x:trackA.x+u.x*t,y:trackA.y+u.y*t};
   // Only use an intersection inside the immediate station footprint.
   const reach=magnitude(minus(a.center,b.center))+Math.max(a.diameter,b.diameter);
   const usable=magnitude(minus(intersection,a.center))<=reach&&magnitude(minus(intersection,b.center))<=reach;
   if(usable)best={angle,intersection,tracks:[trackA,trackB]};
  }
  if(best)matches.push({a,b,distance,center:best.intersection,tracks:best.tracks});
 }
 const consumed=new Set(),merged=[];
 for(const {a,b,center,tracks} of matches.sort((a,b)=>a.distance-b.distance)){
  if(consumed.has(a)||consumed.has(b))continue;
  consumed.add(a);consumed.add(b);
  merged.push(newSymbol(a,b,center,tracks));
 }
 return [...candidates.filter(candidate=>!consumed.has(candidate)),...merged];
}

const edges=polygon=>polygon.map((b,i)=>[polygon[(i+polygon.length-1)%polygon.length],b]);
function contains(outer,inner) {
 if(outer.polygon){
  const boundary=edges(outer.polygon);
  const winding=Math.sign(cross(minus(boundary[0][1],boundary[0][0]),minus(outer.center,boundary[0][0])))||1;
  const inside=(point,radius)=>boundary.every(([a,b])=>{
   const edge=minus(b,a);
   return winding*cross(edge,minus(point,a))>=radius*magnitude(edge)-1e-7;
  });
  return inner.polygon ? inner.polygon.every(point=>inside(point,0)) : inside(inner.center,inner.radius);
 }
 return inner.polygon
  ? inner.polygon.every(point=>magnitude(minus(point,outer.center))<=outer.radius)
  : magnitude(minus(inner.center,outer.center))+inner.radius<=outer.radius;
}

function area({polygon, radius,center}){
 return polygon ? Math.abs(edges(polygon).reduce((sum,[a,b])=>sum+cross(minus(a,center),minus(b,center)),0))/2 : Math.PI*radius**2;
}

export function hideCoveredStations(candidates) {
 const ranked=candidates.map(symbol=>({symbol,area:area(symbol)}))
  .sort((a,b)=>b.area-a.area||b.symbol.priority-a.symbol.priority);
 const kept=[],hidden=[];
 for(const candidate of ranked){
  const {symbol}=candidate;
  const covered=!symbol.protected&&kept.some(other=>other.area>candidate.area&&contains(other.symbol,symbol));
  (covered?hidden:kept).push(candidate);
 }
 return {visible:kept.map(({symbol})=>symbol),hidden:hidden.map(({symbol})=>symbol)};
}

export function primaryStationTrack(tracks, lines) {
 const jr = track => /旅客鉄道|^JR/i.test(lines[track.line]?.operator ?? '');
 return tracks.toSorted((a,b)=>Number(jr(b))-Number(jr(a)) ||
  (a.distance??0)-(b.distance??0) || a.line-b.line)[0];
}

export function roundedStationBlock(center, axis, span, lineWidth, border, minimum=0) {
 // Dimensions include the outline. The span is the distance between the
 // outermost served lanes and needs half a track width at either end.
 const width=Math.max(lineWidth*1.25, (span+lineWidth*1.25)/2, minimum);
 const length=width*2;
 const ux=axis.x/(magnitude(axis)||1), uy=axis.y/(magnitude(axis)||1);
 const halfLength=(length-border)/2,halfWidth=(width-border)/2;
 const radius=halfWidth*.45,polygon=[];
 const corners=[
  [halfLength-radius,halfWidth-radius,0],[-halfLength+radius,halfWidth-radius,90],
  [-halfLength+radius,-halfWidth+radius,180],[halfLength-radius,-halfWidth+radius,270]
 ];
 for(const [x,y,start] of corners)for(let step=0;step<=5;step++){
  const angle=(start+step*18)*Math.PI/180;
  const along=x+Math.cos(angle)*radius,across=y+Math.sin(angle)*radius;
  polygon.push({x:center.x+along*ux-across*uy,y:center.y+along*uy+across*ux});
 }
 return {polygon,width,length};
}
