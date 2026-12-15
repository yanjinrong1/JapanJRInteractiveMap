import {createRailFilter} from './japan-filter.js';
import {startSimulation} from "./train-sim.js";
import {batch00Routes,removeDuplicateSotetsuLink} from './japan-batch00-corridors.js';
import {applyBatch05V02Network,batch05NoTransfer,batch05V02Routes,batch05V02StationGroups} from './japan-batch05-v02.js';
import {batch05ApproachRoutes} from './japan-batch05-approaches.js';
import {alignBatch06Platforms,batch06ApproachRoutes,batch06Hubs,batch06PlatformIntersects,batch06SeparateTerminals,splitBatch06Platforms} from './japan-batch06-platforms.js';
import {alignBatch06RevisionPlatforms,applyBatch06RevisionStation,batch06RevisionAliases,batch06RevisionHubs,batch06RevisionIntersects,batch06RevisionLabels} from './japan-batch06-revision.js';
import {applyBatch07Station,batch07Hubs,batch07Routes,batch07Transfers} from './japan-batch07.js';
import {addBatch07Round2Lines,applyBatch07Round2Station,batch07Round2Aliases,batch07Round2Hubs,batch07Round2Label,batch07Round2Routes} from './japan-batch07-round2.js';
import {applyBatch07Round3Station,batch07Round3Hubs,batch07Round3Routes} from './japan-batch07-round3.js';
import {addBatch07Round4Lines,applyBatch07Round4Station,batch07Round4Hubs,batch07Round4Routes} from './japan-batch07-round4.js';
import {batch08Hubs,batch08Routes,batch08StationGroups} from './japan-batch08.js';
import {addBatch08Round2Lines,addHirodenStation,batch08DisplayPaths,batch08Round2Hubs,batch08Round2Routes,batch08Round2StationGroups,batch08StationLineIds,hirodenScale,isHirodenService} from './japan-batch08-round2.js';
import {addBatch08FinalNetwork,batch08FinalAliases,batch08FinalHubs,batch08FinalRoutes,batch08FinalStationGroups,offsetBatch08Hokuriku} from './japan-batch08-final.js';
import {batch08Dec11Aliases,batch08Dec11Hubs,batch08Dec11Routes,batch08Dec11StationGroups} from './japan-batch08-dec11.js';
import {batch06RevisionRoutes} from './japan-batch06-surveys.js';
import {reviewedStationAliases as priorStationAliases,reviewedAddedLines} from './japan-reviewed-corridors.js';
import {addHokurikuExtensionStation,hokurikuExtensionPlatforms,unifySangiPlatforms} from './japan-regional-survey.js';
import {alignSharedCorridors,allSharedCorridorHubs as sharedCorridorHubs,sharedCorridorRoutes} from './japan-shared-corridors.js';
import {regionalPlatformHubs,regionalPlatformIntersects} from './japan-regional-platforms.js';
import {alignSobuCorridor,isWestSobuStation,makuhariJrId,makuhariKeiseiId,SOBU_MAIN,sobuPlatforms,sobuServiceRoutes} from './japan-sobu-corridor.js';
import {alignEastCorridor,eastHubs,eastServiceRoutes,hasJobanLocal,hasJobanService,JOBAN,JOBAN_LOCAL,TORIDE_ID,TORIDE_JR} from './japan-east-corridor.js';
import {alignTokyoThroughHub,tokyoThroughHubs,chuoRapidStation,restoreShibauraLoop,tokyoServiceRoutes} from './japan-tokyo-service.js';
import {alignNorthernCorridor,northernHubs,northernRoutes,TOHOKU_MAIN,UTSUNOMIYA,tohokuMainTrack,utsunomiyaTrack} from './japan-northern.js';
import {alignRailJunctions,indexRailJunctions} from './japan-rail-junctions.js';
import {capsuleStationBlock, capsuleStationBorder, crossingOf, crossingStationDiameter, hideCoveredStations, isJrOperator, mergeTransferStations, parallelStationTracks, primaryStationTrack, transferDetailZoom, transferDisplaySettings} from './japan-station-visibility.js';
import {alignYokohamaCorridors,southernHubs} from './japan-yokohama.js';
import {alignSouthernCorridors} from './japan-southern.js';
import {alignWesternCorridor,isWesternPlatform,westernStationName,westernPlatformGroups} from './japan-western.js';
import {extendJobanThrough} from './japan-joban.js';
import {alignUenoCorridor} from './japan-ueno.js';
import {alignShinagawa} from './japan-shinagawa.js';
import {offsetHamamatsucho} from './japan-hamamatsucho.js';
import {alignShiodome} from './japan-shiodome.js';
import {alignTokyoPlatform,isTokyoJr,tokyoPlatform} from './japan-tokyo-platform.js';
import {routeIdentity} from './japan-route-identity.js';
import {mapStroke, routePriority, stationRank, stationSymbolSize} from './japan-map-scale.js';
import {installContinuousWheelZoom} from './japan-continuous-zoom.js';
import {drawJapanRouteLabels} from './japan-route-labels.js';
import './japan-route-labels.css';
import {drawJapanTransfers, indexJapanTransfers, isAkihabaraTxPlatform} from './japan-transfers.js';
import {diagramColor, indexJapanDiagram, selectJapanDiagram, diagramStationShapes, layoutJapanDiagram, spaceHirodenMiyajima} from './japan-diagram.js';
import {fetchOsmDisplay, osmTileKeys, decodeOsmTracks, osmStationPoint} from './japan-osm-display.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {createIcons,Info,Plus,Minus,X,Layers,Maximize,List,Hourglass} from 'lucide';
import {makeDraggablePanel} from './draggable-panel.js';
import {prepareJapanDisplay, layoutJapanLines, sharedStationSpan, stationPlatformGroups, decodeStationPlatforms, denseJapanStations, overviewJapanStations} from './japan-display.js';
import {createTimetablePanel,stationLineIds} from './japan-timetable.js';
import {lineColor} from './japan-colors.js';
import './style.css';
import './japan.css';
import './japan-filter.css';
const icons={Info,Plus,Minus,X,Layers,Maximize,List,Hourglass};
const icon=name=>`<i data-lucide="${name}"></i>`;
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
document.querySelector('#app').innerHTML=`<main><aside id="jp-sidebar"><div class="brand-row"><a class="app-brand" href="/" aria-label="日本铁路互动地图首页"><img src="/jr-logo.svg" width="40" height="44" alt="JR 标志"><span><h1>日本铁路互动地图</h1><span class="app-brand-en">Japan Interactive Rail Map</span></span></a><button id="language-toggle" class="language-switch" type="button" role="switch" aria-label="English interface" aria-checked="false"><span class="language-text">CN</span><span class="language-knob" aria-hidden="true"></span></button></div><div id="jp-station-menu" class="sidebar-content" data-expanded="true"><div id="journey-sheet-content" class="journey-sheet-content"><div id="panel"></div><footer class="database-footer"><span id="data-summary" role="status">正在加载数据库…</span></footer></div></div></aside><section class="map-area" aria-label="日本铁路地图"><div id="map"></div><button class="jp-map-tab jp-map-tab--left" id="jp-sidebar-tab" type="button" aria-controls="jp-station-menu" aria-expanded="true"></button><button class="jp-map-tab jp-map-tab--right" id="jp-timetable-tab" type="button" aria-controls="jp-timetable" aria-expanded="false"></button><div class="map-summary"><label class="snapshot-control" for="snapshot-select"><span>轨道数据</span><select id="snapshot-select" aria-label="轨道数据" disabled><option>正在加载…</option></select></label><div class="map-top-right"><span id="station-count"></span> 个站点</div></div><div id="routing-status" role="status">正在加载铁路路径…</div><div class="map-tools" role="group" aria-label="地图工具"><span id="zoom-level" class="jp-zoom-level" role="img"><span class="jp-zoom-lens" aria-hidden="true"></span></span><button id="about" aria-label="数据来源与说明" title="数据来源与说明" aria-expanded="false" aria-controls="source-panel">${icon('info')}</button><button id="legend-toggle" aria-label="地图图例" title="地图图例" aria-expanded="false" aria-controls="legend-panel">${icon('list')}</button><button id="filter-toggle" disabled aria-controls="rail-filter" aria-expanded="false">${icon('hourglass')}</button><button id="layers-toggle" aria-label="地图与线条" aria-expanded="false" aria-controls="layer-panel" title="地图与线条">${icon('layers')}</button><button id="reset-view" aria-label="回到全国视图" title="回到全国视图">${icon('maximize')}</button><button id="zoom-in" aria-label="放大地图" title="放大">${icon('plus')}</button><button id="zoom-out" aria-label="缩小地图" title="缩小">${icon('minus')}</button></div><section id="layer-panel" role="dialog" aria-modal="false" aria-labelledby="layer-heading" hidden><div class="layer-heading"><h2 id="layer-heading">地图与线条</h2><button id="layers-close" aria-label="关闭地图与线条">${icon('x')}</button></div><fieldset class="basemap-options"><legend class="sr-only">底图风格</legend><label class="basemap-option"><input type="radio" name="basemap" data-basemap="dark" value="dark"><span class="map-swatch swatch-dark" aria-hidden="true"></span><span><strong>深色</strong><small>OpenFreeMap Dark</small></span></label><label class="basemap-option"><input type="radio" name="basemap" data-basemap="positron" value="positron"><span class="map-swatch swatch-light" aria-hidden="true"></span><span><strong>简洁浅色</strong><small>OpenFreeMap Positron</small></span></label><label class="basemap-option"><input type="radio" name="basemap" data-basemap="liberty" value="liberty"><span class="map-swatch swatch-liberty" aria-hidden="true"></span><span><strong>彩色地图</strong><small>OpenFreeMap Liberty</small></span></label><label class="basemap-option"><input type="radio" name="basemap" data-basemap="osm" value="osm"><span class="map-swatch swatch-osm" aria-hidden="true"></span><span><strong>OSM 标准</strong><small>完整街道信息</small></span></label></fieldset><fieldset class="line-options"><legend>线条粗细 · 全局</legend><label><input type="radio" name="line-weight" value="fine"><span class="line-sample fine"></span>细</label><label><input type="radio" name="line-weight" value="bold" checked><span class="line-sample bold"></span>粗</label></fieldset><p id="basemap-status" role="status">地图数据来自 OpenStreetMap</p><button id="basemap-retry" hidden>重新加载底图</button></section><section id="source-panel" role="dialog" aria-label="数据来源与说明" hidden><button id="source-close" class="close-dialog" aria-label="关闭">${icon('x')}</button><h3>数据来源与说明</h3><div class="source-scroll"><p>默认视图为线路示意图：同一线路每个区段只画一条线，相近的平行走廊使用共同基准线。示意图使用 N02 和客运服务资料。可切换到 OSM 2026-10-24 查看实际轨道。车站和线路高亮基于 N02 及已整理的客运服务。<a href="https://github.com/Maar10Herr/japan-rail-water-atlas" target="_blank" rel="noreferrer">快照来源</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL 1.0</a></p><p>N02 全国站点与铁路：国土交通省「国土数値情報」N02-22，基准日 2022-12-31。包含 JR、私铁、地铁、有轨电车。历史数据不代表当前运营状态。</p><p>点选车站可高亮本站线路。已导入的时刻表会注明数据月份及来源。</p><p>都市圈服务系统：山手线、京滨东北线・根岸线、上野东京线、中央线快速、中央・总武线各站停车，沿 N02 几何叠加。同一换乘站组内，按各线路在 N02 上的位置绘制站点。平行线的接入顺序为示意布局；N02 未提供番线、道岔或站内轨道接线资料。</p><p>线路图标按运营商和线路匹配，文件出处见图标来源。缺少专属图标的线路只显示线路名称。灰色细线表示站间换乘，从缩放 16 级开始显示。</p><p><a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-v3_1.html" target="_blank" rel="noreferrer">国土交通省 N02 数据</a> · <a href="https://nlftp.mlit.go.jp/ksj/other/agreement.html" target="_blank" rel="noreferrer">使用条款</a></p><p><a href="https://www.jreast.co.jp/map/" target="_blank" rel="noreferrer">JR 东日本官方线路图</a> · <a href="https://www.jr-odekake.net/route/" target="_blank" rel="noreferrer">JR 西日本官方线路图</a> · <a href="/japan/colors.json" target="_blank">原始配色数据</a> · <a href="https://en.wikipedia.org/wiki/Category:Japan_rail_succession_modules" target="_blank" rel="noreferrer">各运营方线路模块</a> · <a href="/japan/route-icon-sources.json" target="_blank">图标来源</a></p><p>底图 © OpenStreetMap contributors / OpenFreeMap。JR 标志暂定，本项目为独立交互地图。</p><h3>更新日志</h3><p>2026-11-28 · 日本版初稿：全国路网、白底黑边站点、都市圈平行线路、含换乘的最短距离路线。</p></div></section><section id="legend-panel" role="dialog" aria-modal="false" aria-labelledby="legend-heading" hidden><div class="legend-window-heading" id="legend-drag-handle" tabindex="0" aria-label="拖动图例" title="拖动以移动图例"><h3 id="legend-heading">地图图例</h3><button id="legend-close" type="button" aria-label="关闭图例" title="关闭图例">${icon('x')}</button></div><div class="legend japan-legend"><h4>站点符号</h4><span><b class="jp-station-symbol"></b>车站</span><span id="jp-shared-key"><b class="jp-station-symbol jp-shared-symbol"></b>平行换乘站</span><h4>都市圈服务系统</h4><div id="line-legend"></div><p class="fine">其他线路详见站点信息与配色来源。平行线为独立服务系统。</p></div></section><div id="toast" role="status"></div></section><section class="jp-timetable" id="jp-timetable" aria-labelledby="jp-tt-title" hidden>
 <div class="jp-tt-resize" id="jp-tt-resize" role="separator" tabindex="0" aria-orientation="vertical" aria-controls="jp-timetable" aria-label="调整时刻表宽度"></div>
 <div class="jp-tt-top"><div class="jp-tt-heading"><h2 id="jp-tt-title"></h2><button type="button" id="jp-tt-close">收起</button></div><div class="jp-tt-meta"></div></div>
 <div class="jp-tt-scroll" tabindex="0" role="region"></div>
 <div class="jp-tt-controls" role="group" aria-label="班表 / Schedule"><button type="button" data-schedule="0"></button><button type="button" data-schedule="1"></button><button type="button" data-schedule="2"></button><button type="button" data-schedule="3"></button></div>
 </section></main>`;
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const minMajorStationLabelZoom=11.5, minStationLabelZoom=12.6, allStationLabelZoom=14;
const map=L.map('map',{zoomControl:false,minZoom:4,maxZoom:18,zoomSnap:0,zoomAnimation:!reducedMotion.matches,
 scrollWheelZoom:false,bounceAtZoomLimits:false,preferCanvas:true}).setView([37,137.2],5);
