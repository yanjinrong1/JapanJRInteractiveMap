import {routeIdentity} from './japan-route-identity.js';
import './japan-timetable.css';

const CHUO_RAPID = 598;
const chuoWestStations = new Set(['003779','003921','003947','003942','004029']);
const schedules = new Map([[CHUO_RAPID, () =>
 import('../data/gtfs/sources/jreast-chuo-rapid-2026-12.json').then(module => module.default)
]]);

export function stationLineIds(station) {
 // The timetable confirms through service west of Tachikawa, where N02 uses
 // the physical Chūō Main Line for the map geometry.
 return new Set(chuoWestStations.has(station.id) ? [...station.lines, CHUO_RAPID] : station.lines);
}

export function timetableDirectionLabels(line, translate) {
 const isLoop = (line.operator==='東日本旅客鉄道'&&line.name==='山手線') ||
  (line.operator==='西日本旅客鉄道'&&line.name==='大阪環状線') ||
  (line.operator==='名古屋市'&&routeIdentity(line).name==='名城線');
 return isLoop ? [translate('内回り','Inner loop'),translate('外回り','Outer loop')] :
  [translate('下り','Outbound'),translate('上り','Inbound')];
}

function sheetMarkup(sheet, stationName, escape, t) {
 const tracks=sheet.trains.map(([number,name,,destination,clocks])=>({number,name,clocks,
  destination:destination?destination.replace(/\s+\d{4}$/,''):sheet.stations[clocks.findLastIndex(Boolean)]}));
 const header=(name,key)=>`<tr><th scope="row" class="jp-tt-station">${name}</th><td class="jp-tt-event"></td>${tracks.map(track=>
  `<td title="${escape(track[key])}">${escape(track[key])}</td>`).join('')}</tr>`;
 const rows=sheet.stations.map((name,i)=>{
  const terminal=i===sheet.stations.length-1;
  const selected=name===stationName||name.replace('ケ','ヶ')===stationName;
  return `<tr${selected?' class="jp-tt-current"':''}><th scope="row" class="jp-tt-station">${escape(name)}</th>`+
   `<td class="jp-tt-event" aria-label="${terminal?t('到着','Arrival'):t('出発','Departure')}">${terminal?'着':'発'}</td>`+
   tracks.map(({clocks})=>`<td>${clocks[i]??''}</td>`).join('')+'</tr>';
 }).join('');
 return `<table class="jp-tt-table" lang="ja"><thead>${header('列車番号','number')}${header('列車名','name')}`+
  `${header('行先','destination')}</thead><tbody>${rows}</tbody></table>`;
}

export function createTimetablePanel(panel,{t,escape,onClose}) {
 const title=panel.querySelector('#jp-tt-title');
 const scroll=panel.querySelector('.jp-tt-scroll');
 const meta=panel.querySelector('.jp-tt-meta');
 const buttons=[...panel.querySelectorAll('[data-schedule]')];
 const closeButton=panel.querySelector('#jp-tt-close');
 const requests=new Map();
 let line, stationName, index=0, revision=0;

 function render() {
  if(!line)return;
  const requestId=++revision;
  const day=index<2?'weekday':'holiday', direction=index%2===0?'down':'up';
  const directions=timetableDirectionLabels(line,t);
  title.textContent=routeIdentity(line).name;
  closeButton.textContent=t('收起','Collapse');
  scroll.setAttribute('aria-label',t('时刻表，可横向滚动','Timetable, scroll horizontally'));
  for(const [i,button] of buttons.entries()){
   const dayLabel=i<2?t('平日','Weekday'):t('土休日','Sat./holiday');
   button.textContent=`${dayLabel} · ${directions[i%2]}`;
   button.setAttribute('aria-pressed',String(i===index));
  }
  meta.replaceChildren();
  scroll.scrollLeft=0;
  scroll.scrollTop=0;
  const message=value=>{scroll.innerHTML=`<p class="jp-tt-message" role="status">${value}</p>`;};
  const load=schedules.get(line.id);
  if(!load){message(t('这条线路尚未导入时刻表。','No timetable has been imported for this line.'));return;}
  message(t('正在载入时刻表…','Loading timetable…'));
  const id=line.id;
  if(!requests.has(id))requests.set(id,load().catch(error=>{requests.delete(id);throw error;}));
  requests.get(id).then(sheets=>{
   if(requestId!==revision||panel.hidden)return;
   const sheet=sheets.find(item=>item.day===day&&item.direction===direction);
   if(!sheet){message(t('该班表暂无数据。','This schedule is unavailable.'));return;}
   scroll.innerHTML=sheetMarkup(sheet,stationName,escape,t);
   meta.innerHTML=`<time datetime="2026-12">${t('2026 年 12 月','December 2026')}</time><a href="${escape(sheet.url)}" target="_blank" rel="noreferrer">${t('JR 东日本原表','JR East source')}</a>`;
  }).catch(()=>{if(requestId===revision&&!panel.hidden)message(t('时刻表加载失败，请重新选择班表重试。','Could not load the timetable. Select a schedule to retry.'));});
 }

 for(const [i,button] of buttons.entries())button.addEventListener('click',()=>{index=i;render();});
 closeButton.addEventListener('click',onClose);
 return {
  open(route,station){if(route!==line)index=0;line=route;stationName=station;panel.hidden=false;render();},
  hide(){revision++;panel.hidden=true;},
  refresh(){if(!panel.hidden)render();},
  focus(){closeButton.focus();}
 };
}
