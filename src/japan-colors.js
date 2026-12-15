import {routeIdentity} from './japan-route-identity.js';
// Display RGB values referenced to official passenger maps, not a claimed JR RGB standard.
export const officialSources={
 east:'https://www.jreast.co.jp/map/',
 west:'https://www.jr-odekake.net/route/',
 westAnnouncement:'https://www.westjr.co.jp/press/article/2014/08/page_5993.html'
};
export const colors={
 '山手線':'#80c241','京浜東北線・根岸線':'#00b2e5','上野東京ライン':'#f68b1e',
 '中央線快速':'#f15a22','中央・総武線各駅停車':'#ffd400','根岸線':'#00b2e5',
 '横浜線':'#80c241','南武線':'#ffd400','鶴見線':'#ffd400','武蔵野線':'#f15a22',
 '京葉線':'#c9252f','横須賀線':'#007ac0','埼京線':'#00ac9a','川越線':'#00ac9a',
 '大阪環状線':'#e80000','桜島線':'#173b8f','阪和線':'#f7931d','関西空港線':'#0072bc',
 '片町線':'#f06292','JR東西線':'#f06292','おおさか東線':'#4066b0','奈良線':'#b67c2b',
 '湖西線':'#00a8e3','草津線':'#72bc4a','桜井線':'#a30b6b','和歌山線':'#ed6d46'
};
export function lineColor(line){
 const identity=routeIdentity(line);
 if(identity.color)return identity.color;
 if(line.color)return line.color;
 if(line.operator==='神戸電鉄'&&line.name==='公園都市線')return '#26a597';
 if(colors[line.name]&&/旅客鉄道/.test(line.operator))return colors[line.name];
 // N02 legal line names can span several passenger systems. Do not assign one official color.
 if(line.category==='1')return '#306cb2';
 return '#7e8994';
}