const finishWheelZoom=installContinuousWheelZoom(map,reducedMotion);
const defaultBasemapStyle='positron';
let basemapLayer,vectorLayer,dark=false,basemapGeneration=0,basemapStyle=defaultBasemapStyle,basemapTimer,vectorPromise;
let lineWeight='bold';try{lineWeight=localStorage.getItem('japan-rail-line-weight')==='fine'?'fine':'bold';}catch{}
const attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
map.createPane('baseTiles');map.getPane('baseTiles').style.zIndex=200;
map.createPane('vectorBase');map.getPane('vectorBase').style.zIndex=201;
function setRasterStyle(style){map.getPane('baseTiles').classList.toggle('osm-dark',style==='dark');map.getPane('baseTiles').classList.toggle('osm-light',style==='positron');}
function ensureRaster(){
 if(basemapLayer)return;
 basemapLayer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{pane:'baseTiles',maxZoom:19,attribution,keepBuffer:1,updateWhenIdle:true}).addTo(map);
 basemapLayer.on('tileerror',()=>{if(!vectorLayer){document.querySelector('#basemap-status').textContent='OSM 备用瓦片也无法加载，请检查网络后重试。';document.querySelector('#basemap-retry').hidden=false;}});
}
async function setBasemap(style,remember=false){
 if(!['positron','dark','liberty','osm'].includes(style))style=defaultBasemapStyle;
 basemapStyle=style;const generation=++basemapGeneration;clearTimeout(basemapTimer);
 if(vectorLayer){map.removeLayer(vectorLayer);vectorLayer=null;}
 dark=style==='dark';document.body.classList.toggle('dark-map',dark);setRasterStyle(style);ensureRaster();
 document.querySelectorAll('[name="basemap"]').forEach(r=>r.checked=r.value===style);
 if(remember)try{localStorage.setItem('japan-rail-basemap',style);}catch{}
 const name={dark:'OpenFreeMap Dark',positron:'OpenFreeMap Positron',liberty:'OpenFreeMap Liberty'}[style];
 const status=document.querySelector('#basemap-status'),retry=document.querySelector('#basemap-retry');retry.hidden=true;
 drawMap();
 if(style==='osm'){status.textContent='OSM 标准 · 地图数据来自 OpenStreetMap';return;}
 status.textContent=`正在加载 ${name}，暂用 OSM 备用样式…`;
 let vectorLoaded=false,lastError='';
 const errorText=message=>/webgl/i.test(message)?'浏览器无法启用 WebGL':/404/.test(message)?'地图资源未找到（404）':/20 秒/.test(message)?message:'地图资源或网络连接失败';
 function fallback(reason){
  if(generation!==basemapGeneration)return;clearTimeout(basemapTimer);
  if(vectorLayer){map.removeLayer(vectorLayer);vectorLayer=null;}
  ensureRaster();status.textContent=`${name} 加载失败：${errorText(reason||lastError||'未知错误')}。暂用 OSM ${dark?'深色':'浅色'}备用样式。`;retry.hidden=false;
 }
 try{
  vectorPromise??=import('./vector-basemap.js');const {createVectorLayer}=await vectorPromise;
  if(generation!==basemapGeneration)return;
  const layer=createVectorLayer(`https://tiles.openfreemap.org/styles/${style}`,'<a href="https://openfreemap.org/">OpenFreeMap</a> · © OpenMapTiles · '+attribution);
  vectorLayer=layer;layer.addTo(map);const gl=layer.getMaplibreMap();
  gl.once('style.load',()=>{
   // Rail station names come from the interactive layer, including on Liberty.
   for(const item of gl.getStyle().layers){
    if(item.type!=='symbol'||item['source-layer']!=='poi')continue;
    const excludeRail=['!=',['get','class'],'rail'];
    gl.setFilter(item.id,item.filter ? ['all',item.filter,excludeRail] : excludeRail);
   }
  });
  gl.on('load',()=>{
   if(generation!==basemapGeneration||vectorLayer!==layer)return;vectorLoaded=true;clearTimeout(basemapTimer);
   if(basemapLayer){map.removeLayer(basemapLayer);basemapLayer=null;}
   status.textContent=`${name} · 地图数据来自 OpenStreetMap`;retry.hidden=true;
  });
  gl.on('error',event=>{lastError=event.error?.message||'地图资源请求失败';console.warn('OpenFreeMap:',lastError);if(!vectorLoaded)status.textContent=`正在加载 ${name} · ${errorText(lastError)}`;});basemapTimer=setTimeout(()=>fallback(lastError||'加载超过 20 秒'),20000);
 }catch(error){console.warn('OpenFreeMap initialization:',error.message);fallback(error.message);}
}
let network=null,selectedStation=null,language='zh';
let highlightedLines=new Set(),openTimetableLine=null,lastTimetableLine=null;
const $=selector=>document.querySelector(selector);
const t=(zh,en)=>language==='en'?en:zh;
let lineFilter=null, redrawTrains;
const railFilter=createRailFilter($('.map-area'),t,selection=>{
 lineFilter=selection;
 invalidateDraw();
 redrawTrains?.();
});
const timetablePanel=createTimetablePanel($('#jp-timetable'),{t,escape,onClose:()=>closeTimetable(true)});
const zoomIndicator=$('#zoom-level');
const zoomLens=zoomIndicator.querySelector('.jp-zoom-lens');
function updateZoomLevel(){
 const zoom=map.getZoom();
 map.getContainer().classList.toggle('jp-hide-station-names',zoom<minMajorStationLabelZoom);
 map.getContainer().classList.toggle('jp-major-station-names-only',zoom<minStationLabelZoom);
 const level=String(Math.round(zoom*10)/10);
 const label=t('缩放级别','Zoom level')+' '+level;
 if(zoomIndicator.title===label)return;
 zoomLens.textContent=level;
 zoomIndicator.setAttribute('aria-label',label);
 zoomIndicator.title=label;
}
map.on('zoom',updateZoomLevel);
updateZoomLevel();

const refreshIcons=()=>createIcons({icons,attrs:{'stroke-width':1.7}});
let toastTimer;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);}
const railLayer=L.layerGroup().addTo(map),routeLayer=L.layerGroup().addTo(map),stationLayer=L.layerGroup().addTo(map),chips=L.layerGroup().addTo(map),stationLabels=L.layerGroup().addTo(map);
map.createPane('railLines');map.getPane('railLines').style.zIndex=410;
map.createPane('railStations');map.getPane('railStations').style.zIndex=450;
map.createPane('railHighlight').style.zIndex=420;
const highlightRenderer=L.canvas({padding:.3,pane:'railHighlight'});
const routeRenderer=L.canvas({padding:.3,pane:'railLines'});
// Leaflet 1.9 rounds circle radii to whole pixels. Retain the fractional radius
// so small stations grow smoothly and their hit area matches the drawn circle.
const StationCanvas=L.Canvas.extend({
 _updateCircle(layer){
  if(!this._drawing||layer._empty())return;
  const {x,y}=layer._point;
  this._ctx.beginPath();
  this._ctx.arc(x,y,layer.getRadius(),0,2*Math.PI);
  this._fillStroke(this._ctx,layer);
 }
});
const stationRenderer=new StationCanvas({padding:.3,pane:'railStations'});
const routeLabels=L.layerGroup().addTo(map), transferLayer=L.layerGroup().addTo(map);
map.createPane('railTransfers').style.zIndex=435;
const transferRenderer=L.canvas({padding:.3,pane:'railTransfers'});
const stationNamesByPoint=new WeakMap();
const mergedStationLayers=new WeakMap();
const surveyHubs={...batch06RevisionHubs,...batch07Hubs,...batch07Round2Hubs,...batch07Round3Hubs,...batch07Round4Hubs,...batch08Hubs,...batch08Round2Hubs,...batch08Dec11Hubs,...batch08FinalHubs};
const sharedPlatforms={...sobuPlatforms,...sharedCorridorHubs,...regionalPlatformHubs,...batch06Hubs,...surveyHubs};
const reviewedStationAliases=new Map([...priorStationAliases,...batch06RevisionAliases,...batch07Round2Aliases,...batch08Dec11Aliases,...batch08FinalAliases]);
const stationIdsByPoint=new WeakMap(),stationGroupKeys=new WeakMap(),sharedPlatformPoints=new WeakSet(),stationDocks=new WeakMap();
let railJunctions=new Map(),junctionAnchors=new Map();
let shiodomeShape=null;
let labelPaths=new Map(), transfers=[], stationRanks=[];
let stationGroups=[],display,drawnPaths,drawCache='',activeCache='';
const transferSettings=transferDisplaySettings(new URLSearchParams(location.search));
let trackDirections;
let railSource='diagram', japanDiagram, diagramStations, activeSharedPlatforms={}, osmDisplay, osmRequest, osmAvailable, osmTileRevision=0;
let n02Request, sourceRevision=0;
const osmTiles = new Map();
const osmInFlight = new Set();
const showingDiagram = () => railSource === 'diagram' && Boolean(japanDiagram);
const showingOsm = () => railSource === 'osm' && Boolean(osmDisplay);
const platformPoint = group => showingOsm() ? group.osmPoint : (showingDiagram() ? group.diagramPoint ?? group.point : group.point);

