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

function trackAt(path,flatten,reach){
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
  if(Math.abs(v)<185&&(!intersection||Math.abs(v)<Math.abs(intersection.v)))intersection={s:0,v};
 }
 for(const end of [coordinates[0],coordinates.at(-1)]){
  const distance=Math.hypot(end.s,end.v);
  if(Math.abs(end.s)>Math.min(205,reach*.56)||distance>240)continue;
  if(!terminal||distance<Math.hypot(terminal.s,terminal.v))terminal=end;
 }
 const station=intersection??terminal??(nearest?.distance<Math.min(210,reach*.64)?nearest:null);
 return station&&Math.abs(station.v)<245?{path,coordinates,station}:null;
}

// Keep the surveyed side on approaches with known parallel track. End the
// constraint before each corridor's physical divergence.
const parallelApproaches={
 '001489':1350, '001603':1250, '001717':560, '001629':560,
 '002392':520, '002984':580, '004086':520, '004116':530,
};

function constrainParallel(track,reference,frame,separation,unproject,reach){
 const base=reference.path.map(frame.flatten);
 const side=Math.sign(separation);
 track.path.forEach((point,index)=>{
  const {s,v}=frame.flatten(point);
  if(Math.abs(s)>=reach)return;
  let delta;
  for(let i=1;i<base.length;i++){
   const a=base[i-1],b=base[i],d=b.s-a.s;
   if(Math.abs(d)<.7*Math.hypot(d,b.v-a.v)||!d)continue;
   const t=(s-a.s)/d;
   if(t<0||t>1)continue;
   const lateral=v-(a.v+t*(b.v-a.v));
   if(delta===undefined||Math.abs(lateral)<Math.abs(delta))delta=lateral;
  }
  if(delta===undefined||Math.abs(delta)>155)return;
  const fade=Math.min(1,(reach-Math.abs(s))/180);
  const minimum=Math.abs(separation)*.72;
  const shortfall=minimum-side*delta;
  // Smooth maximum keeps the curves on their surveyed sides without placing
  // a kink where the available geographic spacing reaches the diagram gap.
  const correction=.5*(shortfall+Math.hypot(shortfall,4));
  if(correction>.1)track.path[index]=unproject(frame.world(s,v+side*correction*fade*fade*(3-2*fade)));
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

export function alignBatch06RevisionPlatforms(byLine,gap,project,unproject,bounds){
 const spans={};
 for(const [id,hub] of Object.entries(batch06RevisionHubs)){
  if(!batch06PlatformIntersects(hub,bounds))continue;
  const reach=hub.reach??235;
  const frame=platformFrame(hub,project);
  const candidates=new Map(hub.lines.map(line=>[line,(byLine.get(line)??[])
   .map(path=>trackAt(path,frame.flatten,reach)).filter(Boolean)
   .sort((a,b)=>Math.hypot(a.station.s,a.station.v)-Math.hypot(b.station.s,b.station.v))]));
  const primary=candidates.get(hub.primary)?.[0];
  if(!primary||hub.lanes.some(lane=>!lane.some(line=>candidates.get(line).length)))continue;
  const primarySlot=hub.lanes.findIndex(lane=>lane.includes(hub.primary));
  const pitch=gap/frame.metre;
  const targets=hub.lanes.map((_,slot)=>primary.station.v+(slot-primarySlot)*pitch);
  for(const [slot,lines] of hub.lanes.entries())for(const line of lines){
   const [selected,...other]=candidates.get(line);
   if(!selected)continue;
   alignTrack(selected,frame,targets[slot],unproject,reach);
   // Some services are split at the station into separate graph edges.
   for(const track of other)if(Math.hypot(track.station.s-selected.station.s,track.station.v-selected.station.v)<20
    &&Math.min(Math.abs(track.coordinates[0].s),Math.abs(track.coordinates.at(-1).s))<70){
    alignTrack(track,frame,targets[slot],unproject,reach);
   }
  }
  if(parallelApproaches[id]){
   for(const [slot,lines] of hub.lanes.entries())if(slot!==primarySlot)for(const line of lines){
    const track=candidates.get(line)[0];
    if(track)constrainParallel(track,primary,frame,(slot-primarySlot)*pitch,unproject,parallelApproaches[id]);
   }
  }
  const a=frame.world(0,targets[0]),b=frame.world(0,targets.at(-1));
  spans[id]=targets.length===1?{point:a,sharedStop:true}:{
   a,b,distance:Math.hypot(b.x-a.x,b.y-a.y),laneCount:targets.length,
   platformNormal:{x:-hub.axis[1],y:hub.axis[0]},
  };
 }
 return spans;
}
