// Shared geographical spines, with lane pitch supplied in screen pixels.
const blend=(a,b,x)=>{let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const cache=new WeakMap();
function references(routes){
 if(cache.has(routes))return cache.get(routes);
 const line=id=>routes.filter(r=>(r.line??r[0])===id).flatMap(r=>r.points??r[3]);
 const build=(ps)=>{
  const bins=new Map();for(const p of ps){const key=Math.round(p[0]*20000);if(!bins.has(key)||p[1]<bins.get(key)[1])bins.set(key,p);}
  const original=[...bins.values()].sort((p,q)=>p[0]-q[0]);
  const a=original.map((p,i)=>{let sum=0,x=0;for(let j=Math.max(0,i-20);j<=Math.min(original.length-1,i+20);j++){const w=Math.exp(-.5*((original[j][0]-p[0])/.0006)**2);sum+=w;x+=original[j][1]*w;}return [p[0],x/sum];});
  return lat=>{
   if(a.length<2)return [lat,139.68];let lo=0,hi=a.length-1;
   while(hi-lo>1){const m=(hi+lo)>>1;if(a[m][0]<lat)lo=m;else hi=m;}
   const p=a[lo],q=a[hi],t=Math.max(0,Math.min(1,(lat-p[0])/(q[0]-p[0]||1)));
   return [lat,p[1]+(q[1]-p[1])*t];
  };
 };
 const freight=build(line(607).filter(([lat,lng])=>lat>35.495&&lat<35.624&&lng>139.64&&lng<139.74));
 const coastal=build(line(596).filter(([lat,lng])=>lat>35.49&&lat<35.633&&lng>139.66&&lng<139.755));
 const result={freight,coastal};cache.set(routes,result);return result;
}
export function alignSouthernCorridors(byLine,gap,project,unproject,routes){
 const {freight,coastal}=references(routes);
 const center=lat=>{
  const a=freight(lat),b=coastal(lat),t=1-blend(35.514,35.533,lat);
  return [lat,a[1]+(b[1]-a[1])*t];
 };
 const at=(ref,lat,slot)=>{
  const p=project(ref(lat)),a=project(ref(lat+.00015)),b=project(ref(lat-.00015));
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
  return {x:p.x+dy/d*slot*gap,y:p.y-dx/d*slot*gap};
 };
 const specs=[[609,-1,-2.5,35.505,35.61975,center],[607,0,-1.5,35.499,35.61975,center],[601,1,-.5,35.499,35.612,center],

 [384,1,1,35.6135,35.61975,freight],[595,2,2,35.617,35.61975,freight]];
 for(const [id,upper,lower,south,north,ref]of specs)for(const path of byLine.get(id)||[]){
  for(let i=0;i<path.length;i++){
   const [lat,lng]=path[i];if(lat<south||lat>north||lng<139.64||lng>139.76)continue;
   const slot=upper+(lower-upper)*(1-blend(35.514,35.533,lat)),target=at(ref,lat,slot),p=project(path[i]);
   // Geographic transitions remain long enough at every zoom; no distance threshold.
   let fade=blend(south,south+.0015,lat)*(1-blend(north-.001,north,lat));
   if([384,595,607,609].includes(id))fade=blend(south,south+.0015,lat);
   if([597,596].includes(id))fade=blend(south,south+.0015,lat)*(1-blend(35.622,35.624,lat));
   path[i]=unproject({x:p.x+(target.x-p.x)*fade,y:p.y+(target.y-p.y)*fade});
  }
 }
 // Replace complete junction intervals, rather than moving only the points
 // that happen to fall inside a geographical box.
 const bezier=(a,b,from,to)=>{
  const length=Math.hypot(b.x-a.x,b.y-a.y),u=Math.hypot(from.x,from.y)||1,v=Math.hypot(to.x,to.y)||1;
  const c={x:a.x+from.x/u*length*.35,y:a.y+from.y/u*length*.35},d={x:b.x-to.x/v*length*.35,y:b.y-to.y/v*length*.35};
  return Array.from({length:41},(_,i)=>{const t=i/40,s=1-t;return {x:s*s*s*a.x+3*s*s*t*c.x+3*s*t*t*d.x+t*t*t*b.x,y:s*s*s*a.y+3*s*s*t*c.y+3*s*t*t*d.y+t*t*t*b.y};});
 };
 const delta=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
 const rewrite=(id,north,south,curve,terminal)=>{
  for(const path of byLine.get(id)||[]){
   let ps=path.map(project);const n=project(north),s=project(south);
   const nearest=p=>ps.reduce((a,b,i)=>Math.hypot(b.x-p.x,b.y-p.y)<Math.hypot(ps[a].x-p.x,ps[a].y-p.y)?i:a,0);
   let a=nearest(n),b=nearest(s),reach=Math.abs(project([35.6,139.74]).x-project([35.6,139.72]).x);
   if(a===b||Math.hypot(ps[a].x-n.x,ps[a].y-n.y)>reach||Math.hypot(ps[b].x-s.x,ps[b].y-s.y)>reach)continue;
   const reverse=a>b;if(reverse){ps.reverse();a=ps.length-1-a;b=ps.length-1-b;}
   if(id===384&&Math.hypot(ps[0].x-n.x,ps[0].y-n.y)<reach)a=0;
   if(terminal==='north')a=0;
   if(terminal==='south')b=ps.length-1;
   const points=curve(ps[a],ps[b],delta(ps[Math.max(0,a-1)],ps[a]),delta(ps[b],ps[Math.min(ps.length-1,b+1)]));
   const next=[...ps.slice(0,a),...points,...ps.slice(b+1)];if(reverse)next.reverse();path.splice(0,path.length,...next.map(unproject));
  }
 };
 const samples=(north,south,id,ref=freight)=>{
  const ps=[];for(let lat=north;lat>south;lat-=.00015){const slot=id===601?1-1.5*(1-blend(35.514,35.533,lat)):id;ps.push(at(ref,lat,slot));}ps.push(at(ref,south,id===601?-.5:id));return ps;
 };
 for(const [id,upper,lower]of [[597,-.5,.5],[596,.5,1.5]])rewrite(id,[35.62768,139.737982],[35.498,139.666],(a,b,from,to)=>{
  const ps=[];for(let lat=35.623;lat>35.500;lat-=.00015){const slot=upper+(lower-upper)*(1-blend(35.514,35.533,lat));ps.push(at(coastal,lat,slot));}
  return [...bezier(a,ps[0],{x:0,y:1},delta(ps[0],ps[1])),...ps,...bezier(ps.at(-1),b,delta(ps.at(-2),ps.at(-1)),to)];
 });
 rewrite(595,[35.61975,139.727895],[35.62768,139.737982],(a,b,from,to)=>{
  const ps=samples(35.61975,35.6160,2);return [...ps,...bezier(ps.at(-1),b,delta(ps.at(-2),ps.at(-1)),to)];
 });
 rewrite(384,[35.61975,139.727895],[35.620,139.7505],(a,b,from,to)=>{
  const ps=samples(35.61975,35.615,1),oimachi=project([35.607699,139.73415]),seaside=project([35.6098,139.7496]);
  const east={x:1,y:0},north={x:0,y:-1};
  return [...ps,...bezier(ps.at(-1),oimachi,delta(ps.at(-2),ps.at(-1)),east),...bezier(oimachi,seaside,east,north),...bezier(seaside,b,north,to)];
 });
 const shinagawa=project([35.62768,139.737982]);
 const shinkansenPoints=(byLine.get(354)||[]).flat().map(project);
 const shinkansenPin=shinkansenPoints.length?shinkansenPoints.reduce((a,b)=>Math.hypot(a.x-shinagawa.x,a.y-shinagawa.y)<Math.hypot(b.x-shinagawa.x,b.y-shinagawa.y)?a:b):shinagawa;
 // The fixed station anchor also removes a nearest-point reversal immediately
 // before the old splice at low zooms.
 rewrite(354,[35.639,139.740],[35.566,139.650],(a,b,from,to)=>{
  const ps=samples(35.610,35.568,2),pin=shinkansenPin;
  return [...bezier(a,pin,from,{x:0,y:1}),...bezier(pin,ps[0],{x:0,y:1},delta(ps[0],ps[1])),...ps,...bezier(ps.at(-1),b,delta(ps.at(-2),ps.at(-1)),to)];
 });
 rewrite(601,[35.62768,139.737982],[35.497,139.666],(a,b,from,to)=>{
  const ps=samples(35.610,35.501,601,center);return [...bezier(a,ps[0],{x:0,y:1},delta(ps[0],ps[1])),...ps,...bezier(ps.at(-1),b,delta(ps.at(-2),ps.at(-1)),to)];
 });
 const station=35.61975;
 const north=35.6228,south=35.61865;
 // Rebuild the approaches together. The Rinkai terminal lane opens out of
 // the three-track spacing on the north side and shares the station tangent.
 for(const [id,slot,terminal]of [[600,-1,'south'],[609,-1,'north'],[607,0],[384,1,'north'],[595,2]]){
  const first=terminal==='north'?station:north;
  const last=terminal==='south'?station:south;
  const lane=lat=>at(freight,lat,slot-(id===595?blend(station+.00008,35.62115,lat):0));
  const section=[first,station,last];
  const points=[];
  for(let i=0;i<section.length-1;i++){
   const from=section[i],to=section[i+1];
   if(from===to)continue;
   const steps=Math.ceil((from-to)/.00006);
   for(let j=0;j<steps;j++)points.push(lane(from+(to-from)*j/steps));
  }
  points.push(lane(last));
  const approachNorth=terminal==='north'?station:north+.0006;
  const approachSouth=terminal==='south'?station:south-.00065;
  rewrite(id,freight(approachNorth),freight(approachSouth),(a,b,from,to)=>[
   ...(terminal==='north'?[]:bezier(a,points[0],from,delta(points[0],points[1])).slice(0,-1)),
   ...points,
   ...(terminal==='south'?[]:bezier(points.at(-1),b,delta(points.at(-2),points.at(-1)),to).slice(1))
  ],terminal);
 }
 const a=at(freight,station,-1),b=at(freight,station,2);
 const platformNormal={x:(b.x-a.x)/(3*gap),y:(b.y-a.y)/(3*gap)};
 return {a,b,distance:3*gap,platformNormal};
}
