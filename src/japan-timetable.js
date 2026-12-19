import {keikyuColors} from './keikyu.js';
import shintetsuColors from './shintetsu-colors.json' with {type:'json'};
import {TOHOKU_MAIN} from './japan-northern.js';
import {routeIdentity} from './japan-route-identity.js';
import './japan-timetable.css';
import {groupTitles,loadTimetableGroup,timetableGroups} from './japan-timetable-groups.js';

const CHUO_RAPID = 598;
const SHONAN_SHINJUKU = 607;
const chuoWestStations = new Set(['003779','003921','003947','003942','004029']);
export function stationLineIds(station) {
 // The timetable confirms through service west of Tachikawa, where N02 uses
 // the physical Chūō Main Line for the map geometry.
 return new Set(chuoWestStations.has(station.id) ? [...station.lines, CHUO_RAPID] : station.lines);
}

export function timetableDirectionLabels(line, translate) {
 if([SHONAN_SHINJUKU,596,597,401].includes(line.id))return [translate('南行','Southbound'),translate('北行','Northbound')];
 const isLoop = (line.operator==='東日本旅客鉄道'&&line.name==='山手線') ||
  (line.operator==='西日本旅客鉄道'&&line.name==='大阪環状線') ||
  (line.operator==='名古屋市'&&routeIdentity(line).name==='名城線');
 return isLoop ? [translate('外回り','Outer loop'),translate('内回り','Inner loop')] :
  [translate('下り','Outbound'),translate('上り','Inbound')];
}

function sheetMarkup(sheet, stationName, escape, t) {
 const changed=new Set(sheet.trains.filter(train=>train[6]).map(train=>train[0]));
 const nex=sheet.page_id?.startsWith('023');
 const tracks=sheet.trains.map(([number,name,days,destination,clocks,origin,changeDates])=>({number,name,clocks,
  origin:origin?.replace(/\s+\d{4}$/,'')??'',
  operatingDays:changeDates?changeDates.map(date=>`12/${Number(date.slice(-2))}`).join('・'):
   changed.has(number)?t('変更日を除く','Except on changed dates'):days,
  destination:destination?destination.replace(/\s+\d{4}$/,''):sheet.stations[clocks.findLastIndex(clock=>/^\d{4}$/.test(clock))]}));
 if(nex){
  for(const track of tracks){
   const pair=tracks.find(x=>x!==track&&x.name===track.name&&x.number!==track.number);
   if(!pair)continue;
   if(track.destination==='東京')track.destination='東京 → '+pair.destination;
   else if(track.origin==='東京')track.origin=pair.origin+' → 東京';
   track.coupling=pair.number;
  }
 }
 const arrow='<td class="jp-tt-direction" aria-hidden="true"></td>';
 const header=(name,key)=>`<tr><th scope="row" class="jp-tt-station">${name}</th><td class="jp-tt-event"></td>${arrow}${tracks.map(track=>{
   const value=track[key]??'';
   const color=key==='name' && sheet.line && track.name!=='普通' && (sheet.line==='keikyu'?keikyuColors:shintetsuColors)[track.name];
   const style=color?` style="background:${color};color:${sheet.line==='keikyu'?'white':'black'}"`:'';
   return `<td${style} title="${escape(value)}">${escape(value)}</td>`;
  }).join('')}</tr>`;
 const pass=t('通过不停','Passes without stopping');
 const bypass=t('不经由本站','Runs via another route');
 const outside=t('不在车次区间','Outside the trip');
 const cell=value=>{
  if(value==='レ')return `<td class="jp-tt-symbol" aria-label="${pass}" title="${pass}">レ</td>`;
  if(value==='bypass')return `<td class="jp-tt-symbol" aria-label="${bypass}" title="${bypass}"><span class="jp-tt-bypass" aria-hidden="true"></span></td>`;
  if(!value||value==='・'||value==='＝')return `<td class="jp-tt-symbol" aria-label="${outside}" title="${outside}">・・</td>`;
  return `<td>${escape(value)}</td>`;
 };
 const rows=sheet.stations.map((name,i)=>{
  const terminal=sheet.events?sheet.events[i]==='着':i===sheet.stations.length-1;
  const selected=name===stationName||name.replace('ケ','ヶ')===stationName;
  return `<tr${selected?' class="jp-tt-current"':''}><th scope="row" class="jp-tt-station">${escape(name)}</th>`+
   `<td class="jp-tt-event" aria-label="${terminal?t('到着','Arrival'):t('出発','Departure')}">${terminal?'着':'発'}</td>`+
   arrow+tracks.map(({clocks})=>cell(clocks[i])).join('')+'</tr>';
 }).join('');
 return `<table class="jp-tt-table" lang="ja"><thead>${tracks.some(t=>t.number)?header('列車番号','number'):''}${header(sheet.line?'種別':'列車名','name')}${sheet.events?header('始発','origin'):''}`+
  `${nex?header('東京接続','coupling'):''}${changed.size||nex?header('運転日','operatingDays'):''}`+
  `${header('行先','destination')}</thead><tbody>${rows}</tbody></table>`;
}

