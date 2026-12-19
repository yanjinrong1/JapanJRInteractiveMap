import {sourceOfLane} from './japan-diagram.js';
import keikyu from './keikyu-index.json' with {type:'json'};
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
  for(const [group,spans] of Object.entries({...coverage,keikyu})){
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
      index.push({key:group==='keikyu'?group:'jr-'+group,id,boxes});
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
  const points=[],at=[],spans=[];
  let meters=0;
  function add(p){
    if(points.length){
      const d=distance(points.at(-1),p);
      if(d<.001)return;
      meters+=d;
    }
    points.push(p);
    at.push(meters);
  }
  for(const [line,k,a,b] of parts){
    const path=paths.get(line)[k];
    const start=meters;
    const first=vertex(path,a),last=vertex(path,b);
    add(first);
    if(a<b)for(let i=Math.floor(a)+1;i<b;i++)add(path[i]);
    else for(let i=Math.ceil(a)-1;i>b;i--)add(path[i]);
    add(last);
    // Zero-length parts only reconcile platform coordinates. Keep their
    // timing distance without putting the train onto a different branch.
    if(a===b && spans.length)spans.at(-1).end=meters;
    else if(meters>start){
      const part={line,start,end:meters,source:path,first,last};
      if(spans.length)spans.at(-1).next=part;
      spans.push(part);
    }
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
  function span(f){
    const d=f*meters;
    return spans.find(s=>d<s.end)??spans.at(-1);
  }
  return {from,to,meters,span,line:f=>span(f).line,point(f,offset){
    const d=Math.max(0,Math.min(meters,f*meters+offset)),i=index(d);
    return lerp(points[i],points[i+1],(d-at[i])/(at[i+1]-at[i]));
  }};
}

// Service routes share tracks south of Omiya. Keep the route color through junctions.
// https://en.wikipedia.org/wiki/Module:Adjacent_stations/JR_East
function shinkansenColor(group,name){
  if(name.includes('こまち'))return '#ed4399'; // Akita
  if(name.includes('つばさ'))return '#f36221'; // Yamagata
  if(/かがやき|はくたか|あさま|つるぎ/.test(name))return '#800080'; // Hokuriku
  if(group==='004'||/とき|たにがわ/.test(name))return '#f58d79'; // Joetsu
  return '#41934c'; // Tohoku
}

function appearance(group,name){
  if(group==='keikyu')return name==='普通'?['普通',100,null]:['急行',120,null];
  if(group==='003'||group==='004'||name.includes('新幹線'))return ['高速',320,shinkansenColor(group,name)];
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
    const defaultMode=appearance(group,type);
    const [profile,,paint]=defaultMode;
    const legs=[];
    let start=departure*60;
    for(let i=0;i<data.length;i+=3){
      const section=get(data[i]);
      const arrival=data[i+1]*60,leave=data[i+2]*60;
      const [mode,limit]=flags.changes?.length?appearance(group,flags.changes?.findLast(([idx])=>idx<=i/3)?.[2]??type):defaultMode;
      const curve=motion(section.meters,arrival-start,mode,limit/3.6,
        arrival!==leave||i+3===data.length||flags.arrivals?.includes(i/3));
      const end=Math.max(leave,start+curve.run);
      if(legs.length)legs.at(-1).nextSection=section;
      legs.push({from:section.from,to:section.to,start,end,curve,section});
      start=end;
    }
    const lineAt=s=>s.section.line(s.f);
    const base={point:(s,offset=0)=>s.section.point(s.f,offset)};
    const display={point:(s,offset)=>snap(lineAt(s),base.point(s),s,offset)};
    const line=legs[0].section.line(0);
    return {id:'jr-'+group+'-'+day+'-'+index,day,number,type,legs,line,flags,mask,shinkansen:profile==='高速',
      origin:legs[0].from,destination:legs.at(-1).to,start:(flags.split??departure)*60,
      arrival:start,end:flags.join?Math.max(start,flags.join[0]*60):start+terminalDwellSeconds,
      color:paint||color(line),lineColor:paint?null:color,path:{lineAt,base,display:()=>display}};
  }
  for(const [i,[,,mask,start,data,flags]] of trains.entries()){
    // Include the physical minimum running time if minute rounding causes delay.
    let end=start*60;
    const base=appearance(group,trains[i][1]);

    for(let j=0;j<data.length;j+=3){
      const [profile,limit]=flags.changes?.length?appearance(group,flags.changes?.findLast(([idx])=>idx<=j/3)?.[2]??trains[i][1]):base;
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

// Index only rendered fragments. The weak key changes when the map redraws.
function laneIndex(paths,zoom){
  const grid=new Map(),cache=new WeakMap(),sources=new Set();
  const cell=(y,x)=>y*100000+x;
  const radius=zoom<13 ? .012 : .004;
  const size=Math.floor(.8/radius);
  for(const path of paths){
    const at=new Float64Array(path.length);
    const source=sourceOfLane(path);
    sources.add(source);
    const track={path,at,source};
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      at[i]=at[i-1]+distance(a,b);
      if(at[i]===at[i-1])continue;
      for(let y=Math.floor(Math.min(a[0],b[0])*size);y<=Math.floor(Math.max(a[0],b[0])*size);y++){
        for(let x=Math.floor(Math.min(a[1],b[1])*size);x<=Math.floor(Math.max(a[1],b[1])*size);x++){
          const key=cell(y,x);
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push([track,i]);
        }
      }
    }
  }
  function nearest(p,source){
    const restrict=source && sources.has(source);
    let best=radius**2,result;
    const y=Math.floor(p[0]*size),x=Math.floor(p[1]*size);
    for(let j=y-1;j<=y+1;j++)for(let k=x-1;k<=x+1;k++){
      for(const [track,i] of grid.get(cell(j,k))??[]){
        if(restrict&&track.source!==source)continue;
        const {path,at}=track,a=path[i-1],b=path[i];
        const dy=b[0]-a[0],dx=b[1]-a[1];
        const f=Math.min(1,Math.max(0,((p[0]-a[0])*dy+(p[1]-a[1])*dx*.66)/(dy*dy+dx*dx*.66)));
        const d=(a[0]+dy*f-p[0])**2+(a[1]+dx*f-p[1])**2*.66;
        if(d<best){
          best=d;
          result={track,m:at[i-1]+f*(at[i]-at[i-1])};
        }
      }
    }
    return result;
  }
  // Project fixed anchors once, then advance by rendered arc length. Snapping
  // every frame separately can reverse the train or skip bends in offset lanes.
  function match({section,f,nextSection},indexFor){
    const span=section.span(f);
    let anchors=cache.get(span);
    if(!anchors){anchors=new Map();cache.set(span,anchors);}
    const length=span.end-span.start;
    const count=Math.ceil(length/800);
    const pos=(section.meters*f-span.start)/length*count;
    const i=Math.min(count-1,Math.floor(pos));
    function anchor(n){
      if(!anchors.has(n)){
        const d=span.start+length*n/count;
        const p=n===0?span.first:n===count?span.last:section.point(d/section.meters,0);
        anchors.set(n,nearest(p,span.source));
      }
      return anchors.get(n);
    }
    const a=anchor(i),b=anchor(i+1);
    if(!a||!b||a.track!==b.track)return null;
    const sign=Math.sign(b.m-a.m),run=Math.abs(b.m-a.m);
    const next=i===count-1 && (span.next??nextSection?.span(0));
    if(next && (next.source!==span.source||distance(span.last,next.first)>1)){
      // Join only consecutive pieces of this itinerary, including a change
      // of platform at a stop. Allocate the seam its share of running time.
      const dest=indexFor(next.line)?.nearest(next.first,next.source);
      if(dest){
        const end=onTrack(b,0),start=onTrack(dest,0),gap=distance(end,start);
        if(gap>1){
          const d=(pos-i)*(run+gap);
          return offset=>d+offset>run ? lerp(end,start,Math.min(1,(d+offset-run)/gap))
            : onTrack(a,sign*(d+offset));
        }
      }
    }
    if(!sign)return null;
    const m=(pos-i)*run;
    return offset=>onTrack(a,sign*(m+offset));
  }
  return {nearest,match};
}

function onTrack({track:{path,at},m},offset){
  const d=m+offset;
  if(d<=0)return path[0];
  if(d>=at.at(-1))return path.at(-1);
  let lo=0,hi=at.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(at[mid]<=d)lo=mid;else hi=mid;
  }
  return lerp(path[lo],path[hi],(d-at[lo])/(at[hi]-at[lo]));
}

export function laneSnap(displayed,zoom=()=>18){
  const cache=new WeakMap();
  function indexFor(line){
    const paths=displayed(line);
    if(!paths)return null;
    if(!cache.has(paths))cache.set(paths,laneIndex(paths,zoom()));
    return cache.get(paths);
  }
  // locate() creates a new state each frame. Reuse its lane and heading
  // lookup for the center and all four direction samples in that frame.
  let lastState,lastIndex,sample;
  return (line,p,state,offset=0)=>{
    const index=indexFor(line);
    const fallback=()=>offset?state.section.point(state.f,offset):p;
    if(!index)return fallback();
    if(state?.section.span){
      if(state!==lastState||index!==lastIndex){
        sample=index.match(state,indexFor);
        lastState=state;
        lastIndex=index;
      }
      if(sample)return sample(offset);
    }
    const closest=index.nearest(fallback(),state?.section.span?.(state.f).source);
    return closest?onTrack(closest,0):fallback();
  };
}
