const meters=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500);
const nearest=(path,target)=>path.reduce((best,p,i)=>meters(p,target)<meters(path[best],target)?i:best,0);
export function extendJobanThrough(byLine,gap,project,unproject,blocks){
 const paths=byLine.get(606),ring=byLine.get(595)?.[0];
 if(!paths?.length||!ring)return;
 const nippori=[35.72801,139.771505],shinagawa=[35.62768,139.737982];
 const north=nearest(ring,nippori),south=nearest(ring,shinagawa);
 let section=ring.slice(Math.min(north,south),Math.max(north,south)+1).map(point=>[...point]);
 if(north>south)section.reverse();
 const spine=section.map(project);
 const lanes=new Map();
 for(const [line,slot]of [[595,-2],[596,-1],[597,0],[606,1],[435,2],[354,2],[601,-3]]){
  const lane=spine.map((p,i)=>{
   const a=spine[Math.max(0,i-1)],b=spine[Math.min(spine.length-1,i+1)];
   const dx=b.x-a.x,dy=b.y-a.y,size=Math.hypot(dx,dy)||1;
   return unproject({x:p.x+dy/size*slot*gap,y:p.y-dx/size*slot*gap});
  });
  lanes.set(line,lane);
  if(line===606)continue;
  for(const path of byLine.get(line)||[]){
   let upper=[354,601].includes(line)?nearest(section,[35.681085,139.767]):0;
   let lower=line===435?nearest(section,[35.681085,139.767]):section.length-1;
   let from=nearest(path,section[upper]),to=nearest(path,section[lower]);
   if(meters(path[from],section[upper])>700){upper=nearest(section,path[from]);from=nearest(path,section[upper]);}
   if(meters(path[to],section[lower])>700){lower=nearest(section,path[to]);to=nearest(path,section[lower]);}
   if(from===to)continue;
   if(meters(path[from],section[upper])>700||meters(path[to],section[lower])>700)continue;
   const forward=from<to;
   const replacement=lane.slice(upper,lower+1);
   const start=project(replacement[0]),end=project(replacement.at(-1));
   const originalStart=project(path[from]),originalEnd=project(path[to]);
   const step=forward?1:-1;
   for(const [index,direction,origin,target]of [[from,-step,originalStart,start],[to,step,originalEnd,end]]){
    for(let i=index+direction;i>=0&&i<path.length;i+=direction){
     const p=project(path[i]);
     const d=Math.hypot(p.x-origin.x,p.y-origin.y);
     const reach=Math.max(gap*5,Math.abs(project([section[upper][0]+.002,section[upper][1]]).y-origin.y));
     if(d>=reach)break;
     const t=1-d/reach,blend=t*t*(3-2*t);
     path[i]=unproject({x:p.x+(target.x-origin.x)*blend,y:p.y+(target.y-origin.y)*blend});
    }
   }
   if(!forward)replacement.reverse();
   path.splice(Math.min(from,to),Math.abs(from-to)+1,...replacement);
  }
 }
 // Yokosuka and Sobu rapid meet at the same newly compacted Tokyo lane.
 const tokyoIndex=nearest(section,[35.681085,139.767]);
 const yokosuka=project(lanes.get(601)[tokyoIndex]);
 for(const path of byLine.get(602)||[]){
  const start=project(path[0]),end=project(path.at(-1));
  const index=Math.hypot(start.x-yokosuka.x,start.y-yokosuka.y)<Math.hypot(end.x-yokosuka.x,end.y-yokosuka.y)?0:path.length-1;
  const origin=project(path[index]),step=index===0?1:-1;
  for(let i=index;i>=0&&i<path.length;i+=step){
   const p=project(path[i]),d=Math.hypot(p.x-origin.x,p.y-origin.y);
   const reach=Math.max(gap*5,Math.abs(project([35.684,139.767]).y-yokosuka.y));
   if(d>=reach)break;
   const t=1-d/reach,blend=t*t*(3-2*t);
   path[i]=unproject({x:p.x+(yokosuka.x-origin.x)*blend,y:p.y+(yokosuka.y-origin.y)*blend});
  }
 }
 const joban=lanes.get(606),original=paths[0],connection=nearest(original,nippori);
 const junction=project(joban[0]),old=project(original[connection]);
 for(let i=connection;i<original.length;i++){
  const p=project(original[i]),distance=meters(original[i],nippori);
  const t=Math.max(0,1-distance/300),blend=t*t*(3-2*t);
  if(!blend)break;
  original[i]=unproject({x:p.x+(junction.x-old.x)*blend,y:p.y+(junction.y-old.y)*blend});
 }
 paths[0]=[...joban.toReversed(),...original.slice(connection+1)];
 // Keisei retains its own route and only approaches the shared Nippori block.
 const keiseiTarget=project(lanes.get(435)[0]);
 keiseiTarget.x+=gap;
 for(const path of byLine.get(65)||[]){
  const index=nearest(path,nippori),origin=project(path[index]);
  const stationPoint=[...path[index]];
  if(meters(path[index],nippori)>500)continue;
  path.forEach((point,i)=>{
   const t=Math.max(0,1-meters(point,stationPoint)/250),blend=t*t*(3-2*t);
   const p=project(point);
   if(blend)path[i]=unproject({x:p.x+(keiseiTarget.x-origin.x)*blend,y:p.y+(keiseiTarget.y-origin.y)*blend});
  });
 }
 for(const [name,block]of Object.entries(blocks)){
  if(!block)continue;
  const point=unproject({x:(block.a.x+block.b.x)/2,y:(block.a.y+block.b.y)/2});
  const target=lanes.get(435)[nearest(section,point)];
  block.b=project(target);
  if(name==='ueno'||name==='nippori')block.a=project(lanes.get(595)[nearest(section,point)]);
  if(name==='nippori')block.b=keiseiTarget;
  if(name==='shinagawa'){
   const station=project(shinagawa);
   const track=(byLine.get(595)||[]).flat().filter(([lat,lng])=>lat>35.623&&lat<35.633&&lng>139.735&&lng<139.745);
   const sample=latitude=>track.reduce((best,p)=>Math.abs(p[0]-latitude)<Math.abs(best[0]-latitude)?p:best);
   let above=project(sample(shinagawa[0]+.0007));
   let below=project(sample(shinagawa[0]-.0007));
   if(Math.hypot(below.x-above.x,below.y-above.y)<.001){
    const stationIndex=nearest(section,shinagawa);
    above=spine[Math.max(0,stationIndex-2)];
    below=spine[Math.min(spine.length-1,stationIndex+2)];
   }
   const dx=below.x-above.x,dy=below.y-above.y,length=Math.hypot(dx,dy)||1;
   const normal={x:-dy/length,y:dx/length};
   block.platformNormal=normal;
   for(const side of ['a','b']){
    const distance=(block[side].x-station.x)*normal.x+(block[side].y-station.y)*normal.y;
    block[side]={x:station.x+normal.x*distance,y:station.y+normal.y*distance};
   }
  }
  block.distance=Math.hypot(block.b.x-block.a.x,block.b.y-block.a.y);
 }
 const fragments=[];
 for(const path of byLine.get(410)||[]){
  let fragment=[];
  for(const point of path){
   if(point[0]<original.at(-1)[0]){if(fragment.length>1)fragments.push(fragment);fragment=[];}
   else fragment.push(point);
  }
  if(fragment.length>1)fragments.push(fragment);
 }
 byLine.set(410,fragments);
}
