import assert from 'node:assert/strict';
import test from 'node:test';
import {installContinuousWheelZoom} from './japan-continuous-zoom.js';

class Point {
 constructor(x,y){this.x=x;this.y=y;}
 equals(p){return this.x===p.x&&this.y===p.y;}
 subtract(p){return new Point(this.x-p.x,this.y-p.y);}
 divideBy(n){return new Point(this.x/n,this.y/n);}
}

test('wheel zoom preserves the pointer anchor and commits once per gesture', ()=>{
 const frames=new Map(), listeners=new Map(), events=[];
 let zoom=12, time=0, handle=0, center=new Point(100,100);
 const point=new Point(160,110), half=new Point(200,150), container=new EventTarget();
 const animation={
  requestAnimationFrame(callback){frames.set(++handle,callback);return handle;},
  cancelAnimationFrame:id=>frames.delete(id)
 };
 const map={
  getContainer:()=>container,getSize:()=>new Point(400,300),
  getZoom:()=>zoom,getMinZoom:()=>4,getMaxZoom:()=>18,
  mouseEventToContainerPoint:()=>point,
  containerPointToLatLng:p=>new Point(center.x+p.x-half.x,center.y+p.y-half.y).divideBy(2**zoom),
  project:(p,z)=>p.divideBy(2**-z),unproject:(p,z)=>p.divideBy(2**z),
  _stop(){},_moveStart(){events.push('start');listeners.get('movestart')();},
  _move(nextCenter,nextZoom){center=map.project(nextCenter,nextZoom);zoom=nextZoom;events.push(zoom);},
  _moveEnd(){events.push('end');},
  on:(name,callback)=>listeners.set(name,callback),once:(name,callback)=>listeners.set(name,callback),
  off:name=>listeners.delete(name)
 };
 const motion={matches:false};
 installContinuousWheelZoom(map,motion,animation);
 function tick(){
  time+=16;
  for(const [id,callback] of [...frames]){frames.delete(id);callback(time);}
 }
 function wheel(deltaY){
  const event=new Event('wheel',{cancelable:true});
  Object.assign(event,{deltaY,deltaMode:0});
  container.dispatchEvent(event);
  assert.equal(event.defaultPrevented,true);
 }
 const anchor=map.containerPointToLatLng(point);
 wheel(-84);
 tick();
 assert.ok(zoom>12&&zoom<12.5);
 wheel(-42);
 wheel(21);
 for(let i=0;i<40&&frames.size;i++)tick();
 assert.equal(zoom,12.625);
 assert.deepEqual(events.filter(event=>typeof event==='string'),['start','end']);
 assert.ok(Math.abs(map.containerPointToLatLng(point).x-anchor.x)<1e-10);
 assert.ok(Math.abs(map.containerPointToLatLng(point).y-anchor.y)<1e-10);

 wheel(-84);
 tick();
 container.dispatchEvent(new Event('pointerdown'));
 assert.equal(frames.size,0);
 assert.equal(events.at(-1),'end');

 motion.matches=true;
 zoom=17.9;
 wheel(-84);
 tick();
 assert.equal(zoom,18);
 wheel(-84);
 assert.equal(frames.size,0);
 listeners.get('unload')();
});
