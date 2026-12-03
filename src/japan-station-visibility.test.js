import test from 'node:test';
import assert from 'node:assert/strict';
import {hideCoveredStations, mergeTransferStations, parallelStationTracks, primaryStationTrack, capsuleStationBlock, capsuleStationBorder, crossingStationDiameter, transferDisplaySettings} from './japan-station-visibility.js';

test('hide stations entirely covered by a larger station, preserving selected stops',()=>{
 const hub={center:{x:0,y:0},polygon:[{x:-10,y:-4},{x:10,y:-4},{x:10,y:4},{x:-10,y:4}],priority:5};
 const covered={center:{x:5,y:0},radius:2};
 const partiallyVisible={center:{x:9,y:0},radius:2};
 const selected={center:{x:-6,y:0},radius:2,protected:true};
 const result=hideCoveredStations([covered,partiallyVisible,selected,hub]);
 assert.deepEqual(result.hidden,[covered]);
 assert.deepEqual(result.visible,[hub,partiallyVisible,selected]);
});

test('only confirmed, nearby crossing transfers merge into one symbol',()=>{
 const a={group:{point:[35,139]},center:{x:0,y:0},diameter:6,
  directions:()=>[{line:1,x:0,y:0,dx:1,dy:0}]};
 const b={group:{point:[35.001,139]},center:{x:4,y:5},diameter:6,
  directions:()=>[{line:2,x:4,y:5,dx:0,dy:-1}]};
 const merge=(links,angle=45,distance=150)=>mergeTransferStations([a,b],links,{angle,distance},({center})=>({center}));
 const link={from:a.group,to:b.group};
 assert.deepEqual(merge([link]),[{center:{x:4,y:0}}]);
 assert.deepEqual(merge([]),[a,b]);
 assert.deepEqual(merge([{...link,outdoor:true}]),[a,b]);
 assert.deepEqual(merge([link],90),[a,b]);
 assert.deepEqual(merge([link],45,100),[a,b]);
 b.directions=()=>[{line:2,x:4,y:5,dx:1,dy:1}];
 assert.deepEqual(merge([link]),[a,b]);
});

test('transfer angles use the same global 35-degree boundary',()=>{
 assert.deepEqual(transferDisplaySettings(new URLSearchParams()),{angle:35,distance:150,parallelAngle:35,parallelDistance:25});
 assert.deepEqual(transferDisplaySettings(new URLSearchParams('transferAngle=55&transferDistance=120&parallelDistance=30')),
  {angle:35,distance:120,parallelAngle:35,parallelDistance:30});
 const a={group:{point:[35,139]},center:{x:0,y:0},diameter:5,
  directions:()=>[{line:1,x:0,y:0,dx:1,dy:0}]};
 const b={group:{point:[35.0001,139]},center:{x:0,y:0},diameter:5};
 const links=[{from:a.group,to:b.group}],settings=transferDisplaySettings(new URLSearchParams());
 for(const [angle,kind] of [[35,'parallel'],[35.1,'crossing']]){
  const radians=angle*Math.PI/180;
  b.directions=()=>[{line:2,x:0,y:0,dx:Math.cos(radians),dy:Math.sin(radians)}];
  assert.deepEqual(mergeTransferStations([a,b],links,settings,result=>result.kind),[kind]);
 }
});

test('parallel capsules have semicircular ends and retain both margins',()=>{
 const center={x:200,y:300},axis={x:.6,y:.8},normal={x:-.8,y:.6},border=2.2;
 for(const [span,lines,expectedWidth,expectedLength] of [
  [6,2,6.5,11.55],[20,3,6.5,26.25],[30,4,6.5,36.75],[35,5,15,46]
 ]){
  const {polygon,width,length}=capsuleStationBlock(center,axis,span,5,border,lines);
  assert.equal(width,expectedWidth);
  assert.ok(Math.abs(length-expectedLength)<1e-8);
  const measure=direction=>polygon.map(p=>(p.x-center.x)*direction.x+(p.y-center.y)*direction.y);
  const along=measure(axis),across=measure(normal);
  assert.ok(Math.abs(Math.max(...along)-Math.min(...along)+border-length)<1e-8);
  assert.ok(Math.abs(Math.max(...across)-Math.min(...across)+border-width)<1e-8);
  const centerShift=(length-width)/2;
  for(let i=0;i<13;i++)assert.ok(Math.abs(Math.hypot(along[i]-centerShift,across[i])-(width-border)/2)<1e-8);
 }
});

test('small capsules use the ordinary border below zoom 15 in either line style',()=>{
 for(const border of [.55,1.1]){
  assert.equal(capsuleStationBorder(14.99,2,border),border);
  assert.equal(capsuleStationBorder(14.99,4,border),border);
  assert.equal(capsuleStationBorder(14.99,5,border),border*2);
  assert.equal(capsuleStationBorder(15,4,border),border*2);
 }
});

