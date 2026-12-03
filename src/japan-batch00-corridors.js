import {blendGuide} from './japan-reviewed-corridors.js';

const tachikawa=[35.69803,139.41377], takao=[35.64214,139.28256];
const hazawa=[35.48123,139.58613], matsudo=[35.78457,139.90078];
const abiko=[35.87287,140.01042], kuroiso=[36.970266,140.06015];

const tachikawaMain=[[35.69785,139.407],[35.69804,139.4090],[35.69805,139.4113],
 tachikawa,[35.69806,139.4157],[35.69817,139.4180],[35.69824,139.4206]];
const tachikawaOme=[[35.6993,139.4068],[35.69892,139.4084],[35.69843,139.41005],
 [35.69815,139.41133],[35.698055,139.41250],tachikawa];
const tachikawaNambu=[tachikawa,[35.69806,139.41506],[35.69799,139.4166],
 [35.69800,139.41834],[35.69797,139.4200],[35.69776,139.421]];
const takaoMain=[[35.64113,139.2764],[35.64118,139.2781],[35.64140,139.2796],
 [35.64173,139.2811],takao,[35.64258,139.28377],[35.64318,139.28505],
 [35.64417,139.28772],[35.64487,139.2897]];
const hazawaMain=[[35.47853,139.58178],[35.47922,139.58336],[35.48021,139.58476],
 hazawa,[35.48242,139.58753],[35.48346,139.58862],[35.48449,139.58974],
 [35.48561,139.59120],[35.4871,139.5932]];
const hazawaJr=[hazawa,[35.48211,139.58716],[35.48289,139.58799],
 [35.48385,139.58907],[35.48479,139.59063],[35.48561,139.59175],[35.4868,139.5932]];
const matsudoKeisei=[matsudo,[35.78537,139.901105],[35.78633,139.901388],
 [35.78700,139.90171],[35.78765,139.90219],[35.78812,139.90261],
 [35.78843,139.90322],[35.78868,139.90428],[35.78874,139.90485]];
const abikoNarita=[abiko,[35.87294,140.01210],[35.87301,140.01470],
 [35.87314,140.01697],[35.87298,140.01845],[35.87247,140.02055]];
const kuroisoMain=[[36.9622,140.05309],[36.96412,140.05477],[36.96680,140.05705],[36.96908,140.05923],kuroiso,
 [36.97152,140.06139],[36.97339,140.06302],[36.97503,140.06441],[36.97659,140.06557],[36.97861,140.06737]];

export const batch00Hubs={
 '003634':{point:tachikawa,axis:[1,-.027],primary:598,lines:[598,416,438],terminals:[416],terminalLanes:[[438,1.05]]},
 '004029':{point:takao,axis:[.93,-.37],primary:429,lines:[598,429],terminalLanes:[[598,0],[429,0]]},
 '004581':{point:hazawa,axis:[.745,-.667],primary:610,lines:[593,610,609],terminalLanes:[[593,0],[610,0],[609,1.03]]},
 '003136':{point:matsudo,axis:[.28,-.96],primary:606,lines:[613,606,214],terminalLanes:[[214,1.18]]},
 '002965':{point:abiko,axis:[.998,-.09],primary:606,lines:[613,606,415],terminalLanes:[[415,1.04]]},
 '001705':{point:kuroiso,axis:[.572,-.82],primary:612,lines:[611,612],terminalLanes:[[611,0],[612,0]]},
};

export function batch00Routes(routes){
 return routes.map(route=>{
  const [line,begin,end,points]=route;
  let path=points;
  if(line===598&&end===47845){
   path=blendGuide(path,tachikawaMain,1,[139.4133,139.41377,139.4185,139.421],0,'low');
   // The east and west Chuo Rapid fragments use the same station node.
   return [line,begin,47840,path];
  }
  if(line===598&&begin===47840){
   path=blendGuide(path,tachikawaMain,1,[139.4068,139.4100,139.41377,139.4142],0,'high');
   path=blendGuide(path,takaoMain,1,[139.2819,139.28256,139.286,139.290],0,'low');
  }
  if(line===429&&begin===null&&end===48181){
   path=blendGuide(path,takaoMain,1,[139.2763,139.2797,139.28256,139.2830],0,'high');
  }
  if(line===416&&begin===45992){
   path=blendGuide(path,tachikawaOme,1,[139.4067,139.4090,139.41377,139.41435],0,'high');
  }
  if(line===438&&begin===50424){
   path=blendGuide(path,tachikawaNambu,1,[139.4133,139.41377,139.4192,139.4212],1.05,'low');
  }
  if(line===593&&begin===64298){
   const nearHazawa=path.findIndex(([lat,lng])=>lat<=hazawa[0]&&lng<=hazawa[1]);
   if(nearHazawa>=0){
    path=[[...hazawa,0],...path.slice(nearHazawa)];
    path=blendGuide(path,hazawaMain,0,[35.47825,35.4797,35.48123,35.4820],0,'high');
   }
  }
  if(line===610&&end===64299){
   path=blendGuide(path,hazawaMain,0,[35.4807,35.48123,35.4859,35.4880],0,'low');
  }
  if(line===609&&end===48885){
   path=blendGuide(path,hazawaJr,0,[35.4807,35.48123,35.4851,35.4880],1.03,'low');
  }
  if(line===214&&end===20150){
   // Only resample the terminal approach. The earlier Keisei curve doubles
   // back in latitude before it comes alongside the Joban tracks.
   const outer=matsudoKeisei.at(-1);
   const distance=([lat,lng])=>Math.hypot(lat-outer[0],.81*(lng-outer[1]));
   const hook=path.reduce((best,point,i)=>distance(point)<distance(path[best])?i:best,0);
   const approach=blendGuide(path.slice(hook),matsudoKeisei,0,
    [35.7841,35.78457,35.7875,35.78874],1.18,'low');
   path=[...path.slice(0,hook),...approach];
  }
  if(line===415&&end===45939){
   path=blendGuide(path,abikoNarita,1,[140.0101,140.01042,140.0174,140.0208],1.04,'low');
  }
  if(line===435&&begin===49053){
   path=blendGuide(path,kuroisoMain,0,[36.9622,36.9665,36.975,36.979],-1.25);
  }
  if(line===611&&Math.abs(path.at(-1)[0]-kuroiso[0])<.0004){
   path=blendGuide(path,kuroisoMain,0,[36.9666,36.9691,kuroiso[0],36.9707],0,'high');
  }
  if(line===612&&Math.abs(path[0][0]-kuroiso[0])<.0004){
   path=blendGuide(path,kuroisoMain,0,[36.9698,kuroiso[0],36.973,36.975],0,'low');
  }
  return path===points?route:[line,begin,end,path];
 });
}

export function removeDuplicateSotetsuLink(network){
 const shinYokohama=network.stations.findIndex(station=>station.id==='004501');
 network.stations[shinYokohama].lines=network.stations[shinYokohama].lines.filter(line=>line!==593);
 network.edges=network.edges.filter(({line,a,b})=>line!==593||(a!==shinYokohama&&b!==shinYokohama));
}
