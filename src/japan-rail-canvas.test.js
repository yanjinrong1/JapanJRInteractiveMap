import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {railCanvasClass} from './japan-rail-canvas.js';

const {window}=parseHTML('<html><body></body></html>');
global.window=window;
global.document=window.document;
window.screen={};
const {default:L}=await import('leaflet');
const RailCanvas=railCanvasClass(L);

function fixture(width,height,dpr){
  window.devicePixelRatio=dpr;
  const renderer=new RailCanvas({pane:'railLines'});
  const canvas=renderer._container=document.createElement('canvas');
  renderer._map={
    getSize:()=>L.point(width,height),
    getCenter:()=>L.latLng(35,139),
    getZoom:()=>15,
    containerPointToLayerPoint:p=>p.add([47,-18]),
  };
  let transform;
  renderer._ctx={setTransform(...args){transform=args;}};
  renderer._update();
  return {canvas,renderer,transform};
}

test('4K at 125% uses native backing pixels with 10% padding per side',()=>{
  const {canvas,renderer}=fixture(3072,1728,1.25);
  assert.equal(renderer.options.padding,.1);
  assert.equal(canvas.width,4608);
  assert.equal(canvas.height,2593);
  assert.equal(canvas.style.width,'3686px');
  assert.equal(canvas.style.height,'2074px');
});

test('fractional DPR and odd dimensions keep map corners aligned through panning',()=>{
  for(const dpr of [1,1.25,1.5,2,3]){
    const {canvas,renderer,transform}=fixture(1431,871,dpr);
    const [sx,,,sy,tx,ty]=transform;
    const {min,max}=renderer._bounds;
    assert.ok(Math.abs(min.x*sx+tx)<1e-6 && Math.abs(min.y*sy+ty)<1e-6);
    assert.ok(Math.abs(max.x*sx+tx-canvas.width)<1e-6);
    assert.ok(Math.abs(max.y*sy+ty-canvas.height)<1e-6);
    assert.ok(Math.abs(sx-Math.min(dpr,2))<.001);
    renderer._map.containerPointToLayerPoint=p=>p.add([65,24]);
    renderer._update();
    assert.equal(renderer._bounds.min.x,min.x+18);
    assert.equal(renderer._bounds.min.y,min.y+42);
  }
});

test('shared renderer keeps highlights below transfers and drops removed paths',()=>{
  const {renderer}=fixture(1200,800,1);
  const paths=['track','highlight','transfer'].map(name=>({name,options:{}}));
  paths.forEach(path=>renderer._initPath(path));
  const order=()=>{
    const names=[];
    for(let p=renderer._drawFirst;p;p=p.next) names.push(p.layer.name);
    return names;
  };
  assert.deepEqual(order(),['track','highlight','transfer']);
  renderer._requestRedraw=()=>{};
  renderer._removePath(paths[1]);
  renderer._removePath(paths[2]);
  assert.deepEqual(order(),['track']);
});
