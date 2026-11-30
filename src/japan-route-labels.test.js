import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {drawJapanRouteLabels} from './japan-route-labels.js';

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
function render(zoom, byLine, occupied = []) {
 globalThis.document = parseHTML('<html></html>').document;
 const markers = [];
 const L = {
  divIcon:options => options,
  marker:(point, options) => ({addTo:() => markers.push({point, html:options.icon.html})})
 };
 drawJapanRouteLabels({L,map,layer:{clearLayers(){}},byLine,lines,zoom,occupied});
 return markers;
}

test('route labels change from text to line symbols at zoom 11 and stay upright along reversed geometry', () => {
 const paths = new Map([[1, [[[180,420],[40,20]]]]]);
 const [overview] = render(10, paths);
 assert.equal(overview.html.textContent, '山手線');
 assert.equal(overview.html.querySelector('b'), null);
 const [detail] = render(11, paths);
 assert.equal(detail.html.querySelector('b').textContent, 'JY');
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

test('an uncoded route displays its name without a placeholder badge at detailed zoom', () => {
 const [label] = render(17, new Map([[2, [[[110,40],[110,400]]]]]));
 assert.equal(label.html.textContent, '津軽線');
 assert.equal(label.html.querySelector('b'), null);
});
