import {JOBAN,JOBAN_LOCAL,JOBAN_RAPID} from './japan-east-corridor.js';
import {SOBU_MAIN} from './japan-sobu-corridor.js';
import {TOHOKU_MAIN} from './japan-northern.js';

// Map line IDs to the JR East sheets that serve them. Combined sheets can
// appear on multiple map lines, and a line can have several regional sheets.
const groups = {
 '003':[435], '004':[408,449], '101':[385,433,597], '103':[422],
 '116':[406,429], '213':[415,SOBU_MAIN], '214':[405], '215':[415], '216':[434],
 '217':[395], '220':[393], '221':[437], '222':[390,601,602],
 '228':[407], '229':[443], '230':[424], '232':[388], '233':[450],
 '236':[399], '237':[453], '238':[400,409], '240':[JOBAN,JOBAN_RAPID],
 '241':[439], '242':[386], '243':[413], '246':[414], '247':[TOHOKU_MAIN], '248':[TOHOKU_MAIN], '250':[445],
 '251':[448], '252':[447], '254':[402], '255':[387,440], '256':[451],
 '258':[389,432], '259':[428], '261':[444], '262':[427], '264':[420],
 '265':[419], '266':[417], '267':[394], '268':[452], '269':[425],
 '274':[392], '275':[398], '277':[441], '278':[426], '280':[430],
 '295':[597], '296':[409], '608':[391], '623':[401,596], '624':[396],
 '628':[418,600,609], '630':[403,595], '641':[JOBAN_LOCAL], '642':[JOBAN_RAPID],
 '652':[397,416], '659':[599], '661':[431], '703':[438],
 '705':[442], '706':[421,442], '708':[446], '979':[179], '980':[404],
 '023':[415,423,602,601,607,641], '223':[429,598,406,599,602],
 '102':[607,464,457,611,433], 'chuo-rapid':[598], 'shonan-shinjuku':[607],
};

export const shintetsuGroups=['shintetsu-ari','shintetsu-ao','shintetsu-kou'];
export const groupTitles = {
 'keikyu-main':'京急本線・空港線・逗子線・久里浜線',
 'keikyu-daishi':'京急大師線',
 'keikyu-link':'浅草線・京成線・北総線ほか（京急連絡分）',
 'shintetsu-ari':'有馬・三田線（新開地発着含む）',
 'shintetsu-ao':'粟生線',
 'shintetsu-kou':'公園都市線',
 '023':'成田エクスプレス（N’EX）',
 '223':'中央本線（東京・新宿―松本）',
 '102':'湘南新宿ライン・東武直通特急',
 'chuo-rapid':'中央線快速','shonan-shinjuku':'湘南新宿ライン',
 '003':"東北・山形・秋田・北海道新幹線",
 '004':"上越・北陸新幹線",
 '101':"東海道線・伊東線・伊豆急行",
 '103':"相模線",
 '116':"中央本線・篠ノ井線",
 '213':"総武本線・成田線",
 '214':"鹿島線",
 '215':"成田線",
 '216':"東金線",
 '217':"久留里線",
 '220':"外房線",
 '221':"内房線",
 '222':"総武線快速・横須賀線",
 '228':"小海線",
 '229':"飯山線・しなの鉄道",
 '230':"大糸線",
 '232':"越後線",
 '233':"弥彦線",
 '236':"吾妻線",
 '237':"両毛線",
 '238':"高崎線・上越線",
 '240':"常磐線",
 '241':"日光線",
 '242':"烏山線",
 '243':"水郡線",
 '246':"水戸線",
 '247':"黒磯―仙台（仙台空港方面を含む）",
 '248':"仙台―盛岡（利府方面を含む）",
 '250':"磐越東線",
 '251':"北上線",
 '252':"米坂線",
 '254':"左沢線",
 '255':"白新線・羽越本線",
 '256':"陸羽西線",
 '258':"田沢湖線・奥羽本線",
 '259':"男鹿線",
 '261':"磐越西線",
 '262':"只見線",
 '264':"仙石線",
 '265':"仙山線",
 '266':"石巻線",
 '267':"気仙沼線",
 '268':"陸羽東線",
 '269':"大船渡線",
 '274':"花輪線",
 '275':"五能線",
 '277':"八戸線",
 '278':"大湊線",
 '280':"津軽線",
 '295':"上野東京ライン",
 '296':"上越線・北越急行",
 '608':"横浜線",
 '623':"京浜東北線・根岸線",
 '624':"京葉線",
 '628':"埼京線・川越線・東京臨海高速鉄道（りんかい線）・相鉄線",
 '630':"山手線",
 '641':"千代田線・常磐線（各駅停車）",
 '642':"常磐線・常磐線（快速）",
 '652':"青梅線・五日市線",
 '659':"中央線・総武線（各駅停車）",
 '661':"鶴見線",
 '703':"南武線",
 '705':"八高線",
 '706':"八高線・川越線",
 '708':"武蔵野線",
 '979':"釜石線",
 '980':"山田線",
};

