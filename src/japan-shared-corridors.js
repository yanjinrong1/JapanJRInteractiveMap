// Station-specific lane order in the direction of the local corridor axis.
// Geographic reaches include the approaches on both sides of each platform.
export const sharedCorridorHubs={
 '002785':{point:[35.980127,139.752621],primary:454,lines:[454,465],axis:[.893,.450],core:470,reach:775},
 '005157':{point:[35.281395,139.214955],primary:433,lines:[348,607,433],axis:[.979,-.204],core:210,reach:710,terminates:348},
 '004430':{point:[35.53164,139.49528],primary:391,lines:[360,364,391],axis:[1,0],core:205,reach:690,terminates:360},
 '002313':{point:[36.371935,139.73102],primary:453,lines:[453,464],axis:[.929,-.369],core:360,reach:660},
 '002997':{point:[35.85302,139.32608],primary:442,lines:[442,295],axis:[-.015,1],core:225,reach:490},
 '003312':{point:[35.740805,139.476843],primary:293,lines:[296,293],axis:[.772,.636],core:270,reach:590,exitCore:145,exitReach:430,peel:296},
 '007996':{point:[34.410965,135.29945],primary:240,lines:[469,240],axis:[.704,.710],core:560,reach:845},
};

export function sharedCorridorRoutes(routes){
 return routes.map(route=>{
  const [line,begin,end,points]=route;
  if(line!==360)return route;
  const start=points.findIndex(([lat,lng])=>Math.abs(lat-35.53351)<.00002&&Math.abs(lng-139.49117)<.00002);
  if(start<0||Math.abs(points.at(-1)[1]-139.493613)>.0005)return route;
  const station=sharedCorridorHubs['004430'].point;
  const a=points[start],b=[35.53242,139.49118],c=[35.53159,139.49243],d=[35.53162,139.49384];
  const curve=Array.from({length:25},(_,i)=>{
   const t=i/24,u=1-t;
   const at=axis=>u*u*u*a[axis]+3*u*u*t*b[axis]+3*u*t*t*c[axis]+t*t*t*d[axis];
   return [at(0),at(1),0];
  });
  return [line,begin,end,[...points.slice(0,start),...curve,[...station,0]]];
 });
}

const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const norm=(x,y)=>{const length=Math.hypot(x,y);return [x/length,y/length];};

function frameFor(hub,project){
 const origin=project(hub.point);
 const [x,y]=norm(...hub.axis);
 const north=project([hub.point[0]+.001,hub.point[1]]);
 const metre=Math.abs(north.y-origin.y)/111.32;
 return {
  metre,
  flatten:point=>{
   const p=project(point),dx=(p.x-origin.x)/metre,dy=(p.y-origin.y)/metre;
   return {s:dx*x+dy*y,v:-dx*y+dy*x};
  },
  world:({s,v})=>({x:origin.x+metre*(s*x-v*y),y:origin.y+metre*(s*y+v*x)}),
 };
}

function centerline(paths,flatten,reach){
 const segments=[];
 for(const path of paths){
  let a=flatten(path[0]);
  for(const point of path.slice(1)){
   const b=flatten(point);
   if(Math.min(a.s,b.s)<reach+100&&Math.max(a.s,b.s)>-reach-100&&
      Math.min(Math.abs(a.v),Math.abs(b.v))<230&&Math.abs(b.s-a.s)>1){
    segments.push([a,b]);
   }
   a=b;
  }
 }
 const raw=s=>{
  let selected;
  for(const [a,b] of segments){
   const t=(s-a.s)/(b.s-a.s);
   if(t<0||t>1)continue;
   const v=a.v+(b.v-a.v)*t;
   if(selected===undefined||Math.abs(v)<Math.abs(selected))selected=v;
  }
  return selected;
 };
 if(raw(0)===undefined)return null;
 // Smooth the reference geometry without introducing a straight shortcut.
 return s=>{
  const values=[raw(s-42),raw(s-21),raw(s),raw(s+21),raw(s+42)];
  let total=0,weight=0;
  for(const [i,v] of values.entries())if(v!==undefined){
   const w=3-Math.abs(i-2);
   total+=v*w;
   weight+=w;
  }
  return weight?total/weight:undefined;
 };
}

