export function installContinuousWheelZoom(map,reducedMotion,animation=window){
 const container=map.getContainer();
 let target, anchor, pointer, offset, lastFrame;
 let frame=null, active=false, starting=false;

 function finish(){
  if(frame!==null)animation.cancelAnimationFrame(frame);
  frame=null;
  target=undefined;
  pointer=undefined;
  if(!active)return;
  active=false;
  map._moveEnd(true);
 }

 function animate(time){
  frame=null;
  const current=map.getZoom();
  const elapsed=lastFrame===undefined?16:Math.min(48,time-lastFrame);
  lastFrame=time;
  const remaining=target-current;
  const next=reducedMotion.matches||Math.abs(remaining)<.004
   ?target:current+remaining*(1-Math.exp(-elapsed/55));
  // Use the same Leaflet 1.9 camera events as touch zoom. The renderers follow
  // each frame, and the railway layout rebuilds once on moveend.
  const center=map.unproject(map.project(anchor,next).subtract(offset),next);
  map._move(center,next,{pinch:true,round:false});
  if(next===target)finish();
  else if(active)frame=animation.requestAnimationFrame(animate);
 }

 function wheel(event){
  if(event.defaultPrevented||!event.deltaY)return;
  event.preventDefault();
  if(map._animatingZoom||map.touchZoom?._zooming||map.dragging?.moving())return;
  // Wheel ticks, trackpads and desktop pinch (Ctrl+wheel) report pixels,
  // lines or pages. A cap avoids large jumps from high-resolution devices.
  const units=event.deltaMode===1?16:event.deltaMode===2?map.getSize().y:1;
  const delta=Math.max(-.85,Math.min(.85,-event.deltaY*units/168));
  const current=map.getZoom();
  const next=Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),(target??current)+delta));
  if(!active&&next===current)return;
  const point=map.mouseEventToContainerPoint(event);
  if(!pointer?.equals(point)){
   anchor=map.containerPointToLatLng(point);
   pointer=point;
   offset=point.subtract(map.getSize().divideBy(2));
  }
  target=next;
  if(active)return;
  map._stop();
  active=true;
  starting=true;
  map._moveStart(true,false);
  starting=false;
  lastFrame=undefined;
  frame=animation.requestAnimationFrame(animate);
 }

 function interrupt(){if(!starting)finish();}
 function dispose(){
  finish();
  container.removeEventListener('wheel',wheel);
  container.removeEventListener('pointerdown',finish,true);
  map.off('movestart',interrupt);
 }

 container.addEventListener('wheel',wheel,{passive:false});
 container.addEventListener('pointerdown',finish,true);
 map.on('movestart',interrupt);
 map.once('unload',dispose);
 return finish;
}
