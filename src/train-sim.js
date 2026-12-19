import {keikyuColors,operatingService} from './keikyu.js';
import {trainTag} from './train-tag.js';
import bulletIcon from './shinkansen-tag.svg';
import {laneSnap,runsOn,serviceDate} from './jr-simulation.js';
import {diagramColor} from './japan-diagram.js';
import {locate, profiles, serviceTime} from './train-motion.js';
import {minTrainZoom,trainVisibility} from './train-visibility.js';
import {itineraries} from './train-schedule.js';
import {buildServiceIndex,createTrainCache} from './train-cache.js';
import {createTimeline} from './train-timeline.js';
import './train-sim.css';

export async function startSimulation(map, network, routes, displayedPath, color, toast, currentFilter=()=>null,diagram,displayedLines) {
  const index=buildServiceIndex(routes,diagram);
  const showTrain=trainVisibility(index.raw.get(itineraries.yamanote[0]));
  const area=map.getContainer().parentElement;
  area.insertAdjacentHTML('beforeend',`
    <div class="sim-tags"></div>
    <div class="sim-board" aria-label="已选列车"></div>`);
  const board=area.querySelector('.sim-board'), tags=area.querySelector('.sim-tags');
  const timeline=createTimeline(area,toast,refresh);
  const cache=createTrainCache({
    network,raw:index.raw,displayedPath,onChange:refresh,
    jr:index.jr,color:id=>diagramColor(network.lines[id]),snap:laneSnap(displayedLines,()=>map.getZoom()),
    onError(key,error){
      console.error(error);
      toast((key==='keikyu'?'京急':key.startsWith('jr-')?'JR 东日本':key==='yamanote'?'山手线':'神户电铁')+'模拟加载失败，请稍后重试');
    },
  });
  let nearby=[],sampleSecond,frame,date;
  const selected=new Map(), markers=new Map();

  function button(train,isCard=false) {
    const node=document.createElement('button');
    node.style.setProperty('--train',train.color||profiles[train.type]?.color||color);
    if(train.flags) node.classList.add('sim-jr');
    else if (train.color) node.classList.add('sim-shintetsu',train.type==='普通'?'sim-local':'sim-special');
    const number=document.createElement('strong');
    number.textContent=train.number||train.type;
    const label=document.createElement('span');
    if(isCard) label.append(number,document.createElement('br'),train.number?train.type+' · '+train.destination+' 行':train.origin+'–'+train.destination);
    node.append(label);
    node.onclick=()=>{
      if (selected.has(train)) {
        selected.get(train).remove();
        selected.delete(train);
      } else {
        if (selected.size>=10) return toast('最多同时选择 10 趟车，请先取消一趟');
        const card=button(train,true);
        card.title='点击取消选择';
        card.append(document.createElement('span'));
        board.append(card);
        selected.set(train,card);
        board.scrollLeft=board.scrollWidth;
      }
      refresh();
    };
    return node;
  }
  // Resolve timetable loading only on viewport, filter or service-day changes.
  let loadedDay;
  function refresh(){
    if(document.hidden) return;
    loadedDay=serviceTime(timeline.epoch).day;
    const bounds=map.getBounds();
    cache.sync(index.query(map.getZoom(),bounds.pad(.1),currentFilter()),loadedDay);
    sampleSecond=undefined;
    draw();
  }

  function draw(){
    if(document.hidden) return;
    const epoch=timeline.epoch;
    const {day,time}=serviceTime(epoch);
    if(day!==loadedDay) return refresh();
    const filter=currentFilter();
    if(sampleSecond!==Math.floor(epoch)){
      sampleSecond=Math.floor(epoch);
      date=serviceDate(epoch,day);
      nearby=[];
      const pinned=new Set([...selected.keys()].map(t=>t.id));
      const bounds=map.getBounds();
      // Recheck distant trains once per simulated second. The margin covers
      // more than a second of travel at the highest supported speed.
      const zoom=map.getZoom();
      if(zoom>=minTrainZoom) for(const train of cache.active(time,date)){
        if(pinned.has(train.id)) continue;
        const state=locate(train,time);
        if(!state) continue;
        const [lat,lng]=train.path.base.point(state);
        if(lat<bounds.getSouth()-.002 || lat>bounds.getNorth()+.002 ||
           lng<bounds.getWest()-.002 || lng>bounds.getEast()+.002) continue;
        if(showTrain(zoom,train.id,lat,lng)) nearby.push(train);
      }
    }
    const visible=new Set();
    const {x:w,y:h}=map.getSize();
    for(const train of [...selected.keys(),...nearby]){
      const card=selected.get(train);
      const operating=day===train.day&&runsOn(train.mask,date);
      const state=operating&&locate(train,time);
      const flags=train.flags;
      const service=operatingService(train,time);
      const joined=flags?.join;
      const split=flags?.branch && time<flags.branch[0]*60;
      const number=flags?.renumber&&time>=flags.renumber[1]*60?flags.renumber[0]:service.number;
      const destination=joined?joined[2]+'併結 → '+joined[3]:split?train.destination+'・'+flags.branch[2]:train.destination;
      function update(node){
        if(node.dataset.service===number+service.type+destination)return;
        node.dataset.service=number+service.type+destination;
        if(node!==card){
          const ends=split?[train.destination,flags.branch[2]]:[joined?joined[3]:train.destination];
          const tag=trainTag(service,number,ends);
          const grade=document.createElement(tag.grade?'b':'img');
          if(tag.grade) grade.textContent=tag.grade;
          else { grade.src=bulletIcon; grade.alt='新幹線'; }
          const label=document.createElement('strong');
          label.textContent=tag.service;
          const end=document.createElement('small');
          end.textContent=tag.destination;
          node.firstChild.replaceChildren(grade,label,end);
          node.title=[number,service.type,train.origin+' → '+destination].filter(Boolean).join(' · ');
          node.setAttribute('aria-label',node.title);
          return;
        }
        if(!flags)return;
        node.querySelector('strong').textContent=number;
        node.firstChild.lastChild.textContent=service.type+' · '+destination+' 行';
      }
      const gradeColor=flags?.changes && keikyuColors[service.type];
      if (card) {
        if(flags?.changes)card.style.setProperty('--train',gradeColor||train.color);
        update(card);
        const status=state ? (state.next?'下一站 '+state.next:joined?joined[2]+'併結 '+joined[1]:'终到 '+state.to)
          : !operating?'当日不开行':time<train.start?'尚未发车':joined?'已併結 '+joined[1]:'已到终点';
        if (card.lastChild.textContent!==status) card.lastChild.textContent=status;
      }
      if (!state)continue;
      const line=train.path.lineAt(state);
      if(filter&&!card&&!filter.has(line))continue;
      const geometry=train.path.display();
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
      update(marker);
      if(train.lineColor&&marker.dataset.line!==(gradeColor||String(line))){
        marker.style.setProperty('--train',gradeColor||train.lineColor(line));
        marker.dataset.line=gradeColor||line;
      }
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
  map.on('move zoomend resize',refresh);
  function tick(now) {
    if(document.hidden) return;
    timeline.advance(now,nearby.length>0 || selected.size>0);
    frame=requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(frame);
    if(document.hidden){
      cache.sync(new Set(),loadedDay);
      nearby=[];
      for(const marker of markers.values()) marker.remove();
      markers.clear();
    }else{
      timeline.advance(performance.now(),false);
      refresh();
      frame=requestAnimationFrame(tick);
    }
  });
  refresh();
  if(!document.hidden) frame=requestAnimationFrame(tick);
  return refresh;
}
