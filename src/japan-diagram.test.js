import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {indexJapanDiagram,selectJapanDiagram,layoutJapanDiagram,diagramStationShapes} from './japan-diagram.js';

function bounds(south,west,north,east){
 return {getSouth:()=>south,getWest:()=>west,getNorth:()=>north,getEast:()=>east};
}

test('a shared corridor remains one connected stroke per route across consecutive pieces',()=>{
 const scene=selectJapanDiagram(indexJapanDiagram([
  [[0,1,2],[[0,0],[0,40],[0,80]]],
  [[0,1,2],[[0,160],[0,120],[0,80]]],
  [[0,1],[[0,160],[0,200]]],
  [[2],[[0,160],[45,205]]]
 ]),bounds(-1,-1,50,205));
 const project=([y,x])=>({x,y}), unproject=({x,y})=>[y,x];
 const tracks=layoutJapanDiagram(scene,8,project,unproject);
 for(const paths of tracks.values())assert.equal(paths.length,1);
 const lines=[...tracks.values()].map(([path])=>path);
 for(const line of lines)assert.ok(line.every((point,i)=>i===0||Math.hypot(point[0]-line[i-1][0],point[1]-line[i-1][1])<20));
 const midpoint=lines.map(line=>line.reduce((best,p)=>Math.abs(p[1]-80)<Math.abs(best[1]-80)?p:best));
 assert.ok(Math.abs(midpoint[0][0]-midpoint[1][0])>7);
 assert.ok(Math.abs(midpoint[1][0]-midpoint[2][0])>7);
 const station=diagramStationShapes(tracks,5,project)([0,80],new Set([0,1,2]));
 assert.ok(station.a && station.distance>14);
});

test('the national build shares a Tokyo–Kanda reference and preserves regional corridors',()=>{
 const source=new URL('../public-japan/japan/',import.meta.url);
 const read=name=>JSON.parse(readFileSync(new URL(name,source)));
 const {corridors}=read('diagram.json');
 const network=read('network.json');
 const lines=new Set(corridors.flatMap(([owners])=>owners));
 assert.ok(lines.size>590);
 const index=indexJapanDiagram(corridors);
 for(const box of [bounds(35.686,139.768,35.6916,139.771),bounds(35.682,139.696,35.699,139.704),
                  bounds(34.696,135.48,34.72,135.52),bounds(43.05,141.31,43.087,141.39)]){
  const scene=selectJapanDiagram(index,box);
  assert.ok(scene.segments.some(({lanes})=>lanes.length>=2));
 }
 const kanda=selectJapanDiagram(index,bounds(35.686,139.768,35.6916,139.771));
 assert.ok(kanda.segments.some(({lanes})=>{
  const names=lanes.map(({line})=>network.lines[line].code||network.lines[line].name);
  return ['JY','JK','JU / JT','JC','東北新幹線'].every(name=>names.includes(name));
 }));
});
