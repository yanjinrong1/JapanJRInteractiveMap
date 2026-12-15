import {compile, locate, loop, profiles, serviceTime} from './train-motion.js';
import {loadTimetableGroup} from './japan-timetable-groups.js';
import './train-sim.css';

const clock = seconds => new Date(seconds*1000).toISOString().slice(11,19);

export async function startSimulation(map, network, rawPath, displayedPath, color, toast) {
  const stations=network.stations.filter(s=>s.lines.includes(595));
  const base=loop(rawPath,stations);
  const trains=(await loadTimetableGroup('630')).flatMap(sheet=>compile(sheet,base));
  const area=map.getContainer().parentElement;
  area.insertAdjacentHTML('beforeend',`
    <div class="sim-tags"></div>
    <div class="sim-board" aria-label="已选列车"></div>
    <section class="sim-bar" aria-label="山手线模拟时间轴">
      <button class="sim-jump" title="定位山手线 · JR 东日本 2026 年 12 月时刻表">JY 山手線<small>模拟 · 2026.12</small></button>
      <label>东京 +9<input type="text" maxlength="8" placeholder="HH:MM:SS" aria-label="东京时间"></label>
      <label>UTC<input type="text" maxlength="8" placeholder="HH:MM:SS" aria-label="UTC 时间"></label>
      <input type="range" min="0" max="86399" step="1" aria-label="东京时间轴">
      <button class="sim-play" aria-label="暂停">Ⅱ</button>
      <select aria-label="播放倍速">${[1,2,4,8,16,32].map(n=>`<option value="${n}">${n}×</option>`).join('')}</select>
      <button class="sim-now">现在</button>
    </section>`);
  const bar=area.querySelector('.sim-bar'), board=area.querySelector('.sim-board');
  const tags=area.querySelector('.sim-tags');
  const [tokyo,utc,slider]=bar.querySelectorAll('input');
  const play=bar.querySelector('.sim-play'), speed=bar.querySelector('select');
  let epoch=Date.now()/1000, last=performance.now(), paused=false, dragging=false;
  let path, route=base;
  const selected=new Map(), markers=new Map();
  function seek(seconds,offset=0) {
    epoch=Math.floor((epoch+offset)/86400)*86400+seconds-offset;
    last=performance.now();
    draw();
  }
  for (const field of [tokyo,utc]) {
    field.onfocus=()=>field.select();
    field.onkeydown=e=>{ if (e.key==='Enter') field.blur(); };
    field.onchange=()=>{
      if (!/^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(field.value)) {
        toast('请输入 24 小时制时间，例如 08:30 或 08:30:15');
      } else {
        const [h,m,s=0]=field.value.split(':').map(Number);
        seek(h*3600+m*60+s,field===tokyo?32400:0);
      }
      field.value=clock(epoch+(field===tokyo?32400:0));
    };
  }
  slider.onpointerdown=e=>{slider.setPointerCapture(e.pointerId); dragging=true;};
  slider.onlostpointercapture=slider.onpointercancel=slider.onpointerup=()=>{dragging=false;};
  slider.oninput=()=>seek(+slider.value,32400);
  function pause(value) {
    paused=value;
    play.textContent=paused?'▶':'Ⅱ';
    play.setAttribute('aria-label',paused?'播放':'暂停');
  }
  play.onclick=()=>pause(!paused);
  bar.querySelector('.sim-now').onclick=()=>{
    speed.value='1';
    pause(false);
    epoch=Date.now()/1000;
    last=performance.now();
    draw();
  };
  bar.querySelector('.sim-jump').onclick=()=>{
    const {day,time}=serviceTime(epoch);
    const active=trains.find(t=>t.day===day && locate(t,time));
    map.setView(active?base.point(locate(active,time)):[35.681085,139.767],15);
    if (!active) toast('当前无车运行，可将东京时间调至 08:00');
  };

  function button(train) {
    const node=document.createElement('button');
    node.style.setProperty('--train',profiles[train.type].color||color);
    const number=document.createElement('strong');
    number.textContent=train.number;
    const label=document.createElement('span');
    label.append(number,document.createElement('br'),train.type+' · '+train.destination+' 行');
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
  let shownSecond;
  function draw() {
    const {day,time}=serviceTime(epoch);
    if (shownSecond!==Math.floor(epoch)) {
      shownSecond=Math.floor(epoch);
      if (document.activeElement!==tokyo) tokyo.value=clock(epoch+32400);
      if (document.activeElement!==utc) utc.value=clock(epoch);
      if (!dragging) slider.value=Math.floor(time%86400);
    }
    const visible=new Set();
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
      if (!state) continue;
      const current=displayedPath();
      if (path!==current) {
        path=current;
        route=path?loop(path,stations):base;
      }
      // Leaflet's latLngToContainerPoint rounds to whole pixels before panning.
      const layer=map.project(route.point(state)).subtract(map.getPixelOrigin());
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
      const chord=m=>map.project(route.point(state,m),18).subtract(map.project(route.point(state,-m),18));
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
    const elapsed=Math.max(0,now-last);
    last=now;
    if (!paused&&!dragging) {
      epoch+=elapsed/1000*Number(speed.value);
      if (map.getZoom()>=14.5 || selected.size || shownSecond!==Math.floor(epoch)) draw();
    }
    requestAnimationFrame(tick);
  }
  draw();
  requestAnimationFrame(tick);
}
