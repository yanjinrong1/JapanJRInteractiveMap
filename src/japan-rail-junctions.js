// Verified cross-operator boundaries in the N02 network used by this map.
// https://ja.wikipedia.org/wiki/直通運転#日本における直通運転の事例
const throughLines = new Map([
 ['代々木上原',[[204,376]]], ['中野',[[599,372]]],
 ['西船橋',[[599,372],[372,466]]], ['綾瀬',[[410,376]]],
 ['泉岳寺',[[72,378]]], ['押上',[[378,60],[377,454]]],
 ['和光市',[[463,374],[463,375]]], ['小竹向原',[[292,374],[292,375]]],
 ['渋谷',[[364,377],[365,375]]], ['北千住',[[454,368]]],
 ['赤羽岩淵',[[167,373]]], ['目黒',[[367,373],[367,379]]],
 ['横浜',[[365,35]]], ['新横浜',[[593,610]]], ['羽沢横浜国大',[[593,609]]],
 ['京成高砂',[[65,528]]], ['東成田',[[64,199]]],
 ['上小田井',[[547,538]]], ['赤池',[[560,538]]], ['上飯田',[[550,541]]],
 ['竹田',[[79,66]]], ['御陵',[[56,67]]],
 ['大阪難波',[[97,98]]], ['西代',[[164,182]]], ['長田',[[571,314]]],
 ['江坂',[[529,311]]], ['天神橋筋六丁目',[[158,316]]],
 ['姪浜',[[118,499]]], ['目時',[[1,298]]], ['新藤原',[[457,564]]],
 ['会津高原尾瀬口',[[41,564]]], ['三島',[[355,18]]], ['大月',[[429,496],[598,496]]],
 ['六日町',[[409,508]]], ['犀潟',[[411,508]]], ['直江津',[[411,279]]],
 ['豊野',[[412,443]]], ['篠ノ井',[[411,6]]], ['高岡',[[280,260]]], ['津幡',[[281,257]]],
 ['高蔵寺',[[353,12]]], ['河原田',[[346,15]]], ['津',[[347,15]]], ['福知山',[[253,524]]],
 ['上郡',[[256,323]]], ['智頭',[[234,323]]], ['郡家',[[234,200]]], ['神辺',[[275,29]]],
 ['川西',[[242,76]]], ['後免',[[186,337]]], ['窪川',[[186,339]]], ['若井',[[339,193]]],
 ['八代',[[115,487]]], ['川内',[[115,487]]], ['立野',[[126,467]]],
 ['市振',[[278,280]]], ['倶利伽羅',[[280,281]]], ['田原町',[[498,3]]], ['小田原',[[204,484]]]
]);

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const delta=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});

function nearestPoint(paths,target,project){
 let best;
 for(const path of paths)for(let i=1;i<path.length;i++){
  const a=project(path[i-1]),b=project(path[i]),axis=delta(a,b);
  const size=dot(axis,axis);
  if(!size)continue;
  const t=Math.max(0,Math.min(1,dot(delta(a,target),axis)/size));
  const point=lerp(a,b,t), gap=distance(point,target);
  if(!best||gap<best.gap)best={point,axis,gap};
 }
 return best;
}

function stationProjection([lat,lng]){
 const width=111320*Math.cos(lat*Math.PI/180);
 return p=>({x:(p[1]-lng)*width,y:(p[0]-lat)*111320});
}

