import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shintetsu} from './shintetsu.js';
import {locate} from './train-motion.js';
import {routeIdentity} from './japan-route-identity.js';
import {diagramColor} from './japan-diagram.js';

const read=file=>JSON.parse(readFileSync(new URL('../'+file+'.json',import.meta.url)));
const network=read('public-japan/japan/network');
const {routes}=read('public-japan/japan/diagram');
const sheets=['ari','ao','kou'].flatMap(name=>read('data/gtfs/sources/shintetsu-'+name));
const trains=shintetsu(network,routes,sheets,()=>null);

test('all Shintetsu schedules use continuous, finite open tracks and service colors',()=>{
  assert.equal(trains.filter(t=>t.day==='weekday').length,654);
  assert.equal(trains.filter(t=>t.day==='holiday').length,635);
  assert.equal(new Set(trains.map(t=>t.id)).size,1289);
  const colors={普通:'#b22d00',準急:'#00b050',急行:'#227acb',特快速:'#ff0000'};
  assert.equal(new Set(trains.map(t=>t.color)).size,4);
  const stations=new Map(network.stations.filter(s=>s.lines.some(id=>id>=222&&id<=226)).map(s=>[s.name,s]));
  for (const train of trains) {
    assert.equal(train.number,'');
    assert.equal(train.color,colors[train.type]);
    assert.equal(train.origin,train.legs[0].from);
    assert.equal(train.destination,train.legs.at(-1).to);
    for (const leg of train.legs) {
      assert.ok(leg.end>leg.start && leg.from!==leg.to);
      const [lat,lng]=train.path.display().point({...leg,f:1});
      const stop=stations.get(leg.to);
      assert.ok(Math.hypot(lat-stop.lat,lng-stop.lng)<.002, leg.to);
    }
  }
});

test('特快速 skips Arimaguchi while following its track and holds at published stops',()=>{
  const train=trains.find(t=>t.type==='特快速' && t.start===7*3600+8*60);
  assert.equal(train.destination,'新開地');
  const state=locate(train,7*3600+24*60);
  assert.equal(state.f,1);
  assert.equal(state.to,'岡場');
  assert.equal(state.next,'谷上');
  const path=train.path.base;
  assert.ok(Math.abs(path.meters('岡場','谷上')-path.meters('岡場','有馬口')-path.meters('有馬口','谷上'))<.01);
});

test('branch trips retain one identity through common sections and after midnight',()=>{
  const ao=trains.find(t=>t.origin==='粟生'&&t.destination==='新開地');
  assert.equal(ao.line,222);
  assert.ok(ao.legs.some(l=>l.to==='鈴蘭台'));
  const park=trains.find(t=>t.destination==='三田'&&t.arrival===24*3600+46*60);
  assert.equal(park.line,223);
  assert.equal(locate(park,park.arrival-1).next,'三田');
  for (const train of trains) {
    assert.equal(train.end,train.arrival+50);
    assert.equal(locate(train,train.arrival).f,1);
    assert.equal(locate(train,train.end-0.01).next,undefined);
    assert.equal(locate(train,train.end),null);
  }
});

test('only the Shintetsu operator uses the red KB badge on Kobe Kosoku',()=>{
  for (const id of [222,223,224,225,226]) {
    const line=network.lines[id];
    assert.equal(diagramColor(line),'#b22d00');
    assert.equal(routeIdentity(line).code,'KB');
    assert.equal(routeIdentity(line).iconUrl,'/japan/icons/shintetsu-kb.svg');
  }
  for (const id of [156,164]) assert.notEqual(routeIdentity(network.lines[id]).code,'KB');
});

test('filter membership changes at physical junctions in either direction, including skipped stops',()=>{
  const ao=trains.find(t=>t.origin==='粟生'&&t.destination==='新開地').path;
  const park=trains.find(t=>t.origin==='ウッディタウン中央').path;
  const express=trains.find(t=>t.type==='特快速').path;
  for(const [path,from,to,id] of [
    [ao,'粟生','鈴蘭台',222],[ao,'鈴蘭台','湊川',226],[ao,'湊川','新開地',225],
    [park,'ウッディタウン中央','横山',223],[park,'横山','三田',224],
  ]) {
    assert.equal(path.lineAt({from,to,f:.5}),id);
    assert.equal(path.lineAt({from:to,to:from,f:.5}),id);
  }
  assert.equal(express.lineAt({from:'岡場',to:'谷上',f:.05}),224);
  assert.equal(express.lineAt({from:'岡場',to:'谷上',f:.95}),226);
});
