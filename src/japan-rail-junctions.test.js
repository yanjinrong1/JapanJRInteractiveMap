import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {indexJapanDiagram,layoutJapanDiagram,selectJapanDiagram} from './japan-diagram.js';
import {indexRailJunctions,alignRailJunctions} from './japan-rail-junctions.js';
import {mapStroke} from './japan-map-scale.js';

test('shared rail junctions connect to a common anchor across map zoom levels',()=>{
 const read=name=>JSON.parse(readFileSync(new URL(`../public-japan/japan/${name}.json`,import.meta.url)));
 const network=read('network');
 const source=indexJapanDiagram(read('diagram').routes);
 const junctions=indexRailJunctions(network,source);
 const samples=[['京急蒲田',72,69],['代々木上原',204,376],['竹田',79,66],['姪浜',118,499]];
 for(const [name,trunk,branch] of samples){
  const junction=[...junctions.values()].find(item=>network.stations[item.id].name===name&&item.lines.has(branch));
  assert.ok(junction,name);
  const [lat,lng]=junction.point;
  const bounds={getSouth:()=>lat-.02,getNorth:()=>lat+.02,getWest:()=>lng-.022,getEast:()=>lng+.022,contains:()=>true};
  const selected=selectJapanDiagram(source,bounds);
  for(let zoom=11;zoom<=18;zoom++){
   const size=256*2**zoom;
   const project=([y,x])=>({x:(x+180)/360*size,y:(1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)*size/2});
   const unproject=({x,y})=>[Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI,x/size*360-180];
   const {gap}=mapStroke(5,zoom);
   const paths=layoutJapanDiagram(selected,gap,project,unproject);
   const anchors=alignRailJunctions(paths,new Map([[junction.id,junction]]),project,unproject,gap,bounds).get(junction.id);
   const message=`${name}, zoom ${zoom}`;
   assert.ok(anchors?.has(trunk),message);
   assert.deepEqual(anchors.get(trunk).point,anchors.get(branch)?.point,message);
   if(name==='京急蒲田'){
    const {x,y}=anchors.get(branch).point;
    assert.ok(paths.get(branch).some(path=>[path[0],path.at(-1)].some(point=>{
     const p=project(point);
     return Math.hypot(p.x-x,p.y-y)<.001;
    })),message);
   }
  }
 }
});