export function createTimetablePanel(panel,{t,escape,onClose}) {
 const title=panel.querySelector('#jp-tt-title');
 const scroll=panel.querySelector('.jp-tt-scroll');
 const meta=panel.querySelector('.jp-tt-meta');
 const controls=panel.querySelector('.jp-tt-controls');
 const buttons=[...panel.querySelectorAll('[data-schedule]')];
 const closeButton=panel.querySelector('#jp-tt-close');
 const requests=new Map();
 const groupSelect=document.createElement('select');
 controls.before(groupSelect);
 groupSelect.hidden=true;
 let groupIndex=0, stationLocation;
 groupSelect.addEventListener('change',()=>{groupIndex=groupSelect.selectedIndex;render();});
 let line, stationName, index=0, revision=0, rendered=false;

 function render() {
  const requestId=++revision;
  rendered=false;
  controls.hidden=!line;
  closeButton.textContent=t('收起','Collapse');
  scroll.setAttribute('aria-label',t('时刻表，可横向滚动','Timetable, scroll horizontally'));
  meta.replaceChildren();
  groupSelect.hidden=true;
  scroll.scrollLeft=0;
  scroll.scrollTop=0;
  const message=value=>{scroll.innerHTML=`<p class="jp-tt-message" role="status">${value}</p>`;};
  if(!line){
   title.textContent=t('时刻表','Timetable');
   message(t('选择车站，再从左栏选择线路。','Select a station, then choose a line from the left panel.'));
   rendered=true;
   return;
  }
  const day=index<2?'weekday':'holiday', direction=index%2===0?'down':'up';
  const directions=timetableDirectionLabels(line,t);
  title.textContent=routeIdentity(line).name;
  for(const [i,button] of buttons.entries()){
   const dayLabel=i<2?t('平日','Weekday'):t('土休日','Sat./holiday');
   button.textContent=`${dayLabel} · ${directions[i%2]}`;
   button.setAttribute('aria-pressed',String(i===index));
  }
  const groups=line.id===TOHOKU_MAIN&&stationLocation&&stationLocation.name!=='仙台'
   ? [stationLocation.lat>38.2601?'248':'247'] : timetableGroups(line);
  if(!groups.length){message(t('这条线路尚未导入时刻表。','No timetable has been imported for this line.'));rendered=true;return;}
  message(t('正在载入时刻表…','Loading timetable…'));
  const load=group=>{
   if(!requests.has(group))requests.set(group,loadTimetableGroup(group).catch(error=>{requests.delete(group);throw error;}));
   return requests.get(group);
  };
  load(groups[groupIndex]).then(sheets=>{
   if(requestId!==revision||panel.hidden)return;
   if(groups.length>1){
    groupSelect.replaceChildren(...groups.map(group=>new Option(groupTitles[group],group)));
    groupSelect.selectedIndex=groupIndex;
    groupSelect.setAttribute('aria-label',t('班表区段','Timetable section'));
    groupSelect.hidden=false;

   }
   // The N’EX and Chuo tables use JR's own up/down directions even on a north/south line.
   const group=groups[groupIndex];
   const labels=group==='keikyu-link'?[t('泉岳寺方向','To Sengakuji'),t('押上方向','To Oshiage')]:['023','223','101','240'].includes(group)?[t('下り','Outbound'),t('上り','Inbound')]:
    group==='102'?[t('南行','Southbound'),t('北行','Northbound')]:directions;
   buttons.forEach((button,i)=>{
    button.textContent=(i<2?t('平日','Weekday'):t('土休日','Sat./holiday'))+' · '+labels[i%2];
   });
   const sheet=sheets.find(item=>item.day===day&&item.direction===direction);
   if(!sheet){message(t('该班表暂无数据。','This schedule is unavailable.'));return;}
   scroll.innerHTML=sheetMarkup(sheet,stationName,escape,t);
   meta.innerHTML=group.startsWith('keikyu-')
    ? `<time datetime="2026-11-21">2026-11-21</time><a href="${escape(sheet.url)}" target="_blank" rel="noreferrer">${t('京急原表','Keikyu source')}</a>${group==='keikyu-link'?t('仅联络表所列时刻','Selected connecting services only'):''}`
    : line.operator==='神戸電鉄'
    ? `<time datetime="2025-03-15">2025-03-15</time><a href="${escape(sheet.url)}" target="_blank" rel="noreferrer">${t('神户电铁原表','Shintetsu source')}</a>`
    : `<time datetime="2026-12">${t('2026 年 12 月','December 2026')}</time><a href="${escape(sheet.url)}" target="_blank" rel="noreferrer">${t('JR 东日本原表','JR East source')}</a>`;
   rendered=true;
  }).catch(()=>{if(requestId===revision&&!panel.hidden)message(t('时刻表加载失败，请重新选择班表重试。','Could not load the timetable. Select a schedule to retry.'));});
 }

 for(const [i,button] of buttons.entries())button.addEventListener('click',()=>{index=i;render();});
 closeButton.addEventListener('click',onClose);
 return {
  open(route,station,location){
   const reuse=route===line&&station===stationName&&rendered;
   if(route!==line)index=0;
   if(route!==line||station!==stationName)groupIndex=0;
   stationLocation=location;
   line=route;stationName=station;panel.hidden=false;
   if(!reuse)render();
  },
  hide(){revision++;panel.hidden=true;},
  refresh(){if(panel.hidden)rendered=false;else render();},
  focus(){closeButton.focus();}
 };
}
