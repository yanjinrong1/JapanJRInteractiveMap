import {batch06PlatformIntersects,platformFrame} from './japan-batch06-platforms.js';
import {batch06RevisionStations} from './japan-batch06-revision-stations.js';

export const batch06RevisionHubs=Object.fromEntries(Object.entries(batch06RevisionStations)
 .map(([id,hub])=>[id,{...hub,lines:hub.lanes.flat()}]));
export const batch06RevisionAliases=new Map([
 ['001991','001993'],['004090','004086'],['004118','004116'],
]);
export const batch06RevisionLabels={
 '001993':'南富山・南富山駅前',
 '004086':'京王永山・小田急永山',
 '004116':'京王多摩センター・小田急多摩センター',
};

const revisedServices={
 '000095':{add:[517]},
 '000367':{add:[518]},
 '001712':{add:[408],remove:[409]},
 '001993':{add:[493]},
 '004086':{add:[205]},
 '004116':{add:[205]},
};
export function applyBatch06RevisionStation(station,groups){
 const services=revisedServices[station.id];
 if(!services)return;
 const {add,remove=[]}=services;
 station.lines=[...new Set([...station.lines.filter(line=>!remove.includes(line)),...add])];
 // Keep underlying platforms, including the independently searchable aliases.
 if(remove.length)for(const group of groups)for(const line of remove){
  if(group.lines.delete(line))for(const replacement of add)group.lines.add(replacement);
 }
}

function trackAt(path,flatten,reach,screenReach=0){
 let intersection,terminal,nearest;
 const coordinates=path.map(flatten);
 for(let i=1;i<coordinates.length;i++){
  const a=coordinates[i-1],b=coordinates[i],ds=b.s-a.s,dv=b.v-a.v;
  const length=ds*ds+dv*dv;
  if(!length)continue;
  const u=Math.max(0,Math.min(1,-(a.s*ds+a.v*dv)/length));
  const s=a.s+u*ds,v0=a.v+u*dv,d=Math.hypot(s,v0);
  if(d<(nearest?.distance??Infinity))nearest={s,v:v0,distance:d};
  if(Math.abs(ds)<.59*Math.hypot(ds,dv)||!ds)continue;
  const t=-a.s/ds;
  if(t<0||t>1)continue;
  const v=a.v+t*dv;
  if(Math.abs(v)<Math.max(185,screenReach)&&(!intersection||Math.abs(v)<Math.abs(intersection.v)))intersection={s:0,v};
 }
 for(const end of [coordinates[0],coordinates.at(-1)]){
  const distance=Math.hypot(end.s,end.v);
  if(Math.abs(end.s)>Math.max(Math.min(205,reach*.56),screenReach)||distance>Math.max(240,screenReach))continue;
  if(!terminal||distance<Math.hypot(terminal.s,terminal.v))terminal=end;
 }
 const station=intersection??terminal??(nearest?.distance<Math.max(Math.min(210,reach*.64),screenReach)?nearest:null);
 return station&&Math.abs(station.v)<Math.max(245,screenReach)?{path,coordinates,station}:null;
}

// Keep the surveyed side on approaches with known parallel track. End the
// constraint before each corridor's physical divergence.
const parallelApproaches={
 '000102':[-850,0],
 '000364':[-2800,1650],
 '000429':[-1500,185],
 '000733':[-1250,285],
 '000783':[-520,120],
 '001067':[-190,730],
 '001489':[-1120,4900],
 '001600':[-1330,100],

 '001717':[-520,500],
 '001629':[-660,950],
 '002188':[-160,500],
 '002301':[-160,680],
 '002392':[-1800,1840],
 '002923':[-240,1250],
 '002258':[-720,1150],
 '002984':[-565,165],

 '004086':[-1880,1520],
 '004116':[-580,580],
};

const smoothTransition=t=>{
 const u=Math.max(0,Math.min(1,t));
 return u*u*u*(10+u*(-15+6*u));
};

