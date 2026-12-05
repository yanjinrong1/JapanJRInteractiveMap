// Surveyed interchange references from the Batch 06 station review.
const parallel={
 '000223':{point:[43.07075,141.33192],axis:[-0.85342,-0.52122],lines:[520,513]}, // 桑園
 '000364':{point:[42.67195,141.69304],axis:[-0.90698,0.42117],lines:[514,518]}, // 沼ノ端
 '000387':{point:[42.51251,140.37512],axis:[-0.44104,0.89749],lines:[520,514]}, // 長万部
 '000429':{point:[41.90463,140.64865],axis:[-0.94394,-0.33011],lines:[592,520]}, // 新函館北斗
 '000668':{point:[40.25978,141.28559],axis:[0.38818,-0.92159],lines:[435,1]}, // 二戸
 '000733':{point:[39.96062,141.21742],axis:[0.0,-1.0],lines:[435,1]}, // いわて沼宮内
 '000990':{point:[38.84437,139.91132],axis:[0.40211,0.91559],lines:[387,451]}, // 余目
 '001225':{point:[38.1193,139.44584],axis:[-0.61831,0.78593],lines:[387,447]}, // 坂町
 '001496':{point:[37.42213,138.84012],axis:[-0.52552,0.85078],lines:[411,409]}, // 宮内
 '001575':{point:[37.23357,138.95361],axis:[0.58211,0.81311],lines:[409,427]}, // 小出
 '001603':{point:[37.16759,138.9227],axis:[-0.07944,0.99684],lines:[408,409]}, // 浦佐
 '001621':{point:[37.1348,138.75646],axis:[-0.44597,0.89505],lines:[443,508]}, // 十日町
 '001720':{point:[36.93169,140.02068],axis:[0.59914,-0.80064],lines:[435,611]}, // 那須塩原
 '001827':{point:[36.76946,137.34889],axis:[-0.68677,0.72687],lines:[280,493]}, // 滑川
 '002267':{point:[36.4024789,136.4531116],axis:[0.02287,-0.99974],lines:[588,282]}, // 小松
 '002398':{point:[36.31656,139.5789],axis:[0.9997,-0.02467],lines:[453,460]}, // 佐野
 '002692':{point:[36.05899,139.26069],axis:[0.92242,0.38619],lines:[442,463]}, // 小川町
 '002909':{point:[35.90668,139.4832],axis:[-0.60983,-0.79253],lines:[421,463]}, // 川越
 '003064':{point:[35.81169,139.91732],axis:[0.20079,-0.97963],lines:[613,305]}, // 馬橋
 '003118':{point:[35.78884,139.45615],axis:[-0.85128,-0.52472],lines:[295,286]}, // 西所沢
 '003340':{point:[35.73691,139.48845],axis:[0.88171,0.4718],lines:[289,296]}, // 小平
 '003479':{point:[35.71832,139.81664],axis:[0.04125,-0.99915],lines:[454,458]}, // 曳舟
 '003556':{point:[35.707,139.78191],axis:[-1.0,-0.00282],lines:[381,201]}, // 新御徒町
 '003590':{point:[35.70209,139.54355],axis:[-0.99883,0.04842],lines:[598,294]}, // 武蔵境
 '004007':{point:[35.64449,139.35418],axis:[-0.89113,-0.45375],lines:[48,50]}, // 北野
 '004057':{point:[35.63602,140.14918],axis:[-0.75387,0.65702],lines:[423,302]}, // 都賀
};
const shared={
 '001207':{point:[38.19722,140.8833],axis:[-0.0162,-0.99987],lines:[612,410]}, // 南仙台
 '001221':{point:[38.14308,140.88016],axis:[0.33833,-0.94103],lines:[612,410]}, // 館腰
 '003090':{point:[35.8002,140.1162],axis:[-0.9415,0.33701],lines:[528,583]}, // 千葉ニュータウン中央
 '003324':{point:[35.73817,139.6894],axis:[-0.7332,-0.68001],lines:[374,375]}, // 千川
};
const crossing={
 '001406':{point:[37.6491548,138.9392916],lines:[408,450]}, // 燕三条
 '003045':{point:[35.8255928,139.9209101],lines:[446,613],keepCrossing:true,positions:{"446":[35.8255501,139.9209796],"613":[35.8254899,139.9211802]}}, // 新松戸
 '003354':{point:[35.7331871,139.7387787],lines:[379,595]}, // 巣鴨
 '003580':{point:[35.7019253,139.7555657],lines:[379,599],positions:{599:[35.702045,139.753738]}}, // 水道橋
 '003612':{point:[35.6979194,139.7074752],lines:[375,381]}, // 東新宿
 '003636':{point:[35.6972444,139.7862289],lines:[378,599]}, // 浅草橋
};

