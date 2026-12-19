const grades = new Map([
  ['エアポート快特','空快'], ['アクセス特急','ア特'], ['通勤特急','通特'],
  ['モーニング・ウィング','MW'], ['イブニング・ウィング','EW'],
  ['各駅停車','各停'], ['寝台特急','特急'], ['特別快速','特快'], ['特快速','特快'],
  ['中央特快','特快'], ['青梅特快','特快'], ['通勤特別快速','通特'], ['通勤快速','通快']
]);

function shortStation(name) {
  const chars = Array.from(name);
  return chars.length > 4 ? chars.slice(0,4).join('')+'…' : name;
}

export function trainTag(train, number, destinations) {
  const [kind, ...rest] = train.type.trim().split(/\s+/);
  const bullet = train.shinkansen || kind === '新幹線';
  const name = bullet && kind !== '新幹線' ? train.type : rest.join(' ');
  const service = name.replace(/（.*?）/g,'').replace(/号$/,'')
    .replace(/^成田エクスプレス/,"N'EX").replace(/\s*(\d+)$/,' $1').trim();
  return {
    grade: bullet ? '' : grades.get(kind) || Array.from(kind).slice(0,2).join(''),
    service: service || number || shortStation(train.origin),
    destination: destinations.map(shortStation).join('・')
  };
}
