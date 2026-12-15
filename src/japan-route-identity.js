import shintetsuColors from './shintetsu-colors.json' with {type:'json'};
import {routeIcon} from './japan-route-icons.js';

// Operator and line together identify a service: several cities operate a 南北線.
// RGB values and route symbols follow the operators' Adjacent stations modules.
// https://en.wikipedia.org/wiki/Category:Japan_rail_succession_modules
// JR East: https://zh.wikipedia.org/wiki/Module:Adjacent_stations/東日本旅客鐵道
// Tokyo Metro: https://en.wikipedia.org/wiki/Module:Adjacent_stations/Tokyo_Metro
const catalog = new Map();

function register(operator, moduleName, symbol, rows) {
  const source = operator === '東日本旅客鉄道'
    ? 'https://zh.wikipedia.org/wiki/Module:Adjacent_stations/東日本旅客鐵道'
    : 'https://en.wikipedia.org/wiki/Module:Adjacent_stations/' + moduleName.replaceAll(' ', '_');
  const routes = catalog.get(operator) || new Map();
  for (const [color, code, ...names] of rows) {
    for (const name of names) {
      routes.set(name, { name, color, code, source, symbol: code ? symbol : 'rail' });
    }
  }
  catalog.set(operator, routes);
}

register('東日本旅客鉄道', 'JR East', 'square', [
  ['#b1cb39', 'JY', '山手線'],
  ['#1daed1', 'JK', '京浜東北線・根岸線', '根岸線'],
  ['#ffa500', 'JU/JT', '上野東京ライン'],
  ['#e21f26', 'JS', '湘南新宿ライン'],
  ['#dd6935', 'JC', '中央線快速', '青梅線', '五日市線'],
  ['#f2d01f', 'JB', '中央・総武線各駅停車'],
  ['#14a676', 'JA', 'JR相鉄線直通', '埼京線', '赤羽線'],
  ['#1069b4', 'JO', '横須賀線', '総武線快速'],
  ['#d01827', 'JE', '京葉線'],
  ['#b1cb39', 'JH', '横浜線'],
  ['#f2d01f', 'JI', '鶴見線'],
  ['#eb5a28', 'JM', '武蔵野線'],
  ['#f2d01f', 'JN', '南武線'],
  ['#ffa500', 'JU', '高崎線', '宇都宮線'],
  ['#22aa33', 'JT', '伊東線'],
  ['#ffa500', 'JT', '東海道線'],
  ['#00b261', '', '成田線'],
  ['#3cb371', '', '東北線', '東北本線'],
  ['#f2d01f', '', '総武本線', '総武線'],
  ['#41934c', '', '東北新幹線', '小海線'],
  ['#f58d79', '', '上越新幹線'],
  ['#800080', '', '北陸新幹線'],
  ['#0069cc', '', '釜石線'],
  ['#ff8200', '', '烏山線'],
  ['#00bbe0', '', '羽越線'],
  ['#008c38', '', '越後線', '水郡線'],
  ['#fd7900', '', '奥羽線'],
  ['#aa1e30', '', '花輪線'],
  ['#ff4500', '', '外房線'],
  ['#4d30aa', '', '気仙沼線'],
  ['#00b5ad', '', '久留里線'],
  ['#003399', '', '五能線'],
  ['#0f5474', '', '吾妻線'],
  ['#0073bf', '', '左沢線'],
  ['#c66d00', '', '山田線'],
  ['#b15d00', '', '鹿島線'],
  ['#d56a29', '', '篠ノ井線'],
  ['#00add9', '', '上越線', '津軽線', '仙石線'],
  ['#00b261', '', '常磐線'],
  ['#00b261', 'JJ', '常磐線快速'],
  ['#868587', 'JL', '常磐線各駅停車'],
  ['#3333ff', '', '水戸線'],
  ['#ff648d', '', '石巻線'],
  ['#00d238', '', '仙山線'],
  ['#00898b', '', '相模線'],
  ['#997191', '', '大糸線'],
  ['#ff8524', '', '大船渡線'],
  ['#c99700', '', '大湊線'],
  ['#007fbe', '', '只見線'],
  ['#009e60', '', '男鹿線'],
  ['#bc63db', '', '田沢湖線'],
  ['#f15a22', '', '東金線'],
  ['#00bfff', '', '内房線'],
  ['#880022', '', '日光線'],
  ['#ff68a7', '', '白新線'],
  ['#ff221a', '', '八戸線'],
  ['#7bc24b', '', '飯山線'],
  ['#c66c00', '', '磐越西線'],
  ['#c71585', '', '磐越東線'],
  ['#ba63dc', '', '米坂線'],
  ['#9b007b', '', '北上線', '弥彦線'],
  ['#2adc81', '', '陸羽西線'],
  ['#75787a', '', '陸羽東線'],
  ['#ffd400', '', '両毛線'],
]);

