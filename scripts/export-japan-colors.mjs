import {readFileSync,writeFileSync} from 'node:fs';
import {officialSources,lineColor} from '../src/japan-colors.js';
import {diagramColor} from '../src/japan-diagram.js';
import {routeIdentity} from '../src/japan-route-identity.js';
const network=JSON.parse(readFileSync(new URL('../public-japan/japan/network.json',import.meta.url)));
writeFileSync(new URL('../public-japan/japan/colors.json',import.meta.url),JSON.stringify({
 note:'Passenger line identities and schematic display colors. The map uses line-specific icon files where identified and text labels otherwise.',
 sources:officialSources,
 lines:network.lines.map(line=>{
  const {code,symbol,source,iconUrl,iconSource,iconModule}=routeIdentity(line);
  return {...line,code,symbol,color:lineColor(line),diagramColor:diagramColor(line),reference:source||null,iconUrl,iconSource,iconModule};
 })
},null,2)+'\n');
