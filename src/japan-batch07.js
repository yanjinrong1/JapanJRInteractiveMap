const denEnChofu=[35.596893,139.667284],tamagawa=[35.589691,139.668794];
const hiyoshi=[35.55399,139.64703];
const fuse=[34.66409,135.56357],uehommachi=[34.66609,135.51949];

const scale=(from,to,value)=>Math.max(0,Math.min(1,(value-from)/(to-from)));
const blend=(from,to,value)=>{
 const t=scale(from,to,value);
 return t*t*(3-2*t);
};

const terminals={
 '004783':{
  544:[35.41155,136.761392],
  561:[35.41143,136.760026],
 },
};

export function batch07Routes(routes){
 const shapes=new Map(routes.filter(([line])=>[362,364,365,366,367,610,87,94,97].includes(line))
  .map(([line,,,points])=>[line,points]));
 if(shapes.size!==9)return routes;

 // Oimachi through services continue beyond the N02 endpoint at Futako.
 // On the four-track section the Oimachi tracks occupy the inner pair.
 const oimachi=shapes.get(362);
 const denEnToshi=shapes.get(364);
 const futako=oimachi.at(-1).slice(0,2);
 const overlap=denEnToshi.slice(denEnToshi.findIndex(([lat])=>lat<=futako[0]))
  .filter(([lat,lng])=>lat>35.5998&&lng<139.62634);
 const oimachiThrough=overlap.map(([lat,lng])=>[lat,lng,-1]);
 oimachiThrough.push([35.5998,139.61053,-1]);

 // The Meguro platforms line the same continuous track corridor as Toyoko.
 // Use that corridor as the schematic reference until the Hiyoshi junction.
 const toyoko=shapes.get(365);
 const meguro=shapes.get(367);
 const shinYokohama=shapes.get(610);
 const meguroCommon=toyoko.filter(([lat,lng])=>lat<35.59689&&lat>hiyoshi[0]&&lng>139.646)
  .map(([lat,lng])=>[lat,lng,1]);
 const meguroExtension=[...meguro.slice(0,-1),[...denEnChofu,1],...meguroCommon,[...shinYokohama[0].slice(0,2),1]];

 // The Nara tracks run on the north side of the schematic Osaka corridor.
 // The last leg follows the underground approach (OSM 30431117 / 358208221).
 const osaka=shapes.get(87);
 const nara=shapes.get(94);
 const naraCommon=osaka.filter(([,lng])=>lng<fuse[1]&&lng>135.52525)
  .map(([lat,lng])=>[lat,lng,1-.65*blend(135.5263,135.52525,lng)]);
 const naraToNamba=[...nara.slice(0,-1),[...fuse,1],...naraCommon,
  [34.66556,135.52525,.35],[34.66571,135.52407,.22],[34.66594,135.52242,-.15],
  [34.66602,135.52129,-.36],[...uehommachi,-.5]];

 return routes.map(route=>{
  const [line,begin,end,points]=route;

  // Replace the terminal offsets with the surveyed running tracks. These
  // sections connect to the existing curve beyond the station throat.
  if(line===351&&Math.abs(points.at(-1)[0]-35.15127)<.00001){
   const splice=points.findIndex(([lat,lng])=>lat<35.15215&&lng>138.64226);
   if(splice>=0)return [line,begin,end,[...points.slice(0,splice),
    [35.15212,138.64228,0],[35.15193,138.64283,0],[35.15188,138.64356,0],
    [35.15171,138.64636,0],[35.15159,138.64821,0],[35.15154,138.64938,0],
    [35.1516,138.65065,0],[35.1516,138.65143,0],[35.15163,138.65211,0]]];
  }
  // The N02 Tokaido route drifts onto the Shinkansen through Mishima.
  // Follow OSM 276688853 and 732586570 on the south side of the viaduct.
  if(line===355){
   const high=points.findIndex(([lat,lng])=>lat>35.123&&lat<35.13&&lng<138.92183&&lng>138.919);
   const low=points.findIndex(([lat,lng],index)=>index>high&&lat>35.119&&lat<35.126&&lng<138.9065);
   if(high>=0&&low>high)return [line,begin,end,[
    ...points.slice(0,high),[35.127544,138.919364,0],[35.127464,138.918198,0],
    [35.127285,138.917092,0],[35.12701,138.915247,0],[35.126803,138.91419,0],
    [35.126505,138.912769,0],[35.12630,138.911512,0],[35.126185,138.91082,0],
    [35.125849,138.908874,0],[35.125507,138.907352,0],[35.12535,138.90665,0],
    ...points.slice(low),
   ]];
  }
  if(line===18&&points.at(-1)[0]>35.125&&points.at(-1)[1]<138.912){
   const splice=points.findIndex(([lat])=>lat>35.12555);
   if(splice>=0)return [line,begin,end,[...points.slice(0,splice),
    [35.12555,138.908906,0],[35.125682,138.909885,0],[35.125842,138.91086,0],[35.125889,138.91114,0]]];
  }
  if(line===251&&Math.abs(points.at(-1)[0]-34.6805)<.00001){
   const splice=points.findIndex(([lat])=>lat>=34.67765);
   if(splice>=0)return [line,begin,end,[...points.slice(0,splice),
    [34.677657,135.817611,0],[34.678219,135.817788,0],[34.67878,135.818041,0],
    [34.679202,135.818255,0],[34.679601,135.818483,0],
    [34.680153,135.818807,0],[34.68050,135.81898,0]]];
  }
  if(line===83&&Math.abs(points.at(-1)[0]-34.62792)<.00001){
   const splice=points.findIndex(([,lng])=>lng<135.624917);
   if(splice>=0)return [line,begin,end,[...points.slice(0,splice),
    [34.627168,135.624917,0],[34.627188,135.622227,0],
    [34.627261,135.621685,0],[34.627344,135.62141,0],
    [34.62762,135.620813,0],[34.627804,135.620411,0],
    [34.627985,135.619927,0],[34.628091,135.619353,0],[34.628104,135.61917,0]]];
  }
  if(points!==shapes.get(line)&&![544,561].includes(line))return route;
  if(line===362)return [line,begin,end,[
   ...points.map(([lat,lng,slot])=>[lat,lng,slot-.5*blend(139.629,139.6267,lng)]),
   ...oimachiThrough
  ]];
  if(line===364)return [line,begin,end,points.map(([lat,lng,slot])=>
   [lat,lng,Math.max(slot,.12*blend(139.629,139.6267,lng)*blend(139.6095,139.611,lng))])];
  if(line===365)return [line,begin,end,points.map(([lat,lng,slot])=>
   [lat,lng,slot*(1-blend(35.5979,35.5969,lat)*blend(35.5527,35.5545,lat))])];
  if(line===367)return [line,begin,end,meguroExtension];
  if(line===610)return [line,begin,end,points.map(([lat,lng,slot])=>
   [lat,lng,slot+.5*blend(35.5519,hiyoshi[0],lat)])];
  if(line===87)return [line,begin,end,points.map(([lat,lng,slot])=>
   [lat,lng,slot*(1-blend(135.566,135.56357,lng)*blend(135.525,135.526,lng))])];
  if(line===94)return [line,begin,end,naraToNamba];
  if(line===544&&points.at(-1)[0]>35.411&&points.at(-1)[1]<136.762)return [line,begin,end,[
   ...points.slice(0,-1),[...terminals['004783'][544],0]
  ]];
  if(line===561&&points[0][0]>35.4108&&points[0][1]<136.761)return [line,begin,end,[
   [...terminals['004783'][561],0],points[0],...points.slice(1)
  ]];
  return route;
 });
}

