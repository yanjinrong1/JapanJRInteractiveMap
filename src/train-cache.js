import {jrIndex,jrWindow} from './jr-simulation.js';
import {itineraries,serviceWindow,simulationPath} from './train-schedule.js';
import {itineraryParts} from './shintetsu.js';

import {minTrainZoom,coreTrainZoom,insideMetro} from './train-visibility.js';

// Small consecutive boxes exclude empty space inside loops and between branches.
export function buildServiceIndex(routes,diagram){
  const ids=new Set(Object.values(itineraries).flat());
  const raw=new Map(routes.filter(([id])=>ids.has(id)).map(([id,,,path])=>[id,path]));
  const index=[];
  for(const [key,lines] of Object.entries(itineraries)){
    const paths=lines.map(id=>raw.get(id));
    if(paths.some(p=>!p?.length)) continue;
    const parts=key==='yamanote'?[paths[0].concat([paths[0][0]])]:itineraryParts(key,paths);
    parts.forEach((path,i)=>{
      const boxes=[];
      for(let j=0;j<path.length;j+=8){
        const points=path.slice(j,j+9);
        if(j+8>=path.length && parts[i+1]) points.push(parts[i+1][0]);
        const lat=points.map(p=>p[0]),lng=points.map(p=>p[1]);
        boxes.push([Math.min(...lat),Math.min(...lng),Math.max(...lat),Math.max(...lng)]);
      }
      index.push({key,id:lines[i],boxes});
    });
  }
  const jr=diagram?jrIndex(diagram,index):null;
  return {raw,jr,query(zoom,bounds,filter){
    const keys=new Set();
    if(zoom<minTrainZoom) return keys;
    // Allow for schematic lane offsets near the viewport edge.
    const s=bounds.getSouth()-.002,w=bounds.getWest()-.002;
    const n=bounds.getNorth()+.002,e=bounds.getEast()+.002;
    if(zoom<coreTrainZoom && insideMetro(s,w,n,e)) return keys;
    for(const {key,id,boxes} of index){
      if(key==='yamanote'&&zoom<coreTrainZoom) continue;
      if(filter&&!filter.has(id)) continue;
      if(boxes.some(([a,b,c,d])=>c>=s&&d>=w&&a<=n&&b<=e)) keys.add(key);
    }
    return keys;
  }};
}

async function fetchSheets(name,signal){
  const response=await fetch('/japan/simulation/'+name+'.json',{signal});
  if(!response.ok) throw new Error('Simulation '+response.status);
  return response.json();
}

// Only selected train objects survive eviction. No dynamic JSON module imports:
// the browser module registry would otherwise retain every visited timetable.
export function createTrainCache({network,raw,jr,color,snap,displayedPath,onChange,onError,load=fetchSheets,retain=30000}){
  const cache=new Map();
  function drop(name,entry){
    clearTimeout(entry.timer);
    cache.delete(name);
    entry.request?.abort();
  }
  function sync(keys,day){
    for(const [name,entry] of cache){
      if(entry.day===day && keys.has(entry.key)){
        clearTimeout(entry.timer);
        entry.timer=null;
        continue;
      }
      if(entry.request || entry.day!==day || !entry.window){
        drop(name,entry);
      }else if(!entry.timer){
        entry.window.clear(); // release the active curves, retain only the day index
        entry.timer=setTimeout(()=>drop(name,entry),retain);
      }
    }
    for(const key of keys){
      const name=key+'-'+day;
      const previous=cache.get(name);
      if(previous && (!previous.failedAt || Date.now()-previous.failedAt<5000)) continue;
      const request=new AbortController();
      const entry={key,day,request};
      cache.set(name,entry);
      load(name,request.signal).then(sheets=>{
        if(cache.get(name)!==entry) return;
        entry.window=key.startsWith('jr-')
          ?jrWindow(sheets,key.slice(3),day,jr,color,snap)
          :serviceWindow(sheets,simulationPath(key,raw,network,displayedPath));
        entry.request=null;
        onChange();
      }).catch(error=>{
        if(cache.get(name)!==entry) return;
        entry.request=null;
        entry.failedAt=Date.now();
        onError(key,error);
      });
    }
  }
  function* active(time,date){
    for(const entry of cache.values()){
      if(entry.window&&!entry.timer) yield* entry.window.at(time,date);
    }
  }
  return {sync,active};
}
