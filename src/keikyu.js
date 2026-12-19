// Keikyu and its connecting timetable change numbers at Kamata and
// change service grades at Sengakuji/Oshiage without spawning a new train.
export const keikyuColors={
  '快特':'#008247','エアポート快特':'#e36b00','特急':'#ce1739','急行':'#1266b0',
  '快速':'#d33788','通勤特急':'#00818b','アクセス特急':'#dc6511',
  'モーニング・ウィング':'#56309a','イブニング・ウィング':'#56309a'
};

export function operatingService(train,time){
  const change=train.flags?.changes?.findLast(([index])=>time>=train.legs[index].start);
  return change?{number:change[1],type:change[2]}:train;
}
