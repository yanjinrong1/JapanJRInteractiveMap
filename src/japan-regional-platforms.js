import {regionalPlatformData} from './japan-regional-platforms-data.js';

export const regionalPlatformHubs=Object.fromEntries(regionalPlatformData.map(
 ([id,point,axis,primary,joining,approach,side,reach,maxWidening=.52,mode])=>
  [id,{point,axis,primary,lines:[primary,joining],joining,approach,side,reach,maxWidening,mode}],
));

export function regionalPlatformIntersects({point:[lat,lng]},bounds){
 // The longest overview taper is under 400 m. Keep the adjustment active
 // while an approach is visible even when its station is beyond the edge.
 const margin=.0054;
 return lat+margin>=bounds.getSouth()&&lat-margin<=bounds.getNorth()&&
        lng+margin>=bounds.getWest()&&lng-margin<=bounds.getEast();
}

function joiningEnd(paths,flatten,approach,reach){
 let best;
 for(const path of paths??[]){
  if(path.length<2)continue;
  for(const [end,step] of [[0,1],[path.length-1,-1]]){
   const point=flatten(path[end]);
   const distance=Math.hypot(point.s,point.v);
   if(distance>reach*.63||distance>=(best?.distance??Infinity))continue;
   let next=end+step, ahead=flatten(path[next]);
   while(path[next+step]&&Math.hypot(ahead.s-point.s,ahead.v-point.v)<40){
    next+=step;
    ahead=flatten(path[next]);
   }
   if((ahead.s-point.s)*approach>26)best={path,end,point,distance};
  }
 }
 return best;
}

function throughSection(paths,s,flatten,gap,metre){
 let closest;
 for(const path of paths??[]){
  if(path.length<2)continue;
  let a=flatten(path[0]);
  for(let i=1;i<path.length;i++){
   const b=flatten(path[i]),run=b.s-a.s,t=(s-a.s)/run;
   if(t>=0&&t<=1&&Math.abs(run)>.8*Math.hypot(run,b.v-a.v)){
    const v=a.v+(b.v-a.v)*t;
    if(Math.abs(v)<Math.min(125,52+gap/metre)&&Math.abs(v)<Math.abs(closest?.v??Infinity)){
     closest={path,index:i,t,v};
    }
   }
   a=b;
  }
 }
 return closest;
}

function moveApproach(path,index,step,offset,reach,station,frame,unproject){
 const {flatten,world}=frame;
 // Apply a lateral offset to the existing curve. The offset and its slope
 // both reach zero at the splice, so the surveyed turnout stays in place.
 for(let i=index;path[i];i+=step){
  const p=flatten(path[i]),distance=Math.abs(p.s-station);
  if(distance>=reach)break;
  const influence=(1-(distance/reach)**2)**2;
  path[i]=unproject(world({s:p.s,v:p.v+offset*influence}));
 }
}

