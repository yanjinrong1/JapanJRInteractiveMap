import {compile,loop} from './train-motion.js';
import {sections,shintetsuPath} from './shintetsu.js';
import colors from './shintetsu-colors.json' with {type:'json'};

export const itineraries={yamanote:[595],...sections};

export function simulationPath(key,raw,network,displayed) {
  if (key!=='yamanote') return shintetsuPath(key,raw,network,displayed);
  const stations=network.stations.filter(s=>s.lines.includes(595));
  const base=loop(raw.get(595),stations);
  let last, current=base;
  return {base,lineAt:()=>595,display(){
    const path=displayed(595);
    if (path!==last) {
      last=path;
      current=path?loop(path,stations):base;
    }
    return current;
  }};
}

export function compileService(sheet,path) {
  return compile(sheet,path.base,sheet.key==='yamanote'?90/3.6:80/3.6);
}

// Minute buckets hold references to raw rows. Only active rows own motion curves.
export function serviceWindow(sheets,path) {
  const buckets=new Map(), running=new Map();
  for (const sheet of sheets) {
    sheet.trains.forEach((row,i)=>{
      const [start,end]=sheet.windows[i];
      const entry={sheet,row,start,end,index:i};
      for(let minute=Math.floor(start/60);minute<end/60;minute++){
        if (!buckets.has(minute)) buckets.set(minute,[]);
        buckets.get(minute).push(entry);
      }
    });
  }
  function at(time){
    for(const [entry] of running) {
      if(time<entry.start || time>=entry.end) running.delete(entry);
    }
    for(const entry of buckets.get(Math.floor(time/60))??[]){
      if(time<entry.start || time>=entry.end || running.has(entry)) continue;
      const {sheet,row,index}=entry;
      const [train]=compileService({...sheet,trains:[row]},path);
      // Unnumbered trains use the original column, never the window index.
      const id=sheet.page_id+'-'+(train.number||index);
      const color=sheet.key==='yamanote'?undefined:colors[train.type];
      running.set(entry,{...train,id,path,color,line:sheet.line});
    }
    return running.values();
  }
  return {at,clear:()=>running.clear()};
}
