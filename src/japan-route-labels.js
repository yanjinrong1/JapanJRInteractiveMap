const anchoredLabels=new WeakMap();
import {routeIdentity} from './japan-route-identity.js';
import {routeIcon} from './japan-route-icons.js';
import {routePriority} from './japan-map-scale.js';

// Keep the search in screen space so label density stays consistent across latitudes.
function projectedPath(path, map, tolerance) {
 const points = [];
 let lastCoordinate;
 let length = 0;
 for (let i = 0; i < path.length; i++) {
  const coordinate = path[i];
  if (i < path.length - 1 && lastCoordinate &&
      Math.abs(coordinate[0] - lastCoordinate[0]) < tolerance.lat &&
      Math.abs(coordinate[1] - lastCoordinate[1]) < tolerance.lng) continue;
  const {x, y} = map.latLngToContainerPoint(coordinate);
  const last = points.at(-1);
  if (last) {
   const distance = Math.hypot(x - last.x, y - last.y);
   if (!distance) continue;
   length += distance;
  }
  points.push({x, y, length});
  lastCoordinate = coordinate;
 }
 return points;
}

function atDistance(points, distance) {
 let lo = 1, hi = points.length - 1;
 while (lo < hi) {
  const mid = (lo + hi) >> 1;
  if (points[mid].length < distance) lo = mid + 1;
  else hi = mid;
 }
 const a = points[lo - 1], b = points[lo];
 const t = (distance - a.length) / (b.length - a.length);
 return {x:a.x + t * (b.x - a.x), y:a.y + t * (b.y - a.y)};
}

// Raw-source paths may extend across Japan even when only a station block is visible.
// Intersect each projected segment with the padded view before sampling arc lengths.
function visibleRanges(points, size) {
 const ranges = [];
 for (let i = 1; i < points.length; i++) {
  const a = points[i-1], b = points[i], length = b.length - a.length;
  let lo = 0, hi = 1;
  for (const [value, delta, limit] of [[a.x, b.x-a.x, size.x], [a.y, b.y-a.y, size.y]]) {
   if (!delta) {
    if (value < -64 || value > limit+64) hi = -1;
   } else {
    const t1 = (-64-value) / delta, t2 = (limit+64-value) / delta;
    lo = Math.max(lo, Math.min(t1,t2));
    hi = Math.min(hi, Math.max(t1,t2));
   }
  }
  if (lo >= hi) continue;
  const from = a.length + lo*length, to = a.length + hi*length;
  const previous = ranges.at(-1);
  if (previous && from <= previous[1] + .01) previous[1] = to;
  else ranges.push([from,to]);
 }
 return ranges;
}

function routeCandidates(paths, map, size, width, tolerance) {
 const choices = [];
 for (const path of paths) {
  const points = projectedPath(path, map, tolerance);
  if (points.length < 2) continue;
  for (const [from,to] of visibleRanges(points, size)) {
   const length = to - from;
   if (length < Math.min(width * .55, 38)) continue;
   const span = Math.min(width * .43, length / 2);
   const count = Math.max(1, Math.ceil((length - 2 * span) / Math.max(36, width * .7)) + 1);
   for (let i = 0; i < count; i++) {
    const distance = from + (count === 1 ? length / 2 : span + i * (length - 2 * span) / (count - 1));
    const p = atDistance(points, distance);
    if (p.x < 0 || p.x > size.x || p.y < 0 || p.y > size.y) continue;
    const a = atDistance(points, distance - span), b = atDistance(points, distance + span);
    const dx = b.x - a.x, dy = b.y - a.y;
    const straightness = Math.hypot(dx, dy) / (2 * span);
    if (straightness < .90) continue;
    const angle = dx < 0 ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx);
    const score = (1 - straightness) * 420 + Math.hypot(p.x - size.x / 2, p.y - size.y / 2) * .25;
    choices.push({x:p.x, y:p.y, angle, score});
   }
  }
 }
 return choices.sort((a,b) => a.score - b.score);
}

