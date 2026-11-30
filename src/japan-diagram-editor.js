import {applyDiagramEdits, editKey, mergeDiagramEdits, validateDiagramEdits} from './japan-diagram-edits.js';

export function createDiagramEditor({L, map, panel, translate, redraw, saved}) {
 const actions = document.createElement('div');
 actions.className = 'rail-editor-actions';
 const status = document.createElement('div');
 status.setAttribute('role', 'status');
 const controls = L.layerGroup();
 const icon = L.divIcon({className: 'rail-editor-vertex', iconSize: [12, 12]});
 let enabled = false, selection, scene, dragging = false, localWrite = false;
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
  selection = undefined;
  updateLanguage();
  redraw();
 });
 const undo = button(() => {
  const last = history.pop();
  if (last?.previous) draft.set(last.key, last.previous);
  else if (last) draft.delete(last.key);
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
   localWrite = response.status === 204;
   save.hidden = !localWrite;
  }).catch(() => {});
 }
 panel.append(actions, status);

 const patch = () => ({version: 1, edits: [...draft.values()]});
 const current = () => mergeDiagramEdits(saved, patch());
 function updateLanguage() {
  edit.textContent = enabled ? translate('结束编辑', 'Finish editing') : translate('编辑线路', 'Edit track');
  edit.setAttribute('aria-pressed', String(enabled));
  undo.textContent = translate('撤回上次调整', 'Undo last edit');
  download.textContent = translate('导出差异', 'Export diff');
  save.textContent = translate('写入项目', 'Save to project');
 }

 function nearest(point, candidates, limit = Infinity) {
  let best;
  for (const [line, paths] of candidates) for (const path of paths) {
   for (let i = 1; i < path.length; i++) {
    const a = map.latLngToLayerPoint(path[i-1]), b = map.latLngToLayerPoint(path[i]);
    const distance = L.LineUtil.pointToSegmentDistance(point, a, b);
    if (distance <= limit && (!best || distance < best.distance)) best = {line, path, distance};
   }
  }
  return best;
 }

 const click = ({latlng}) => {
  if (!enabled || !scene || map.getZoom() < 14) return;
  const hit = nearest(map.latLngToLayerPoint(latlng), scene.paths, 12);
  if (hit) {
   selection = {line: hit.line, near: latlng};
   render();
  }
 };
 function render() {
  if (dragging) return;
  controls.clearLayers();
  const available = !!scene;
  edit.disabled = !available;
  undo.disabled = !history.length;
  download.disabled = save.disabled = !draft.size;
  if (!enabled || !available || map.getZoom() < 14) {
   status.textContent = available ? (enabled ? translate('放大到 14 级编辑', 'Zoom to 14 to edit') : '') :
    translate('切换到线路示意图编辑', 'Switch to the service diagram to edit');
   return;
  }
  const paths = selection && scene.paths.get(selection.line);
  const hit = paths && nearest(map.latLngToLayerPoint(selection.near), [[selection.line, paths]], 80);
  if (!hit) {
   status.textContent = translate('点选一条细线，再拖动蓝色顶点', 'Click a thin line, then drag a blue vertex');
   return;
  }
  const {line, path} = hit;
  status.textContent = `${scene.lines[line]?.name ?? line} · ${translate('拖动蓝点，导出本轮差异', 'Drag a blue point and export your changes')}`;
  const preview = L.polyline(path, {color: '#39a0ff', weight: 2, interactive: false, smoothFactor: 0}).addTo(controls);
  const original = scene.originals.get(path) ?? path;
  const view = map.getBounds();
  let previous;
  for (let index = 1; index < path.length - 1; index++) {
   const coordinate = path[index];
   if (!view.contains(coordinate)) continue;
   const pixel = map.latLngToLayerPoint(coordinate);
   if (previous && pixel.distanceTo(previous) < 13) continue;
   previous = pixel;
   const anchor = original[index];
   const marker = L.marker(coordinate, {icon, draggable: true, keyboard: false, bubblingMouseEvents: false}).addTo(controls);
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
     const [change] = validateDiagramEdits({version: 1, edits: [pointEdit(latlng)]}).edits;
     const key = editKey(change);
     history.push({key, previous: draft.get(key)});
     draft.set(key, change);
     selection.near = latlng;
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
  close() { enabled = false; selection = undefined; controls.clearLayers(); controls.remove(); map.off('click', click); updateLanguage(); },
  draw(paths, originals, lines) { scene = paths ? {paths, originals, lines} : undefined; render(); },
  current,
  updateLanguage
 };
}
