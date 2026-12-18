// Start with one in ten trains and increase linearly to full coverage.
const outer = {start:11.8, full:12.7};
const core = {start:12.4, full:14.5};
const initial = .1;
export const minTrainZoom = outer.start;
export const coreTrainZoom = core.start;

function fraction(zoom,{start,full}){
  if(zoom<start) return 0;
  if(zoom>=full) return 1;
  return initial+(1-initial)*(zoom-start)/(full-start);
}

// Mix the sequential suffixes of train IDs so adjacent services sample independently.
function rank(id){
  let h=2166136261;
  for(let i=0;i<id.length;i++) h=Math.imul(h^id.charCodeAt(i),16777619);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}

export function tokyoZone(loop){
  // Local metric projection around Tokyo. Use the actual ring, including its interior.
  const point=(lat,lng)=>[(lng-139.75)*90500,(lat-35.68)*110960];
  const ring=loop.map(([lat,lng])=>point(lat,lng));
  const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
  const radius=2000;
  const west=Math.min(...xs)-radius,east=Math.max(...xs)+radius;
  const south=Math.min(...ys)-radius,north=Math.max(...ys)+radius;
  return (lat,lng)=>{
    const [x,y]=point(lat,lng);
    if(x<west||x>east||y<south||y>north) return false;
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [a,b]=ring[j], [c,d]=ring[i];
      const dx=c-a,dy=d-b;
      if((b>y)!==(d>y) && x<a+(y-b)*dx/dy) inside=!inside;
      if(Math.abs(y-b)>radius+Math.abs(dy)||Math.abs(x-a)>radius+Math.abs(dx)) continue;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
      if((x-a-t*dx)**2+(y-b-t*dy)**2<=radius**2) return true;
    }
    return inside;
  };
}

export function trainVisibility(loop){
  const inCore=tokyoZone(loop);
  return (zoom,id,lat,lng)=>{
    if(zoom>=core.full) return true;
    const score=rank(id);
    if(score>=fraction(zoom,outer)) return false;
    return score<fraction(zoom,core)||!inCore(lat,lng);
  };
}
