export const transferDetailZoom = 16;
export const transferAngle = 35;
export const transferDisplayDefaults = {angle:transferAngle, distance:150, parallelAngle:transferAngle, parallelDistance:25};

export function transferDisplaySettings(params) {
 const read = (key, fallback, max) => {
  const raw = params.get(key), value = Number(raw);
  return raw?.trim() && Number.isFinite(value) && value >= 0 && value <= max ? value : fallback;
 };
 return {
  angle:transferAngle,
  distance:read('transferDistance',transferDisplayDefaults.distance,1000),
  parallelAngle:transferAngle,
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

export function crossingOf(first, second, a, b, reach, angle=transferAngle) {
 let best;
 for(const trackA of first)for(const trackB of second){
  if(trackA.line===trackB.line)continue;
  const difference=trackAngle(trackA,trackB);
  if(difference<=angle+1e-9||best&&difference<=best.angle)continue;
  const u={x:trackA.dx,y:trackA.dy},v={x:trackB.dx,y:trackB.dy};
  const t=cross(minus(trackB,trackA),v)/cross(u,v);
  const center={x:trackA.x+u.x*t,y:trackA.y+u.y*t};
  if(magnitude(minus(center,a))<=reach&&magnitude(minus(center,b))<=reach){
   best={angle:difference,center,tracks:[trackA,trackB]};
  }
 }
 return best;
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
 const parallelTracks=(u,v)=>u.line!==v.line&&trackAngle(u,v)<=parallelAngle+1e-9;
 const parallel=(a,b)=>directions(a).some(u=>directions(b).some(v=>parallelTracks(u,v)));
 const shared=[],aligned=[],crossing=[];
 const outdoorPairs=new Map();
 for(const {from,to,outdoor,linkOnly} of links)if(outdoor||linkOnly){
  if(!outdoorPairs.has(from))outdoorPairs.set(from,new Set());
  outdoorPairs.get(from).add(to);
 }
 const outside=(a,b)=>outdoorPairs.get(a.group)?.has(b.group)||outdoorPairs.get(b.group)?.has(a.group);
 for (const {from,to,outdoor,sharedStation,linkOnly} of links) {
  const a=byGroup.get(from),b=byGroup.get(to);
  if(outdoor||linkOnly||!a||!b)continue;
  const separation=metresBetween(from.point,to.point);
  if(a.crossingKey===b.crossingKey&&a.crossingKey){
   crossing.push({a,b,separation,center:a.crossingCenter,tracks:[]});
   continue;
  }
  if(sharedStation){shared.push({a,b,separation});continue;}
  const reach=magnitude(minus(a.center,b.center))+Math.max(a.diameter,b.diameter);
  const hit=separation<=settings.distance&&crossingOf(directions(a),directions(b),a.center,b.center,reach,settings.angle);
  if(hit){crossing.push({a,b,separation,...hit});continue;}
  if(separation<=parallelDistance&&parallel(a,b))aligned.push({a,b,separation});
 }

 const clusters=new Map(),merged=[],consumed=new Set();
 function combine(a,b,kind,hit){
  const left=clusters.get(a)??{members:[a]},right=clusters.get(b)??{members:[b]};
  if(left===right)return;
  const members=[...left.members,...right.members];
  if(!left.members.every(u=>right.members.every(v=>!outside(u,v)&&
   (kind!=='parallel'||metresBetween(u.group.point,v.group.point)<=parallelDistance&&parallel(u,v)))))return;
  const crossing=left.crossing??right.crossing??hit;
  const cluster={members,kind:crossing?'crossing':left.kind==='shared'||right.kind==='shared'?'shared':kind,crossing};
  for(const member of members)clusters.set(member,cluster);
 }
 const byDistance=(a,b)=>a.separation-b.separation;
 for(const {a,b} of shared.sort(byDistance))combine(a,b,'shared');
 for(const {a,b} of aligned.sort(byDistance))combine(a,b,'parallel');
 for(const hit of crossing.sort(byDistance))combine(hit.a,hit.b,'crossing',hit);
 for(const {members,kind,crossing} of new Set(clusters.values())){
  for(const member of members)consumed.add(member);
  const tracks=members.flatMap(member=>kind==='parallel'?directions(member).filter(track=>
   members.some(other=>other!==member&&directions(other).some(otherTrack=>parallelTracks(track,otherTrack)))
  ):directions(member));
  merged.push(newSymbol({members,kind,tracks,center:crossing?.center}));
 }
 return [...candidates.filter(candidate=>!consumed.has(candidate)),...merged.flat()];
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
  const covered=!symbol.protected&&!symbol.separate&&kept.some(other=>other.area>candidate.area&&contains(other.symbol,symbol));
  (covered?hidden:kept).push(candidate);
 }
 return {visible:kept.map(({symbol})=>symbol),hidden:hidden.map(({symbol})=>symbol)};
}

export const isJrOperator = operator => /旅客鉄道|^JR/i.test(operator ?? '');

// N02 distinguishes operators and infrastructure types. Trunk names and
// service families provide the hierarchy where there is no explicit role.
const trunkName=/本線|新幹線|山手線|京浜東北|中央線|総武線|横須賀線|東海道線|宇都宮線|高崎線|常磐線|埼京線|湘南新宿|上野東京|東横線|田園都市線|小田原線|池袋線|新宿線|京王線|日光線|伊勢崎線|東西線|御堂筋線/;

export function primaryStationTrack(tracks, lines) {
 const priority = track => {
  const line=lines[track.line];
  const trunk=line?.role ? line.role==='trunk' : line?.category==='1'||trunkName.test(line?.name??'');
  return (trunk?2:0)+(isJrOperator(line?.operator)?1:0);
 };
 return tracks.toSorted((a,b)=>priority(b)-priority(a) ||
  (a.distance??0)-(b.distance??0) || a.line-b.line)[0];
}

export function parallelStationTracks(tracks, lines, lineWidth) {
 const offset=(a,b)=>Math.abs(cross(minus(b,a),{x:a.dx,y:a.dy}))/Math.hypot(a.dx,a.dy);
 const aligned=(a,b)=>trackAngle(a,b)<=transferAngle+1e-9;
 const primary=primaryStationTrack(tracks.filter(a=>tracks.some(b=>a.line!==b.line&&aligned(a,b)&&
  Math.min(offset(a,b),offset(b,a))>=lineWidth*.45)),lines);
 return primary&&{primary,tracks:tracks.filter(track=>aligned(primary,track))};
}

export const capsuleStationBorder = (zoom,lineCount,ordinaryBorder) =>
 ordinaryBorder*(zoom<15&&lineCount<5?1:2);

export const crossingStationDiameter = (lineWidth, lineCount) => lineWidth*(Math.max(2,lineCount)-.5);

export function capsuleStationBlock(center, axis, span, lineWidth, border, lineCount) {
 const largeStation=lineCount>=5;
 const width=(largeStation?3:1.3)*lineWidth;
 const length=Math.max(width+border, (span+lineWidth)*(largeStation?1.15:1.05));
 const angle=Math.atan2(axis.y,axis.x),ux=Math.cos(angle),uy=Math.sin(angle);
 const radius=(width-border)/2, straight=(length-width)/2,polygon=[];
 for(const [end,start] of [[1,-Math.PI/2],[-1,Math.PI/2]]){
  for(let step=0;step<=12;step++){
   const arc=start+step*Math.PI/12;
   const along=end*straight+Math.cos(arc)*radius,across=Math.sin(arc)*radius;
   polygon.push({x:center.x+along*ux-across*uy,y:center.y+along*uy+across*ux});
  }
 }
 return {polygon,width,length};
}
