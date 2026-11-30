import test from 'node:test';
import assert from 'node:assert/strict';
import {hideCoveredStations, mergeCrossingStations, transferDisplaySettings} from './japan-station-visibility.js';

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
