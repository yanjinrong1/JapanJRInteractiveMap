import {applyDiagramEdits, editKey, mergeDiagramEdits, validateDiagramEdits} from './japan-diagram-edits.js';

export function createDiagramEditor({L, map, panel, translate, redraw, saved}) {
 const actions = document.createElement('div');
 actions.className = 'rail-editor-actions';
 const status = document.createElement('div');
 status.setAttribute('role', 'status');
 const controls = L.layerGroup();
 const icon = L.divIcon({className: 'rail-editor-vertex rail-editor-control', iconSize: [14, 14]});
 let enabled = false, selection, stationSelection, selectedControl, scene, dragging = false;
 const draft = new Map();
 const history = [];

 function button(action) {
  const el = document.createElement('button');
  el.type = 'button';
  el.onclick = action;
  actions.append(el);
  return el;
 }
 const edit = button(() => {
  enabled = !enabled;
  selection = stationSelection = selectedControl = undefined;
  updateLanguage();
  redraw();
 });
 const undo = button(() => {
  const last = history.pop();
  if (last?.previous) draft.set(last.key, last.previous);
  else if (last) draft.delete(last.key);
  redraw();
 });
 const remove = button(() => {
  if (!selectedControl) return;
  const key = editKey(selectedControl);
  history.push({key, previous:draft.get(key)});
  if (saved.edits.some(item => editKey(item) === key)) draft.set(key, {...selectedControl,delta:[0,0]});
  else draft.delete(key);
  selectedControl = undefined;
  if (selection) selection.anchor = undefined;
  redraw();
 });
 const download = button(() => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(patch(), null, 2) + '\n'], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'japan-diagram-diff.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
 });
 const save = button(async () => {
  const pending = patch();
  save.disabled = true;
  try {
   const response = await fetch('/__rail/diagram-edits', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(pending)
   });
   if (response.status !== 204) throw new Error('Write failed');
   saved = mergeDiagramEdits(saved, pending);
   for (const item of pending.edits) if (draft.get(editKey(item)) === item) draft.delete(editKey(item));
   history.length = 0;
   redraw();
   status.textContent = translate('已写入项目文件', 'Saved to the project file');
  } catch {
   status.textContent = translate('写入失败，可继续导出差异', 'Write failed. The diff can still be exported.');
   save.disabled = false;
  }
 });
 save.hidden = true;
 if (import.meta.env.DEV) {
  fetch('/__rail/diagram-edits').then(response => {
   save.hidden = response.status !== 204;
  }).catch(() => {});
 }
 panel.append(actions, status);

 const patch = () => ({version: 1, edits: [...draft.values()]});
 const current = () => mergeDiagramEdits(saved, patch());
 function updateLanguage() {
  edit.textContent = enabled ? translate('结束编辑', 'Finish editing') : translate('编辑线路', 'Edit track');
  edit.setAttribute('aria-pressed', String(enabled));
  undo.textContent = translate('撤回上次调整', 'Undo last edit');
  remove.textContent = translate('删除控制点', 'Remove control point');
  download.textContent = translate('导出差异', 'Export diff');
  save.textContent = translate('写入项目', 'Save to project');
 }

 function nearest(point, candidates, limit = Infinity) {
  let best;
  for (const [line, paths] of candidates) for (const path of paths) {
   for (let i = 1; i < path.length; i++) {
    const a = map.latLngToLayerPoint(path[i-1]), b = map.latLngToLayerPoint(path[i]);
    const snap = L.LineUtil.closestPointOnSegment(point, a, b);
    const distance = snap.distanceTo(point);
    if (distance <= limit && (!best || distance < best.distance)) {
     best = {line, path, distance, index:i, fraction: a.distanceTo(snap)/(a.distanceTo(b)||1)};
    }
   }
  }
  return best;
 }

 const interpolate = (path, {index, fraction}) => path[index-1].map((v,axis) => v + (path[index][axis]-v)*fraction);
 function selectTrack(latlng, line) {
  if (!enabled || !scene) return;
  const candidates = line === undefined ? scene.paths : [[line, scene.paths.get(line) || []]];
  const hit = nearest(map.latLngToLayerPoint(latlng), candidates, 14);
  if (!hit) return;
  stationSelection = selectedControl = undefined;
  const original = scene.geometry.originalPaths.get(hit.path) ?? hit.path;
  selection = {line:hit.line, near:latlng, anchor:interpolate(original, hit)};
  render();
 }
 const click = ({latlng}) => selectTrack(latlng);

 function record(change) {
  const [checked] = validateDiagramEdits({version: 1, edits: [change]}).edits;
  const key = editKey(checked);
  mergeDiagramEdits(current(), {version:1, edits:[checked]});
  history.push({key, previous:draft.get(key)});
  draft.set(key, checked);
  selectedControl = checked;
 }
 function selectControl(control) {
  selectedControl = control;
  remove.disabled = !current().edits.some(item => editKey(item) === editKey(control));
 }
 function renderStation() {
  const shape = stationSelection.shape();
  if (!shape) return;
  const {station, group, name} = stationSelection;
  const center = shape.position ?? L.latLng((shape.a.lat+shape.b.lat)/2,(shape.a.lng+shape.b.lng)/2);
  const points = shape.a ? {...shape, position:center} : {position:center};
  status.textContent = `${name} · ${translate('拖动中点移动车站，拖两端调整站点块', 'Drag the center to move the station, or either end to adjust its bar')}`;
  for (const [control, coordinate] of Object.entries(points)) {
   const reference = {station, group, control};
   const marker = L.marker(coordinate, {
    icon:L.divIcon({className:'rail-editor-vertex rail-editor-station',iconSize:[16,16]}),
    draggable:true, keyboard:false, bubblingMouseEvents:false
   }).addTo(controls);
   marker.on('click', () => selectControl(reference));
   marker.on('dragstart', () => { dragging = true; });
   marker.on('dragend', () => {
    dragging = false;
    const {lat,lng} = marker.getLatLng();
    const prior = current().edits.find(item => editKey(item) === editKey(reference));
    try {
     record({...reference,delta:[(prior?.delta[0] ?? 0)+lat-coordinate.lat,(prior?.delta[1] ?? 0)+lng-coordinate.lng]});
     redraw();
    } catch {
     render();
     status.textContent = translate('车站控制点移动距离过大', 'Station control point moved too far');
    }
   });
  }
 }
 function render() {
  if (dragging) return;
  controls.clearLayers();
  const available = !!scene;
  edit.disabled = !available;
  undo.disabled = !history.length;
  download.disabled = save.disabled = !draft.size;
  remove.disabled = !selectedControl || !current().edits.some(item => editKey(item) === editKey(selectedControl));
  if (!enabled || !available) {
   status.textContent = available ? '' :
    translate('切换到线路示意图编辑', 'Switch to the service diagram to edit');
   return;
  }
  if (stationSelection) { renderStation(); return; }
  const paths = selection && scene.paths.get(selection.line);
  const hit = paths && nearest(map.latLngToLayerPoint(selection.near), [[selection.line, paths]], 80);
  if (!hit) {
   status.textContent = translate('点选线路加点，或点击车站编辑站点块', 'Click a line to add a point, or click a station to edit its symbol');
   return;
  }
  const {line, path} = hit;
  status.textContent = `${scene.lines[line]?.name ?? line} · ${translate('小圆点是线路采样 · 方块可拖动 · 点击线段加方块', 'Dots are track samples · Squares are draggable · Click the line to add a square')}`;
  const preview = L.polyline(path, {color: '#39a0ff', weight: 2, interactive: false, smoothFactor: 0}).addTo(controls);
  const original = scene.geometry.originalPaths.get(path) ?? path;
  const view = map.getBounds();
  const handles = new Map();
  function addHandle(reference, coordinate) {
   if (view.contains(coordinate)) handles.set(editKey(reference), {reference, coordinate});
  }
  let previous;
  for (let index = 1; index < path.length - 1; index++) {
   const coordinate = path[index];
   if (!view.contains(coordinate)) continue;
   const pixel = map.latLngToLayerPoint(coordinate);
   if (previous && pixel.distanceTo(previous) < 16) continue;
   previous = pixel;
   L.circleMarker(coordinate, {
    radius: 2, stroke: false, fillColor: '#78bfff', fillOpacity: .85, interactive: false
   }).addTo(controls);
  }
  // Use the exact rendered locations, including when parallel offsets change with zoom.
  for (const {reference,coordinate} of scene.geometry.controlLocations.get(path) || []) {
   addHandle(reference, coordinate);
  }
  if (selection.anchor) {
   const reference = {line,anchor:selection.anchor};
   if (!handles.has(editKey(reference))) {
    const match = nearest(map.latLngToLayerPoint(reference.anchor), [[line,[original]]], 8);
    if (match) addHandle(reference, interpolate(path,match));
   }
  }
  for (const {reference,coordinate} of handles.values()) {
   const {anchor} = reference;
   const marker = L.marker(coordinate, {icon, draggable: true, keyboard: false, bubblingMouseEvents: false}).addTo(controls);
   marker.on('click', () => selectControl(reference));
   const pointEdit = ({lat, lng}) => {
    const prior = current().edits.find(item => editKey(item) === editKey({line, anchor}));
    return {line, anchor, delta: [
     (prior?.delta[0] ?? 0) + lat - coordinate[0],
     (prior?.delta[1] ?? 0) + lng - coordinate[1]
    ]};
   };
   marker.on('dragstart', () => { dragging = true; });
   marker.on('drag', () => {
    const latlng = marker.getLatLng();
    try {
     const edit = validateDiagramEdits({version: 1, edits: [pointEdit(latlng)]});
     const adjusted = original.map(p => [...p]);
     applyDiagramEdits(new Map([[line, [adjusted]]]), mergeDiagramEdits(current(), edit).edits, map.getZoom());
     preview.setLatLngs(adjusted);
    } catch {
     // A large drag can be brought back into range before release.
    }
   });
   marker.on('dragend', () => {
    dragging = false;
    const latlng = marker.getLatLng();
    try {
     record(pointEdit(latlng));
     selection.near = latlng;
     selection.anchor = anchor;
     redraw();
    } catch {
     render();
     status.textContent = translate('单个控制点最多移动 350 米', 'A control point may move up to 350 metres');
    }
   });
  }
 }

 updateLanguage();
 return {
  open() { controls.addTo(map); map.on('click', click); },
  close() { enabled = dragging = false; selection = stationSelection = selectedControl = undefined; controls.clearLayers(); controls.remove(); map.off('click', click); updateLanguage(); },
  draw(paths, geometry, lines) { scene = paths ? {paths, geometry, lines} : undefined; render(); },
  current,
  get editing() { return enabled; },
  chooseStation(station) {
   if (!enabled || !scene || !station.shape()) return false;
   selection = selectedControl = undefined;
   stationSelection = station;
   render();
   return true;
  },
  updateLanguage
 };
}
