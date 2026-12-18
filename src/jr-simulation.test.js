import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {serviceGeometry} from './japan-service-routes.js';
import {jrWindow} from './jr-simulation.js';
import {buildServiceIndex} from './train-cache.js';
import {locate,distance} from './train-motion.js';
import coverage from './jr-index.json' with {type:'json'};

const dir=new URL('../public-japan/japan/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)));
const {routes}=read('diagram');
const diagram=serviceGeometry(routes,read('batch05-approaches')).map(([line,,,points])=>({line,points}));
const {jr,query}=buildServiceIndex(routes,diagram);
const sheet=(group,day='weekday')=>read('simulation/jr-'+group+'-'+day);
const windowFor=(group,day='weekday')=>jrWindow(sheet(group,day),group,day,jr,()=>'',(_,point)=>point);
const lines=(train)=>[...new Set(train.legs.flatMap(leg=>
  Array.from({length:501},(_,i)=>leg.section.line(i/500))))];

test('N’EX 2 splits in Tokyo, 1 joins, 4 changes number without a phantom second train',()=>{
  for(const day of ['weekday','holiday']){
    const win=windowFor('023',day);
    const at=t=>[...win.at(t,day==='weekday'?15:13)];
    const numbers=(t,id)=>at(t).filter(x=>x.type.endsWith('ス'+id+'号')).map(x=>x.number).sort();
    assert.deepEqual(numbers(532*60-1,2),['2002M']);
    assert.deepEqual(numbers(532*60,2),['2002M','2202M']);
    const [ofuna,shinjuku]=at(532*60).filter(t=>['2002M','2202M'].includes(t.number));
    const point=t=>t.path.base.point(locate(t,532*60));
    assert.ok(distance(point(ofuna),point(shinjuku))<1);
    assert.equal(ofuna.destination,'大船');
    assert.deepEqual(lines(ofuna),[415,423,602,601]);
    assert.deepEqual(lines(shinjuku),[601,641,607]);
    assert.equal(shinjuku.legs[0].start,536*60);
    assert.deepEqual(numbers(378*60-1,1),['2001M','2201M']);
    assert.deepEqual(numbers(378*60,1),['2001M']);
    const through=at(562*60).find(t=>t.number==='2004M');
    assert.equal(through.destination,'新宿');
    assert.deepEqual(through.flags.renumber,['2204M',562]);
    assert.deepEqual(lines(through),[415,423,602,601,641,607]);
  }
});

test('express corridors use the correct branches and keep one train across tables',()=>{
  for(const [group,num,time,dest,ids] of [
    ['223','5M',480,'白馬',[598,429,406,424]],
    ['102','1091M',574,'東武日光',[607,611,464]],
    ['102','1083M',631,'鬼怒川温泉',[607,611,464,457]],
    ['102','3091M',1105,'小田原',[607,433]],
    ['240','1M',405,'いわき',[606,410]],
    ['101','4021M',625,'修善寺',[355,18]],
    ['223','2103M',520,'河口湖',[496,495]],
    ['003','121B',372,'新庄',[435,389]],
  ]){
    const train=[...windowFor(group).at(time*60,15)].find(t=>t.number===num);
    assert.equal(train?.destination,dest,num);
    assert.deepEqual(lines(train),ids,num);
    assert.equal(train.end-train.arrival,50);
    assert.equal(locate(train,train.end),null);
  }
});

test('viewport and physical filter index the freight connector without loading at low zoom',()=>{
  const bounds={getSouth:()=>35.617,getNorth:()=>35.624,getWest:()=>139.729,getEast:()=>139.739};
  assert.equal(query(9.49,bounds).size,0);
  for(const zoom of [9.5,10.8,13,14]) assert.deepEqual([...query(zoom,bounds,new Set([641]))],['jr-023']);
  assert.deepEqual([...query(16,bounds,new Set([641]))],['jr-023']);
  assert.equal(query(16,bounds,new Set()).size,0);
});

test('all JR day slices resolve into the reviewed diagram and have no duplicated timed legs',()=>{
  const assets=readdirSync(new URL('simulation/',dir)).filter(name=>name.startsWith('jr-'));
  assert.equal(assets.length,Object.keys(coverage).length*2);
  for(const day of ['weekday','holiday']){
    const seen=new Map();
    for(const group of Object.keys(coverage)){
      const {routes,trains}=sheet(group,day);
      for(const [from,to,parts,meters] of routes){
        assert.ok(meters>0&&parts.length,group+from+to);
        for(const [id,k,i,j] of parts){
          const path=jr.get(id)[k];
          assert.ok(Math.min(i,j)>=0&&Math.max(i,j)<path.length,group+from+to);
        }
      }
      for(const [num,,dates,start,data] of trains){
        let mask=0;
        for(let d=1;d<=31;d++){
          if((day==='holiday')!==(d%7>=5||d>=30))continue;
          if(!dates.length||(dates[0]>0?dates.includes(d):!dates.includes(-d)))mask|=1<<(d-1);
        }
        assert.ok(mask,group+num);
        let previous=start;
        for(let i=0;i<data.length;i+=3){
          const [from,to]=routes[data[i]];
          const arr=data[i+1],dep=data[i+2];
          assert.ok(previous<=arr&&arr<=dep,group+num+from+to);
          const key=[num,from,to,arr].join('/');
          assert.equal((seen.get(key)||0)&mask,0,key);
          seen.set(key,(seen.get(key)||0)|mask);
          previous=dep;
        }
      }
    }
  }
});