register('東京地下鉄', 'Tokyo Metro', 'ring', [
  ['#ff9500', 'G', '銀座線'],
  ['#f62e36', 'M', '丸ノ内線'],
  ['#f62e36', 'Mb', '丸ノ内線分岐線'],
  ['#b5b5ac', 'H', '日比谷線'],
  ['#009bbf', 'T', '東西線'],
  ['#00bb85', 'C', '千代田線'],
  ['#c1a470', 'Y', '有楽町線'],
  ['#8f76d6', 'Z', '半蔵門線'],
  ['#00ac9b', 'N', '南北線'],
  ['#9c5e31', 'F', '副都心線'],
]);

register('東京都', 'Toei Subway', 'ring', [
  ['#ec6e65', 'A', '浅草線'],
  ['#006cb6', 'I', '三田線'],
  ['#b0c124', 'S', '新宿線'],
  ['#ce045b', 'E', '大江戸線'],
]);

register('東京都', 'Toei', 'ring', [
  ['#e43081', 'SA', '荒川線'],
  ['#e43081', 'NT', '日暮里・舎人ライナー'],
]);

register('大阪市高速電気軌道', 'Osaka Metro', 'ring', [
  ['#e5171f', 'M', '御堂筋線'],
  ['#522886', 'T', '谷町線'],
  ['#0078be', 'Y', '四つ橋線'],
  ['#019a66', 'C', '中央線'],
  ['#e44d93', 'S', '千日前線'],
  ['#814721', 'K', '堺筋線'],
  ['#a9cc51', 'N', '長堀鶴見緑地線'],
  ['#ee7b1a', 'I', '今里筋線'],
  ['#00a0de', 'P', '南港ポートタウン線'],
]);

register('名古屋市', 'Nagoya Municipal Subway', 'ring', [
  ['#fab123', 'H', '東山線'],
  ['#b074d6', 'M', '名城線'],
  ['#b074d6', 'E', '名港線'],
  ['#009bbf', 'T', '鶴舞線'],
  ['#c92f44', 'S', '桜通線'],
  ['#fc78b4', 'K', '上飯田線'],
]);

register('仙台市', 'Sendai Subway', 'ring', [
  ['#009678', 'N', '南北線'],
  ['#00b7e5', 'T', '東西線'],
]);

register('札幌市', 'Sapporo Municipal Subway', 'ring', [
  ['#00947f', 'N', '南北線'],
  ['#ff9100', 'T', '東西線'],
  ['#0077dd', 'H', '東豊線'],
]);

register('京都市', 'Kyoto Municipal Subway', 'ring', [
  ['#3cb371', 'K', '烏丸線'],
  ['#ff4500', 'T', '東西線'],
]);

register('福岡市', 'Fukuoka City Subway', 'ring', [
  ['#ee5511', 'K', '空港線'],
  ['#0077cc', 'H', '箱崎線'],
  ['#00936b', 'N', '七隈線'],
]);

register('横浜市', 'Yokohama Municipal Subway', 'ring', [
  ['#2f56a5', 'B', 'ブルーライン'],
  ['#28846e', 'G', 'グリーンライン'],
]);

register('神戸市', 'Kobe Municipal Subway', 'ring', [
  ['#00ae8e', 'S', '山手線', '西神線', '西神延伸線'],
  ['#9a6e5f', 'S', '北神線'],
  ['#267dce', 'K', '海岸線'],
]);

register('東急電鉄', 'Tokyu', 'square', [
  ['#890c85', 'SH', '東急新横浜線'],
  ['#20a288', 'DT', '田園都市線'],
  ['#ee86a7', 'IK', '池上線'],
  ['#009bd8', 'MG', '目黒線'],
  ['#f18c43', 'OM', '大井町線'],
  ['#fcc70d', 'SG', '世田谷線'],
  ['#ae0378', 'TM', '東急多摩川線'],
  ['#da0442', 'TY', '東横線'],
]);

register('西武鉄道', 'Seibu', 'square', [
  ['#00a6bf', 'SS', '新宿線', '拝島線'],
  ['#ed772d', 'SI', '池袋線', '豊島線', '西武有楽町線', '西武秩父線', '狭山線'],
  ['#34b559', 'SK', '国分寺線', '西武園線'],
  ['#ffb000', 'ST', '多摩湖線'],
  ['#fd7400', 'SW', '多摩川線'],
  ['#ef473d', 'SY', '山口線'],
]);

register('京王電鉄', 'Keio', 'square', [
  ['#e7007e', 'KO', '京王線', '京王新線', '競馬場線', '高尾線', '相模原線', '動物園線'],
  ['#1a417b', 'IN', '井の頭線'],
]);

register('小田急電鉄', 'Odakyu', 'square', [
  ['#007ed5', 'OH', '小田原線'],
  ['#007ed5', 'OE', '江ノ島線'],
  ['#007ed5', 'OT', '多摩線'],
]);

register('相模鉄道', 'Sotetsu', 'square', [
  ['#0f0536', 'SO', '本線', 'いずみ野線', '相鉄新横浜線'],
]);

register('京浜急行電鉄', 'Keikyu', 'square', [
  ['#00bfff', 'KK', '本線', '久里浜線', '空港線', '逗子線', '大師線'],
]);

register('京成電鉄', 'Keisei Electric Railway', 'square', [
  ['#011a68', 'KS', '押上線', '金町線', '千原線', '千葉線', '東成田線', '本線'],
  ['#ee7a00', 'KS', '成田空港線'],
]);