function labelContent(name, iconUrl, angle, width) {
 const el = document.createElement('span');
 el.className = 'jp-route-label-content';
 el.style.width = width + 'px';
 el.style.transform = 'translate(-50%, -50%) rotate(' + angle + 'rad)';
 if (iconUrl) {
  const badge=document.createElement('img');
  badge.className='jp-route-badge';
  badge.alt='';
  badge.width=20;
  badge.height=20;
  badge.addEventListener('error',()=>badge.remove(),{once:true});
  badge.src=iconUrl;
  el.append(badge);
 }
 const title=document.createElement('span');
 title.textContent=name;
 el.append(title);
 return el;
}

export function drawJapanRouteLabels({L, map, layer, byLine, lines, zoom, occupied = [], lineFilter}) {
 layer.clearLayers();
 if (!byLine?.size) return occupied;
 const size = map.getSize(), bounds = map.getBounds();
 if (!size.x || !size.y) return occupied;
 const tolerance = {
  lat:(bounds.getNorth() - bounds.getSouth()) * 3 / size.y,
  lng:(bounds.getEast() - bounds.getWest()) * 3 / size.x
 };
 const taken = [...occupied];
 const detailed = zoom >= 11, height = detailed ? 22 : 16;
 const padding = detailed ? 5 : 12;
 const intersects = (a,b) => a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
 const ordered = [...byLine.keys()].sort((a,b) => routePriority(lines[b]) - routePriority(lines[a]) || a - b);
 for (const id of ordered) {
  const className=lineFilter&&!lineFilter.has(id)?'jp-route-label rail-muted':'jp-route-label';
  const line=lines[id], identity=routeIdentity(line), name=line?.tram&&detailed?'':identity.name;
  const showBadge=detailed&&identity.iconUrl;
  const nameWidth = Array.from(name).reduce((width, c) => width + (c.codePointAt(0) < 128 ? 8 : 13), 0);
  const width=nameWidth+(showBadge?24:0)+4;
  const cached=anchoredLabels.get(line);
  const stored=cached?.zoom===zoom?cached.labels:[];
  const visible=stored.filter(item=>{
   const p=map.latLngToContainerPoint(item.anchor);
   const box=[p.x-item.halfX,p.y-item.halfY,p.x+item.halfX,p.y+item.halfY];
   return !occupied.some(r=>intersects(r,box)) && p.x>-width&&p.y>-width&&p.x<size.x+width&&p.y<size.y+width;
  });
  for(const item of visible){
   const p=map.latLngToContainerPoint(item.anchor);
   L.marker(item.anchor,{icon:L.divIcon({className,html:item.html,iconSize:[0,0],iconAnchor:[0,0]}),interactive:false,keyboard:false}).addTo(layer);
   taken.push([p.x-width/2-18,p.y-width/2-18,p.x+width/2+18,p.y+width/2+18]);
  }
  const anchors=visible.map(item=>map.latLngToContainerPoint(item.anchor));
  const candidates=routeCandidates(byLine.get(id), map, size, width, tolerance);
  let placed = visible.length>0;
  for (const {x, y, angle} of candidates) {
   if(anchors.some(p=>Math.hypot(p.x-x,p.y-y)<650))continue;
   const cos = Math.cos(angle), sin = Math.sin(angle);
   const halfX = (Math.abs(cos) * width + Math.abs(sin) * height) / 2;
   const halfY = (Math.abs(sin) * width + Math.abs(cos) * height) / 2;
   for (const sign of [-1]) {
    const offset = sign * (height / 2 + (detailed ? 4 : 3));
    const cx = x - sin * offset, cy = y + cos * offset;
    const box = [cx-halfX-padding, cy-halfY-padding, cx+halfX+padding, cy+halfY+padding];
    if (box[0] < 3 || box[1] < 3 ||
        box[2] > size.x-3 || box[3] > size.y-3 || taken.some(r=>intersects(r,box))) continue;
    
    const anchor=map.containerPointToLatLng([cx,cy]);
    const iconUrl=showBadge&&line.operator==='東日本旅客鉄道'&&name==='上野東京ライン'&&anchor.lat<35.6812
     ?routeIcon(line.operator,'東海道線')?.iconUrl:showBadge;
    const html=labelContent(name,iconUrl,angle,width);
    const title=html.lastElementChild;
    const nearby=byLine.get(id).map(path=>projectedPath(path,map,tolerance)).filter(path=>path.length>1);
    let closest,nearest=Infinity;
    for(const path of nearby) for(const point of path){
     const d=Math.hypot(point.x-x,point.y-y);
     if(d<nearest){nearest=d;closest={path,distance:point.length};}
    }
    if(closest && nearest<100){
     const {path,distance}=closest;
     const before=atDistance(path,Math.max(0,distance-3));
     const after=atDistance(path,Math.min(path.at(-1).length,distance+3));
     const reverse=(after.x-before.x)*Math.cos(angle)+(after.y-before.y)*Math.sin(angle)<0?-1:1;
     const letters=Array.from(name),advance=nameWidth/letters.length;
     title.textContent='';
     title.style.cssText='position:absolute;left:0;top:0;width:'+width+'px;height:20px';
     const badge=html.querySelector('.jp-route-badge');
     if(badge){
      const d=Math.max(0,Math.min(path.at(-1).length,distance+(-width/2+12)*reverse));
      const p=atDistance(path,d),a=atDistance(path,Math.max(0,d-3)),b=atDistance(path,Math.min(path.at(-1).length,d+3));
      let tangent=Math.atan2(b.y-a.y,b.x-a.x);
      if(Math.cos(tangent)<0)tangent+=Math.PI;
      // Follow the normal at this point, including on a bend.
      const normalX=-Math.sin(tangent),normalY=Math.cos(tangent);
      const dx=p.x+normalX*offset-cx,dy=p.y+normalY*offset-cy;
      badge.style.cssText='position:absolute;left:'+(width/2+dx*Math.cos(angle)+dy*Math.sin(angle))+'px;top:'+(10-dx*Math.sin(angle)+dy*Math.cos(angle))+'px;transform:translate(-50%,-50%) rotate('+(tangent-angle)+'rad)';
     }
     letters.forEach((letter,i)=>{
      const d=Math.max(0,Math.min(path.at(-1).length,distance+((width-nameWidth)/2+(i-(letters.length-1)/2)*advance)*reverse));
      const p=atDistance(path,d),a=atDistance(path,Math.max(0,d-3)),b=atDistance(path,Math.min(path.at(-1).length,d+3));
      let tangent=Math.atan2(b.y-a.y,b.x-a.x);
      if(Math.cos(tangent)<0)tangent+=Math.PI;
      // Follow the normal at this point, including on a bend.
      const normalX=-Math.sin(tangent),normalY=Math.cos(tangent);
      const dx=p.x+normalX*offset-cx,dy=p.y+normalY*offset-cy;
      const glyph=document.createElement('span');
      glyph.textContent=letter;
      glyph.style.cssText='position:absolute;left:'+(width/2+dx*Math.cos(angle)+dy*Math.sin(angle))+'px;top:'+(2-dx*Math.sin(angle)+dy*Math.cos(angle))+'px;transform:translateX(-50%) rotate('+(tangent-angle)+'rad)';
      title.append(glyph);
     });
    }
    anchors.push({x:cx,y:cy});
    stored.push({anchor,html,halfX:halfX+padding,halfY:halfY+padding});
    anchoredLabels.set(line,{zoom,labels:stored.slice(-160)});
    const icon = L.divIcon({className, html, iconSize:[0,0], iconAnchor:[0,0]});
    L.marker(anchor,{icon,interactive:false,keyboard:false}).addTo(layer);
    taken.push([box[0]-100,box[1]-100,box[2]+100,box[3]+100]);
    placed = true;
    break;
   }
   if (placed && zoom<14) break;
  }
 }
 return taken;
}