async function fetchRailData(name) {
 const response=await fetch('/japan/'+name);
 if(!response.ok)throw Error('Rail data download failed: '+name);
 return response.json();
}

function loadN02Display() {
 n02Request??=fetchRailData('geometry.json').then(geometry=>{
  display=prepareJapanDisplay(network,geometry);
  return display;
 }).catch(error=>{
  n02Request=null;
  throw error;
 });
 return n02Request;
}
const osmLegend = [
 ['#f15a22','中央本线','Chūō Main'],['#ffd400','中央／总武缓行轨道','Chūō / Sōbu local tracks'],
 ['#80c241','山手线','Yamanote'],['#00b2e5','京滨东北线','Keihin–Tōhoku'],
 ['#f68b1e','东北本线走廊','Tōhoku Main corridor'],['#00ac9a','山手货物线等','Yamanote freight corridor'],
 ['#bea2e9','私铁','Private rail'],['#7197b0','地铁','Subway'],['#5d88ce','新干线','Shinkansen'],
 ['#8594a2','其他轨道','Other tracks']
];

const fadeStep=(zoom,start)=>Math.max(0,Math.min(1,zoom-start));
const osmLineWidth=(weight,zoom)=>{
 const overview=Math.max(.85,weight*.32);
 return overview+(weight*.38-overview)*fadeStep(zoom,11)+weight*.17*fadeStep(zoom,16);
};

// Keep the original path order, lane offsets and stroke widths for every filter.
function railPaint(id,color,opacity,mutedOpacity) {
 if(lineFilter) return lineFilter.has(id)?{color,opacity}:{color:'#929c9e',opacity:.32};
 return {color,opacity:highlightedLines.size?mutedOpacity:opacity};
}

function drawOsmRail(bounds, keys, weight, zoom) {
 const detail = keys.length && keys.every(key => osmTiles.has(key));
 const sources = detail ? keys.map(key => osmTiles.get(key)) : [osmDisplay.tracks];
 const tracks = decodeOsmTracks(sources, osmDisplay.precision, bounds);
 const width = osmLineWidth(weight,zoom);
 // The OSM snapshot stores track classes by palette color.
 const jrColors = new Set(osmLegend.slice(0,6).map(([color])=>color).concat('#5d88ce'));
 for (const [color, paths] of [...tracks].sort(([a],[b])=>Number(jrColors.has(a))-Number(jrColors.has(b)))) {
  if (!paths.length) continue;
  L.polyline(paths,{renderer:routeRenderer,...railPaint(null,color,.95,.25),weight:width,interactive:false,smoothFactor:.4}).addTo(railLayer);
 }
 for (const key of keys) {
  if (osmTiles.has(key) || osmInFlight.has(key)) continue;
  osmInFlight.add(key);
  fetchOsmDisplay(key).then(tile=>{
   osmTiles.set(key,tile);
   if (osmTiles.size > 48) osmTiles.delete(osmTiles.keys().next().value);
   osmTileRevision++;
   if (showingOsm()) drawMap();
  }).catch(error=>console.warn(error)).finally(()=>osmInFlight.delete(key));
 }
}

function renderRailSource() {
 const summary=$('#data-summary');
 summary.textContent=showingDiagram()?t('线路示意图 · N02-22 与已整理服务','Service diagram · N02-22 and mapped services'):showingOsm()?t('OSM 2026-10-24 · 站点 N02-22','OSM 2026-10-24 · N02-22 stops'):t('国土数値情報 N02-22','MLIT N02-22');
 if (showingOsm()) summary.insertAdjacentHTML('beforeend','<br><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>');
 $('#jp-shared-key').style.display=showingOsm()?'none':'';
 document.querySelector('#map').classList.toggle('jp-diagram-map',showingDiagram());
 for(const pane of ['baseTiles','vectorBase']) map.getPane(pane).style.opacity=1;
 const legend=showingOsm()?osmLegend.map(([color,zh,en])=>[color,t(zh,en)]):network.lines
  .filter(line=>line.service || showingDiagram()&&line.category==='1')
  .map(line=>[showingDiagram()?diagramColor(line):lineColor(line),[line.code,line.name].filter(Boolean).join(' · ')]);
 $('#line-legend').innerHTML=legend.map(([color,label])=>`<span><b class="jp-color" style="background:${color}"></b>${escape(label)}</span>`).join('');
 $('.japan-legend h4:last-of-type').textContent=showingOsm()?t('轨道配色','Track colors'):t('都市圈服务系统','Metropolitan systems');
 $('.japan-legend p').textContent=showingOsm()?t('颜色按轨道名称和类型分组。','Colors group tracks by name and type.'):t('每条客运线路一条线，平行线共用走廊。','One stroke per route, parallel strokes share a corridor.');
}
const regions=[['全国','Japan',[37,137.2],5],['东京','Tokyo',[35.6811,139.7673],12],['神田','Kanda',[35.6923,139.7697],16],['上野','Ueno',[35.711601,139.777018],16],['新宿','Shinjuku',[35.6905,139.7005],16],['饭田桥','Iidabashi',[35.7016,139.7447],16],['汐留','Shiodome',[35.662985,139.760075],17],['滨松町','Hamamatsucho',[35.6554,139.7571],18],['品川','Shinagawa',[35.62768,139.737982],17],['日暮里','Nippori',[35.72801,139.771505],17],['大宫','Omiya',[35.906267,139.62425],14],['赤羽','Akabane',[35.777725,139.720842],16],['大崎','Osaki',[35.61975,139.727895],16],['川崎','Kawasaki',[35.531365,139.69681],16],['鹤见','Tsurumi',[35.50794,139.67579],16],['东神奈川','Higashi-Kanagawa',[35.477875,139.633165],16],['羽泽横滨国大','Hazawa',[35.481229,139.586135],16],['横滨','Yokohama',[35.466435,139.62235],15],['西横滨','Nishi-Yokohama',[35.455,139.611],16],['大船','Ofuna',[35.354107,139.53123],15],['大阪','Osaka',[34.69,135.5],11],['名古屋','Nagoya',[35.17,136.89],11],['福冈','Fukuoka',[33.59,130.42],11],['札幌','Sapporo',[43.07,141.35],11]];
function resetView(){if(network)map.fitBounds(L.latLngBounds(network.stations.map(s=>[s.lat,s.lng])),{padding:[28,28],maxZoom:6});else map.setView([37,137.2],5);}
function stationName(i){return network.stations[i].name;}
function lineChoice(id){
 const line=network.lines[id], {code,name,iconUrl}=routeIdentity(line);
 const color=showingDiagram()?diagramColor(line):lineColor(line);
 return `<li><button class="jp-line-choice" type="button" data-line="${id}" aria-controls="jp-timetable" aria-expanded="${id===openTimetableLine}" style="--line:${color}"><span>${escape(name)}</span>${code&&iconUrl?`<small>${escape(code)}</small>`:''}</button></li>`;
}
function isOverviewHub(id) {
 return stationRanks[id].interchange || Boolean(southernHubs[network.stations[id].name]) ||
  showingDiagram() && railJunctions.has(id);
}

function isMajorOverviewHub(id) {
 return isOverviewHub(id)&&stationRanks[id].score>=18;
}

