const interval=300; // five minutes
const spacing=18; // pixels per minor tick
const tokyoOffset=9*3600;
const clock=seconds=>new Date(seconds*1000).toISOString().slice(11,19);

export function timelineOffset(pixels) {
  return Math.round(pixels*interval/spacing);
}

export function createTimeline(area,toast,redraw) {
  const document=area.ownerDocument;
  area.insertAdjacentHTML('beforeend',`
    <section class="sim-bar" aria-label="列车模拟时间轴">
      <div class="sim-clocks">
        <label>东京<input type="text" maxlength="8" aria-label="东京时间"></label>
        <label>UTC<input type="text" maxlength="8" aria-label="UTC 时间"></label>
      </div>
      <div class="sim-tools">
        <button class="sim-play" aria-label="暂停">Ⅱ</button>
        <button data-step="-1800" aria-label="后退 30 分钟">‹</button>
        <button data-step="1800" aria-label="前进 30 分钟">›</button>
        <select aria-label="播放倍速">${[1,2,4,8,16,32].map(n=>`<option value="${n}">${n}×</option>`).join('')}</select>
        <button class="sim-now">现在</button>
      </div>
      <div class="sim-ruler" role="slider" tabindex="0" aria-label="东京时间轴" aria-valuemin="0" aria-valuemax="86399">
        <div class="sim-ticks" aria-hidden="true"></div>
      </div>
    </section>`);
  const bar=area.querySelector('.sim-bar');
  const [tokyo,utc]=bar.querySelectorAll('input');
  const play=bar.querySelector('.sim-play'), speed=bar.querySelector('select');
  const ruler=bar.querySelector('.sim-ruler'), strip=bar.querySelector('.sim-ticks');
  // Cover the widest ruler plus one interval on each side of the viewport.
  const ticks=Array.from({length:61},(_,i)=>{
    const tick=document.createElement('span');
    tick.style.left=(i-30)*spacing+'px';
    strip.append(tick);
    return tick;
  });
  let epoch=Date.now()/1000, last=performance.now(), paused=false, drag;
  let shownSecond, shownTick;
  function render() {
    const second=Math.floor(epoch);
    if (second===shownSecond) return;
    shownSecond=second;
    const local=second+tokyoOffset;
    if (document.activeElement!==tokyo) tokyo.value=clock(local);
    if (document.activeElement!==utc) utc.value=clock(second);
    ruler.setAttribute('aria-valuenow',local%86400);
    ruler.setAttribute('aria-valuetext',clock(local));
    const index=Math.floor(local/interval);
    strip.style.transform=`translateX(${-(local%interval)*spacing/interval}px)`;
    if (index===shownTick) return;
    shownTick=index;
    ticks.forEach((tick,i)=>{
      const n=index+i-30;
      tick.textContent=n%6===0?clock(n*interval).slice(0,5):'';
    });
  }
  function seek(value) {
    epoch=value;
    last=performance.now();
    render();
    redraw();
  }
  for (const field of [tokyo,utc]) {
    const offset=field===tokyo?tokyoOffset:0;
    field.onfocus=()=>field.select();
    field.onkeydown=e=>{ if (e.key==='Enter') field.blur(); };
    field.onchange=()=>{
      if (!/^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(field.value)) {
        toast('请输入 24 小时制时间，例如 08:30 或 08:30:15');
      } else {
        const [h,m,s=0]=field.value.split(':').map(Number);
        seek(Math.floor((epoch+offset)/86400)*86400+h*3600+m*60+s-offset);
      }
      field.value=clock(epoch+offset);
    };
    field.onblur=()=>{field.value=clock(epoch+offset);};
  }
  bar.addEventListener('pointerdown',e=>{
    if (e.pointerType==='touch') bar.classList.add('touch-open');
  });
  document.addEventListener('pointerdown',e=>{
    if (!bar.contains(e.target)) bar.classList.remove('touch-open');
  });
  ruler.onpointerdown=e=>{
    if (e.button!==0 || drag) return;
    ruler.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,epoch,moved:false};
  };
  ruler.onpointermove=e=>{
    if (drag?.id!==e.pointerId) return;
    const dx=drag.x-e.clientX;
    if (!drag.moved && Math.abs(dx)<3) return;
    drag.moved=true;
    seek(drag.epoch+timelineOffset(dx));
  };
  ruler.onpointerup=e=>{
    if (drag?.id!==e.pointerId) return;
    if (!drag.moved) {
      const rect=ruler.getBoundingClientRect();
      seek(drag.epoch+timelineOffset(e.clientX-rect.left-rect.width/2));
    }
    drag=null;
  };
  ruler.onlostpointercapture=ruler.onpointercancel=e=>{
    if (drag?.id===e.pointerId) drag=null;
  };
  ruler.onkeydown=e=>{
    const step={ArrowLeft:-60,ArrowRight:60,ArrowDown:-60,ArrowUp:60,PageDown:-1800,PageUp:1800}[e.key];
    if (!step) return;
    e.preventDefault();
    seek(epoch+step);
  };
  for (const button of bar.querySelectorAll('[data-step]')) button.onclick=()=>seek(epoch+Number(button.dataset.step));
  function pause(value) {
    paused=value;
    play.textContent=paused?'▶':'Ⅱ';
    play.setAttribute('aria-label',paused?'播放':'暂停');
  }
  play.onclick=()=>pause(!paused);
  bar.querySelector('.sim-now').onclick=()=>{
    speed.value='1';
    pause(false);
    seek(Date.now()/1000);
  };
  render();
  return {
    get epoch(){return epoch;},
    advance(now,animate){
      const elapsed=Math.max(0,now-last);
      last=now;
      if (paused||drag) return;
      epoch+=elapsed/1000*Number(speed.value);
      const changed=shownSecond!==Math.floor(epoch);
      render();
      if (animate||changed) redraw();
    },
  };
}
