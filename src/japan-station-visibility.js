// Initial values for the transfer-symbol trial.
export const transferDisplayDefaults = {angle:45, distance:150, parallelAngle:10, parallelDistance:25};

export function transferDisplaySettings(params) {
 const read = (key, fallback, max) => {
  const raw = params.get(key), value = Number(raw);
  return raw?.trim() && Number.isFinite(value) && value >= 0 && value <= max ? value : fallback;
 };
 return {
  angle:read('transferAngle',transferDisplayDefaults.angle,90),
  distance:read('transferDistance',transferDisplayDefaults.distance,1000),
  parallelAngle:read('parallelAngle',transferDisplayDefaults.parallelAngle,45),
  parallelDistance:read('parallelDistance',transferDisplayDefaults.parallelDistance,1000)
 };
}

const cross=(a,b)=>a.x*b.y-a.y*b.x;
const minus=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const magnitude=v=>Math.hypot(v.x,v.y);
const metresBetween=(a,b)=>Math.hypot(b[0]-a[0],(b[1]-a[1])*Math.cos((a[0]+b[0])*Math.PI/360))*111320;

function trackAngle(a,b){
 const u={x:a.dx,y:a.dy},v={x:b.dx,y:b.dy};
 return Math.atan2(Math.abs(cross(u,v)),Math.abs(u.x*v.x+u.y*v.y))*180/Math.PI;
}

export function mergeTransferStations(candidates, links, settings, newSymbol) {
 const byGroup=new Map(candidates.map(candidate=>[candidate.group,candidate]));
 const tracks=new Map();
 const directions=candidate=>{
  if(!tracks.has(candidate))tracks.set(candidate,candidate.directions());
  return tracks.get(candidate);
 };
 const parallelAngle=settings.parallelAngle??transferDisplayDefaults.parallelAngle;
 const parallelDistance=settings.parallelDistance??transferDisplayDefaults.parallelDistance;
 const parallelTracks=(u,v)=>u.line!==v.line&&trackAngle(u,v)<parallelAngle;
 const parallel=(a,b)=>directions(a).some(u=>directions(b).some(v=>parallelTracks(u,v)));
 const shared=[],aligned=[],crossing=[];
 const outdoorPairs=new Map();
 for(const {from,to,outdoor} of links)if(outdoor){
  if(!outdoorPairs.has(from))outdoorPairs.set(from,new Set());
  outdoorPairs.get(from).add(to);
 }
 const outside=(a,b)=>outdoorPairs.get(a.group)?.has(b.group)||outdoorPairs.get(b.group)?.has(a.group);
 for (const {from,to,outdoor,sharedStation} of links) {
  const a=byGroup.get(from),b=byGroup.get(to);
  if(outdoor||!a||!b||a.protected&&b.protected)continue;
  const separation=metresBetween(from.point,to.point);
  if(sharedStation){shared.push({a,b,separation});continue;}
  if(separation<=parallelDistance&&parallel(a,b)){aligned.push({a,b,separation});continue;}
  if(separation>settings.distance)continue;
  let best;
  for(const trackA of directions(a))for(const trackB of directions(b)){
   if(trackA.line===trackB.line)continue;
   const angle=trackAngle(trackA,trackB);
   if(angle<=settings.angle||angle<=0||best&&angle<=best.angle)continue;
   const u={x:trackA.dx,y:trackA.dy},v={x:trackB.dx,y:trackB.dy};
   const t=cross(minus(trackB,trackA),v)/cross(u,v);
   const center={x:trackA.x+u.x*t,y:trackA.y+u.y*t};
   const reach=magnitude(minus(a.center,b.center))+Math.max(a.diameter,b.diameter);
   if(magnitude(minus(center,a.center))<=reach&&magnitude(minus(center,b.center))<=reach){
    best={angle,center,tracks:[trackA,trackB]};
   }
  }
  if(best)crossing.push({a,b,separation,...best});
 }

 const clusters=new Map(),merged=[],consumed=new Set();
 function combine(a,b,kind){
  const left=clusters.get(a)??{members:[a]},right=clusters.get(b)??{members:[b]};
  if(left===right)return;
  const members=[...left.members,...right.members];
  if(members.filter(item=>item.protected).length>1)return;
  // The limit applies to every pair, including platforms at opposite ends.
  if(kind==='parallel'&&!left.members.every(u=>right.members.every(v=>!outside(u,v)&&
   metresBetween(u.group.point,v.group.point)<=parallelDistance&&parallel(u,v))))return;
  const cluster={members,kind:left.kind==='shared'||right.kind==='shared'?'shared':kind};
  for(const member of members)clusters.set(member,cluster);
 }
 const byDistance=(a,b)=>a.separation-b.separation;
 for(const {a,b} of shared.sort(byDistance))combine(a,b,'shared');
 for(const {a,b} of aligned.sort(byDistance))combine(a,b,'parallel');
 for(const {members,kind} of new Set(clusters.values())){
  for(const member of members)consumed.add(member);
  const tracks=members.flatMap(member=>kind==='parallel'?directions(member).filter(track=>
   members.some(other=>other!==member&&directions(other).some(otherTrack=>parallelTracks(track,otherTrack)))
  ):directions(member));
  merged.push(newSymbol({members,kind,tracks}));
 }
 for(const {a,b,center,tracks} of crossing.sort(byDistance)){
  if(consumed.has(a)||consumed.has(b))continue;
  consumed.add(a);consumed.add(b);
  merged.push(newSymbol({members:[a,b],kind:'crossing',center,tracks}));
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

export const isJrOperator = operator => /旅客鉄道|^JR/i.test(operator ?? '');

export function primaryStationTrack(tracks, lines) {
 const jr = track => isJrOperator(lines[track.line]?.operator);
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
 const radius=halfWidth*.72,polygon=[];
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