function drawStations(weight, zoom, level, project, unproject, bounds) {
 const candidates=[], moved=new Map(), skipped=new Set();
 if (zoom < 11) {
  stationLayer.clearLayers();
  return {visibleGroups:[],moved,skipped};
 }
 const lineWidth=showingOsm()?osmLineWidth(weight,zoom):weight;
 const ordinarySize=stationSymbolSize(lineWidth,lineWeight==='bold');
 const splitCrossings=zoom>=transferDetailZoom;
 const isOverview=level<13;
 const limitStationLabels=zoom>=minStationLabelZoom&&zoom<allStationLabelZoom;
 const ranked=[], nearbyStations=[];
 // Include offscreen neighbors so the density rule also works at viewport edges.
 const densityBounds=isOverview||limitStationLabels ? bounds.pad(.25) : bounds;
 for (const [id, groups] of stationGroups.entries()) {
  const visible=groups.filter(group=>bounds.contains(platformPoint(group)));
  const priority=stationRanks[id].score;
  if (visible.length) ranked.push({id,groups:visible,priority});
  if (!isOverview&&!limitStationLabels) continue;
  const nearby=visible[0]??groups.find(group=>densityBounds.contains(platformPoint(group)));
  if (nearby) nearbyStations.push({
   id,...project(platformPoint(nearby)),priority,hub:isOverviewHub(id),pinned:id===selectedStation
  });
 }
 const overviewIds=isOverview ? overviewJapanStations(nearbyStations,level) : null;
 const denseLabels=limitStationLabels ? denseJapanStations(nearbyStations,112) : null;
 for (const {id,groups,priority} of ranked) {
  if (overviewIds && !overviewIds.has(id)) continue;
  const station=network.stations[id];
  if(showingDiagram()&&(station.id==='003239'||station.id===makuhariKeiseiId||reviewedStationAliases.has(station.id))){
   for(const group of groups)skipped.add(group);
   continue;
  }
  const sharedHub=showingDiagram()&&activeSharedPlatforms[station.id]&&sharedPlatforms[station.id];
  const northHub=showingDiagram()&&(northernHubs[station.id]||tokyoThroughHubs[station.id]||eastHubs.has(station.id));
  if(northHub)for(const group of groups.slice(1))skipped.add(group);
  const westernName=station.name;
  const westernGroup=groups.findIndex(group=>isWesternPlatform(westernName,group.lines));
  const shownGroups=sharedHub&&!sharedHub.crossing?groups.filter(group=>{
   if(group.sharedPlatform||![...group.lines].some(line=>sharedHub.lines.includes(line)))return true;
   skipped.add(group);
   return false;
  }):groups;
  const platformGroups=northHub?groups.slice(0,1):showingDiagram()&&westernGroup>=0 ? westernPlatformGroups(westernName,groups) : showingDiagram()&&network.stations[id].name==='上野' ? groups.filter((group,index)=>(!isTokyoJr(group)&&!group.lines.has(436)&&!group.lines.has(369))||groups.findIndex(isTokyoJr)===index) : showingDiagram()&&network.stations[id].name==='日暮里' ? groups.filter((group,index)=>group.lines.has(580)||groups.findIndex(g=>!g.lines.has(580))===index) : showingDiagram()&&['品川','汐留'].includes(network.stations[id].name) ? groups.slice(0,1) : showingDiagram()&&network.stations[id].name==='東京' ? groups.filter((group,index)=>!isTokyoJr(group)||groups.findIndex(isTokyoJr)===index) : shownGroups;
  const orderedPlatforms=showingDiagram()&&southernHubs[westernName] ? platformGroups.toSorted((a,b)=>Number(isWesternPlatform(westernName,b.lines))-Number(isWesternPlatform(westernName,a.lines))) : platformGroups;
  for (const group of orderedPlatforms) {
   const selected=id===selectedStation;
   const serving=northHub?station.lines:sharedHub&&group.sharedPlatform?sharedHub.lines:group.lines;
   const focus=lineFilter??highlightedLines;
   const displayed=(lineFilter||focus.size)&&showingDiagram()?batch08StationLineIds(station,serving):serving;
   const muted=(lineFilter||focus.size)&&!selected&&![...displayed].some(line=>focus.has(line));
   const opacity=muted?.42:1;
   const tram=showingDiagram()&&group.tram;
   const railWidth=tram?lineWidth*hirodenScale:lineWidth;
   const stopSize=tram?{diameter:Math.max(4.1,railWidth+.35),border:ordinarySize.border*.8}:ordinarySize;
   const style={color:selected?'#15843b':'#151d24',weight:stopSize.border,opacity,fillOpacity:opacity};
   const span=showingDiagram()&&station.name==='汐留'&&shiodomeShape ? shiodomeShape : showingDiagram()
    ? diagramStations?.(group.point,group.lines,tram?railWidth:undefined)
    : !showingOsm()&&sharedStationSpan(display,drawnPaths,id,project,weight,group.stops);
   const actual=span?.point&&(span.sharedStop||tram)?span.point:project(group.point);
   const center=span?.a?{x:(span.a.x+span.b.x)/2,y:(span.a.y+span.b.y)/2}
    :span?.point||project(platformPoint(group));
   const major=Boolean((northHub||sharedHub&&group.sharedPlatform||isWesternPlatform(station.name,group.lines))&&span?.a);
   let closest;
   const directions=()=>closest??=(trackDirections?.(center,serving)??[]);
   const confirmedCrossing=sharedHub?.crossing&&[...group.lines].some(line=>sharedHub.lines.includes(line));
   const crossingCenter=confirmedCrossing?project(sharedHub.point):undefined;
   const lineCount=serving.size??serving.length;
   const crossing=confirmedCrossing?{center:crossingCenter}:lineCount>1&&!span?.platformNormal
    ? crossingOf(directions(),directions(),center,center,1.2*Math.max(lineWidth,ordinarySize.diameter))
    : undefined;
   candidates.push({id,group,serving,priority,center,actual,span,style,major,protected:selected,selected,
    diameter:stopSize.diameter,railWidth,border:stopSize.border,lineCount,directions,crossing,crossingCenter,keepCrossing:sharedHub?.keepCrossing,crossingKey:confirmedCrossing&&station.id});
  }
 }
 const circle=(symbol,center=symbol.center,diameter=symbol.diameter,transfer=false,separate=false)=>({
  ...symbol,center,diameter,radius:diameter/2,separate:separate||Boolean(symbol.group.separateLabel),
  style:{...symbol.style,weight:symbol.border*(transfer?2:1)}
 });
 const detailCircles=members=>{
  const shared=new Map(),circles=[];
  for(const member of members){
   if(!member.span?.sharedStop){
    circles.push(circle(member,member.actual,member.diameter,false,true));
    continue;
   }
   if(!shared.has(member.span))shared.set(member.span,[]);
   shared.get(member.span).push(member);
  }
  for(const group of shared.values()){
   const named=group.find(member=>[...member.serving].includes(608))??group[0];
   circles.push(circle({...named,members:group},named.actual,named.diameter,false,true));
  }
  return circles;
 };
 const capsule=(symbol,members,tracks,bundle)=>{
  const lineWidth=symbol.railWidth;
  const primary=bundle?.primary??primaryStationTrack(tracks,network.lines);
  const fallback=bundle?undefined:members.find(member=>member.span?.a)?.span;
  const axis=fallback?.platformNormal??(primary?{x:-primary.dy,y:primary.dx}:fallback?
   {x:fallback.b.x-fallback.a.x,y:fallback.b.y-fallback.a.y}:{x:1,y:0});
  const norm=Math.hypot(axis.x,axis.y);
  if(!norm)return circle(symbol);
  const unit={x:axis.x/norm,y:axis.y/norm};
  const extents=bundle?[]:members.flatMap(member=>member.span?.a?[member.span.a,member.span.b]:[member.center]);
  // Include observed rail offsets for stations without a surveyed span.
  if(!fallback)extents.push(...tracks);
  const offsets=extents.map(p=>(p.x-symbol.center.x)*unit.x+(p.y-symbol.center.y)*unit.y);
  const low=Math.min(...offsets),high=Math.max(...offsets),span=high-low;
  if(span<lineWidth*.45)return circle(symbol);
  const shift=(high+low)/2;
  const center={x:symbol.center.x+unit.x*shift,y:symbol.center.y+unit.y*shift};
  // Several displayed services can occupy one lane. Count each lane once.
  const laneOffsets=tracks.map(p=>(p.x-center.x)*unit.x+(p.y-center.y)*unit.y).sort((a,b)=>a-b);
  const count=laneOffsets.filter((v,i)=>i===0||v-laneOffsets[i-1]>=lineWidth*.45).length;
  const servedCount=new Set(members.flatMap(member=>[...member.serving])).size;
  const lineCount=fallback?.laneCount??(bundle?count:Math.max(2,count,Math.min(servedCount,Math.round(span/(lineWidth*1.2))+1)));
  const style={...symbol.style,weight:capsuleStationBorder(zoom,lineCount,symbol.border)};
  const {polygon,width}=capsuleStationBlock(center,unit,span,lineWidth,style.weight,lineCount);
  return {...symbol,center,polygon,diameter:width,style};
 };
 const components=mergeTransferStations(candidates,transfers,transferSettings,component=>component);
 const merged=components.flatMap(component=>{
  const members=component.members??[component];
  const lead=members.toSorted((a,b)=>Number(b.protected)-Number(a.protected)||Number(b.major)-Number(a.major)||b.priority-a.priority)[0];
  const symbol=component.members?{...lead,members}:lead;
  const crossing=component.center&&component.kind==='crossing'?component.center:members.find(member=>member.crossing)?.crossing.center;
  const fixed=members.find(member=>member.span?.laneCount);
  if(fixed){
   const separateCrossing=splitCrossings&&crossing;
   const platform=component.members&&!separateCrossing?{...fixed,members}:fixed;
   const shape=capsule(platform,[fixed],[]);
   if(!separateCrossing)return shape;
   const others=members.filter(member=>member!==fixed);
   const parallelTram=others.filter(member=>member.group.tram&&member.span?.laneCount);
   return [shape,...parallelTram.map(member=>capsule(member,[member],[])),
    ...detailCircles(others.filter(member=>!parallelTram.includes(member)))];
  }
  const tracks=component.tracks??((lead.span?.a||lead.lineCount>1)?lead.directions():[]);
  if(crossing){
   if(members.some(member=>member.keepCrossing)){
    const lineCount=new Set(members.flatMap(member=>[...member.serving])).size;
    return circle(symbol,crossing,crossingStationDiameter(lineWidth,lineCount),true);
   }
   const bundle=parallelStationTracks(tracks,network.lines,lineWidth);
   if(bundle){
    const lines=new Set(bundle.tracks.map(track=>track.line));
    const aligned=members.filter(member=>[...member.serving].some(line=>lines.has(line)));
    const platform=aligned.find(member=>member.selected)??aligned.find(member=>[...member.serving].includes(bundle.primary.line));
    const capsuleLead=splitCrossings?platform:lead;
    const shape=capsule({...capsuleLead,center:bundle.primary,members:splitCrossings?aligned:members},aligned,bundle.tracks,bundle);
    return splitCrossings?[shape,...detailCircles(members.filter(member=>!aligned.includes(member)))]:shape;
   }
   if(splitCrossings)return detailCircles(members);
   const lineCount=new Set(members.flatMap(member=>[...member.serving])).size;
   return circle(symbol,crossing,crossingStationDiameter(lineWidth,lineCount),true);
  }
  return (members.length>1||lead.span?.a||tracks.length>1)?capsule(symbol,members,tracks):circle(symbol);
 });
 // Let the crossing rule see both platforms even when the overview later
 // limits the number of symbols shown per station.
 const represented=new Set();
 const overview=isOverview ? merged.toSorted((a,b)=>Number(Boolean(b.members))-Number(Boolean(a.members))).filter(symbol=>{
  const ids=(symbol.members??[symbol]).map(member=>member.group.separateLabel?member.group:member.id);
  if(ids.some(id=>represented.has(id)))return false;
  for(const id of ids)represented.add(id);
  return true;
 }):merged;
 const {visible,hidden}=hideCoveredStations(overview);
 for(const symbol of hidden)for(const member of symbol.members??[symbol])skipped.add(member.group);
 const keep=new Set(),visibleGroups=[];
 for(const symbol of visible){
  const {id,center,diameter,polygon,selected}=symbol;
  const anchor=unproject(center),point=map.latLngToContainerPoint(anchor);
  const {group}=symbol;
  let shape=polygon?group.bar:group.marker;
  if(symbol.members){
   const [left]=symbol.members;
   const key=`${id}:${polygon?'capsule':'circle'}:`+symbol.members.map(member=>stationGroupKeys.get(member.group)).sort().join('/');
   if(!mergedStationLayers.has(left.group))mergedStationLayers.set(left.group,new Map());
   const variants=mergedStationLayers.get(left.group);
   shape=variants.get(key);
   if(!shape){
    const ids=[...new Set(symbol.members.map(member=>member.id))];
    const names=[...new Set(ids.map(stationName))];
    const options={renderer:stationRenderer,fillColor:'#fff',smoothFactor:0,lineJoin:'round',bubblingMouseEvents:false};
    shape=(polygon?L.polygon([],options):L.circleMarker(anchor,options))
     .bindTooltip(escape(names.join(' / ')),{className:'jp-station-tooltip'})
     .on('click',()=>chooseStation(id));
    variants.set(key,shape);
   }
  }
  if(polygon)shape.setLatLngs(polygon.map(unproject)).setStyle(symbol.style);
  else shape.setLatLng(anchor).setRadius((diameter-symbol.style.weight)/2).setStyle(symbol.style);
  for(const member of symbol.members??[symbol])moved.set(member.group,center);
  keep.add(shape);stationLayer.addLayer(shape);
  if(selected)shape.bringToFront();
  const pad=symbol.style.weight/2;
  const bounds=polygon ? [
   point.x+Math.min(...polygon.map(p=>p.x-center.x))-pad,
   point.y+Math.min(...polygon.map(p=>p.y-center.y))-pad,
   point.x+Math.max(...polygon.map(p=>p.x-center.x))+pad,
   point.y+Math.max(...polygon.map(p=>p.y-center.y))+pad
  ] : [point.x-diameter/2,point.y-diameter/2,point.x+diameter/2,point.y+diameter/2];
  visibleGroups.push({id,anchor,point,bounds,separateLabel:group.separateLabel});
 }
 stationLayer.eachLayer(layer=>{if(!keep.has(layer)) stationLayer.removeLayer(layer);});
 return {visibleGroups,moved,skipped,denseLabels};
}
function drawStationLabels(groups,occupied) {
 const size=map.getSize();
 const ranked=groups.filter(({point})=>point.x>=0&&point.y>=0&&point.x<=size.x&&point.y<=size.y)
  .sort((a,b)=>Number(isOverviewHub(b.id))-Number(isOverviewHub(a.id)) || stationRanks[b.id].score-stationRanks[a.id].score);
 const labeled=new Set();
 for(const {id,anchor,point,bounds,separateLabel} of ranked){
  const station=network.stations[id];
  const label=separateLabel??station.name,key=separateLabel??id;
  if(labeled.has(key))continue;
  const width=Math.max(26,label.length*13+7);
  const choices=[[bounds[2]-point.x+4,0],[bounds[0]-point.x-width-4,0],
   [8,bounds[1]-point.y-11],[-width-8,bounds[3]-point.y+11]];
  for(const [dx,dy] of choices){
   const rect=[point.x+dx,point.y+dy-8,point.x+dx+width,point.y+dy+8];
   if(rect[0]<4||rect[1]<2||rect[3]>size.y-2||rect[2]>size.x-4||occupied.some(r=>rect[0]<r[2]&&rect[2]>r[0]&&rect[1]<r[3]&&rect[3]>r[1]))continue;
   occupied.push(rect);
   labeled.add(key);
   const className=isMajorOverviewHub(id)?'jp-diagram-label jp-major-station-label':'jp-diagram-label';
   const icon=L.divIcon({className,html:escape(label),iconSize:[width,16],iconAnchor:[-dx,8-dy]});
   L.marker(anchor,{icon,keyboard:false,interactive:false}).addTo(stationLabels);
   break;
  }
 }
}