export function alignRegionalPlatform(byLine,hub,gap,frame,unproject){
 const {flatten,world,metre}=frame;
 const {approach,joining,primary,reach,side}=hub;
 if(hub.mode==='parallel')return alignParallelPlatform(byLine,hub,gap,frame,unproject);
 const end=joiningEnd(byLine.get(joining),flatten,approach,reach);
 if(!end)return;
 const {s,v}=end.point;
 const through=throughSection(byLine.get(primary),s,flatten,gap,metre);
 if(!through)return;
 const pitch=gap/metre,existing=side*(v-through.v);
 if(existing<.24*pitch)return;
 // At overview zoom the same stroke occupies more ground. Distribute that
 // extra displacement over a longer transition rather than bending at a vertex.
 const taper=reach+Math.min(85,.65*Math.max(0,pitch-55));
 const widening=Math.min(hub.maxWidening*pitch,taper*.38,Math.max(0,pitch-existing));
 const branchOffset=.7*widening*side, throughOffset=-.3*widening*side;
 const {path,index,t}=through;
 const anchor=t<=1e-6?index-1:index;
 if(t>1e-6&&t<1-1e-6)path.splice(anchor,0,unproject(world({s,v:through.v})));
 const step=end.end===0?1:-1;
 moveApproach(end.path,end.end,step,branchOffset,taper,s,frame,unproject);
 moveApproach(path,anchor-1,-1,throughOffset,taper,s,frame,unproject);
 moveApproach(path,anchor,1,throughOffset,taper,s,frame,unproject);
 const a=world({s,v:through.v+throughOffset}),b=world({s,v:v+branchOffset});
 return {a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
}

function parallelSection(paths,flatten,reach){
 let closest;
 for(const path of paths??[]){
  if(path.length<2)continue;
  let a=flatten(path[0]);
  for(let i=1;i<path.length;i++){
   const b=flatten(path[i]),ds=b.s-a.s,dv=b.v-a.v,denom=ds*ds+dv*dv;
   const t=Math.max(0,Math.min(1,-(a.s*ds+a.v*dv)/(denom||1)));
   const s=a.s+ds*t,v=a.v+dv*t;
   if(Math.abs(s)<=reach*.9&&Math.abs(v)<reach*1.2&&Math.hypot(s,v)<Math.hypot(closest?.s??Infinity,closest?.v??0))
    closest={path,index:i,t,s,v};
   a=b;
  }
 }
 return closest;
}

function moveParallelApproach(path,start,step,alongOffset,acrossOffset,reach,frame,unproject){
 const {flatten,world}=frame;
 for(let i=start;path[i];i+=step){
  const p=flatten(path[i]),distance=Math.abs(p.s);
  if(distance>=reach)break;
  const influence=(1-(distance/reach)**2)**2;
  path[i]=unproject(world({s:p.s+alongOffset*influence,v:p.v+acrossOffset*influence}));
 }
}

function alignParallelPlatform(byLine,hub,gap,frame,unproject){
 const {flatten,world,metre}=frame;
 const primary=parallelSection(byLine.get(hub.primary),flatten,hub.reach);
 const joining=parallelSection(byLine.get(hub.joining),flatten,hub.reach);
 if(!primary||!joining)return;
 const targetSeparation=gap/metre;
 const centre=(primary.v+joining.v)/2;
 const primaryTarget=centre-hub.side*targetSeparation/2;
 const joiningTarget=centre+hub.side*targetSeparation/2;
 const primaryAcross=primaryTarget-primary.v,joiningAcross=joiningTarget-joining.v;
 const {path,index,t}=joining;
 const anchor=t<=1e-6?index-1:index;
 if(t>1e-6&&t<1-1e-6)
  path.splice(anchor,0,unproject(world({s:0,v:joining.v+joiningAcross})));
 else path[anchor]=unproject(world({s:0,v:joining.v+joiningAcross}));
 const primaryPath=primary.path,primaryAnchor=primary.t<=1e-6?primary.index-1:primary.index;
 if(primary.t>1e-6&&primary.t<1-1e-6)
  primaryPath.splice(primaryAnchor,0,unproject(world({s:0,v:primary.v+primaryAcross})));
 else primaryPath[primaryAnchor]=unproject(world({s:0,v:primary.v+primaryAcross}));
 const primaryAlong=Math.max(-85,Math.min(85,-primary.s));
 const joiningAlong=Math.max(-85,Math.min(85,-joining.s));
 moveParallelApproach(path,anchor-1,-1,joiningAlong,joiningAcross,hub.reach,frame,unproject);
 moveParallelApproach(path,anchor+1,1,joiningAlong,joiningAcross,hub.reach,frame,unproject);
 moveParallelApproach(primaryPath,primaryAnchor-1,-1,primaryAlong,primaryAcross,hub.reach,frame,unproject);
 moveParallelApproach(primaryPath,primaryAnchor+1,1,primaryAlong,primaryAcross,hub.reach,frame,unproject);
 const a=world({s:0,v:primary.v+primaryAcross}),b=world({s:0,v:joining.v+joiningAcross});
 return {a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
}