// These approaches end on different platforms. The tangents, if extended,
// would intersect even though the stopping tracks don't cross there.
const separateTerminals={
 '002085':[494,566], // 立山
};

export function batch06SeparateTerminals(id,from,to){
 const lines=separateTerminals[id];
 if(!lines)return false;
 const [a,b]=lines;
 return from.lines.has(a)&&to.lines.has(b)||from.lines.has(b)&&to.lines.has(a);
}

const localHubs={...parallel,...shared};
export const batch06Hubs=Object.fromEntries([
 ...Object.entries(localHubs).map(([id,hub])=>[id,{...hub,primary:hub.lines[0]}]),
 ...Object.entries(crossing).map(([id,hub])=>[id,{...hub,primary:hub.lines[0],crossing:true}]),
]);

export function batch06ApproachRoutes(routes){
 // Fill the interval where the previous Fuchu-side taper doubled back before
 // Bubaigawara. The west and east splice points stay on the original route.
 return routes.map(route=>{
  const [line,begin,end,points]=route;
  if(line!==438)return route;
  const west=points.findIndex(([lat,lng])=>lat===35.66768&&lng===139.46369);
  const east=points.findIndex(([lat,lng])=>lat===35.66842&&lng===139.46891);
  if(west<0||east<=west)return route;
  return [line,begin,end,[
   ...points.slice(0,west+1),
   [35.667755,139.46489,0],[35.667973,139.46618,0],[35.66824,139.467803,0],[35.66833,139.46835,0],
   ...points.slice(east),
  ]];
 });
}

export function splitBatch06Platforms(id,groups){
 const positions=crossing[id]?.positions;
 if(!positions)return groups;
 return groups.flatMap(group=>{
  const siblings=[],rest=new Set(group.lines);
  for(const line of group.lines)if(positions[line]){
   siblings.push({...group,point:positions[line],lines:new Set([line])});
   rest.delete(line);
  }
  return rest.size?[...siblings,{...group,lines:rest}]:siblings;
 });
}

export function platformFrame(hub,project){
 const origin=project(hub.point);
 const metre=Math.abs(project([hub.point[0]+.001,hub.point[1]]).y-origin.y)/111.32;
 const [dx,dy]=hub.axis;
 return {
  metre,
  flatten(point){
   const p=project(point),x=(p.x-origin.x)/metre,y=(p.y-origin.y)/metre;
   return {s:x*dx+y*dy,v:-x*dy+y*dx};
  },
  world(s,v){return {x:origin.x+metre*(s*dx-v*dy),y:origin.y+metre*(s*dy+v*dx)};}
 };
}

function stationLine(paths,flatten,at=0){
 let best,terminal;
 for(const path of paths??[]){
  let a=flatten(path[0]);
  for(let i=1;i<path.length;i++){
   const b=flatten(path[i]),s=b.s-a.s,v=b.v-a.v;
   if(Math.abs(s)>=.80*Math.hypot(s,v)&&s){
    const t=(at-a.s)/s;
    if(t>=0&&t<=1){
     const lateral=a.v+t*v;
     if(Math.abs(lateral)<Math.abs(best?.v??Infinity))best={path,v:lateral,s:at};
    }
    for(const end of [i===1?a:null,i===path.length-1?b:null]){
     if(!end||Math.abs(end.s-at)>42)continue;
     const distance=Math.hypot(end.s-at,end.v);
     if(distance<(terminal?.distance??Infinity))terminal={path,...end,distance};
    }
   }
   a=b;
  }
 }
 return best??terminal;
}