test('a crossing capsule gets its direction from separate parallel lanes',()=>{
 const lines=[
  {operator:'東日本旅客鉄道',role:'trunk'},
  {operator:'私鉄',role:'trunk'},{operator:'私鉄',role:'branch'},
  {operator:'東日本旅客鉄道',role:'branch'},{operator:'東日本旅客鉄道',role:'branch'}
 ];
 const tracks=[
  {line:0,x:0,y:0,dx:0,dy:1},
  {line:1,x:0,y:-5,dx:1,dy:0},{line:2,x:0,y:0,dx:1,dy:0},
  {line:3,x:-5,y:0,dx:0,dy:1},{line:4,x:5,y:0,dx:0,dy:1}
 ];
 const onlyHorizontal=parallelStationTracks(tracks.slice(0,3),lines,5);
 assert.equal(onlyHorizontal.primary,tracks[1]);
 assert.deepEqual(onlyHorizontal.tracks,tracks.slice(1,3));
 const horizontalThird={line:5,x:0,y:5,dx:1,dy:0};
 const twoBundles=parallelStationTracks([...tracks,horizontalThird],lines,5);
 assert.equal(twoBundles.primary,tracks[0]);
 assert.deepEqual(twoBundles.tracks,[tracks[0],...tracks.slice(3)]);
 const overlapping={...tracks[1],x:12,line:6};
 assert.equal(parallelStationTracks([tracks[0],tracks[1],overlapping],lines,5),undefined);
});

test('capsule orientation prefers JR trunk, private trunk, JR branch, then private branch',()=>{
 const tracks=Array.from({length:4},(_,line)=>({line,dx:1,dy:0,distance:line}));
 const lines=[
  {operator:'京阪電気鉄道',name:'宇治線'},
  {operator:'東日本旅客鉄道',name:'五日市線'},
  {operator:'京阪電気鉄道',name:'京阪本線'},
  {operator:'東日本旅客鉄道',name:'中央本線'}
 ];
 for(let i=1;i<=4;i++)assert.equal(primaryStationTrack(tracks.slice(0,i),lines),tracks[i-1]);
});

test('a three-line crossing merges at one intersection and grows one line width per route',()=>{
 const candidates=[0,60,120].map((angle,i)=>({
  group:{point:[35+i*.0001,139]},center:{x:0,y:0},diameter:5,
  directions:()=>[{line:i,x:0,y:0,dx:Math.cos(angle*Math.PI/180),dy:Math.sin(angle*Math.PI/180)}]
 }));
 const links=candidates.slice(1).map((b,i)=>({from:candidates[i].group,to:b.group}));
 const merged=mergeTransferStations(candidates,links,transferDisplaySettings(new URLSearchParams()),value=>value);
 assert.equal(merged.length,1);
 assert.equal(merged[0].kind,'crossing');
 assert.equal(merged[0].members.length,3);
 assert.deepEqual(merged[0].center,{x:0,y:0});
 assert.deepEqual([2,3,4].map(n=>crossingStationDiameter(10,n)),[15,25,35]);
});

test('parallel stations can share one block only if every platform is within the threshold',()=>{
 const candidates=[0,10,21,33].map((metres,i)=>({
  group:{point:[35+metres/111320,139]},center:{x:i*4,y:0},diameter:5,
  directions:()=>[{line:i,x:i*4,y:0,dx:0,dy:1}]
 }));
 const links=candidates.slice(1).map((b,i)=>({from:candidates[i].group,to:b.group}));
 const use=members=>members.map(c=>c.directions()[0].line);
 const merged=mergeTransferStations(candidates,links,{angle:45,distance:150,parallelAngle:10},
  ({members,kind})=>({lines:use(members),kind}));
 assert.ok(merged.some(symbol=>symbol.kind==='parallel'&&symbol.lines.length===3));
 assert.ok(merged.every(symbol=>!symbol.lines||symbol.lines.length<=3));
});

test('the 25 m parallel limit is independent of the crossing limit',()=>{
 const a={group:{point:[35,139]},center:{x:0,y:0},diameter:6,
  directions:()=>[{line:1,x:0,y:0,dx:1,dy:0}]};
 const b={group:{point:[]},center:{x:4,y:5},diameter:6,
  directions:()=>[{line:2,x:4,y:5,dx:1,dy:0}]};
 const settings=transferDisplaySettings(new URLSearchParams());
 const merge=metres=>{
  b.group.point=[35+metres/111320,139];
  return mergeTransferStations([a,b],[{from:a.group,to:b.group}],settings,({kind})=>kind);
 };
 assert.deepEqual(merge(24.99),['parallel']);
 assert.deepEqual(merge(25.01),[a,b]);
 b.directions=()=>[{line:2,x:4,y:5,dx:0,dy:1}];
 assert.deepEqual(merge(149.99),['crossing']);
 assert.deepEqual(merge(150.01),[a,b]);
});

test('confirmed through services share a symbol outside the angle thresholds',()=>{
 const a={group:{point:[35,139]},center:{x:0,y:0},diameter:5,directions:()=>[]};
 const b={group:{point:[35,139.001]},center:{x:5,y:0},diameter:5,directions:()=>[]};
 const links=[{from:a.group,to:b.group,sharedStation:true}];
 const result=mergeTransferStations([a,b],links,{angle:45,distance:150,parallelAngle:10},value=>value);
 assert.equal(result.length,1);
 assert.equal(result[0].kind,'shared');
 assert.deepEqual(result[0].members,[a,b]);
});
