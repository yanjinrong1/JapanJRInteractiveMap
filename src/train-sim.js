import {compile, locate, loop, profiles, serviceTime} from './train-motion.js';
import {shintetsu} from './shintetsu.js';
import {loadTimetableGroup,shintetsuGroups} from './japan-timetable-groups.js';
import {createTimeline} from './train-timeline.js';
import './train-sim.css';

export async function startSimulation(map, network, routes, displayedPath, color, toast, currentFilter=()=>null) {
  const stations=network.stations.filter(s=>s.lines.includes(595));
  const base=loop(routes.find(r=>r[0]===595)[3],stations);
  const trains=(await loadTimetableGroup('630')).flatMap(sheet=>compile(sheet,base).map(train=>({...train,line:595})));
  try {
    const kobe=await Promise.all(shintetsuGroups.map(loadTimetableGroup));
    trains.push(...shintetsu(network,routes,kobe.flat(),displayedPath));
  } catch (error) {
    console.error(error);
    toast('神户电铁模拟加载失败');
  }
  const area=map.getContainer().parentElement;
  area.insertAdjacentHTML('beforeend',`
    <div class="sim-tags"></div>
    <div class="sim-board" aria-label="已选列车"></div>`);
  const board=area.querySelector('.sim-board'), tags=area.querySelector('.sim-tags');
  const timeline=createTimeline(area,toast,draw);
  let path, route=base;
  const selected=new Map(), markers=new Map();

  function button(train) {
    const node=document.createElement('button');
    node.style.setProperty('--train',train.color||profiles[train.type]?.color||color);
    if (train.path) node.classList.add('sim-shintetsu',train.type==='普通'?'sim-local':'sim-special');
    const number=document.createElement('strong');
    number.textContent=train.number||train.type;
    const label=document.createElement('span');
    label.append(number,document.createElement('br'),train.number?train.type+' · '+train.destination+' 行':train.origin+'–'+train.destination);
    node.append(label);
    node.onclick=()=>{
      if (selected.has(train)) {
        selected.get(train).remove();
        selected.delete(train);
      } else {
        if (selected.size>=10) return toast('最多同时选择 10 趟车，请先取消一趟');
        const card=button(train);
        card.title='点击取消选择';
        card.append(document.createElement('span'));
        board.append(card);
        selected.set(train,card);
        board.scrollLeft=board.scrollWidth;
      }
      draw();
    };
    return node;
  }
  function draw() {
    const epoch=timeline.epoch;
    const {day,time}=serviceTime(epoch);
    const visible=new Set(), filter=currentFilter();
    const {x:w,y:h}=map.getSize();
    const list=map.getZoom()>=14.5?trains:selected.keys();
    for (const train of list) {
      const card=selected.get(train);
      const state=day===train.day && locate(train,time);
      if (card) {
        const status=state ? (state.next?'下一站 '+state.next:'终到 '+state.to)
          : train.day!==day?'当日不开行':time<train.start?'尚未发车':'已到终点';
        if (card.lastChild.textContent!==status) card.lastChild.textContent=status;
      }
      if (!state || (filter && !card && !filter.has(train.path?.lineAt(state)??train.line))) continue;
      const current=displayedPath(595);
      if (path!==current) {
        path=current;
        route=path?loop(path,stations):base;
      }
      const geometry=train.path?.display()??route;
      // Leaflet's latLngToContainerPoint rounds to whole pixels before panning.
      const layer=map.project(geometry.point(state)).subtract(map.getPixelOrigin());
      const {x,y}=map.layerPointToContainerPoint(layer);
      if (x<0||x>w||y<0||y>h) continue;
      visible.add(train);
      if (!markers.has(train)) {
        const marker=button(train);
        tags.append(marker);
        markers.set(train,marker);
      }
      const marker=markers.get(train);
      if (marker.getAttribute('aria-pressed')!==String(!!card)) marker.setAttribute('aria-pressed',String(!!card));
      // Two centered chords smooth bends without moving the tag center off the track.
      const chord=m=>map.project(geometry.point(state,m),18).subtract(map.project(geometry.point(state,-m),18));
      const axis=chord(24).add(chord(12));
      const heading=Math.atan2(axis.y,axis.x);
      marker.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${heading}rad)`;
      // Hysteresis keeps text from flipping repeatedly on nearly vertical track.
      if (Math.abs(Math.cos(heading))>.08 || !marker.dataset.oriented) {
        marker.firstChild.style.transform=axis.x<0?'rotate(180deg)':'';
        if (!marker.dataset.oriented) marker.dataset.oriented='1';
      }
    }
    for (const [train,marker] of markers) if (!visible.has(train)) {
      marker.remove();
      markers.delete(train);
    }
  }
  map.on('move zoomend resize',draw);
  function tick(now) {
    timeline.advance(now,map.getZoom()>=14.5 || selected.size>0);
    requestAnimationFrame(tick);
  }
  draw();
  requestAnimationFrame(tick);
  return draw;
}
