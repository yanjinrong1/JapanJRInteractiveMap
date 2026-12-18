export const profiles = {
  高速: { dwell: 60, acceleration: 2, speed: 320 / 3.6 },
  特急: { dwell: 40, acceleration: 2, speed: 130 / 3.6 },
  普通: { dwell: 50, acceleration: 2, speed: 90 / 3.6 },
  急行: { dwell: 40, acceleration: 2, speed: 110 / 3.6, color: '#c43336' },
};

// SI units. Solve d = v(t - v/a) for a symmetric trapezoid.
export function motion(meters, interval, type, limit, arrival = false) {
  const { dwell, acceleration: a, speed } = profiles[type];
  const cap = Math.min(limit, speed, Math.sqrt(meters * a));
  const minimum = meters / cap + cap / a;
  // Infer a hold only for unusually long local intervals, never for a known arrival.
  const normal = Math.max(180, minimum + dwell);
  const hold = !arrival && type === '普通' && interval >= normal + 120 ? interval - normal : 0;
  const run = Math.max(minimum, interval - (arrival ? 0 : dwell + hold));
  const v = 2 * meters / (run + Math.sqrt(Math.max(0, run ** 2 - 4 * meters / a)));
  return { run, v, fraction(seconds) {
    const t = Math.max(0, Math.min(seconds, run));
    const ramp = Math.min(t, run - t);
    if (ramp >= v / a) return v * (t - v / (2 * a)) / meters;
    const f = a * ramp ** 2 / (2 * meters);
    return t < run / 2 ? f : 1 - f;
  }};
}

export const distance = (a,b) => 111195 * Math.hypot(a[0]-b[0], (a[1]-b[1])*Math.cos((a[0]+b[0])*Math.PI/360));

// Snap stations onto segments, including the seam of the closed Tokyo loop.
export function loop(path, stations) {
  return track(path, stations, true);
}

export function track(path, stations, closed=false) {
  const points = closed ? [...path, path[0]] : path;
  const at = [0];
  for (let i=1; i<points.length; i++) at.push(at[i-1]+distance(points[i-1],points[i]));
  const length = at.at(-1);
  const interpolate = (i,f) => [0,1].map(k=>points[i][k]+(points[i+1][k]-points[i][k])*f);
  const marks = new Map();
  for (const {lat,lng,name} of stations) {
    let best = Infinity;
    for (let i=0; i<points.length-1; i++) {
      const [y,x] = points[i], dy = points[i+1][0]-y, dx = points[i+1][1]-x;
      const f = Math.max(0,Math.min(1,((lat-y)*dy+(lng-x)*dx*.66)/(dy*dy+dx*dx*.66)||0));
      const d = distance([lat,lng],interpolate(i,f));
      if (d<best) {
        best=d;
        marks.set(name,at[i]+f*(at[i+1]-at[i]));
      }
    }
  }
  function delta(from,to) {
    const d = marks.get(to)-marks.get(from);
    return closed ? d - Math.round(d/length)*length : d;
  }
  return {
    meters: (from,to)=>Math.abs(delta(from,to)),
    point({from,to,f}, offsetMeters=0) {
      // Sample the same ring across stops and the Tokyo seam in either direction.
      const leg=delta(from,to);
      const sample=marks.get(from)+leg*f+Math.sign(leg)*offsetMeters;
      const d=closed?(sample+length)%length:Math.max(0,Math.min(length,sample));
      let i=0, end=points.length-1;
      while (end-i>1) {
        const mid=(i+end)>>1;
        if (at[mid]<=d) i=mid;
        else end=mid;
      }
      return interpolate(i,(d-at[i])/(at[i+1]-at[i]||1));
    },
  };
}

export const terminalDwellSeconds = 50;

export function compile(sheet, route, limit = 90/3.6) {
  return sheet.trains.map(([number,type,,destination,clocks],index)=>{
    const stops=[];
    clocks.forEach((clock,i)=>{
      if (!/^\d{4}$/.test(clock)) return;
      let time = Number(clock.slice(0,2))*3600 + Number(clock.slice(2))*60;
      if (time<10800) time+=86400;
      const name=sheet.stations[i];
      if (stops.at(-1)?.name===name) stops.at(-1).departure=time;
      else stops.push({name,time,arrival:sheet.events[i]==='着'});
    });
    const legs=[];
    let start=stops[0].departure??stops[0].time;
    for (const stop of stops.slice(1)) {
      const from=stops[legs.length].name, to=stop.name;
      const curve=motion(route.meters(from,to),stop.time-start,type==='普通'?type:'急行',limit,stop.arrival||stop===stops.at(-1));
      // Minute rounding can leave less time than the physical minimum. Recover at later stops.
      const end=Math.max(stop.departure??stop.time,start+curve.run);
      legs.push({from,to,start,end,curve});
      start=end;
    }
    return {id:sheet.page_id+'-'+(number||index),number,type,origin:stops[0].name,destination:destination||stops.at(-1).name,
      day:sheet.day,legs,start:legs[0].start,arrival:start,end:start+terminalDwellSeconds};
  });
}

export function locate(train,time) {
  if (time<train.start||time>=train.end) return null;
  const last=time>=train.arrival;
  const leg=last?train.legs.at(-1):train.legs.find(l=>l.end>time);
  const f=last?1:leg.curve.fraction(time-leg.start);
  const state={from:leg.from,to:leg.to,f,next:f<1?leg.to:train.legs[train.legs.indexOf(leg)+1]?.to};
  if(leg.section)state.section=leg.section;
  if(leg.nextSection)state.nextSection=leg.nextSection;
  return state;
}

export function serviceTime(epoch) {
  const tokyo = epoch + 9*3600;
  const date = new Date((tokyo-10800)*1000);
  const holiday = [0,6].includes(date.getUTCDay()) || (date.getUTCMonth()===11 && date.getUTCDate()>=30);
  return {day:holiday?'holiday':'weekday',time:(tokyo-10800)%86400+10800};
}
