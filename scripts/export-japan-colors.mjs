import {readFileSync,writeFileSync} from 'node:fs';
import {colors,officialSources,lineColor} from '../src/japan-colors.js';
const network=JSON.parse(readFileSync(new URL('../public-japan/japan/network.json',import.meta.url)));
writeFileSync(new URL('../public-japan/japan/colors.json',import.meta.url),JSON.stringify({
 note:'HEX values are web display references to official passenger maps, not verified official RGB standards. Neutral gray marks unverified lines; Shinkansen uses reference blue.',
 sources:officialSources,
 lines:network.lines.map(l=>({...l,color:lineColor(l),reference:colors[l.name]||l.service?officialSources[l.operator==='西日本旅客鉄道'?'west':'east']:null}))
},null,2)+'\n');
