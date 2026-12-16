import {batch00Routes} from './japan-batch00-corridors.js';
import {batch05V02Routes} from './japan-batch05-v02.js';
import {batch05ApproachRoutes} from './japan-batch05-approaches.js';
import {batch06ApproachRoutes} from './japan-batch06-platforms.js';
import {batch07Routes} from './japan-batch07.js';
import {batch07Round2Routes} from './japan-batch07-round2.js';
import {batch07Round3Routes} from './japan-batch07-round3.js';
import {batch07Round4Routes} from './japan-batch07-round4.js';
import {batch08Routes} from './japan-batch08.js';
import {batch08Round2Routes} from './japan-batch08-round2.js';
import {batch08FinalRoutes} from './japan-batch08-final.js';
import {batch08Dec11Routes} from './japan-batch08-dec11.js';
import {batch06RevisionRoutes} from './japan-batch06-surveys.js';
import {sharedCorridorRoutes} from './japan-shared-corridors.js';
import {sobuServiceRoutes} from './japan-sobu-corridor.js';
import {eastServiceRoutes} from './japan-east-corridor.js';
import {tokyoServiceRoutes} from './japan-tokyo-service.js';
import {northernRoutes} from './japan-northern.js';

export function serviceGeometry(routes,approachEdits){
   const serviceRoutes=sobuServiceRoutes(eastServiceRoutes(tokyoServiceRoutes(northernRoutes(routes))));
   const regionalRoutes=batch06RevisionRoutes(batch06ApproachRoutes(batch00Routes(batch05V02Routes(batch05ApproachRoutes(sharedCorridorRoutes(serviceRoutes),approachEdits)))));
   const batch07RoutesThroughRound3=batch07Round3Routes(batch07Round2Routes(batch07Routes(regionalRoutes)));
   const reviewedRoutes=batch08Round2Routes(batch08Routes(batch07Round4Routes(batch07RoutesThroughRound3)));
   const result=batch08FinalRoutes(batch08Dec11Routes(reviewedRoutes));
   const near=(id,lat,lng)=>result.filter(r=>r[0]===id).flatMap(r=>r[3])
     .reduce((best,p)=>Math.hypot(p[0]-lat,p[1]-lng)<Math.hypot(best[0]-lat,best[1]-lng)?p:best);
   // Schematic Yamanote freight curve, between Yokosuka and Shonan-Shinjuku tracks.
   const points=[near(601,35.62768,139.73865),[35.625,139.73828,0],[35.622,139.73761,0],
     [35.6192,139.73665,0],[35.6179,139.73554,0],[35.61724,139.73426,0],
     [35.61699,139.73285,0],[35.61708,139.73149,0],[35.61755,139.73018,0],
     [35.6184,139.72898,0],near(607,35.61975,139.727895)];
   return [...result,[641,null,null,points]];
}
