import test from 'node:test';
import assert from 'node:assert/strict';
import {hideCoveredStations, mergeCrossingStations, primaryStationTrack, roundedStationBlock, transferDisplaySettings} from './japan-station-visibility.js';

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
 const merge=(links,angle=45,distance=150)=>mergeCrossingStations([a,b],links,{angle,distance},(a,b,center)=>({center}));
 const link={from:a.group,to:b.group};
 assert.deepEqual(merge([link]),[{center:{x:4,y:0}}]);
 assert.deepEqual(merge([]),[a,b]);
 assert.deepEqual(merge([{...link,outdoor:true}]),[a,b]);
 assert.deepEqual(merge([link],90),[a,b]);
 assert.deepEqual(merge([link],45,100),[a,b]);
 b.directions=()=>[{line:2,x:4,y:5,dx:1,dy:1}];
 assert.deepEqual(merge([link]),[a,b]);
});

test('the initial transfer thresholds can be tuned separately through the URL',()=>{
 assert.deepEqual(transferDisplaySettings(new URLSearchParams()),{angle:45,distance:150});
 assert.deepEqual(transferDisplaySettings(new URLSearchParams('transferAngle=55&transferDistance=120')),{angle:55,distance:120});
 assert.deepEqual(transferDisplaySettings(new URLSearchParams('transferAngle=foo&transferDistance=-1')),{angle:45,distance:150});
});

test('station blocks keep a rounded 2:1 shape and clear the outermost tracks',()=>{
 const center={x:200,y:300},axis={x:.6,y:.8},normal={x:-.8,y:.6},border=1;
 for(const [span,expected] of [[0,6.25],[20,13.125]]){
  const {polygon,width,length}=roundedStationBlock(center,axis,span,5,border);
  assert.equal(width,expected);
  assert.equal(length,2*width);
  const measure=direction=>polygon.map(p=>(p.x-center.x)*direction.x+(p.y-center.y)*direction.y);
  const along=measure(axis),across=measure(normal);
  assert.ok(Math.abs(Math.max(...along)-Math.min(...along)+border-length)<1e-9);
  assert.ok(Math.abs(Math.max(...across)-Math.min(...across)+border-width)<1e-9);
  assert.ok(along.every((v,i)=>Math.abs(v)<(length-border)/2-1e-8||Math.abs(across[i])<(width-border)/2-1e-8));
 }
});

test('the JR track sets the crossing block orientation even when the other track is closer',()=>{
 const subway={line:0,dx:1,dy:0,distance:1},jr={line:1,dx:1,dy:1,distance:3};
 const lines=[{operator:'東京地下鉄'},{operator:'東日本旅客鉄道'}];
 const primary=primaryStationTrack([subway,jr],lines);
 assert.equal(primary,jr);
 assert.equal(primaryStationTrack([subway],lines),subway);
});
