import {tokyoZone,trainVisibility} from './train-visibility.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {simulationAssets} from '../scripts/simulation-assets.mjs';
import {buildServiceIndex,createTrainCache} from './train-cache.js';
import {simulationPath,serviceWindow} from './train-schedule.js';
import {compile,loop,locate} from './train-motion.js';
import {shintetsu} from './shintetsu.js';

const read=name=>JSON.parse(readFileSync(new URL('../'+name+'.json',import.meta.url)));
const network=read('public-japan/japan/network');
const {routes}=read('public-japan/japan/diagram');
const {raw,query}=buildServiceIndex(routes);
const files=await simulationAssets();
const bounds=(y,x)=>({getSouth:()=>y-.004,getNorth:()=>y+.004,getEast:()=>x+.004,getWest:()=>x-.004});
const tokyo=bounds(35.681,139.767);
const sanda=bounds(34.8886,135.23);
const show=()=>null;

test('zoom, track proximity and physical line filters gate schedule requests',()=>{
  assert.equal(query(12.39,tokyo).size,0);
  assert.equal(query(11.79,sanda).size,0);
  assert.ok(query(11.8,sanda).size>0);
  assert.equal(query(16,bounds(35.69,139.74)).size,0);
  assert.deepEqual([...query(12.4,tokyo)],['yamanote']);
  assert.equal(query(15,tokyo,new Set([224])).size,0);
  assert.deepEqual(query(16,sanda,new Set([224])),new Set(['sanda','park']));
  assert.equal(query(16,sanda,new Set([223])).size,0);
  assert.deepEqual(query(17,bounds(34.676,135.169)),new Set(['ao','arima','sanda']));
  assert.equal(query(18,sanda,new Set()).size,0);
});

test('day slices preserve every original train, curve timing and stable unnumbered ID',()=>{
  const base=loop(raw.get(595),network.stations.filter(s=>s.lines.includes(595)));
  const jy=read('data/gtfs/sources/jreast-630-2026-12').flatMap(s=>compile(s,base));
  const kobe=shintetsu(network,routes,['ari','ao','kou'].flatMap(n=>read('data/gtfs/sources/shintetsu-'+n)),show);
  const original=new Map([...jy,...kobe].map(t=>[t.id,t]));
  assert.equal(files.size,10);
  assert.equal(original.size,2326);
  for(const [name,data] of files){
    const sheets=JSON.parse(JSON.stringify(data));
    const {key,day}=sheets[0];
    assert.equal(name,'japan/simulation/'+key+'-'+day+'.json');
    const window=serviceWindow(sheets,simulationPath(key,raw,network,show));
    assert.equal([...window.at(10800)].length,0);
    for(const sheet of sheets){
      for(const [start,end] of sheet.windows){
        for(const t of window.at(start)){
          if(t.start!==start || !original.has(t.id)) continue;
          const old=original.get(t.id);
          assert.equal(t.day,day);
          assert.equal(t.end,old.end);
          assert.equal(t.start,old.start);
          assert.deepEqual(locate(t,(t.start+t.end)/2),locate(old,(t.start+t.end)/2));
          original.delete(t.id);
        }
        assert.ok([...window.at(end)].every(train=>train.end>end));
      }
    }
  }
  assert.equal(original.size,0);
});

test('cancel stale loads, reuse recent areas, release idle schedules and reload after eviction',async()=>{
  const pending=[];
  let changes=0;
  const cache=createTrainCache({network,raw,displayedPath:show,retain:20,
    onChange:()=>changes++,onError:assert.fail,
    load:(name,signal)=>new Promise(resolve=>pending.push({name,signal,done:()=>resolve(files.get('japan/simulation/'+name+'.json'))})),
  });
  const keys=query(16,tokyo);
  cache.sync(keys,'weekday');
  cache.sync(keys,'weekday');
  assert.equal(pending.length,1);
  cache.sync(keys,'holiday');
  assert.equal(pending[0].signal.aborted,true);
  assert.equal(pending[1].name,'yamanote-holiday');
  pending[1].done();
  pending[0].done();
  await wait(0);
  assert.equal(changes,1);
  const trains=()=>[...cache.active(8*3600)];
  const original=trains();
  assert.ok(original.length>0 && original.every(t=>t.day==='holiday'));
  cache.sync(new Set(),'holiday');
  assert.equal(trains().length,0);
  cache.sync(keys,'holiday');
  assert.deepEqual(trains().map(t=>t.id),original.map(t=>t.id));
  assert.equal(pending.length,2);
  cache.sync(new Set(),'holiday');
  await wait(40);
  cache.sync(keys,'holiday');
  assert.equal(pending.length,3);
  cache.sync(new Set(),'holiday');
  assert.ok(pending[2].signal.aborted);
});


test('Yamanote interior and 2 km exterior buffer use the core thresholds',()=>{
  const ring=raw.get(595);
  const core=tokyoZone(ring);
  assert.ok(core(35.69,139.74));
  const [lat,lng]=ring.reduce((a,b)=>a[1]>b[1]?a:b);
  assert.ok(core(lat,lng+.021));
  assert.ok(!core(lat,lng+.023));
  const visible=trainVisibility(ring);
  for(const [start,full,y,x] of [[12.4,14.5,35.681,139.767],[11.8,12.7,34.8886,135.23]]){
    const ids=Array.from({length:1000},(_,i)=>'jr-023-weekday-'+i);
    const sample=z=>ids.filter(id=>visible(z,id,y,x));
    assert.equal(sample(start-.01).length,0);
    const first=sample(start),middle=sample((start+full)/2);
    assert.ok(first.length>70&&first.length<130);
    assert.ok(middle.length>500&&middle.length<600);
    assert.ok(first.every(id=>middle.includes(id)));
    assert.deepEqual(sample(start),first);
    assert.deepEqual(sample(full),ids);
  }
});
