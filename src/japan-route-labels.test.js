import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {drawJapanRouteLabels} from './japan-route-labels.js';
import {routeIdentity} from './japan-route-identity.js';
import {readFileSync} from 'node:fs';

const lines = [
 {name:'3号線銀座線', operator:'東京地下鉄', category:'4'},
 {name:'山手線', operator:'東日本旅客鉄道', category:'2', service:true, code:'JY'},
 {name:'津軽線', operator:'東日本旅客鉄道', category:'2'}
];
const width = 440, height = 220;
const map = {
 getSize:() => ({x:width,y:height}),
 getBounds:() => ({getNorth:() => height,getSouth:() => 0,getEast:() => width,getWest:() => 0}),
 latLngToContainerPoint:([y,x]) => ({x,y}),
 containerPointToLatLng:([x,y]) => [y,x]
};
function render(zoom, byLine, occupied = [], routeLines=lines) {
 globalThis.document = parseHTML('<html></html>').document;
 const markers = [];
 const L = {
  divIcon:options => options,
  marker:(point, options) => ({addTo:() => markers.push({point, html:options.icon.html})})
 };
 drawJapanRouteLabels({L,map,layer:{clearLayers(){}},byLine,lines:routeLines,zoom,occupied});
 return markers;
}

test('route labels change from text to line symbols at zoom 11 and stay upright along reversed geometry', () => {
 const paths = new Map([[1, [[[180,420],[40,20]]]]]);
 const [overview] = render(10, paths);
 assert.equal(overview.html.textContent, '山手線');
 assert.equal(overview.html.querySelector('img'), null);
 const [detail] = render(11, paths);
 assert.match(detail.html.querySelector('img').getAttribute('src'), /JR_JY_line_symbol\.svg$/);
 const angle = Number(detail.html.style.transform.match(/rotate\((.*)rad\)/)[1]);
 assert.ok(Math.abs(angle - Math.atan2(140,400)) < .001);
});

test('labels find a visible stretch of long paths, reserve occupied space, and give JR first choice', () => {
 const paths = new Map([[0, [[[100,-100000],[100,100000]]]], [1, [[[100,100000],[100,-100000]]]]]);
 const labels = render(14, paths);
 assert.equal(labels.length, 2);
 assert.match(labels[0].html.textContent,/山手/);
 for (const {point:[y,x]} of labels) assert.ok(x>0 && x<width && y>0 && y<height);
 assert.equal(render(14, paths, [[0,0,width,height]]).length, 0);
});

test('a cached route label moves if its edge would cover a new station name', () => {
 const paths = new Map([[2, [[[110,40],[110,400]]]]]);
 const [{point:[y,x]}] = render(13.2, paths);
 const labels = render(13.2, paths, [[x+12,y-8,x+36,y+8]]);
 assert.ok(labels.every(({point:[nextY,nextX]}) => nextY !== y || nextX !== x));
});

test('an uncoded route displays its name without a placeholder badge at detailed zoom', () => {
 const [label] = render(17, new Map([[2, [[[110,40],[110,400]]]]]));
 assert.equal(label.html.textContent, '津軽線');
 assert.equal(label.html.querySelector('img'), null);
});

test('same-name lines and reused line IDs keep their own operator icon',()=>{
 const paths=new Map([[0,[[[110,40],[110,400]]]]]);
 const sendai={id:0,operator:'仙台市',name:'東西線',category:'3'};
 const tokyo={id:0,operator:'東京地下鉄',name:'5号線東西線',category:'4'};
 const [first]=render(16,paths,[],[tokyo]);
 const [second]=render(16,paths,[],[sendai]);
 assert.match(first.html.querySelector('img').getAttribute('src'),/Tokyo_Metro_T%C5%8Dzai_Line\.svg$/);
 assert.equal(second.html.querySelector('img').getAttribute('src'),'/japan/icons/sendai-tozai.svg');
 assert.equal(routeIdentity({...sendai,operator:'Unlisted'}).iconUrl,undefined);
});

test('all Shinkansen lines have their operator pictogram and JB uses its source image',()=>{
 const {lines}=JSON.parse(readFileSync(new URL('../public-japan/japan/network.json',import.meta.url)));
 const bulletTrains=lines.filter(line=>line.category==='1');
 assert.equal(bulletTrains.length,9);
 assert.ok(bulletTrains.every(line=>/Shinkansen_jr[cehkw]\.svg$/.test(routeIdentity(line).iconUrl)));
 assert.equal(routeIdentity(lines.find(line=>line.code==='JB')).iconUrl,
  'https://upload.wikimedia.org/wikipedia/commons/0/03/JR_JB_line_symbol.svg');
 assert.equal(routeIdentity(lines.find(line=>line.name==='津軽線')).iconUrl,undefined);
});