const platforms={
 // Axes follow the local OSM running track; lane order is measured along
 // the left-hand normal in the projected map coordinates.
 '004177':[[35.61139,139.62634],128,364,[[362],[364]],{measured:true}],
 '004201':[[35.60671,140.1028],52,396,[[301],[396]]],
 '004245':[denEnChofu,88,365,[[367],[365]],{measured:true}],
 '004261':[tamagawa,78,365,[[366],[365],[367]]],
 '004287':[[35.58046,139.66194],113,365,[[367],[365]],{measured:true}],
 '004297':[[35.57563,139.65958],113,365,[[367],[365]],{measured:true}],
 '004322':[[35.56571,139.65472],112,365,[[367],[365]],{measured:true}],
 '004351':[hiyoshi,113,365,[[367],[365]],{measured:true}],
 '004383':[[35.54407,134.81354],68,253,[[253],[523]]],
 '004400':[[35.53971,136.15139],73,282,[[247],[282]]],
 '004788':[[35.40954,136.75653],7,355,[[355],[349]]],
 '004902':[[35.37467,136.76465],108,561,[[556],[561]]],
 '005109':[[35.30208,136.79698],68,561,[[558],[561]],{passing:[[355,-2,-310,420]]}],
 '005176':[[35.27249,136.2634],101,603,[[104],[603]]],
 '005522':[[35.15127,138.65209],4,355,[[351],[355]],{parallel:[-1125,180]}],
 '005601':[[35.12619,138.91082],168,355,[[18],[355],[354]]],
 '005619':[[35.12254,136.10255],134,603,[[103],[603]]],
 '005714':[[35.0933,136.9128],90,551,[[551],[555]]],
 '005933':[[35.01514,135.70031],176,75,[[75],[74]]],
 '006093':[[34.98139,135.76974],72,267,[[55],[267]]],
 '006174':[[34.95596,136.60435],124,95,[[95],[99]]],
 '006659':[[34.79429,137.07121],64,545,[[553],[545]]],
 '007162':[[34.688,135.56314],2,277,[[581],[277]]],
 '007210':[[34.6805,135.81885],112,241,[[251],[241]],{parallel:[-175,550]}],
 '007330':[[34.66522,135.53121],175,87,[[94],[87]],{measured:true}],
 '007347':[fuse,179,87,[[94],[87]],{measured:true}],
 '007520':[[34.62792,135.61917],6,87,[[83],[87]]],
};

