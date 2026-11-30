import {createDiagramEditor} from './japan-diagram-editor.js';
import './japan-developer-mode.css';

const coordinates = ({lat, lng}) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`;

export function createDeveloperMode({L, map, toolbar, translate, redraw, saved}) {
 const button = document.createElement('button');
 button.type = 'button';
 button.className = 'rail-developer-toggle';
 button.textContent = '</>';
 button.setAttribute('aria-pressed', 'false');
 toolbar.querySelector('#reset-view').before(button);

 const readout = document.createElement('div');
 readout.className = 'rail-developer-readout';
 readout.hidden = true;
 const position = document.createElement('div');
 const legend = document.createElement('div');
 readout.append(position, legend);
 toolbar.closest('.map-area').append(readout);

 const pane = map.createPane('railDeveloperPoints');
 pane.style.zIndex = '475';
 const renderer = L.svg({pane: 'railDeveloperPoints'});
 const markers = L.layerGroup();
 const editor = createDiagramEditor({L, map, panel: readout, translate, redraw, saved});
 let enabled = false;

 function showPosition(point, label) {
  position.textContent = `${label} · ${coordinates(point)}`;
 }
 const showCenter = () => showPosition(map.getCenter(), translate('地图中心', 'Map center'));
 const showCursor = ({latlng}) => showPosition(latlng, translate('鼠标位置', 'Pointer'));
 function updateLanguage() {
  const label = translate('开发者模式', 'Developer mode');
  button.setAttribute('aria-label', label);
  button.title = label;
  legend.textContent = translate('○ 站点接线控制点 · 经纬度', '○ Platform approach control points · lat, lng');
  editor.updateLanguage();
  if (enabled) showCenter();
 }

 button.addEventListener('click', () => {
  enabled = !enabled;
  button.setAttribute('aria-pressed', String(enabled));
  readout.hidden = !enabled;
  if (enabled) {
   markers.addTo(map);
   editor.open();
   map.on('mousemove', showCursor).on('mouseout moveend', showCenter);
   showCenter();
  } else {
   map.off('mousemove', showCursor).off('mouseout moveend', showCenter);
   editor.close();
   markers.clearLayers();
   markers.remove();
   renderer?.remove();
  }
  redraw();
 });

 function draw(approaches, unproject, lines, paths, originals) {
  if (!enabled) return;
  markers.clearLayers();
  editor.draw(paths, originals, lines);
  const bounds = map.getBounds();
  const seen = new Set();
  for (const approach of approaches) {
   for (const [kind, point] of [['pin', approach.pin], ['straight', approach.before], ['straight', approach.after]]) {
    if (!point) continue;
    const latlng = unproject(point);
    if (!bounds.contains(latlng)) continue;
    const key = `${kind}:${approach.line}:${coordinates(latlng)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const detail = document.createElement('span');
    const label = kind === 'pin' ? translate('站点连接点', 'Platform pin') : translate('直线控制点', 'Straight control point');
    detail.textContent = `${lines[approach.line]?.name ?? ''} · ${label} · ${coordinates(latlng)}`;
    L.circleMarker(latlng, {
     renderer, interactive: !editor.editing, radius: kind === 'pin' ? 3 : 4, weight: 1.5,
     color: '#f5c451', fillColor: '#18252e', fillOpacity: .9, bubblingMouseEvents: false
    }).bindTooltip(detail, {direction: 'top'}).addTo(markers);
   }
  }
 }

 updateLanguage();
 return {get enabled() { return enabled; }, draw, updateLanguage, current: editor.current, chooseStation: editor.chooseStation};
}
