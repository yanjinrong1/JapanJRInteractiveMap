const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const unit=v=>{const d=Math.hypot(v.x,v.y)||1;return {x:v.x/d,y:v.y/d};};
const delta=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function curve(a,b,from,to,gap){
 const d=length(a,b),u=unit(from),v=unit(to),c={x:a.x+u.x*d/3,y:a.y+u.y*d/3},e={x:b.x-v.x*d/3,y:b.y-v.y*d/3};
 const count=Math.max(8,Math.ceil(d/Math.max(2,gap*.2)));
 return Array.from({length:count+1},(_,i)=>{const t=i/count,s=1-t;return {x:s*s*s*a.x+3*s*s*t*c.x+3*s*t*t*e.x+t*t*t*b.x,y:s*s*s*a.y+3*s*s*t*c.y+3*s*t*t*e.y+t*t*t*b.y};});
}
// This is a geometry rule, independent of station names, operators and routes.
// Each bar supplies its actual width/depth; tracks leave the face normally
// before their own, tangent-continuous transition back to the railway.
export function alignPlatformApproaches(byLine,platforms,gap,project,unproject){
 if(!gap)return [];
 const cell=Math.max(24,gap*5),records=new Map(),indexes=new Map(),rules=new Map();
 for(const rule of platforms){
  const {a,b}=rule.span||{};if(!a||!b||length(a,b)<gap*.5)continue;
  const key=[a.x,a.y,b.x,b.y].map(x=>Math.round(x*100)).join(':');
  if(!rules.has(key))rules.set(key,{...rule,lines:new Set(rule.lines)});
  else{const old=rules.get(key);for(const id of rule.lines)old.lines.add(id);old.depth=Math.max(old.depth,rule.depth);}
 }
 function index(id){
  if(indexes.has(id))return indexes.get(id);const grid=new Map();indexes.set(id,grid);
  for(const path of byLine.get(id)||[]){
   const ps=path.map(project),s=[0];for(let i=1;i<ps.length;i++)s.push(s.at(-1)+length(ps[i-1],ps[i]));
   const record={id,path,ps,s,tasks:[]};records.set(path,record);
   for(let i=1;i<ps.length;i++){
    const a=ps[i-1],b=ps[i];
    for(let x=Math.floor(Math.min(a.x,b.x)/cell);x<=Math.floor(Math.max(a.x,b.x)/cell);x++)for(let y=Math.floor(Math.min(a.y,b.y)/cell);y<=Math.floor(Math.max(a.y,b.y)/cell);y++){
     const key=x+':'+y;if(!grid.has(key))grid.set(key,[]);grid.get(key).push({record,i});
    }
   }
  }
  return grid;
 }
 for(const rule of rules.values()){
  const {a,b}=rule.span,u=unit(delta(a,b)),n={x:-u.y,y:u.x},width=length(a,b),c=lerp(a,b,.5),hits=new Map();
  for(const id of rule.lines){
   const grid=index(id),seen=new Set();
   for(let x=Math.floor((Math.min(a.x,b.x)-gap)/cell);x<=Math.floor((Math.max(a.x,b.x)+gap)/cell);x++)for(let y=Math.floor((Math.min(a.y,b.y)-gap)/cell);y<=Math.floor((Math.max(a.y,b.y)+gap)/cell);y++)for(const item of grid.get(x+':'+y)||[]){
    const {record,i}=item,key=record.path;if(!seen.has(key))seen.add(key);
    const p=record.ps[i-1],q=record.ps[i];
    let v=dot(delta(c,p),n),w=dot(delta(c,q),n);if(Math.abs(v)<1e-5)v=0;if(Math.abs(w)<1e-5)w=0;
    if(v*w>1e-12||Math.abs(w-v)<1e-10)continue;
    const t=Math.max(0,Math.min(1,-v/(w-v))),pin=lerp(p,q,t),along=dot(delta(c,pin),u);
    if(Math.abs(along)>width/2+gap*.65)continue;
    const s=record.s[i-1]+length(p,pin),score=(Math.min(Math.abs(v),Math.abs(w))<1e-5?0:gap*10)+Math.abs(along);
    if(!hits.has(record)||score<hits.get(record).score)hits.set(record,{pin,s,n,depth:rule.depth||gap,score,span:rule.span});
   }
  }
  for(const [record,hit]of hits)record.tasks.push(hit);
 }
 const changed=[];
 for(const record of records.values()){
  const {ps,s}=record,tasks=record.tasks.sort((a,b)=>a.s-b.s).filter((p,i,all)=>!i||p.s-all[i-1].s>gap*.05);
  if(!tasks.length)continue;
  const sample=position=>{let lo=0,hi=s.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(s[m]<position)lo=m;else hi=m;}return {point:lerp(ps[lo],ps[hi],(position-s[lo])/(s[hi]-s[lo]||1)),index:lo,tangent:delta(ps[lo],ps[hi])};};
  let result=[],cursor=0;
  for(let k=0;k<tasks.length;k++){
   const task=tasks[k],{pin,n}=task,L=task.depth/2+gap*.8,reach=L+gap*3;
   const lo=k?(tasks[k-1].s+task.s)/2:0,hi=k+1<tasks.length?(tasks[k+1].s+task.s)/2:s.at(-1);
   const left=sample(Math.max(lo,task.s-reach)),right=sample(Math.min(hi,task.s+reach));
   const hasLeft=task.s-lo>gap*.02&&!(k===0&&task.s<L/.7),hasRight=hi-task.s>gap*.02&&!(k===tasks.length-1&&s.at(-1)-task.s<L/.7);
   let leftSign=Math.sign(dot(delta(pin,left.point),n))||-1,rightSign=Math.sign(dot(delta(pin,right.point),n))||1;
   if(hasLeft&&hasRight&&leftSign===rightSign){
    const travel=Math.sign(dot(delta(left.point,right.point),n))||rightSign;leftSign=-travel;rightSign=travel;
   }
   const straight=(sign,available)=>{
    const distance=Math.min(L,available*.7);
    return {x:pin.x+n.x*sign*distance,y:pin.y+n.y*sign*distance};
   };
   const a=straight(leftSign,task.s-lo),b=straight(rightSign,hi-task.s);
   const straightPoints=(a,b)=>{const count=Math.max(1,Math.ceil(length(a,b)/Math.max(1,gap*.25)));return Array.from({length:count+1},(_,i)=>lerp(a,b,i/count));};
   result.push(...ps.slice(cursor,hasLeft?left.index+1:0));
   if(hasLeft)result.push(...curve(left.point,a,left.tangent,delta(a,pin),gap),...straightPoints(a,pin));
   else result.push(pin);
   if(hasRight)result.push(...straightPoints(pin,b),...curve(b,right.point,delta(pin,b),right.tangent,gap));
   cursor=hasRight?right.index+1:ps.length;
   changed.push({pin,normal:n,before:hasLeft?a:null,after:hasRight?b:null,depth:task.depth,line:record.id,span:task.span});
  }
  result.push(...ps.slice(cursor));record.path.splice(0,record.path.length,...result.map(unproject));
 }
 return changed;
}
