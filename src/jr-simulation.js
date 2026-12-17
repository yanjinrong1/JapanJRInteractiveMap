import coverage from './jr-index.json' with {type:'json'};
import {motion,terminalDwellSeconds,distance} from './train-motion.js';

// Keep the same fragment order as scripts/jr-geometry.mjs. A line can have
// multiple disjoint branches, so a single path per line is not sufficient.
export function jrIndex(diagram,index){
  const paths=new Map();
  for(const {line,points} of diagram){
    if(!paths.has(line))paths.set(line,[]);
    paths.get(line).push(points);
  }
  for(const [group,spans] of Object.entries(coverage)){
    for(const [id,k,first,last] of spans){
      const path=paths.get(id)?.[k];
      if(!path)continue;
      const boxes=[];
      for(let i=first;i<last;i+=16){
        const part=path.slice(i,Math.min(i+16,last)+1);
        if(!part.length)continue;
        const y=part.map(p=>p[0]),x=part.map(p=>p[1]);
        boxes.push([Math.min(...y),Math.min(...x),Math.max(...y),Math.max(...x)]);
      }
      index.push({key:'jr-'+group,id,boxes});
    }
  }
  return paths;
}

const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function vertex(path,i){
  const n=Math.floor(i);
  return i===n?path[n]:lerp(path[n],path[n+1],i-n);
}

// One motion curve between actual stops, even when it crosses several lines.
function segment([from,to,parts],paths){
  const points=[],lines=[],at=[];
  let meters=0;
  function add(p,line){
    if(points.length){
      const d=distance(points.at(-1),p);
      if(d<.001)return;
      meters+=d;
      lines.push(line);
    }
    points.push(p);
    at.push(meters);
  }
  for(const [line,k,a,b] of parts){
    const path=paths.get(line)[k];
    add(vertex(path,a),line);
    if(a<b)for(let i=Math.floor(a)+1;i<b;i++)add(path[i],line);
    else for(let i=Math.ceil(a)-1;i>b;i--)add(path[i],line);
    add(vertex(path,b),line);
  }
  if(!meters)throw new Error('Empty JR path '+from+'–'+to);
  function index(d){
    let lo=0,hi=at.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(at[mid]<=d)lo=mid;else hi=mid;
    }
    return lo;
  }
  return {from,to,meters,line:f=>lines[index(f*meters)],point(f,offset){
    const d=Math.max(0,Math.min(meters,f*meters+offset)),i=index(d);
    return lerp(points[i],points[i+1],(d-at[i])/(at[i+1]-at[i]));
  }};
}

function appearance(group,name){
  if(group==='003'||group==='004'||name.includes('新幹線'))return ['高速',320,'#096a85'];
  if(name.includes('特急'))return ['特急',130,'#bd283b'];
  if(/快速|特快|急行/.test(name))return ['急行',110,'#225ea8'];
  return ['普通',90,null];
}

export function runsOn(mask,date){
  return !mask?.length||(mask[0]>0?mask.includes(date):!mask.includes(-date));
}

// December exceptions don't apply outside the snapshot. Pick a representative
// service day matching the weekday or holiday sheet in that case.
export function serviceDate(epoch,day){
  const date=new Date((epoch+6*3600)*1000);
  if(date.getUTCFullYear()===2026&&date.getUTCMonth()===11)return date.getUTCDate();
  return day==='weekday'?15:13;
}