function drawMap(){
 if(!network||!stationGroups.length||railSource==='n02'&&!display)return;
 const zoom = map.getZoom();
 const level=Math.floor(zoom);
 const {weight,gap}=mapStroke(lineWeight === 'bold' ? 5 : 2.5,zoom);
 const project = point => map.project(point, zoom);
 const unproject = point => map.unproject(L.point(point.x, point.y), zoom);
 const bounds = map.getBounds().pad(.18);
 const keys = showingOsm() && zoom >= 12 ? osmTileKeys(bounds, osmDisplay.tileScale, osmAvailable) : [];
 const center = map.getCenter();
 const viewport = railSource==='n02' ? '' : `${center.lat}:${center.lng}:${map.getSize().x}:${map.getSize().y}:${keys.join(',')}:${osmTileRevision}`;
 const key = `${railSource}-${zoom}-${lineWeight}-${Boolean(highlightedLines.size)}-${viewport}`;
 if (drawCache !== key) {
  drawCache = key;
  railLayer.clearLayers();
  if (showingOsm()) {
   drawOsmRail(bounds, keys, weight, zoom);
   labelPaths=layoutJapanDiagram(selectJapanDiagram(japanDiagram||[],bounds),0,project,unproject);
   trackDirections=zoom>=11?diagramStationShapes(labelPaths,osmLineWidth(weight,zoom),project).trackDirections:undefined;
  }
  else if (showingDiagram()) {
   const sceneBounds=bounds.pad(.4);
   for(const {point} of Object.values(sharedCorridorHubs))if(bounds.contains(point)){
    // Retain the outer tangent anchors even at the largest zoom on mobile.
    const [lat,lng]=point;
    sceneBounds.extend([lat-.016,lng-.019]).extend([lat+.016,lng+.019]);
   }
   for(const hub of Object.values(regionalPlatformHubs))if(regionalPlatformIntersects(hub,bounds)){
    const [lat,lng]=hub.point;
    sceneBounds.extend([lat-.007,lng-.009]).extend([lat+.007,lng+.009]);
   }
   for(const hub of Object.values(batch06Hubs))if(batch06PlatformIntersects(hub,bounds)){
    const [lat,lng]=hub.point;
    sceneBounds.extend([lat-.004,lng-.005]).extend([lat+.004,lng+.005]);
   }
   for(const [id,hub] of Object.entries(surveyHubs))if(batch06RevisionIntersects(id,hub,bounds)){
    const [lat,lng]=hub.point;
    sceneBounds.extend([lat-.005,lng-.006]).extend([lat+.005,lng+.006]);
   }
   const scene=selectJapanDiagram(japanDiagram,sceneBounds);
   const spacing=gap*Math.max(0,Math.min(1,(zoom-8)/3));
   const unpack=point=>{const {lat,lng}=unproject(point);return [lat,lng];};
   const byLine=layoutJapanDiagram(scene,spacing,project,unpack);
   offsetBatch08Hokuriku(byLine,spacing,project,unpack);
   restoreShibauraLoop(byLine);
   let westernSpans={};
   let northSpans={};
   const nipporiSpan=spacing?alignUenoCorridor(byLine,spacing,project,unpack):null;
   const shinagawaSpan=spacing?alignShinagawa(byLine,spacing,project,unpack):null;
   const shiodomeSpan=spacing?alignShiodome(byLine,spacing,project,unpack):null;
   shiodomeShape=shiodomeSpan;
   const tokyoSpan=spacing?alignTokyoPlatform(byLine,spacing,project,unpack):null;

   if(spacing)extendJobanThrough(byLine,spacing,project,unpack,{tokyo:tokyoSpan,shinagawa:shinagawaSpan,ueno:nipporiSpan?.ueno,nippori:nipporiSpan});
   if(spacing)westernSpans=alignWesternCorridor(byLine,spacing,project,unpack,japanDiagram);
   if(spacing)westernSpans.大崎=alignSouthernCorridors(byLine,spacing,project,unpack,japanDiagram);
   if(spacing)Object.assign(westernSpans,alignYokohamaCorridors(byLine,spacing,project,unpack,japanDiagram));
   const monorailStop=spacing?offsetHamamatsucho(byLine,spacing,project,unpack):null;
   activeSharedPlatforms={};
   if(spacing){
    northSpans=alignNorthernCorridor(byLine,spacing,project,unpack,japanDiagram,nipporiSpan);
    for(const [id,hub] of Object.entries(tokyoThroughHubs)){
     const span=alignTokyoThroughHub(byLine,spacing,project,unpack,japanDiagram,hub);
     if(span)northSpans[id]=span;
    }
    Object.assign(northSpans,alignEastCorridor(byLine,spacing,project,unpack,japanDiagram));
    const sobuSpans=alignSobuCorridor(byLine,spacing,project,unpack,japanDiagram);
    activeSharedPlatforms={...sobuSpans,...alignSharedCorridors(byLine,spacing,project,unpack,bounds,undefined,surveyHubs),
     ...alignBatch06Platforms(byLine,spacing,project,unpack,bounds,surveyHubs),
     ...alignBatch06RevisionPlatforms(byLine,spacing,project,unpack,bounds,surveyHubs)};
    Object.assign(northSpans,activeSharedPlatforms);
    const custom=['都庁前','新宿西口','南千住','北千住','綾瀬','取手',...Object.values(tokyoThroughHubs).map(hub=>hub.name),...Object.values(northernHubs).map(hub=>hub.name),...Object.keys(westernSpans),'東京','品川','日暮里','上野','汐留','新橋','浜松町'];
    const junctions=new Map([...railJunctions].filter(([id])=>!activeSharedPlatforms[network.stations[id].id]&&!custom.includes(network.stations[id].name)));
    junctionAnchors=alignRailJunctions(byLine,junctions,project,unpack,spacing,bounds);
   }
   if(spacing)spaceHirodenMiyajima(byLine,weight,project,unpack);
   const stationShapes=spacing?diagramStationShapes(byLine,weight,project):null;
   trackDirections=stationShapes?.trackDirections;
   const junctionShape=(point,lines)=>{
    const anchors=junctionAnchors.get(stationIdsByPoint.get(point));
    const match=anchors&&[...lines].map(line=>anchors.get(line)).find(Boolean);
    return match?{point:{...match.point,dx:match.axis.x,dy:match.axis.y}}:undefined;
   };
   diagramStations=(point,lines,tramWidth)=>{
    if(tramWidth)return stationShapes?.tram(point,lines,tramWidth);
    const stationId=network.stations[stationIdsByPoint.get(point)]?.id;
    return northSpans[stationDocks.get(point)]??(sharedPlatforms[stationId]&&!sharedPlatformPoints.has(point)?undefined:northSpans[stationId])??junctionShape(point,lines)??(lines.has(304)&&stationNamesByPoint.get(point)==='西横浜'&&westernSpans.西横浜 ? westernSpans.西横浜 :isWesternPlatform(stationNamesByPoint.get(point),lines)&&westernSpans[westernStationName(stationNamesByPoint.get(point),lines)] ? westernSpans[westernStationName(stationNamesByPoint.get(point),lines)] :nipporiSpan?.ueno&&stationNamesByPoint.get(point)==='上野'&&(isTokyoJr({lines})||lines.has(436)||lines.has(369)||lines.has(606)) ? nipporiSpan.ueno :nipporiSpan&&stationNamesByPoint.get(point)==='日暮里'&&!lines.has(580) ? nipporiSpan :shinagawaSpan&&stationNamesByPoint.get(point)==='品川' ? shinagawaSpan : shinagawaSpan?.kita&&stationNamesByPoint.get(point)==='北品川' ? shinagawaSpan.kita :monorailStop&&lines.has(359)&&['モノレール浜松町','浜松町'].includes(stationNamesByPoint.get(point)) ? monorailStop :shiodomeSpan&&(lines.has(570)||lines.has(381))&&stationNamesByPoint.get(point)==='汐留' ? shiodomeSpan :
    shiodomeSpan&&lines.has(570)&&stationNamesByPoint.get(point)==='新橋' ? shiodomeSpan.shimbashi :
    tokyoSpan&&Math.hypot(point[0]-tokyoPlatform[0],point[1]-tokyoPlatform[1])<.007&&isTokyoJr({lines}) ? tokyoSpan : stationShapes?.(point,lines));
   };
   const overviewWidth=Math.max(1,weight*.55);
   const lineWidth=overviewWidth+(weight-overviewWidth)*fadeStep(zoom,10);
   labelPaths=batch08DisplayPaths(byLine);
   const overpasses=[];
   const paint=(id,paths)=>L.polyline(paths,{renderer:routeRenderer,...railPaint(id,diagramColor(network.lines[id]),.94,.24),weight:lineWidth*(isHirodenService(id)?hirodenScale:1),
    interactive:false,smoothFactor:0,lineCap:'round',lineJoin:'round'}).addTo(railLayer);
   for(const [id,paths] of [...labelPaths].sort(([a],[b])=>(a===599?6:[365,35].includes(a)?.9:routePriority(network.lines[a]))-(b===599?6:[365,35].includes(b)?.9:routePriority(network.lines[b])))){
    if(id!==400&&id!==607){paint(id,paths);continue;}
    const regular=[];
    for(const path of paths){
     let start=0,above=false;
     const onBridge=([lat,lng])=>lat>=35.924&&lat<=35.937&&lng>=139.607&&lng<=139.62;
     for(let i=1;i<=path.length;i++){
      const nextAbove=i<path.length&&onBridge(path[i-1])&&onBridge(path[i]);
      if(i<path.length&&above===nextAbove)continue;
      const section=path.slice(start,i);
      if(section.length>1){
       if(above)overpasses.push([id,[section]]);
       else regular.push(section);
      }
      start=i-1;
      above=nextAbove;
     }
    }
    if(regular.length)paint(id,regular);
   }
   for(const [id,paths] of overpasses)paint(id,paths);
  } else {
   const spacing = zoom < 10 ? 0 : (gap - 1.15) * Math.min(1, 1.28 * 2 ** (zoom - 13));
   drawnPaths = layoutJapanLines(display, spacing, project, point => {
    const {lat, lng} = unproject(point);
    return [lat, lng];
   });
   const byLine = new Map();
   for (const paths of drawnPaths) for (const [line, path] of paths) {
    if (!byLine.has(line)) byLine.set(line, []);
    byLine.get(line).push(path);
   }
   labelPaths=byLine;
   trackDirections=zoom>=11?diagramStationShapes(byLine,weight,project).trackDirections:undefined;
   const ordered = [...byLine].sort(([a], [b]) => routePriority(network.lines[a]) - routePriority(network.lines[b]));
   for (const [line, paths] of ordered) {
    L.polyline(paths,{renderer:routeRenderer,...railPaint(line,lineColor(network.lines[line]),.92,.2),weight,interactive:false,smoothFactor:1.1,lineCap:'round',lineJoin:'round'}).addTo(railLayer);
   }
  }
 }
 const selectedKey=`${key}-${selectedStation}`;
 if(activeCache!==selectedKey){
  activeCache=selectedKey;
  routeLayer.clearLayers();
  chips.clearLayers();
  const width=showingOsm()?osmLineWidth(weight,zoom):weight;
  // OSM groups tracks by color, so use the existing service overlays there.
  const ordered=[...labelPaths].filter(([id])=>lineFilter?showingOsm()&&lineFilter.has(id):highlightedLines.has(id))
   .sort(([a],[b])=>routePriority(network.lines[a])-routePriority(network.lines[b]));
  for(const [id,paths] of ordered){
   const line=network.lines[id];
   L.polyline(paths,{renderer:highlightRenderer,color:showingDiagram()?diagramColor(line):lineColor(line),weight:width*(isHirodenService(id)?hirodenScale:1),
    opacity:1,interactive:false,smoothFactor:0,lineCap:'round',lineJoin:'round'}).addTo(routeLayer);
  }
  if(selectedStation!==null){
   const station=network.stations[selectedStation],platform=stationGroups[selectedStation][0];
   const marker=L.marker(platformPoint(platform),{keyboard:false,icon:L.divIcon({className:'',html:`<div class="jp-chip">${escape(station.name)}<button aria-label="${t('取消选择','Clear selection')}">×</button></div>`,iconAnchor:[-9,30]})}).addTo(chips);
   marker.getElement()?.querySelector('button').addEventListener('click',event=>{event.stopPropagation();clearStation();});
  }
 }
 const {visibleGroups,moved,skipped,denseLabels}=drawStations(weight, zoom, level, project, unproject,bounds);
 const occupied=visibleGroups.map(group=>group.bounds);
 transferLayer.clearLayers();
 if(zoom>=transferDetailZoom) drawJapanTransfers(L,transferLayer,{links:transfers,bounds,zoom,project,unproject,diagramStations:showingDiagram()?diagramStations:undefined,renderer:transferRenderer,moved,skipped});
 const mapRect=map.getContainer().getBoundingClientRect();
 for(const control of document.querySelectorAll('.map-summary > *, .rail-reset, .map-tools, .jp-map-tab, #routing-status, #legend-panel, #layer-panel, #source-panel')){
  const r=control.getBoundingClientRect();
  if(r.width && r.height) occupied.push([r.left-mapRect.left,r.top-mapRect.top,r.right-mapRect.left,r.bottom-mapRect.top]);
 }
 // Give eligible station names first choice of space before placing line names.
 stationLabels.clearLayers();
 if(zoom>=minMajorStationLabelZoom){
  const labelCandidates=zoom<minStationLabelZoom
   ? visibleGroups.filter(({id})=>isMajorOverviewHub(id))
   : visibleGroups.filter(({id})=>!denseLabels?.has(id)||isOverviewHub(id));
  drawStationLabels(labelCandidates,occupied);
 }
 drawJapanRouteLabels({L,map,layer:routeLabels,byLine:labelPaths,lines:network.lines,zoom,occupied,lineFilter});
 $('#routing-status').textContent=lineFilter?t('已应用线路筛选','Line filter applied'):selectedStation!==null?t('已高亮本站线路 · 在左栏选择线路查看时刻表','Station lines highlighted · Choose a line to view its timetable'):t('点击地图或搜索选站','Select a station on the map or search');
}
function invalidateDraw(){drawCache='';activeCache='';drawMap();}
function syncLineButtons(){
 for(const button of document.querySelectorAll('[data-line]'))button.setAttribute('aria-expanded',String(Number(button.dataset.line)===openTimetableLine));
}
let layoutFrame;
function resizeTimetableLayout(){
 if(layoutFrame!==undefined)return;
 layoutFrame=requestAnimationFrame(()=>{layoutFrame=undefined;map.invalidateSize({debounceMoveend:true});});
}
function timetableVisible(){return !$('#jp-timetable').hidden;}
function updatePanelTabs(){
 const sidebarOpen=!$('.sidebar-content').hidden,timetableOpen=timetableVisible();
 const states=[
  [$('#jp-sidebar-tab'),sidebarOpen,sidebarOpen?'‹':'›',sidebarOpen?t('收起车站菜单','Collapse station menu'):t('展开车站菜单','Expand station menu')],
  [$('#jp-timetable-tab'),timetableOpen,timetableOpen?'›':'‹',timetableOpen?t('收起时刻表','Collapse timetable'):t('展开时刻表','Expand timetable')]
 ];
 for(const [button,expanded,glyph,label] of states){
  button.textContent=glyph;
  button.setAttribute('aria-expanded',String(expanded));
  button.setAttribute('aria-label',label);
  button.title=label;
 }
}
function setSidebar(open){
 const sidebar=$('.sidebar-content');
 if(sidebar.hidden===!open)return;
 sidebar.hidden=!open;
 $('main').classList.toggle('jp-sidebar-collapsed',!open);
 updatePanelTabs();
 updateTimetableWidth();
 resizeTimetableLayout();
}
function closeTimetable(restoreFocus=false){
 if(!timetableVisible())return;
 const id=openTimetableLine;
 openTimetableLine=null;
 timetablePanel.hide();
 syncLineButtons();
 updatePanelTabs();
 resizeTimetableLayout();
 if(restoreFocus){
  const button=$('.sidebar-content').hidden?null:document.querySelector(`[data-line="${id}"]`);
  (button??$('#jp-timetable-tab')).focus();
 }
}
function openTimetable(id,fromLine=false){
 if(id!==null&&!highlightedLines.has(id))return;
 if(fromLine&&timetableVisible()&&openTimetableLine===id){closeTimetable(true);return;}
 const wasClosed=!timetableVisible();
 finishWheelZoom();
 openTimetableLine=id;
 if(id!==null)lastTimetableLine=id;
 timetablePanel.open(id===null?null:network.lines[id],selectedStation===null?null:stationName(selectedStation),network.stations[selectedStation]);
 syncLineButtons();
 updatePanelTabs();
 updateTimetableWidth();
 if(wasClosed)resizeTimetableLayout();
 if(fromLine)timetablePanel.focus();
}
const timetableHandle=$('#jp-tt-resize');
let requestedTimetableWidth=null,resizeGesture=null;
const compactTimetable=window.matchMedia('(max-width:850px)');
function timetableWidthLimits(){
 const remaining=$('main').clientWidth-($('#jp-sidebar').getBoundingClientRect().width||0);
 const min=Math.min(230,Math.round(innerWidth*.25));
 return [min,Math.max(min,remaining-220)];
}
function updateTimetableWidth(){
 timetableHandle.setAttribute('aria-label',t('调整时刻表宽度','Resize timetable'));
 if(!timetableVisible()||compactTimetable.matches)return;
 const [min,max]=timetableWidthLimits();
 const width=Math.max(min,Math.min(max,requestedTimetableWidth??innerWidth*.25));
 $('#jp-timetable').style.setProperty('--tt-width',`${width}px`);
 timetableHandle.setAttribute('aria-valuemin',String(min));
 timetableHandle.setAttribute('aria-valuemax',String(max));
 timetableHandle.setAttribute('aria-valuenow',String(Math.round(width)));
}
timetableHandle.addEventListener('pointerdown',event=>{
 if(event.button!==0||resizeGesture||compactTimetable.matches)return;
 event.preventDefault();
 finishWheelZoom();
 resizeGesture={id:event.pointerId,x:event.clientX,width:$('#jp-timetable').getBoundingClientRect().width};
 timetableHandle.setPointerCapture(event.pointerId);
 $('main').classList.add('jp-tt-resizing');
});
timetableHandle.addEventListener('pointermove',event=>{
 if(resizeGesture?.id!==event.pointerId)return;
 const [min,max]=timetableWidthLimits();
 requestedTimetableWidth=Math.max(min,Math.min(max,resizeGesture.width+resizeGesture.x-event.clientX));
 updateTimetableWidth();
 resizeTimetableLayout();
});
timetableHandle.addEventListener('lostpointercapture',()=>{
 resizeGesture=null;
 $('main').classList.remove('jp-tt-resizing');
 resizeTimetableLayout();
});
timetableHandle.addEventListener('keydown',event=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();
 const [min,max]=timetableWidthLimits(),width=$('#jp-timetable').getBoundingClientRect().width;
 requestedTimetableWidth=event.key==='Home'?min:event.key==='End'?max:
  Math.max(min,Math.min(max,width+(event.key==='ArrowLeft'?24:-24)));
 updateTimetableWidth();
 resizeTimetableLayout();
});
window.addEventListener('resize',()=>{updateTimetableWidth();resizeTimetableLayout();});
$('#jp-sidebar-tab').onclick=()=>{finishWheelZoom();setSidebar($('.sidebar-content').hidden);};
$('#jp-timetable-tab').onclick=()=>timetableVisible()?closeTimetable():openTimetable(lastTimetableLine);
if(window.matchMedia('(max-width:650px)').matches)setSidebar(false);
updatePanelTabs();
function clearStation(){
 closeTimetable();
 selectedStation=null;
 lastTimetableLine=null;
 highlightedLines=new Set();
 renderPanel();
 drawMap();
 $('#jp-search').focus();
}
function chooseStation(id,focus=false){
 if(!network?.stations[id])return;
 if(showingDiagram()&&network.stations[id].id===makuhariKeiseiId){
  id=network.stations.findIndex(station=>station.id===makuhariJrId);
 }
 if(showingDiagram()&&reviewedStationAliases.has(network.stations[id].id)){
  const target=reviewedStationAliases.get(network.stations[id].id);
  id=network.stations.findIndex(station=>station.id===target);
 }
 if(!stationGroups[id]?.length)return;
 if(id!==selectedStation){
  closeTimetable();
  selectedStation=id;
  lastTimetableLine=null;
  highlightedLines=showingDiagram()?batch08StationLineIds(network.stations[id],stationLineIds(network.stations[id])):stationLineIds(network.stations[id]);
  renderPanel();
  drawMap();
 }
 if(focus){
  const station=network.stations[id];
  finishWheelZoom();
  const point=showingDiagram()?(sharedPlatforms[station.id]?.point??(station.id===TORIDE_ID?TORIDE_JR:[station.lat,station.lng])):[station.lat,station.lng];
  map.setView(point,Math.max(13,map.getZoom()));
 }
 if(window.matchMedia('(max-width:650px)').matches)setSidebar(true);
}
function renderPanel(){
 if(!network)return;
 $('#panel').innerHTML=`<label class="jp-search-label" for="jp-search">${t('选择车站','Choose a station')}</label><input class="jp-search" id="jp-search" type="search" autocomplete="off" placeholder="${t('搜索站名，如 東京、新宿、京都','Search a station, e.g. Tokyo / 東京')}" aria-controls="jp-options"><div id="jp-options" class="jp-options" role="region" aria-label="${t('搜索结果','Search results')}"></div><div id="jp-results"></div>`;
 $('#jp-search').addEventListener('input',event=>searchStations(event.target.value));
 $('#jp-search').addEventListener('keydown',event=>{if(event.key==='ArrowDown'){$('#jp-options button')?.focus();event.preventDefault();}if(event.key==='Enter')$('#jp-options button')?.click();});
 $('#jp-options').addEventListener('keydown',event=>{if(!['ArrowDown','ArrowUp'].includes(event.key))return;event.preventDefault();const buttons=[...$('#jp-options').querySelectorAll('button')],i=buttons.indexOf(document.activeElement);buttons[(i+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();});
 let html;
 if(selectedStation===null){
  html=`<div class="section-heading"><h2>${t('地图区域','Map regions')}</h2></div><div class="jp-regions">${regions.map(([zh,en,,],i)=>`<button data-region="${i}">${t(zh,en)}</button>`).join('')}</div><div class="section-heading"><h2>${t('主要车站','Major stations')}</h2></div><div class="popular">${['東京','新宿','大阪','京都','名古屋','博多','札幌','仙台'].map(name=>{const id=network.stations.findIndex(s=>s.name===name&&s.lines.some(l=>/旅客鉄道/.test(network.lines[l].operator)));return id<0?'':`<button data-station="${id}">${escape(name)}</button>`;}).join('')}</div>`;
 } else {
  const items=[...highlightedLines].sort((a,b)=>Number(Boolean(network.lines[b].service))-Number(Boolean(network.lines[a].service)));
  html=`<section class="jp-summary"><div class="endpoint"><h2>${escape(stationName(selectedStation))}</h2><button type="button" id="clear-station" aria-label="${t('取消选择','Clear selection')}">×</button></div></section><div class="section-heading"><h2>${t('本站线路','Lines at this station')}</h2></div><ul class="jp-line-list">${items.map(lineChoice).join('')}</ul>`;
 }
 $('#jp-results').innerHTML=html;
 $('#clear-station')?.addEventListener('click',clearStation);
 $('#jp-results').querySelectorAll('[data-station]').forEach(b=>b.onclick=()=>chooseStation(Number(b.dataset.station),true));
 $('#jp-results').querySelectorAll('[data-line]').forEach(b=>b.onclick=()=>openTimetable(Number(b.dataset.line),true));
 $('#jp-results').querySelectorAll('[data-region]').forEach(b=>b.onclick=()=>{const r=regions[Number(b.dataset.region)];map.setView(r[2],r[3]);});
 refreshIcons();
}
function stationOption(i){const s=network.stations[i],operators=[...new Set(s.lines.map(l=>network.lines[l].operator))];return `<button class="jp-option" data-station="${i}"><strong>${escape(s.name)}</strong><small>${escape(operators.join(' · '))} · ${s.lat.toFixed(2)}, ${s.lng.toFixed(2)}</small></button>`;}
const aliases={tokyo:'東京',shinjuku:'新宿',shibuya:'渋谷',osaka:'大阪',kyoto:'京都',nagoya:'名古屋',hakata:'博多',fukuoka:'博多',sapporo:'札幌',sendai:'仙台',yokohama:'横浜',ueno:'上野',shinagawa:'品川',ikebukuro:'池袋',omiya:'大宮',东京:'東京',滨:'浜',涩:'渋',横滨:'横浜',广岛:'広島'};
function searchStations(query){
 query=query.trim().normalize('NFKC').toLowerCase();query=aliases[query]||query.replace(/站$/,'');
 if(!query){$('#jp-options').innerHTML='';return;}
 const matches=network.stations.map((s,i)=>({s,i})).filter(({s})=>s.lines.length&&s.name.normalize('NFKC').toLowerCase().includes(query)).sort((a,b)=>(b.s.name===query)-(a.s.name===query)||b.s.lines.length-a.s.lines.length).slice(0,40);
 $('#jp-options').innerHTML=matches.length?matches.map(({i})=>stationOption(i)).join(''):`<p class="jp-meta">${t('未找到车站，请输入日文站名。','No stations found. Try the Japanese station name.')}</p>`;
 $('#jp-options').querySelectorAll('button').forEach(b=>b.onclick=()=>chooseStation(Number(b.dataset.station),true));
}
function showPanel(id,button,open,returnFocus=false){const panel=$(id);panel.hidden=!open;$(button).setAttribute('aria-expanded',String(open));if(open){for(const [other,trigger] of [['#source-panel','#about'],['#layer-panel','#layers-toggle']])if(other!==id){$(other).hidden=true;$(trigger).setAttribute('aria-expanded','false');}}else if(returnFocus)$(button).focus();}
$('#about').onclick=()=>showPanel('#source-panel','#about',$('#source-panel').hidden);
$('#source-close').onclick=()=>showPanel('#source-panel','#about',false,true);
$('#layers-toggle').onclick=()=>showPanel('#layer-panel','#layers-toggle',$('#layer-panel').hidden);
$('#layers-close').onclick=()=>showPanel('#layer-panel','#layers-toggle',false,true);
const legendDrag=makeDraggablePanel($('#legend-panel'),$('#legend-drag-handle'),$('.map-area'));
$('#legend-toggle').onclick=()=>{showPanel('#legend-panel','#legend-toggle',$('#legend-panel').hidden);legendDrag.fit();};
$('#legend-close').onclick=()=>showPanel('#legend-panel','#legend-toggle',false,true);
$('#zoom-in').onclick=()=>{finishWheelZoom();map.zoomIn();};
$('#zoom-out').onclick=()=>{finishWheelZoom();map.zoomOut();};
$('#reset-view').onclick=()=>{finishWheelZoom();resetView();};
for(const radio of document.querySelectorAll('[name="basemap"]'))radio.onchange=()=>{if(radio.checked)setBasemap(radio.value,true);};
for(const radio of document.querySelectorAll('[name="line-weight"]')){radio.checked=radio.value===lineWeight;radio.onchange=()=>{lineWeight=radio.value;try{localStorage.setItem('japan-rail-line-weight',lineWeight);}catch{}invalidateDraw();};}
$('#basemap-retry').onclick=()=>{vectorPromise=null;setBasemap(basemapStyle);};
document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(timetableVisible()){closeTimetable(true);return;}for(const [p,b] of [['#source-panel','#about'],['#layer-panel','#layers-toggle'],['#legend-panel','#legend-toggle']])if(!$(p).hidden)showPanel(p,b,false,true);$('#jp-options')?.replaceChildren();}});
document.addEventListener('pointerdown',event=>{for(const [p,b] of [['#source-panel','#about'],['#layer-panel','#layers-toggle']])if(!$(p).hidden&&!$(p).contains(event.target)&&!$(b).contains(event.target))showPanel(p,b,false);});
const staticTranslations={'日本铁路互动地图':'Japan Rail Map','轨道数据':'Track data','个站点':'stations','地图与线条':'Map & lines','深色':'Dark','简洁浅色':'Light','彩色地图':'Color','OSM 标准':'OSM standard','完整街道信息':'Street details','线条粗细 · 全局':'Line width','细':'Fine','粗':'Bold','数据来源与说明':'Sources & notes','地图图例':'Map legend','站点符号':'Station symbols','车站':'Station','共线站':'Shared stop','都市圈服务系统':'Metropolitan systems','重新加载底图':'Retry basemap'};
const staticNodes=[];const walker=document.createTreeWalker($('#app'),NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode;if(staticTranslations[n.textContent.trim()])staticNodes.push([n,n.textContent,staticTranslations[n.textContent.trim()]]);}
$('#language-toggle').onclick=()=>{language=language==='zh'?'en':'zh';document.documentElement.lang=language==='en'?'en':'zh-CN';railFilter.translate();updateZoomLevel();const option=$('#snapshot-select option[value=diagram]');if(option)option.textContent=t('线路示意图','Service diagram');$('#language-toggle').setAttribute('aria-checked',String(language==='en'));$('.language-text').textContent=language==='en'?'EN':'CN';staticNodes.forEach(([node,zh,en])=>node.textContent=language==='en'?en:zh);renderPanel();timetablePanel.refresh();updatePanelTabs();updateTimetableWidth();if(network && stationGroups.length)renderRailSource();invalidateDraw();};
map.on('moveend',drawMap);
$('#snapshot-select').onchange=async event=>{
 const select=event.target, requested=select.value;
 const revision=++sourceRevision;
 select.removeAttribute('aria-busy');
 if(requested==='osm'&&!osmDisplay || requested==='n02'&&!display){
  select.setAttribute('aria-busy','true');
  try{
   if(requested==='n02')await loadN02Display();
   else {
    osmRequest??=fetchOsmDisplay();
    osmDisplay=await osmRequest;
    osmAvailable=new Set(osmDisplay.tiles);
    stationGroups.forEach((groups,id)=>groups.forEach(group=>{
     group.osmPoint=osmStationPoint(group,osmDisplay.stations[network.stations[id].name]);
    }));
   }
  }catch(error){
   if(requested==='osm')osmRequest=null;
   if(revision===sourceRevision){
    select.value=railSource;
    toast(requested==='osm'
     ? t('OSM 轨道下载失败，可重新选择重试','OSM tracks failed to load. Select again to retry.')
     : t('N02 轨道下载失败，可重新选择重试','N02 tracks failed to load. Select again to retry.'));
   }
   return;
  }finally{if(revision===sourceRevision)select.removeAttribute('aria-busy');}
 }
 if(revision!==sourceRevision)return;
 railSource=requested;
 renderPanel();
 renderRailSource();
 invalidateDraw();
};
let initialBasemap=defaultBasemapStyle;try{initialBasemap=localStorage.getItem('japan-rail-basemap')||defaultBasemapStyle;}catch{}
setBasemap(initialBasemap);refreshIcons();
async function loadNetwork(){
 $('#panel').innerHTML='<p class="jp-empty" role="status">正在加载日本全国铁路与车站…</p>';
 try{
  const optionalData=name=>fetchRailData(name).catch(error=>{console.warn(error);return null;});
  const [networkData,payload,platformIndex,approachEdits]=await Promise.all([
   fetchRailData('network.json'),optionalData('diagram.json?v=2'),optionalData('platforms.json'),
   optionalData('batch05-approaches.json')
  ]);
  network=networkData;
  const yamanote=payload?.routes.find(route=>route[0]===595);
  if(yamanote) startSimulation(map,network,payload.routes,id=>labelPaths.get(id)?.[0],diagramColor(network.lines[595]),toast,()=>lineFilter)
   .then(draw=>{redrawTrains=draw;})
   .catch(error=>{console.error(error);toast("列车模拟加载失败");});
  network.lines[UTSUNOMIYA]={...network.lines[436],id:UTSUNOMIYA,name:'宇都宮線'};
  network.lines[TOHOKU_MAIN]={...network.lines[436],id:TOHOKU_MAIN,name:'東北本線'};
  network.lines[SOBU_MAIN]={...network.lines[SOBU_MAIN],name:'総武本線'};
  network.lines[JOBAN_LOCAL]={...network.lines[JOBAN],id:JOBAN_LOCAL,name:'常磐線各駅停車',service:true};
  if(payload?.version===2){
   const serviceRoutes=sobuServiceRoutes(eastServiceRoutes(tokyoServiceRoutes(northernRoutes(payload.routes))));
   addBatch07Round2Lines(network.lines);
   addBatch07Round4Lines(network.lines);
   addBatch08Round2Lines(network.lines);
   addBatch08FinalNetwork(network);
   const regionalRoutes=batch06RevisionRoutes(batch06ApproachRoutes(batch00Routes(batch05V02Routes(batch05ApproachRoutes(sharedCorridorRoutes(serviceRoutes),approachEdits)))));
   const batch07RoutesThroughRound3=batch07Round3Routes(batch07Round2Routes(batch07Routes(regionalRoutes)));
   const reviewedRoutes=batch08Round2Routes(batch08Routes(batch07Round4Routes(batch07RoutesThroughRound3)));
   japanDiagram=indexJapanDiagram(batch08FinalRoutes(batch08Dec11Routes(reviewedRoutes)));
  }else japanDiagram=null;
  railSource=japanDiagram?'diagram':'n02';
  let platforms;
  if(platformIndex){
   try{platforms=decodeStationPlatforms(platformIndex,network);}
   catch(error){console.warn(error);}
  }
  if(!japanDiagram||!platforms)await loadN02Display();
  if(japanDiagram){
   applyBatch05V02Network(network,platforms);
   removeDuplicateSotetsuLink(network);
   addHokurikuExtensionStation(network);
   addHirodenStation(network.stations);
  }
  railFilter.load(network.lines);
  $('#station-count').textContent=network.stations.length.toLocaleString();
  const sourceSelect=$('#snapshot-select');
  sourceSelect.innerHTML=`${japanDiagram?`<option value="diagram">${t('线路示意图','Service diagram')}</option>`:''}<option value="osm">OSM · 2026-10-24</option><option value="n02">N02 · 2022-12-31</option>`;
  sourceSelect.value=railSource;
  sourceSelect.disabled=false;
  renderRailSource();
  const markerOptions={renderer:stationRenderer,fillColor:'#fff',fillOpacity:1,bubblingMouseEvents:false};
  stationGroups=network.stations.map((station,id)=>{
   let groups=platforms?.[id]??(station.lines.length?stationPlatformGroups(display,network,id):[]);
   if(japanDiagram) groups=hokurikuExtensionPlatforms(station,groups,network.lines[588]);
   if(station.lines.includes(SOBU_MAIN)&&isWestSobuStation(station)){
    station.lines=station.lines.filter(line=>line!==SOBU_MAIN);
    for(const group of groups)group.lines.delete(SOBU_MAIN);
    groups=groups.filter(group=>group.lines.size);
   }
   if(japanDiagram){
    unifySangiPlatforms(station,groups);
    groups=batch05V02StationGroups(station,groups);
    if(station.id==='004501')groups=groups.filter(group=>!group.lines.delete(593)||group.lines.size);
   }
   if(japanDiagram&&reviewedAddedLines.has(station.id)){
    station.lines=[...new Set([...station.lines,...reviewedAddedLines.get(station.id)])];
   }
   const sharedHub=sharedPlatforms[station.id];
   if(japanDiagram&&station.id===makuhariJrId)station.lines=[...new Set([...station.lines,...sharedHub.lines])];
   if(japanDiagram&&hasJobanLocal(station)){
    if(station.id===TORIDE_ID){
     station.lines=[...station.lines,JOBAN_LOCAL];
     for(const group of groups)if(group.lines.has(JOBAN))group.lines.add(JOBAN_LOCAL);
    }else{
     station.lines=station.lines.filter(line=>line!==JOBAN).concat(JOBAN_LOCAL);
     for(const group of groups)if(group.lines.delete(JOBAN))group.lines.add(JOBAN_LOCAL);
    }
   }
   if(japanDiagram&&['003363','003260'].includes(station.id)){
    station.lines=station.lines.filter(line=>line!==410);
    for(const group of groups)group.lines.delete(410);
   }
   if(japanDiagram&&station.lines.includes(429)&&chuoRapidStation(station)){
    const atTakao=station.id==='004029';
    const addRapid=lines=>[...new Set([...lines.filter(id=>atTakao||id!==429),
     ...(station.lines.includes(598)||station.lng<=139.41377?[598]:[])])];
    station.lines=addRapid(station.lines);
    for(const group of groups)if(group.lines.has(429))group.lines=new Set(addRapid([...group.lines]));
   }
   if(japanDiagram&&hasJobanService(station)){
    station.lines=[...station.lines,JOBAN];
    for(const group of groups)if(group.lines.has(436))group.lines.add(JOBAN);
   }
   if(japanDiagram&&station.lines.includes(436)){
    const point=[station.lat,station.lng];
    const services=[
     ...(utsunomiyaTrack(point)?[UTSUNOMIYA]:[]),
     ...(tohokuMainTrack(point)?[TOHOKU_MAIN]:[]),
    ];
    if(services.length){
     station.lines=station.lines.filter(line=>line!==436).concat(services);
     for(const group of groups)if(group.lines.delete(436))for(const service of services)group.lines.add(service);
    }
   }
   if(japanDiagram){
    applyBatch06RevisionStation(station,groups);
    applyBatch07Station(station,groups);
    applyBatch07Round2Station(station,groups);
    applyBatch07Round3Station(station,groups);
    applyBatch07Round4Station(station,groups);
    groups=batch08StationGroups(station,groups);
    groups=batch08Round2StationGroups(station,groups);
    groups=batch08Dec11StationGroups(station,groups);
    groups=batch08FinalStationGroups(station,groups);
    groups=splitBatch06Platforms(station.id,groups);
   }
   const primarySharedGroup=sharedHub&&groups.find(group=>group.lines.has(sharedHub.primary));
   if(japanDiagram&&station.id==='003236')station.lines=[...new Set([...station.lines,382])];
   return groups.map((group,index)=>{
    stationNamesByPoint.set(group.point,station.name);
    stationIdsByPoint.set(group.point,id);
    if(group.diagramDock)stationDocks.set(group.point,group.diagramDock);
    const label=westernStationName(station.name,group.lines)==='新宿地下'?'新線新宿 — 京王 / 新宿 — 東京都営（新宿線）':groups.length>1&&group.operator?station.name+' · '+group.operator:station.name;
    const bind=layer=>layer.bindTooltip(escape(label),{className:'jp-station-tooltip',direction:'top',offset:[0,-4]}).on('click',()=>chooseStation(id));
    const rendered={...group,osmPoint:group.point,marker:bind(L.circleMarker(group.point,markerOptions)),bar:bind(L.polygon([],{...markerOptions,smoothFactor:0,lineJoin:'round'}))};
    if(japanDiagram)rendered.separateLabel=group.separateLabel??batch07Round2Label(station.id,group.lines);
    if(isAkihabaraTxPlatform(station.name,group))rendered.separateLabel=station.name+' (TX)';
    if(station.id===TORIDE_ID)rendered.diagramPoint=TORIDE_JR;
    if(group===primarySharedGroup){
     rendered.sharedPlatform=true;
     if(batch06RevisionLabels[station.id])rendered.separateLabel=batch06RevisionLabels[station.id];
     rendered.diagramPoint=sharedHub.point;
     sharedPlatformPoints.add(group.point);
    }
    stationGroupKeys.set(rendered,id+':'+index);
    return rendered;
   });
  });
  stationRanks=network.stations.map(station=>stationRank(station,network.lines));
  railJunctions=japanDiagram?indexRailJunctions(network,japanDiagram):new Map();
  const separateGroups=new Set(stationGroups.flatMap((groups,id)=>batch05NoTransfer.has(network.stations[id].id)?groups:[]));
  transfers=indexJapanTransfers(network,stationGroups,railJunctions)
   .filter(({from,to})=>!separateGroups.has(from)&&!separateGroups.has(to));
  if(japanDiagram){
   const kusanagi=network.stations.findIndex(station=>station.id==='006002');
   transfers=batch07Transfers(transfers,network.stations,stationGroups)
    .filter(({from,to})=>!stationGroups[kusanagi]?.includes(from)||!stationGroups[kusanagi]?.includes(to));
  }
  for(const link of transfers){
   const {from,to}=link;
   const fromId=stationIdsByPoint.get(from.point),toId=stationIdsByPoint.get(to.point);
   if(japanDiagram&&fromId===toId&&batch06SeparateTerminals(network.stations[fromId]?.id,from,to))link.outdoor=true;
  }
  for(const {from,to} of transfers){from.transfer=true;to.transfer=true;}
  renderPanel();
  const params=new URLSearchParams(location.search);
  const region=regions.find(([,name])=>name.toLowerCase()===params.get('area'));
  const station=network.stations.find(station=>station.id===params.get('station'));
  const zoom=Number(params.get('zoom'));
  const reviewZoom=Number.isFinite(zoom)&&zoom>=map.getMinZoom()&&zoom<=map.getMaxZoom();
  if(station){
   const point=sharedPlatforms[reviewedStationAliases.get(station.id)??station.id]?.point??[station.lat,station.lng];
   map.setView(point,reviewZoom?zoom:17);
  }else if(region){
   map.setView(region[2],reviewZoom?zoom:region[3]);
  }else resetView();
  invalidateDraw();
  if(!japanDiagram) toast(t('线路示意图下载失败，正在显示备用轨道','The service diagram could not load. Showing fallback tracks.'));
 }catch(error){console.error(error);$('#routing-status').textContent=t('铁路数据加载失败','Rail data failed to load');$('#panel').innerHTML=`<div class="jp-error">${t('未能加载铁路数据。请检查网络并重试。','Could not load rail data. Check your connection and retry.')}<br><button class="jp-retry" id="jp-retry">${t('重新加载','Retry')}</button></div>`;$('#jp-retry').onclick=loadNetwork;}
}
loadNetwork();