register('東武鉄道', 'Tobu', 'square', [
  ['#00428e', 'TJ', '東上本線', '越生線'],
  ['#006cba', 'TS', '大師線', '亀戸線'],
  ['#40b4e5', 'TD', '野田線'],
  ['#f5a200', 'TN', '日光線', '鬼怒川線', '宇都宮線'],
  ['#e61919', 'TI', '桐生線', '小泉線', '佐野線'],
  ['#e61919', '', '伊勢崎線'],
]);

register('阪急電鉄', 'Hankyu', 'square', [
  ['#007ac2', 'HK', '神戸線', '今津線', '甲陽線', '伊丹線'],
  ['#f1662b', 'HK', '宝塚線', '箕面線'],
  ['#34b580', 'HK', '京都線', '千里線', '嵐山線'],
  ['#1f64b1', 'HK', '神戸高速線'],
]);

register('阪神電気鉄道', 'Hanshin', 'square', [
  ['#1f64b1', 'HS', '本線', '武庫川線', '阪神なんば線', '神戸高速線'],
]);

register('京阪電気鉄道', 'Keihan', 'square', [
  ['#1d2088', 'KH', '京阪本線', '交野線', '中之島線', '鴨東線', '宇治線'],
  ['#1d2088', '', '鋼索線'],
  ['#aace24', 'OT', '京津線'],
  ['#70c8e0', 'OT', '石山坂本線'],
]);

register('首都圏新都市鉄道', 'Tsukuba Express', 'square', [
  ['#17008a', 'TX', 'つくばエクスプレス'],
]);

register('東京モノレール', 'Tokyo Monorail', 'square', [
  ['#022b8b', 'MO', '東京モノレール羽田線'],
]);

register('東京臨海高速鉄道', 'Rinkai', 'square', [
  ['#34208c', 'R', 'りんかい線'],
]);

register('東海旅客鉄道', 'JR Central', 'square', [
  ['#1153af', '', '東海道新幹線'],
  ['#327198', 'CF', '中央線'],
  ['#477543', 'CB', '御殿場線'],
  ['#6fa3d7', 'CD', '飯田線'],
  ['#16b68f', 'CJ', '関西線'],
  ['#ff7f00', '', '名松線'],
  ['#773c97', 'CC', '身延線'],
  ['#f77321', '', '参宮線'],
  ['#c8ba45', 'CI', '太多線'],
  ['#9e1813', 'CG', '高山線'],
  ['#8c5a38', 'CE', '武豊線'],
  ['#f6861f', '', '東海道線'],
]);

register('北海道旅客鉄道', 'JR Hokkaido', 'square', [
  ['#9acd32', '', '北海道新幹線'],
]);

register('九州旅客鉄道', 'JR Kyushu', 'square', [
  ['#e50012', '', '九州新幹線', '西九州新幹線'],
]);

register('西日本旅客鉄道', 'JR West', 'square', [
  ['#24197c', '', '山陽新幹線', '北陸新幹線'],
  ['#0072bc', 'A', 'JR京都線・琵琶湖線', 'JR神戸線'],
  ['#ffba00', 'G', 'JR宝塚線'],
  ['#b11e52', 'J', '播但線'],
  ['#49479e', '', '福塩線'],
  ['#ff1493', 'H', '片町線'],
  ['#00a663', '', '岩徳線'],
  ['#8f76d6', '', '芸備線'],
  ['#0073bc', '', '博多南線'],
  ['#378640', '', '伯備線'],
]);

const yokohamaNames = { '1号線': 'ブルーライン', '3号線': 'ブルーライン', '4号線': 'グリーンライン' };

export function routeIdentity(line) {
  let name = line.name.replace(/^\d+号線[（(]?(.+?)[）)]?$/, '$1');
  if (line.operator === '横浜市') name = yokohamaNames[line.name] || name;
  if (line.operator === '首都圏新都市鉄道' && name === '常磐新線') name = 'つくばエクスプレス';
  if (line.operator === '神戸電鉄') {
    return {name, code:'KB', symbol:'circle', color:shintetsuColors.普通,
      source:'https://ja.wikipedia.org/wiki/日本の鉄道ラインカラー一覧#神戸電鉄',
      iconUrl:'/japan/icons/shintetsu-kb.svg', iconSource:'https://www.shintetsu.co.jp/railway/station/'};
  }
  const known = catalog.get(line.operator)?.get(name);
  const code = line.code || '';
  if(line.badge){
    const {color,ink='#fff'}=line.badge;
    const size=code.length>1?13:17;
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="1" fill="${color}"/><text x="12" y="18" text-anchor="middle" font-family="sans-serif" font-size="${size}" font-weight="700" fill="${ink}">${code}</text></svg>`;
    return {name,code,color,symbol:'square',iconUrl:'data:image/svg+xml,'+encodeURIComponent(svg)};
  }
  const base=known??{name,code,color:line.color||null,symbol:code?'square':'rail'};
  return {...base,...routeIcon(line.operator,name)};
}