function shiftPlatform(path,frame,station,along,across,unproject,reach){
 const {flatten,world}=frame;
 let a=flatten(path[0]);
 const rewrite=p=>{
  const t=Math.abs(p.s-station)/reach;
  const influence=t<1?(1-t*t)**2:0;
  return unproject(world(p.s+along*influence,p.v+across*influence));
 };
 const next=[Math.abs(a.s-station)<reach&&Math.abs(a.v)<190?rewrite(a):path[0]];
 for(let i=1;i<path.length;i++){
  const b=flatten(path[i]),length=Math.hypot(b.s-a.s,b.v-a.v);
  if(Math.min(a.s,b.s)<station+reach&&Math.max(a.s,b.s)>station-reach&&Math.min(Math.abs(a.v),Math.abs(b.v))<190){
   const steps=Math.max(1,Math.ceil(length/15));
   for(let j=1;j<steps;j++){
    const t=j/steps,s=a.s+t*(b.s-a.s),v=a.v+t*(b.v-a.v);
    if(Math.abs(s-station)<reach&&Math.abs(v)<190)next.push(rewrite({s,v}));
   }
  }
  next.push(Math.abs(b.s-station)<reach&&Math.abs(b.v)<190?rewrite(b):path[i]);
  a=b;
 }
 return next;
}

export function batch06PlatformIntersects({point:[lat,lng]},bounds){
 return lat+.003>=bounds.getSouth()&&lat-.003<=bounds.getNorth()&&
  lng+.004>=bounds.getWest()&&lng-.004<=bounds.getEast();
}

export function alignBatch06Platforms(byLine,gap,project,unproject,bounds,excluded){
 const spans={};
 for(const [id,hub]of Object.entries(batch06Hubs)){
  if(excluded?.[id]||!batch06PlatformIntersects(hub,bounds)||!hub.lines.every(line=>byLine.has(line)))continue;
  if(hub.crossing){spans[id]={point:project(hub.point)};continue;}
  const frame=platformFrame(hub,project),{flatten,world,metre}=frame;
  const [primary,joining]=hub.lines;
  const main=stationLine(byLine.get(primary),flatten);
  const branch=main&&stationLine(byLine.get(joining),flatten,main.s);
  if(!branch||Math.abs(main.v)>100||Math.abs(branch.v)>105)continue;
  const separation=branch.v-main.v,pitch=gap/metre;
  if(shared[id]){
   const drift=Math.abs(separation);
   if(drift>Math.max(pitch*1.6,16))continue;
   const approach=shiftPlatform(branch.path,frame,branch.s,main.s-branch.s,-separation,unproject,210);
   branch.path.splice(0,branch.path.length,...approach);
   spans[id]={point:world(main.s,main.v),sharedStop:true};
   continue;
  }
  // Keep the primary track where it is. Widen on the existing outer side
  // only where the approaches are already independent and nearly parallel.
  if(Math.abs(separation)<Math.max(1.5,pitch*.14)||Math.abs(separation)>108)continue;
  const offset=Math.sign(separation)*Math.min(55,Math.max(0,pitch-Math.abs(separation)));
  const reach=205;
  if(offset||branch.s!==main.s){
   const approach=shiftPlatform(branch.path,frame,branch.s,main.s-branch.s,offset,unproject,reach);
   branch.path.splice(0,branch.path.length,...approach);
  }
  const a=world(main.s,main.v),b=world(main.s,branch.v+offset);
  spans[id]={a,b,platformNormal:{x:-hub.axis[1],y:hub.axis[0]},distance:Math.hypot(b.x-a.x,b.y-a.y),laneCount:2};
 }
 return spans;
}