const loaders = import.meta.glob('../data/gtfs/sources/jreast-*-2026-12.json', {import:'default'});
const brtStops = new Set([
 "不動の沢","南三陸町役場・病院前","南気仙沼","大谷まち","大谷海岸","小金沢","岩月","志津川","志津川中央団地","最知","本吉","東新城","松岩","歌津","気仙沼市立病院","清水浜","蔵内","赤岩港","陸前小泉","陸前戸倉","陸前横山","陸前港","陸前階上",
 "上鹿折","下船渡","八幡大橋（東陵高校）","内湾入口（八日町）","唐桑大沢","地ノ森","大船渡","大船渡丸森","大船渡魚市場前","奇跡の一本松","小友","栃ヶ沢公園","田茂山","碁石海岸口","竹駒","細浦","脇ノ沢","西下","長部","陸前今泉","陸前矢作","陸前高田","高田病院","高田高校前","鹿折唐桑",
]);

export function timetableGroups(line) {
 if([68,69,70,72].includes(line.id))return ['keikyu-main','keikyu-link'];
 if(line.id===71)return ['keikyu-daishi'];
 if([378,60,65,528,583,64,199].includes(line.id))return ['keikyu-link','keikyu-main'];
 if(line.operator==='神戸電鉄'){
  const [ari,ao,kou]=shintetsuGroups;
  return ({222:[ao],223:[kou],224:[ari,kou],225:[ari,ao],226:[ari,ao]})[line.id]??[];
 }
 if([495,496].includes(line.id))return ['223'];
 if([16,18].includes(line.id))return ['101'];
 if([464,457].includes(line.id))return ['102'];
 if(line.operator!=='東日本旅客鉄道')return [];
 const available=Object.entries(groups).filter(([, ids])=>ids.includes(line.id)).map(([group])=>group);
 // Keep the original corridor timetable as the first choice at interchange stations.
 const primary={415:'213',423:'213',601:'222',602:'222',598:'chuo-rapid',599:'659',
  607:'shonan-shinjuku',597:'295',606:'642',429:'223',406:'116'}[line.id];
 return primary?[primary,...available.filter(group=>group!==primary)]:available;
}

const keikyuLoaders=import.meta.glob('../data/gtfs/sources/keikyu-*.json',{import:'default'});
const kobeLoaders=import.meta.glob('../data/gtfs/sources/shintetsu-*.json',{import:'default'});

export async function loadTimetableGroup(group) {
 if(group.startsWith('keikyu-'))return keikyuLoaders[`../data/gtfs/sources/${group}.json`]();
 if(shintetsuGroups.includes(group))return kobeLoaders[`../data/gtfs/sources/${group}.json`]();
 const sheets=await loaders[`../data/gtfs/sources/jreast-${group}-2026-12.json`]();
 return sheets.map(sheet=>{
  if(!sheet.page_id)return sheet;
  const railRows=sheet.stations.map((name,i)=>brtStops.has(name)?-1:i).filter(i=>i>=0);
  const railOnly=group==='267'||group==='269';
  const trains=sheet.trains
   .filter(train=>!railOnly||!train[4].some((clock,i)=>/^\d{4}$/.test(clock)&&brtStops.has(sheet.stations[i])))
   .map(([number,name,days,destination,clocks,,origin])=>[
    number,name,days,destination,railOnly?railRows.map(i=>clocks[i]):clocks,origin,
   ]);
  return {...sheet,trains,
   stations:railOnly?railRows.map(i=>sheet.stations[i]):sheet.stations,
   events:railOnly?railRows.map(i=>sheet.events[i]):sheet.events,
  };
 });
}
