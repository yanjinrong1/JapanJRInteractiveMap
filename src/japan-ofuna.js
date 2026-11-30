// Keep the regional bends in the source track, including the non-monotone
// Negishi coast. Latitude alone cannot parameterize this railway.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function alignOfunaGeography(byLine,gap,project,unproject,routes,{inlandEntry,approach}){
 const source=id=>routes.filter(r=>(r.line??r[0])===id).map(r=>(r.points??r[3]).map(p=>p.slice(0,2)));
 const closest=(ps,p)=>ps.reduce((a,q,i)=>distance(q,p)<distance(ps[a],p)?i:a,0);
 const ofuna=[35.354107,139.53123];
 function section(id,start,end){
  const a=project(start),b=project(end);let best;
  for(const raw of source(id)){const ps=raw.map(project),i=closest(ps,a),j=closest(ps,b),d=distance(ps[i],a)+distance(ps[j],b);if(!best||d<best.d)best={ps,i,j,d};}
  if(!best)return [];
  const {ps,i,j}=best,part=ps.slice(Math.min(i,j),Math.max(i,j)+1);if(i>j)part.reverse();
  return part;
 }
 const metres=distance(project(ofuna),project([ofuna[0]+.001,ofuna[1]]))/111.32;
 function spine(raw){
  const lengths=[0];for(let i=1;i<raw.length;i++)lengths.push(lengths.at(-1)+distance(raw[i-1],raw[i]));
  const total=lengths.at(-1),count=Math.max(2,Math.ceil(total/(35*metres))),ps=[];let j=1;
  for(let i=0;i<=count;i++){
   const s=total*i/count;while(j<raw.length-1&&lengths[j]<s)j++;
   const a=raw[j-1],b=raw[j],t=(s-lengths[j-1])/(lengths[j]-lengths[j-1]||1);ps.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  }
  // A small physical smoothing window rounds track sampling noise, without
  // replacing kilometres of curved railway with station-to-station chords.
  const sigma=Math.max(1.5,gap/(35*metres)*1.25),window=Math.min(24,Math.ceil(sigma*3));
  const smooth=ps.map((p,i)=>{let x=0,y=0,w=0;for(let k=Math.max(0,i-window);k<=Math.min(count,i+window);k++){const v=Math.exp(-.5*((k-i)/sigma)**2);x+=ps[k].x*v;y+=ps[k].y*v;w+=v;}const t=ease(Math.min(i,count-i)/window);return {x:p.x+(x/w-p.x)*t,y:p.y+(y/w-p.y)*t};});
  return {ps:smooth,total};
 }
 const north=spine(section(597,[35.4545,139.6105],ofuna));
 north.ps[north.ps.length-1]=project(ofuna);
 const tail=north.ps.at(-1),before=north.ps.at(-4),axis={x:tail.x-before.x,y:tail.y-before.y},axisLength=Math.hypot(axis.x,axis.y)||1;
 const platform=slot=>({x:tail.x+axis.y/axisLength*slot*gap,y:tail.y-axis.x/axisLength*slot*gap});
 function offset(ref,slots){
  return ref.ps.map((p,i)=>{
   const a=ref.ps[Math.max(0,i-2)],b=ref.ps[Math.min(ref.ps.length-1,i+2)],d=distance(a,b)||1;
   const t=i/(ref.ps.length-1),slot=typeof slots==='function'?slots(t):slots;
   return {x:p.x+(b.y-a.y)/d*slot*gap,y:p.y-(b.x-a.x)/d*slot*gap};
  });
 }
 const reach=1200*metres;
 function rewrite(id,raw,slots,{first,last,entry,fadeStart=0,fadeEnd=0}={}){
  if(raw.length<2)return;
  const ref=spine(raw),points=offset(ref,slots),start=raw[0],end=raw.at(-1);
  if(first)points[0]=first;if(last)points[points.length-1]=last;
  for(const path of byLine.get(id)||[]){
   let ps=path.map(project),i=closest(ps,entry??start),j=closest(ps,end);
   if(i===j||distance(ps[i],entry??start)>reach||distance(ps[j],end)>reach)continue;
   const reverse=i>j;if(reverse){ps.reverse();i=ps.length-1-i;j=ps.length-1-j;}
   const a=ps[i],b=ps[j],next=points.map((p,k)=>{
    const t=k/(points.length-1),from=fadeStart?1-ease(t*ref.total/(fadeStart*metres)):0,to=fadeEnd?1-ease((1-t)*ref.total/(fadeEnd*metres)):0;
    return {x:p.x+(a.x-points[0].x)*from+(b.x-points.at(-1).x)*to,y:p.y+(a.y-points[0].y)*from+(b.y-points.at(-1).y)*to};
   });
   if (entry && i > 0) {
    const from={x:a.x-ps[i-1].x,y:a.y-ps[i-1].y};
    const to={x:next[1].x-next[0].x,y:next[1].y-next[0].y};
    next.unshift(...approach(a,next[0],from,to,Infinity).slice(0,-1));
   }
   const result=[...ps.slice(0,i),...next,...ps.slice(j+1)];if(reverse)result.reverse();path.splice(0,path.length,...result.map(unproject));
  }
 }
 const northRaw=section(597,[35.4545,139.6105],ofuna);northRaw[northRaw.length-1]=project(ofuna);
 for(const [id,a,b]of [[607,-2.5,-1],[601,-1.5,0],[597,-.5,1]])rewrite(id,northRaw,t=>a+(b-a)*ease(t/.12),{last:platform(b),entry:inlandEntry(a)});
 const coast=section(596,[35.4545,139.627],ofuna);coast[coast.length-1]=project(ofuna);
 for(const [id,slot]of [[596,2],[391,3]]) {
  // The shared tracks sit between the two service strokes. Fan back out only
  // at the station approaches, where the corridor has assigned platform lanes.
  rewrite(id,coast,t=>slot-2.5*ease(t/.045)*ease((1-t)/.045),{last:platform(slot),fadeStart:650});
 }
 const west=section(433,ofuna,[35.2561,139.15576]);west[0]=project(ofuna);
 for(const [id,startSlot,slot]of [[607,-1,-.5],[433,1,.5]])rewrite(id,west,t=>slot+(startSlot-slot)*(1-ease(t/.035)),{first:platform(startSlot)});
 const south=section(601,ofuna,[35.29739,139.57837]);south[0]=project(ofuna);
 for(const [id,startSlot,slot]of [[607,-1,-.5],[601,0,.5]])rewrite(id,south,t=>slot+(startSlot-slot)*(1-ease(t/.08)),{first:platform(startSlot)});
 return platform;
}