export function indexRailJunctions(network,routes){
 const byLine=new Map(),nodesByLine=new Map(),connections=new Map(),junctions=new Map();
 for(const {line,begin,end,points} of routes){
  if(!byLine.has(line))byLine.set(line,[]);
  byLine.get(line).push(points);
  if(!nodesByLine.has(line))nodesByLine.set(line,new Map());
  const nodes=nodesByLine.get(line);
  for(const [node,point] of [[begin,points[0]],[end,points.at(-1)]]){
   const entry=nodes.get(node)??{point,degree:0};
   entry.degree++;
   nodes.set(node,entry);
  }
 }
 for(const {a,b,line,passenger} of network.edges){
  if(passenger===false||network.lines[line].service)continue;
  for(const [id,other] of [[a,b],[b,a]]){
   if(!connections.has(id))connections.set(id,new Map());
   const lines=connections.get(id);
   if(!lines.has(line))lines.set(line,new Set());
   lines.get(line).add(other);
  }
 }
 for(const [id,station] of network.stations.entries()){
  const pairs=(throughLines.get(station.name)??[]).filter(pair=>pair.every(line=>station.lines.includes(line)));
  const project=stationProjection([station.lat,station.lng]),target={x:0,y:0};
  const neighbours=[...(connections.get(id)??[])];
  const forks=neighbours.filter(([line,stops])=>stops.size>=3&&
   [...(nodesByLine.get(line)?.values()??[])].some(({point,degree})=>degree>=3&&distance(project(point),target)<=180)
  ).map(([line])=>line);
  const branches=[];
  for(const [branch,stops] of neighbours){
   if(stops.size!==1)continue;
   const branchPaths=byLine.get(branch)??[];
   const ends=branchPaths.flatMap(path=>[path[0],path.at(-1)]).map(project).filter(p=>distance(p,target)<=180);
   if(!ends.length)continue;
   let best;
   for(const [trunk,others] of neighbours){
    if(others.size<2||network.lines[trunk].operator!==network.lines[branch].operator||
       network.lines[trunk].category!==network.lines[branch].category)continue;
    for(const end of ends){
     const hit=nearestPoint(byLine.get(trunk)??[],end,project);
     if(hit&&hit.gap<=45&&(!best||hit.gap<best.gap))best={branch,trunk,gap:hit.gap};
    }
   }
   if(best)branches.push(best);
  }
  const lines=new Set([...pairs.flat(),...branches.flatMap(({branch,trunk})=>[branch,trunk]),...forks]);
  if(lines.size)junctions.set(id,{id,point:[station.lat,station.lng],pairs,branches,lines});
 }
 return junctions;
}

function endpoint(paths,target,project){
 let best;
 for(const path of paths)for(const index of [0,path.length-1]){
  const gap=distance(project(path[index]),target);
  if(!best||gap<best.gap)best={path,index,gap};
 }
 return best;
}

function connectApproach({path,index},target,axis,project,unproject,reach){
 const points=path.map(project);
 if(index===0)points.reverse();
 if(distance(points.at(-1),target)<.001)return;
 let hook=points.length-1,travel=0;
 while(hook>1&&travel<reach){travel+=distance(points[hook-1],points[hook]);hook--;}
 if(hook===points.length-1)hook--;
 const begin=points[hook],direct=delta(begin,target);
 const from=hook>0?delta(points[hook-1],begin):direct;
 if(dot(axis,direct)<0)axis={x:-axis.x,y:-axis.y};
 const handle=distance(begin,target)*.34;
 const toward=(p,v,length)=>lerp(p,{x:p.x+v.x,y:p.y+v.y},length/(Math.hypot(v.x,v.y)||1));
 const c=toward(begin,from,handle),d=toward(target,axis,-handle);
 const curve=Array.from({length:31},(_,i)=>{
  const t=i/30;
  return lerp(lerp(lerp(begin,c,t),lerp(c,d,t),t),lerp(lerp(c,d,t),lerp(d,target,t),t),t);
 });
 const result=[...points.slice(0,hook),...curve];
 if(index===0)result.reverse();
 path.splice(0,path.length,...result.map(unproject));
}

export function alignRailJunctions(paths,junctions,project,unproject,gap,bounds){
 const anchors=new Map();
 for(const junction of junctions.values()){
  const {id,point,pairs,branches}=junction;
  if(!bounds.contains(point))continue;
  const center=project(point);
  const pxPerMetre=distance(center,project([point[0]+.001,point[1]]))/111.32;
  const search=Math.max(180*pxPerMetre,gap*5),reach=Math.max(pxPerMetre*160,gap*3);
  const placed=new Map();
  const align=(trunk,branch)=>{
   const hit=nearestPoint(paths.get(trunk)??[],center,project);
   const approach=endpoint(paths.get(branch)??[],center,project);
   if(!hit||hit.gap>search||!approach||approach.gap>search)return;
   const point=placed.get(trunk)?.point??hit.point;
   connectApproach(approach,point,hit.axis,project,unproject,reach);
   for(const line of [trunk,branch])placed.set(line,{point,axis:hit.axis});
  };
  for(const {trunk,branch} of branches)align(trunk,branch);
  // The last-listed line usually hands over its endpoint to the first.
  // Reverse the attempt when only the first line terminates at this boundary.
  for(const [a,b] of pairs){
   const before=placed.get(b);
   align(a,b);
   if(placed.get(b)===before)align(b,a);
  }
  if(placed.size)anchors.set(id,placed);
 }
 return anchors;
}
