import {compile,track} from './train-motion.js';
import colors from './shintetsu-colors.json' with {type:'json'};

// All four itineraries use open tracks. Keep the complete path between express
// stops, including the junction at Arimaguchi skipped by the 特快速.
export const sections={
  ao:[225,226,222], arima:[225,226], sanda:[225,226,224], park:[224,223],
};

// Compare distance along the itinerary, including express legs that skip a junction.
function sectionResolver(key,base,ids) {
  const start=key==='park'?'三田':'新開地';
  const junctions={ao:['湊川','鈴蘭台'],arima:['湊川'],sanda:['湊川','有馬口'],park:['横山']};
  const cuts=junctions[key].map(stop=>base.meters(start,stop));
  return ({from,to,f})=>{
    const a=base.meters(start,from), b=base.meters(start,to);
    const position=a+(b-a)*f;
    const next=cuts.findIndex(cut=>position<cut);
    return ids[next<0?ids.length-1:next];
  };
}

// Trim each incoming line at the branch junction. The spatial index and
// rendered path must cover the same portion of every shared line.
export function itineraryParts(key,parts) {
  const ids=sections[key];
  const ordered=parts.map((p,i)=>i && [223,224].includes(ids[i])?[...p].reverse():p);
  const result=[ordered[0]];
  for (const branch of ordered.slice(1)) {
    const path=result.at(-1);
    const [lat,lng]=branch[0];
    let best=Infinity, junction=0;
    path.forEach(([y,x],i)=>{
      const d=(lat-y)**2+((lng-x)*.82)**2;
      if (d<best) {best=d;junction=i;}
    });
    result[result.length-1]=path.slice(0,junction);
    result.push(branch);
  }
  return result;
}

export function shintetsuPath(key,raw,network,displayed) {
  const ids=sections[key];
  const stations=network.stations.filter(s=>s.lines.some(id=>ids.includes(id)));
  function build(parts) {
    // N02 runs from Sanda to Arimaguchi and from Woody Town to Yokoyama.
    return track(itineraryParts(key,parts).flat(),stations);
  }
  const original=ids.map(id=>raw.get(id));
  const base=build(original);
  let last=original, current=base;
  return {base, lineAt:sectionResolver(key,base,ids), display(){
    const parts=ids.map((id,i)=>displayed(id)??original[i]);
    if (parts.some((p,i)=>p!==last[i])) {
      current=build(parts);
      last=parts;
    }
    return current;
  }};
}

export function splitShintetsu(sheets) {
  return sheets.flatMap(sheet=>{
    const {line,day,direction}=sheet;
    const onsen=sheet.stations.indexOf('有馬温泉');
    const page_id=[line,day,direction].join('-');
    const groups=new Map();
    sheet.trains.forEach(train=>{
      const key=line===222?'ao':line===223?'park':/^\d{4}$/.test(train[4][onsen])?'arima':'sanda';
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(train);
    });
    return [...groups].map(([key,trains])=>({...sheet,key,trains,page_id:page_id+'-'+key}));
  });
}

export function shintetsu(network,routes,sheets,displayed) {
  const raw=new Map(routes.map(([id,,,path])=>[id,path]));
  const paths={};
  return splitShintetsu(sheets).flatMap(sheet=>{
    const path=paths[sheet.key]??=shintetsuPath(sheet.key,raw,network,displayed);
    return compile(sheet,path.base,80/3.6)
      .map(train=>({...train,path,color:colors[train.type],line:sheet.line}));
  });
}