export const batch07Hubs=Object.fromEntries(Object.entries(platforms).map(([id,[point,angle,primary,lanes,options]])=>{
 const radians=angle*Math.PI/180;
 return [id,{point,axis:[Math.cos(radians),Math.sin(radians)],primary,lanes,lines:lanes.flat(),
  retainSpacing:true,zoomReach:true,reach:240,...options}];
}));

const addedServices={
 '004238':[364,362],
 '004261':[365,367],'004287':[365,367],'004297':[365,367],'004322':[365,367],
 '004351':[365,367],'007342':[87,94],'007330':[87,94],
 '007323':[97,94],'007317':[97,94],'007308':[97,94],
};

export function applyBatch07Station(station,groups){
 const services=addedServices[station.id];
 if(services){
  const [existing,added]=services;
  const platform=groups.find(group=>group.lines.has(existing));
  if(platform)platform.lines.add(added);
  station.lines=[...new Set([...station.lines,added])];
 }
 const endpoints=terminals[station.id];
 if(endpoints)for(const group of groups){
  const line=[...group.lines].find(line=>endpoints[line]);
  if(line)group.point=endpoints[line];
 }
}

// The west concourse connects Hankyu to the Seishin–Yamate Line. The east
// concourse serves JR, Hanshin and Port Liner; the Kaigan Line is farther south.
const sannomiyaPlatforms={jr:['007105',604],port:['007108',572],yamate:['007108',217],
 hankyu:['007120',156],hanshin:['007120',166],kaigan:['007139',216]};

export function batch07Transfers(links,stations,stationGroups){
 const ids=new Map(stations.map((station,index)=>[station.id,index]));
 const platforms=Object.fromEntries(Object.entries(sannomiyaPlatforms).map(([key,[id,line]])=>
  [key,stationGroups[ids.get(id)]?.find(group=>group.lines.has(line))]));
 const cluster=new Set(Object.values(platforms).filter(Boolean));
 const result=links.filter(({from,to})=>!cluster.has(from)||!cluster.has(to));
 for(const [a,b] of [['yamate','hankyu'],['hankyu','jr'],['jr','port'],['jr','hanshin'],['hanshin','kaigan']]){
  if(platforms[a]&&platforms[b])result.push({from:platforms[a],to:platforms[b],outdoor:false,linkOnly:true});
 }
 return result;
}