export function jrWindow({routes,trains},group,day,paths,color,snap){
  const segments=new Map(),buckets=new Map();
  let running=new Map();
  function get(i){
    if(!segments.has(i))segments.set(i,segment(routes[i],paths));
    return segments.get(i);
  }
  function compile(index){
    const [number,type,mask,departure,data,flags]=trains[index];
    const [profile,limit,paint]=appearance(group,type);
    const legs=[];
    let start=departure*60;
    for(let i=0;i<data.length;i+=3){
      const section=get(data[i]);
      const arrival=data[i+1]*60,leave=data[i+2]*60;
      const curve=motion(section.meters,arrival-start,profile,limit/3.6,
        arrival!==leave||i+3===data.length||flags.arrivals?.includes(i/3));
      const end=Math.max(leave,start+curve.run);
      legs.push({from:section.from,to:section.to,start,end,curve,section});
      start=end;
    }
    const lineAt=s=>s.section.line(s.f);
    const base={point:(s,offset=0)=>s.section.point(s.f,offset)};
    const display={point:(s,offset)=>snap(lineAt(s),base.point(s,offset))};
    const line=legs[0].section.line(0);
    return {id:'jr-'+group+'-'+day+'-'+index,day,number,type,legs,line,flags,mask,shinkansen:profile==='高速',
      origin:legs[0].from,destination:legs.at(-1).to,start:(flags.split??departure)*60,
      arrival:start,end:flags.join?Math.max(start,flags.join[0]*60):start+terminalDwellSeconds,
      color:paint||color(line),lineColor:paint?null:color,path:{lineAt,base,display:()=>display}};
  }
  for(const [i,[,,mask,start,data,flags]] of trains.entries()){
    // Include the physical minimum running time if minute rounding causes delay.
    let end=start*60;
    const [profile,limit]=appearance(group,trains[i][1]);
    for(let j=0;j<data.length;j+=3){
      const meters=routes[data[j]][3];
      end=Math.max(data[j+2]*60,end+motion(meters,0,profile,limit/3.6,true).run);
    }
    end=flags.join?Math.max(end,flags.join[0]*60):end+terminalDwellSeconds;
    const entry=[i,mask];
    for(let m=flags.split??start;m<(end+.01)/60;m++){
      if(!buckets.has(m))buckets.set(m,[]);
      buckets.get(m).push(entry);
    }
  }
  return {clear(){running.clear();segments.clear();},at(time,date){
    const active=new Map();
    for(const [i,mask] of buckets.get(Math.floor(time/60))??[]){
      if(!runsOn(mask,date))continue;
      const train=running.get(i)??compile(i);
      if(time>=train.start&&time<train.end)active.set(i,train);
    }
    running=active;
    return running.values();
  }};
}

// The displayed map clips long lines and shifts parallel tracks with zoom.
// Index only the currently displayed fragments and release them on redraw.
export function laneSnap(displayed){
  const cache=new WeakMap();
  const cell=(y,x)=>y*100000+x;
  return (line,p)=>{
    const paths=displayed(line);
    if(!paths)return p;
    let grid=cache.get(paths);
    if(!grid){
      grid=new Map();
      for(const path of paths)for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i];
        for(let y=Math.floor(Math.min(a[0],b[0])*200);y<=Math.floor(Math.max(a[0],b[0])*200);y++){
          for(let x=Math.floor(Math.min(a[1],b[1])*200);x<=Math.floor(Math.max(a[1],b[1])*200);x++){
            const k=cell(y,x);
            if(!grid.has(k))grid.set(k,[]);
            grid.get(k).push([a,b]);
          }
        }
      }
      cache.set(paths,grid);
    }
    let best=.001**2,result=p;
    const y=Math.floor(p[0]*200),x=Math.floor(p[1]*200);
    for(let j=y-1;j<=y+1;j++)for(let k=x-1;k<=x+1;k++){
      for(const [a,b] of grid.get(cell(j,k))??[]){
        const dy=b[0]-a[0],dx=b[1]-a[1];
        const f=Math.min(1,Math.max(0,((p[0]-a[0])*dy+(p[1]-a[1])*dx*.66)/(dy*dy+dx*dx*.66||1)));
        const d=(a[0]+dy*f-p[0])**2+(a[1]+dx*f-p[1])**2*.66;
        if(d<best){best=d;result=lerp(a,b,f);}
      }
    }
    return result;
  };
}