function constrainParallel(track,references,frame,separation,unproject,[start,end],{searchWidth=155,alignment=.7,localNormal=false,smooth=false}={}){
 if(!separation||end<=start)return;
 const bases=references.map(path=>path.map(frame.flatten));

 const side=Math.sign(separation);
 track.path.forEach((point,index)=>{
  const {s,v}=frame.flatten(point);
  if(s<start||s>end)return;
  let delta,sectionScale=1,shift=0;
  const minimum=Math.abs(separation)*(smooth ? .94 : .72);
  for(const base of bases)for(let i=1;i<base.length;i++){
   const a=base[i-1],b=base[i],d=b.s-a.s;
   const length=Math.hypot(d,b.v-a.v);
   if(!d||Math.abs(d)<alignment*length)continue;
   const t=(s-a.s)/d;
   if(t<0||t>1)continue;
   const lateral=v-(a.v+t*(b.v-a.v));
   const scale=localNormal?Math.hypot(d,b.v-a.v)/Math.abs(d):1;
   const normal=lateral/scale;
   if(smooth){
    const range=smoothTransition((searchWidth-Math.abs(lateral))/(searchWidth*.32));
    const direction=smoothTransition((Math.abs(d)/length-alignment)/.2);
    const shortfall=minimum-side*normal;
    const correction=.5*(shortfall+Math.hypot(shortfall,3));
    shift=Math.max(shift,correction*scale*range*direction);
   }else if(Math.abs(lateral)<searchWidth&&(delta===undefined||side*normal<side*delta)){
    delta=normal;
    sectionScale=scale;
   }
  }
  if(smooth){
   const taper=Math.min(320,(end-start)*.30);
   const fade=smoothTransition(Math.min(s-start,end-s)/taper);
   if(shift*fade>.015)track.path[index]=unproject(frame.world(s,v+side*shift*fade));
   return;
  }
  if(delta===undefined)return;
  const fade=Math.min(1,(s-start)/175,(end-s)/175);
  const shortfall=minimum-side*delta;
  // Smooth maximum keeps the curves on their surveyed sides without placing
  // a kink where the available geographic spacing reaches the diagram gap.
  const correction=.5*(shortfall+Math.hypot(shortfall,4));
  if(correction>.1)track.path[index]=unproject(frame.world(s,v+side*correction*sectionScale*fade*fade*(3-2*fade)));
 });
}

function alignTrack(track,frame,target,unproject,reach){
 const {path,coordinates,station}=track;
 const next=[];
 const rewrite=({s,v},original)=>{
  const t=Math.abs(s-station.s)/reach;
  const across=Math.abs(v-station.v)/Math.max(130,reach);
  if(t>=1||across>=1)return original;
  const influence=(1-t*t)**2*(1-across*across)**2;
  // A short central straight section matches the platform tangent. Allow
  // steep terminal curves to use their original curvature outside the stop.
  const tangent=Math.min(1,Math.abs(s-station.s)/100);
  const straighten=(1-tangent*tangent)**2*12*Math.tanh((v-station.v)/12);
  return unproject(frame.world(s-station.s*influence,v+(target-station.v)*influence-straighten));
 };
 for(let i=0;i<path.length;i++){
  const b=coordinates[i],a=coordinates[i-1];
  if(a&&Math.min(a.s,b.s)<station.s+reach&&Math.max(a.s,b.s)>station.s-reach){
   const steps=Math.max(1,Math.ceil(Math.hypot(b.s-a.s,b.v-a.v)/12));
   for(let j=1;j<steps;j++){
    const t=j/steps;
    const point=rewrite({s:a.s+t*(b.s-a.s),v:a.v+t*(b.v-a.v)});
    if(point)next.push(point);
   }
  }
  next.push(rewrite(b,path[i]));
 }
 path.splice(0,path.length,...next);
}