export function alignSharedCorridors(byLine,gap,project,unproject,bounds){
 const spans={};
 for(const [id,hub] of Object.entries(sharedCorridorHubs)){
  if(!bounds.contains(hub.point)||!hub.lines.every(line=>byLine.has(line)))continue;
  const {metre,flatten,world}=frameFor(hub,project);
  const reach=Math.max(hub.reach,5*gap/metre);
  const center=centerline(byLine.get(hub.primary),flatten,reach);
  if(!center)continue;
  const lane=(s,slot)=>{
   const v=center(s);
   if(v===undefined)return null;
   const slope=((center(s+16)??v)-(center(s-16)??v))/32;
   const [x,y]=norm(1,slope),offset=gap*slot/metre;
   return {s:s-y*offset,v:v+x*offset};
  };
  const middle=(hub.lines.length-1)/2;
  for(const [index,line] of hub.lines.entries())for(const path of byLine.get(line)){
   const slot=index-middle;
   // Remember the original parameter before moving the stroke.
   const coordinates=path.map(flatten);
   for(const [i,{s,v}] of coordinates.entries()){
    const core=s>0?hub.exitCore??hub.core:hub.core;
    const extent=s>0&&hub.exitReach?Math.max(hub.exitReach,5*gap/metre):reach;
    let t=1-smooth((Math.abs(s)-core)/(extent-core));
    if(!t||Math.abs(v)>215)continue;
    const target=lane(s,slot);
    if(!target||Math.abs(v-target.v)>200)continue;
    if(line===hub.terminates||hub.exitReach&&s>0)t*=1-smooth((Math.abs(v-target.v)-45)/150);
    path[i]=unproject(world({s:s+(target.s-s)*t,v:v+(target.v-v)*t}));
   }
   if(line===hub.peel){
    const entry=hub.exitCore,exit=hub.exitReach;
    const raw=s=>{
     for(let i=1;i<coordinates.length;i++){
      const a=coordinates[i-1],b=coordinates[i],t=(s-a.s)/(b.s-a.s);
      if(t>=0&&t<=1&&Math.min(Math.abs(a.v),Math.abs(b.v))<300)return a.v+(b.v-a.v)*t;
     }
    };
    const before=lane(entry-18,slot),start=lane(entry,slot),after=lane(entry+18,slot);
    const end=raw(exit),endBefore=raw(exit-18),endAfter=raw(exit+18);
    if(before&&start&&after&&end!==undefined&&endBefore!==undefined&&endAfter!==undefined){
     const incoming=(after.v-before.v)/36,outgoing=(endAfter-endBefore)/36,length=exit-entry;
     for(const [i,{s}] of coordinates.entries()){
      if(s<=entry||s>=exit)continue;
      const t=(s-entry)/length,u=1-t,blend=t*t*(3-2*t);
      const v=start.v*(1-blend)+end*blend+length*t*u*(incoming*u-outgoing*t);
      path[i]=unproject(world({s,v}));
     }
    }
   }
   if(line!==hub.terminates)continue;
   // An arriving terminal stroke needs to meet the common cross-section
   // even when its source platform is slightly west of the other platforms.
   const end=coordinates.at(-1),start=coordinates[0];
   const reverse=Math.hypot(start.s,start.v)<Math.hypot(end.s,end.v);
   const terminal=reverse?start:end;
   if(Math.hypot(terminal.s,terminal.v)>230)continue;
   const points=reverse?path.toReversed():path;
   const parameters=reverse?coordinates.toReversed():coordinates;
   const direction=Math.sign(terminal.s-parameters[Math.max(0,parameters.length-5)].s)||1;
   if(direction*terminal.s>0){
    while(points.length>2&&direction*parameters[points.length-1].s>0)points.pop();
   }
   const from=parameters[points.length-1].s;
   const divisions=Math.max(1,Math.ceil(Math.abs(from)/18));
   for(let i=1;i<=divisions;i++){
    const target=lane(from*(1-i/divisions),slot);
    if(target)points.push(unproject(world(target)));
   }
   if(reverse)path.splice(0,path.length,...points.reverse());
  }
  const a=world(lane(0,-middle)),b=world(lane(0,middle));
  spans[id]={a,b,distance:Math.hypot(b.x-a.x,b.y-a.y)};
 }
 return spans;
}
