import {operatingService} from './keikyu.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {serviceGeometry} from './japan-service-routes.js';
import {alignUenoCorridor} from './japan-ueno.js';
import {alignNorthernCorridor} from './japan-northern.js';
import {indexJapanDiagram,selectJapanDiagram,layoutJapanDiagram} from './japan-diagram.js';
import {mapStroke} from './japan-map-scale.js';
import {alignTokyoPlatform} from './japan-tokyo-platform.js';
import {laneSnap,jrWindow} from './jr-simulation.js';
import {buildServiceIndex} from './train-cache.js';
import {locate,distance} from './train-motion.js';
import coverage from './jr-index.json' with {type:'json'};

const dir=new URL('../public-japan/japan/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)));
const {routes}=read('diagram');
const diagram=indexJapanDiagram(serviceGeometry(routes,read('batch05-approaches')));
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

test('Kagayaki 500 and 501 follow the rendered lane from Tokyo through Ueno and Akabane to north of Omiya',()=>{
  const bounds={getSouth:()=>35.67,getNorth:()=>35.98,getWest:()=>139.59,getEast:()=>139.8};
  const scene=selectJapanDiagram(diagram,bounds);
  let paths,zoom;
  const snap=laneSnap(line=>paths.get(line),()=>zoom);
  const win=jrWindow(sheet('004'),'004','weekday',jr,()=>'',snap);
  const inbound=[...win.at(508*60,15)].find(t=>t.number==='3500E');
  const outbound=[...win.at(380*60,15)].find(t=>t.number==='3501E');
  for(zoom of [11,13,15,17,18]){
    const scale=256*2**zoom/360, gap=mapStroke(5,zoom).gap;
    const project=([y,x])=>({x:x*scale,y:-y*scale/.812});
    const unpack=p=>[-p.y*.812/scale,p.x/scale];
    paths=layoutJapanDiagram(scene,gap,project,unpack);
    const nippori=alignUenoCorridor(paths,gap,project,unpack);
    alignTokyoPlatform(paths,gap,project,unpack);
    alignNorthernCorridor(paths,gap,project,unpack,diagram,nippori);
    for(const train of [inbound,outbound]){
      const south=train===inbound;
      const legs=south?train.legs.slice(-3):train.legs.slice(0,3);
      const path=train.path.display();
      let previous;
      for(const {section} of legs){
        const limit=Math.min(section.meters,section.from==='長野'||section.to==='長野'?4000:Infinity);
        const count=Math.ceil(limit/10);
        for(let i=0;i<=count;i++){
          const f=section.from==='長野'?1-limit*(1-i/count)/section.meters:limit*(i/count)/section.meters;
          const state={section,f},p=path.point(state);
          assert.equal(train.path.lineAt(state),435);
          if(previous)assert.ok(distance(previous,p)<30,zoom+' jump at '+p);
          previous=p;
          const a=path.point(state,-24),b=path.point(state,24);
          assert.ok(distance(a,b)>1,zoom+' collapsed heading at '+p);
          if(zoom>=15)assert.equal(b[0]<a[0],south,zoom+' heading at '+p);
          assert.ok(distance(p,snap(435,p))<.01);
        }
      }
    }
  }
});

test('heading remains on the assigned fragment across a line change and redraw',()=>{
  const a=[[35,139],[35.01,139]],b=[[35.005,139],[35.005,139.01]];
  let paths=new Map([[1,[a]],[2,[b]]]);
  const snap=laneSnap(id=>paths.get(id));
  const state={section:{point:(_,m)=>m<0?[35.004,139]:[35.005,139.001]},f:.5};
  const p=[35.005,139.0001];
  assert.equal(snap(1,p,state,24)[1],139);
  paths.set(1,[[[35,139.002],[35.01,139.002]]]);
  assert.equal(snap(1,p,state)[1],139.002);
  assert.equal(snap(2,p,{...state},24)[0],35.005);
});

test('a platform coordinate alone does not change branches, but a scheduled continuation connects',()=>{
  const incoming=[[35,139,0],[35.01,139,0]];
  const outgoing=[[35.01,139.001,0],[35.02,139.001,0]];
  const routes=new Map([[400,[incoming]],[597,[outgoing]]]);
  const data={
    routes:[['A','B',[[400,0,0,1],[597,0,0,0]],1202],['B','C',[[597,0,0,1]],1112]],
    trains:[['1M','普通',[],0,[0,3,3,1,6,6],{}],['2M','普通',[],0,[0,3,3],{}]]
  };
  const snap=laneSnap(id=>routes.get(id));
  const [through,terminal]=jrWindow(data,'101','weekday',routes,()=>'',snap).at(1,15);
  const atB=locate(through,179);
  assert.equal(through.path.lineAt(atB),400);
  const p=through.path.display().point(atB);
  assert.ok(distance(p,through.path.display().point(locate(through,180)))<.01);
  assert.ok(distance(p,outgoing[0])<.01);
  assert.ok(distance(terminal.path.display().point(locate(terminal,180)),incoming[1])<.01);
});

test('Keikyu through trains retain one identity across operators and Kamata reversal',()=>{
  const win=jrWindow(read('simulation/keikyu-weekday'),'keikyu','weekday',jr,()=>'',(_,p)=>p);
  const find=(number,minute)=>{
    const matches=[...win.at(minute*60,15)].filter(t=>t.number===number);
    assert.equal(matches.length,1,number);
    return matches[0];
  };
  const airport=find('1100K',710);
  assert.deepEqual(lines(airport),[583,65,60,378,72,69]);
  assert.equal(operatingService(airport,684*60).type,'アクセス特急');
  assert.equal(operatingService(airport,778*60).type,'エアポート快特');
  const reverse=find('741T',442);
  assert.deepEqual(lines(reverse),[69,72,70]);
  assert.equal(operatingService(reverse,460*60).number,'740TX');
  const outbound=find('1233T',740);
  assert.deepEqual(lines(outbound),[69,72,378,60,65]);
  assert.deepEqual(outbound.flags.changes.map(c=>c[2]),['普通','快速']);
  assert.ok(!lines(find('528N',433)).includes(72));
  assert.ok(!lines(find('728H',433)).includes(378));
});

test('Shinkansen tags retain service colors on shared tracks on both calendars',()=>{
  const groups=[
    ['003',{'はやぶさ':'#41934c','はやて':'#41934c','やまびこ':'#41934c','なすの':'#41934c',
      'つばさ':'#f36221','こまち':'#ed4399'}],
    ['004',{'とき':'#f58d79','たにがわ':'#f58d79','あさま':'#800080','かがやき':'#800080',
      'はくたか':'#800080','つるぎ':'#800080'}]
  ];
  for(const [group,expected] of groups)for(const day of ['weekday','holiday']){
    const win=windowFor(group,day);
    const seen=new Set();
    for(let minute=360;minute<1440;minute+=20){
      for(const train of win.at(minute*60,day==='weekday'?15:13)){
        const name=train.type.replace(/^新幹線\s*/,'').replace(/[0-9０-９].*/,'');
        assert.equal(train.color,expected[name],train.type);
        assert.equal(train.lineColor,null);
        seen.add(name);
      }
    }
    assert.deepEqual(seen,new Set(Object.keys(expected)));
  }
});