function joinAtPlatform(path,frame,target,unproject,smooth){
 const score=point=>{
  const {s,v}=frame.flatten(point);
  return Math.hypot(s,v-target);
 };
 const reversed=score(path[0])<score(path.at(-1));
 const points=reversed?path.toReversed():path;
 if(score(points.at(-1))>160)return;
 const side=Math.sign(frame.flatten(points[Math.max(0,points.length-7)]).s);
 let last=points.length-2;
 const lead=smooth?82:36;
 while(last>=0&&side*frame.flatten(points[last]).s<lead)last--;
 if(last<0)return;
 const joined=points.slice(0,last+1);
 if(smooth&&last>0){
  const a=frame.flatten(points[last]),previous=frame.flatten(points[last-1]);
  const ds=a.s-previous.s;
  if(ds&&side*ds<0){
   // Match the tangent of the retained track, then ease into the station axis.
   const slope=Math.max(-1.5,Math.min(1.5,(a.v-previous.v)/ds));
   const steps=Math.ceil(Math.abs(a.s)/8);
   for(let i=1;i<steps;i++){
    const t=i/steps,u=1-t;
    const v=a.v*u*u*(1+2*t)+target*t*t*(3-2*t)-a.s*slope*t*u*u;
    joined.push(unproject(frame.world(a.s*u,v)));
   }
  }
 }
 joined.push(unproject(frame.world(0,target)));
 path.splice(0,path.length,...(reversed?joined.toReversed():joined));
}

function approachBounds(hub,id){
 const [lat,lng]=hub.point,[dx,dy]=hub.axis;
 const [start,end]=hub.parallel??parallelApproaches[id]??[0,0];
 const reach=hub.reach??235;
 const ranges=[...(hub.passing??[]).map(rule=>rule.slice(2)),...(hub.clearanceFrom??[]).map(rule=>rule.slice(3))];
 const from=Math.min(start,-reach,...ranges.map(([start])=>start));
 const to=Math.max(end,reach,...ranges.map(([,end])=>end));
 // Keep the station anchor available while panning along its corridor.
 // A small transverse allowance also accommodates curved approaches.
 const margin=to-from>2500?640:300;
 const scale=111320*Math.cos(lat*Math.PI/180);
 return [
  lat+(-Math.max(dy*from,dy*to)-margin)/111320,
  lng+(Math.min(dx*from,dx*to)-margin)/scale,
  lat+(-Math.min(dy*from,dy*to)+margin)/111320,
  lng+(Math.max(dx*from,dx*to)+margin)/scale
 ];
}

export function batch06RevisionIntersects(id,hub,bounds){
 if(batch06PlatformIntersects(hub,bounds))return true;
 if(!hub.parallel&&!parallelApproaches[id]&&!hub.passing&&!hub.clearanceFrom)return false;
 const [south,west,north,east]=approachBounds(hub,id);
 return north>=bounds.getSouth()&&south<=bounds.getNorth()&&east>=bounds.getWest()&&west<=bounds.getEast();
}

