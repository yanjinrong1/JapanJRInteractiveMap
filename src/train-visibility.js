// Zoom and target percentage. Below the first stop the region stays hidden.
const core=[[10.8,1],[11.3,2],[11.8,5],[12,10],[12.4,20],[12.7,30],[13,50],[13.5,70],[14,85],[14.5,100]];
const metro=[[10.8,20],[11.8,20],[12,30],[12.4,70],[12.7,100]];
const regional=[[9.5,40],[10.8,70],[11.3,100]];
const distant=[[9.5,100]];
export const minTrainZoom=distant[0][0];
export const coreTrainZoom=core[0][0];

function fraction(zoom,stops){
  if(zoom<stops[0][0]) return 0;
  for(let i=1;i<stops.length;i++){
    const [end,b]=stops[i];
    if(zoom<=end){
      const [start,a]=stops[i-1];
      return (a+(b-a)*(zoom-start)/(end-start))/100;
    }
  }
  return 1;
}

// Great-circle distance from Tokyo Station.
const rad=Math.PI/180;
function distanceKm(lat,lng){
  const a=Math.sin((lat-35.681085)*rad/2)**2+
    Math.cos(lat*rad)*Math.cos(35.681085*rad)*Math.sin((lng-139.767)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(a));
}

export function insideMetro(s,w,n,e){
  return distanceKm(s,w)<=25 && distanceKm(s,e)<=25 &&
    distanceKm(n,w)<=25 && distanceKm(n,e)<=25;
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
    if(zoom<minTrainZoom) return false;
    if(zoom>=core.at(-1)[0]) return true;
    const km=distanceKm(lat,lng);
    const stops=km>100?distant:km>25?regional:inCore(lat,lng)?core:metro;
    return rank(id)<fraction(zoom,stops);
  };
}
