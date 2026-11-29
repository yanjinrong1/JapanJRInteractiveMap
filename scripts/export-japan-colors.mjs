import {readFileSync,writeFileSync} from 'node:fs';
import {officialSources,lineColor} from '../src/japan-colors.js';
import {diagramColor} from '../src/japan-diagram.js';
import {routeIdentity} from '../src/japan-route-identity.js';
const network=JSON.parse(readFileSync(new URL('../public-japan/japan/network.json',import.meta.url)));
writeFileSync(new URL('../public-japan/japan/colors.json',import.meta.url),JSON.stringify({
 note:'Passenger line identities and schematic display colors. Routes without an identified line code use a generic rail symbol.',
 sources:officialSources,
 lines:network.lines.map(line=>{
  const {code,symbol,source}=routeIdentity(line);
  return {...line,code,symbol,color:lineColor(line),diagramColor:diagramColor(line),reference:source||null};
 })
},null,2)+'\n');