export function alignBatch06RevisionPlatforms(byLine,gap,project,unproject,bounds,hubs=batch06RevisionHubs){
 const spans={};
 for(const [id,hub] of Object.entries(hubs)){
  if(!batch06RevisionIntersects(id,hub,bounds))continue;
  const frame=platformFrame(hub,project);
  const gapInMetres=gap/frame.metre;
  const measured=hub.measured||gapInMetres<=(hub.measuredBelowGap??0);
  const pitch=gapInMetres*(hub.lanePitch??1);
  for(const [line,reference,side,start,end] of hub.clearanceFrom??[]){
   for(const path of byLine.get(line)??[]){
    constrainParallel({path},byLine.get(reference)??[],frame,side*pitch,unproject,[start,end],
     {searchWidth:230,alignment:.3,localNormal:true,smooth:hub.smoothApproaches});
   }
  }
  const screenReach=hub.zoomReach&&gapInMetres>135?1.8*gapInMetres:0;
  const reach=Math.max(hub.reach??235,screenReach);
  const candidates=new Map(hub.lines.map(line=>[line,(byLine.get(line)??[])
   .map(path=>trackAt(path,frame.flatten,reach,screenReach)).filter(Boolean)
   .sort((a,b)=>Math.hypot(a.station.s,a.station.v)-Math.hypot(b.station.s,b.station.v))]));
  const primary=candidates.get(hub.primary)?.[0];
  if(!primary||hub.lanes.some(lane=>!lane.some(line=>candidates.get(line).length)))continue;
  if(hub.stopOnly){
   spans[id]={point:frame.world(primary.station.s,primary.station.v),sharedStop:true};
   continue;
  }
  const primarySlot=hub.lanes.findIndex(lane=>lane.includes(hub.primary));
  const targets=hub.lanes.map((lines,slot)=>{
   if(measured||lines.every(line=>hub.stationOnly?.includes(line)))return lines.map(line=>candidates.get(line)[0]).find(Boolean).station.v;
   const base=primary.station.v+(slot-primarySlot)*pitch;
   if(!hub.retainSpacing||slot===primarySlot)return base;
   const observed=candidates.get(lines[0])[0]?.station.v??base;
   return slot<primarySlot?Math.min(observed,base):Math.max(observed,base);
  });
  if(!measured)for(const [slot,lines] of hub.lanes.entries())for(const line of lines){
   if(hub.stationOnly?.includes(line))continue;
   const [selected,...other]=candidates.get(line);
   if(!selected)continue;
   alignTrack(selected,frame,targets[slot],unproject,reach);
   // Some services are split at the station into separate graph edges.
   for(const track of other)if(Math.hypot(track.station.s-selected.station.s,track.station.v-selected.station.v)<20
    &&Math.min(Math.abs(track.coordinates[0].s),Math.abs(track.coordinates.at(-1).s))<70){
    alignTrack(track,frame,targets[slot],unproject,reach);
   }
  }
  const parallel=hub.parallel??parallelApproaches[id];
  if(parallel){
   // At Naoetsu the eastbound trunk ends at the station. Use the
   // Haneuma approach as the reference for the westbound pair.
   const reference=id==='001600'?(candidates.get(279)[0]??primary):primary;
   const references=id==='001717'?byLine.get(hub.primary):[reference.path];
   for(const [slot,lines] of hub.lanes.entries())if(slot!==primarySlot)for(const line of lines){
    if(hub.stationOnly?.includes(line))continue;
    const [track,...other]=candidates.get(line);
    if(!track)continue;
    const tracks=id==='000364'?[track,...other]:[track];
    const clearance=(slot-primarySlot)*pitch*(hub.parallelClearance??1);
    for(const approach of tracks)constrainParallel(approach,references,frame,clearance,unproject,parallel,
     {localNormal:hub.smoothApproaches||hub.parallelClearance!==undefined,smooth:hub.smoothApproaches});
   }
  }
  // Non-stopping lines are checked against the station corridor too.
  for(const [line,side,start,end] of hub.passing??[]){
   for(const path of byLine.get(line)??[]){
    constrainParallel({path},[primary.path],frame,side*pitch,unproject,[start,end],{searchWidth:320,alignment:.24,smooth:hub.smoothApproaches});
   }
  }
  for(const slot of hub.joinTerminiSlots??[hub.joinTerminiSlot])for(const line of hub.lanes[slot]??[]){
   const track=candidates.get(line)[0];
   if(track)joinAtPlatform(track.path,frame,targets[slot],unproject,hub.smoothApproaches);
  }
  if(measured)targets.sort((a,b)=>a-b);
  const padding=(targets.at(-1)-targets[0])*(hub.platformPadding??0)/2;
  const a=frame.world(0,targets[0]-padding),b=frame.world(0,targets.at(-1)+padding);
  spans[id]=targets.length===1?{point:a,sharedStop:true}:{
   a,b,distance:Math.hypot(b.x-a.x,b.y-a.y),laneCount:targets.length,
   platformNormal:{x:-hub.axis[1],y:hub.axis[0]},
  };
 }
 return spans;
}
