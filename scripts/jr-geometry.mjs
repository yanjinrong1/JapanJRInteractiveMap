import {readFileSync} from 'node:fs';
import {serviceGeometry} from '../src/japan-service-routes.js';
const read=n=>JSON.parse(readFileSync(new URL('../public-japan/japan/'+n+'.json',import.meta.url)));
console.log(JSON.stringify(serviceGeometry(read('diagram').routes,read('batch05-approaches')).map(([id,,,p])=>[id,p])));
