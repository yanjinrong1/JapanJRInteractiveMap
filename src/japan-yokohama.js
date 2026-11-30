const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export const southernHubs={
 大船:{point:[35.354107,139.53123],lines:[607,601,597,596,391],slots:[-1,0,1,2,3]},
 横浜:{point:[35.466435,139.62235],lines:[304,607,601,597,596,391,72,365,35],slots:[-3.5,-2.5,-1.5,-.5,.5,1.5,2.5,3.5,3.5]},
 川崎:{point:[35.531365,139.69681],lines:[438,597,596],slots:[-1.5,-.5,.5]},
 羽沢横浜国大:{point:[35.481229,139.586135],lines:[609,610,593],slots:[-1,0,1]}
};
const cache=new WeakMap();
function references(routes){
 if(cache.has(routes))return cache.get(routes);
 const build=id=>{
  const bins=new Map();
  for(const r of routes){if((r.line??r[0])!==id)continue;for(const p of r.points??r[3]){
   if(p[0]<35.349||p[0]>35.56||p[1]<139.51||p[1]>139.72)continue;
   const key=Math.round(p[0]*20000);if(!bins.has(key)||p[1]<bins.get(key)[1])bins.set(key,p);
  }}
  const raw=[...bins.values()].sort((a,b)=>a[0]-b[0]);
  const ps=raw.map((p,i)=>{let sum=0,x=0;for(let j=Math.max(0,i-18);j<=Math.min(raw.length-1,i+18);j++){const w=Math.exp(-.5*((p[0]-raw[j][0])/.0007)**2);sum+=w;x+=raw[j][1]*w;}return [p[0],x/sum];});
  return lat=>{let a=0,b=ps.length-1;while(b-a>1){const m=(a+b)>>1;if(ps[m][0]<lat)a=m;else b=m;}const p=ps[a],q=ps[b],t=Math.max(0,Math.min(1,(lat-p[0])/(q[0]-p[0]||1)));return [lat,p[1]+(q[1]-p[1])*t];};
 };
 const result={jk:build(596),jt:build(597)};cache.set(routes,result);return result;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function approach(a,b,from,to,pitch){
 const d=distance(a,b),u=Math.hypot(from.x,from.y)||1,v=Math.hypot(to.x,to.y)||1;
 const handle=Math.min(d*.35,pitch*2.5);
 const c={x:a.x+from.x/u*d*.35,y:a.y+from.y/u*d*.35},e={x:b.x-to.x/v*handle,y:b.y-to.y/v*handle};
 return Array.from({length:61},(_,i)=>{const t=i/60,s=1-t;return {x:s*s*s*a.x+3*s*s*t*c.x+3*s*t*t*e.x+t*t*t*b.x,y:s*s*s*a.y+3*s*s*t*c.y+3*s*t*t*e.y+t*t*t*b.y};});
}
export function alignYokohamaCorridors(byLine,gap,project,unproject,routes){
 const {jk,jt}=references(routes);
 const ref=lat=>{const a=jk(lat),b=jt(lat),t=1-smooth(35.458,35.465,lat);return [lat,a[1]+(b[1]-a[1])*t];};
 const at=(line,lat,slot)=>{
  const p=project(line(lat)),a=project(line(lat+.00015)),b=project(line(lat-.00015));
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x+dy/d*slot*gap,y:p.y-dx/d*slot*gap};
 };
 const widen=lat=>1-smooth(35.477,35.505,lat);
 const slot=(id,lat)=>{
  const w=widen(lat),south=1-smooth(35.458,35.465,lat);
  return ({609:-2.5,607:-1.5-w+south*1.5,601:-.5-w+south*1.5,597:.5-w+south*1.5,596:1.5-w,391:2.5-w,72:2.5,365:3.5,35:3.5})[id];
 };
 // JR freight services meet the coastal bundle south of Tsurumi, then JT
 // separates from the Negishi stopping corridor south of Yokohama.
 for(const [id,lo,hi]of [[609,35.496,35.511],[607,35.354107,35.511],[601,35.354107,35.511],[597,35.354107,35.511],
 [596,35.354107,35.511],[391,35.354107,35.478],[72,35.455,35.50794],[365,35.466435,35.470],[35,35.4638,35.466435]]){
  for(const path of byLine.get(id)||[])for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i];if(lat<lo||lat>hi||lng<139.51||lng>139.72)continue;
   const source=project(path[i]),target=at([596,391,72,365,35].includes(id)?jk:ref,lat,slot(id,lat));
   let fade=smooth(lo,lo+.002,lat)*(1-smooth(hi-.002,hi,lat));
   if([607,601,597,596,391].includes(id))fade=1-smooth(hi-.002,hi,lat);
   if(id===609)fade=smooth(lo,35.5015,lat);
   if(id===365)fade=1-smooth(35.4685,35.470,lat);
   if(id===35)fade=smooth(lo,35.465,lat);
   path[i]=unproject({x:source.x+(target.x-source.x)*fade,y:source.y+(target.y-source.y)*fade});
  }
 }
 const spans={};
 const localAt=(name,index)=>{
  const hub=southernHubs[name],slot=hub.slots[index];
  if(name!=='羽沢横浜国大')return at(jk,hub.point[0],slot);
  const c=project(hub.point),a=project([35.4808,139.5845]),b=project([35.4816,139.5878]);
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:c.x-dy/d*slot*gap,y:c.y+dx/d*slot*gap};
 };
 for(const [name,hub]of Object.entries(southernHubs)){
  if(!hub.lines.some(id=>byLine.has(id)))continue;
  const a=localAt(name,0),b=localAt(name,hub.lines.length-1);spans[name]={a,b,distance:distance(a,b)};
  for(let k=0;k<hub.lines.length;k++){
   const id=hub.lines[k],target=localAt(name,k),center=project(hub.point);let best;
   if(name==='川崎'&&id===438)continue;
   const terminal=name==='大船'&&[596,391].includes(id)||name==='横浜'&&[304,365,35].includes(id)||name==='川崎'&&id===438||name==='羽沢横浜国大'&&[609,610].includes(id);
   for(const path of byLine.get(id)||[]){
    const indices=terminal?[0,path.length-1]:path.map((_,i)=>i);
    for(const i of indices){const p=project(path[i]),d=distance(p,center);if(!best||d<best.d)best={path,i,d};}
   }
   if(!best)continue;
   const origin=project(best.path[best.i]),radius=Math.max(gap*5,Math.abs(project([hub.point[0]+.004,hub.point[1]]).y-center.y));
   if(best.d>radius*3)continue;
   if(terminal){
    let ps=best.path.map(project);const reverse=best.i===0;if(reverse)ps.reverse();
    const previous={304:[35.459845,139.616465],365:[35.474148,139.625318],35:[35.461955,139.626485]};
    let hook=ps.length-1;
    if(name==='横浜'&&previous[id]){
     const stop=project(previous[id]);hook=ps.reduce((a,p,i)=>distance(p,stop)<distance(ps[a],stop)?i:a,0);
    }else{
     let length=0;while(hook>0&&length<radius){length+=distance(ps[hook],ps[hook-1]);hook--;}
    }
    const axis=name==='羽沢横浜国大'?{x:-1,y:.3}:(()=>{const a=project(jk(hub.point[0]+.0002)),b=project(jk(hub.point[0]-.0002));return {x:b.x-a.x,y:b.y-a.y};})();
    const direction=(target.x-ps[hook].x)*axis.x+(target.y-ps[hook].y)*axis.y>=0?1:-1;
    const from=hook?{x:ps[hook].x-ps[hook-1].x,y:ps[hook].y-ps[hook-1].y}:{x:target.x-ps[hook].x,y:target.y-ps[hook].y};
    const next=[...ps.slice(0,hook),...approach(ps[hook],target,from,{x:axis.x*direction,y:axis.y*direction},gap)];
    if(reverse)next.reverse();best.path.splice(0,best.path.length,...next.map(unproject));continue;
   }

   for(let i=0;i<best.path.length;i++){
    const p=project(best.path[i]),t=1-smooth(0,radius,distance(p,origin));
    best.path[i]=unproject({x:p.x+(target.x-origin.x)*t,y:p.y+(target.y-origin.y)*t});
   }
  }
 }
 // JN initially leaves Kawasaki beside the JR bundle on its northern side.
 const kawasakiPoint=project(southernHubs.川崎.point);
 const jn=(byLine.get(438)||[]).toSorted((a,b)=>Math.min(distance(project(a[0]),kawasakiPoint),distance(project(a.at(-1)),kawasakiPoint))-Math.min(distance(project(b[0]),kawasakiPoint),distance(project(b.at(-1)),kawasakiPoint))).slice(0,1);
 for(const path of jn){
  const hub=southernHubs.川崎,c=project(hub.point);let points=path.map(project);
  const first=distance(points[0],c)<distance(points.at(-1),c);if(first)points.reverse();
  if(distance(points.at(-1),c)>Math.max(gap*8,Math.abs(project([35.536,139.697]).y-c.y)))continue;
  const shitte=project([35.530975,139.6843]);
  const hook=points.reduce((best,p,i)=>distance(p,shitte)<distance(points[best],shitte)?i:best,0);
  const a=points[hook],b=at(jk,hub.point[0]+.0014,-1.5),end=at(jk,hub.point[0],-1.5);
  const u={x:b.x-Math.abs(project([35.53,139.699]).x-project([35.53,139.696]).x),y:b.y-Math.abs(project([35.534,139.69]).y-project([35.5352,139.69]).y)};
  const cubic=(a,b,from,to)=>{
   const length=distance(a,b),f=Math.hypot(from.x,from.y)||1,t=Math.hypot(to.x,to.y)||1;
   const c={x:a.x+from.x/f*length*.35,y:a.y+from.y/f*length*.35},d={x:b.x-to.x/t*length*.35,y:b.y-to.y/t*length*.35};
   return Array.from({length:41},(_,i)=>{const t=i/40,s=1-t;return {x:s*s*s*a.x+3*s*s*t*c.x+3*s*t*t*d.x+t*t*t*b.x,y:s*s*s*a.y+3*s*s*t*c.y+3*s*t*t*d.y+t*t*t*b.y};});
  };
  const curve=[...cubic(a,u,{x:1,y:0},{x:1,y:0}),...cubic(u,b,{x:1,y:0},{x:end.x-b.x,y:end.y-b.y})];
  for(let lat=hub.point[0]+.0014;lat>hub.point[0];lat-=.0001)curve.push(at(jk,lat,-1.5));curve.push(end);
  const next=[...points.slice(0,hook),...curve];if(first)next.reverse();path.splice(0,path.length,...next.map(unproject));
 }
 // JS branches share the Ofuna stop, so all branch endpoints meet its lane.
 const ofuna=southernHubs.大船,c=project(ofuna.point),target=at(jk,ofuna.point[0],-1);
 for(const path of byLine.get(607)||[])for(const i of [0,path.length-1]){
  const origin=project(path[i]),radius=Math.max(gap*5,Math.abs(project([ofuna.point[0]+.004,ofuna.point[1]]).y-c.y));
  if(distance(origin,c)>radius*2.5)continue;
  for(let j=0;j<path.length;j++){
   const p=project(path[j]),t=1-smooth(0,radius,distance(p,origin));path[j]=unproject({x:p.x+(target.x-origin.x)*t,y:p.y+(target.y-origin.y)*t});
  }
 }
 return spans;
}
