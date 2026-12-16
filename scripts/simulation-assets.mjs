import {readFile} from 'node:fs/promises';
import {splitShintetsu} from '../src/shintetsu.js';
import {compileService,simulationPath} from '../src/train-schedule.js';

const read=async name=>JSON.parse(await readFile(new URL('../'+name+'.json',import.meta.url),'utf8'));

// Generate disposable fetch resources from the same sources as the timetable UI.
// Exact end times include delays introduced by speed and acceleration limits.
export async function simulationAssets() {
  const [network,{routes},jy,...kobe]=await Promise.all([
    read('public-japan/japan/network'),read('public-japan/japan/diagram'),
    read('data/gtfs/sources/jreast-630-2026-12'),
    ...['ari','ao','kou'].map(name=>read('data/gtfs/sources/shintetsu-'+name)),
  ]);
  const raw=new Map(routes.map(([id,,,path])=>[id,path]));
  const files=new Map(), paths={};
  const sheets=[...jy.map(sheet=>({...sheet,key:'yamanote',line:595})),...splitShintetsu(kobe.flat())];
  for(const sheet of sheets){
    const {key,line,page_id,day,stations,events,trains}=sheet;
    const path=paths[key]??=simulationPath(key,raw,network,()=>null);
    const windows=compileService(sheet,path).map(t=>[t.start,t.end]);
    const name='japan/simulation/'+key+'-'+day+'.json';
    if(!files.has(name)) files.set(name,[]);
    files.get(name).push({key,line,page_id,day,stations,events,windows,trains:trains.map(row=>row.slice(0,5))});
  }
  return files;
}

export function simulationPlugin(){
  return {
    name:'simulation-schedules',
    configureServer(server){
      let assets;
      server.watcher.on('change',file=>{
        if(file.includes('/gtfs/sources/')||file.includes('/public-japan/japan/')) assets=null;
      });
      server.middlewares.use('/japan/simulation',async(req,res,next)=>{
        try {
          const name='japan/simulation'+req.url.split('?')[0];
          const data=(await (assets??=simulationAssets())).get(name);
          if(!data) return next();
          res.setHeader('Content-Type','application/json; charset=utf-8');
          res.end(JSON.stringify(data));
        } catch(error){assets=null;next(error);}
      });
    },
    async generateBundle(){
      for(const [fileName,data] of await simulationAssets()){
        this.emitFile({type:'asset',fileName,source:JSON.stringify(data)});
      }
    },
  };
}
