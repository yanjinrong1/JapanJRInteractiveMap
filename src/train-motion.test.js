import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compile,locate,loop,motion,serviceTime} from './train-motion.js';

test('short local runs use the schedule, with excess time held at B',()=>{
  for (const interval of [180,360]) {
    const m=motion(1000,interval,'普通',25);
    assert.equal(m.run,130);
    assert.equal(m.fraction(0),0);
    assert.ok(Math.abs(m.fraction(65)-.5)<1e-8);
    assert.equal(m.fraction(130),1);
    assert.equal(m.fraction(interval),1);
    assert.ok(m.v<10);
  }
  assert.equal(motion(1000,360,'普通',25,true).run,360);
});

test('express and ordinary respect the line cap even with rounded times',()=>{
  for (const type of ['普通','急行']) {
    const m=motion(1500,60,type,20);
    assert.equal(m.v,20);
    assert.equal(m.run,85);
    assert.equal(m.fraction(2)*1500,4);
  }
});

test('Tokyo service day rolls over at 03:00, not midnight',()=>{
  const at=t=>serviceTime(Date.parse(t)/1000);
  assert.deepEqual(at('2026-12-04T15:24:00Z'),{day:'weekday',time:87840});
  assert.deepEqual(at('2026-12-04T18:00:00Z'),{day:'holiday',time:10800});
});

test('both loop directions, partial trips and midnight trains follow continuous station legs',()=>{
  const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
  const sheets=read('data/gtfs/sources/jreast-630-2026-12.json');
  const path=read('public-japan/japan/diagram.json').routes.find(r=>r[0]===595)[3];
  const route=loop(path,read('public-japan/japan/network.json').stations.filter(s=>s.lines.includes(595)));
  for (const sheet of sheets) {
    for (const [number,,,,clocks] of sheet.trains) {
      const indices=clocks.flatMap((clock,i)=>/^\d{4}$/.test(clock)?[i]:[]);
      assert.equal(indices.length,indices.at(-1)-indices[0]+1,number);
    }
  }
  const trains=sheets.flatMap(s=>compile(s,route));
  assert.equal(new Set(trains.map(t=>t.id)).size,1037);
  for (const train of trains) {
    const last=train.legs.at(-1);
    assert.equal(train.arrival,last.end);
    assert.equal(train.end,last.end+50);
    assert.deepEqual(locate(train,last.end+49.9),{from:last.from,to:last.to,f:1,next:undefined});
    assert.equal(locate(train,train.end),null);
    for (const leg of train.legs) {
      assert.ok(leg.start<leg.end && leg.end-leg.start>=leg.curve.run-1e-6);
      assert.ok(route.meters(leg.from,leg.to)<3000);
      const state=locate(train,leg.start);
      assert.equal(state.next,leg.to);
      assert.ok(route.point(state).every(Number.isFinite));
    }
  }
});

test('heading samples continue through stops and the loop seam in both directions',()=>{
  const stations=[[0,0],[0,.01],[.01,.01],[.01,0]].map(([lat,lng],i)=>({lat,lng,name:String(i)}));
  const ring=loop(stations.map(s=>[s.lat,s.lng]),stations);
  for (const offset of [-24,-12,0,12,24]) {
    const incoming=ring.point({from:'3',to:'0',f:1},offset);
    const outgoing=ring.point({from:'0',to:'1',f:0},offset);
    const reverse=ring.point({from:'0',to:'3',f:0},-offset);
    for (const p of [outgoing,reverse]) assert.ok(Math.hypot(p[0]-incoming[0],p[1]-incoming[1])<1e-10);
  }
});
