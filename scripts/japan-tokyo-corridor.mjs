// N02 assigns the Tokyo underground approach and the Hinkaku approach to
// the legal Tokaido line. Passenger diagrams show both as Yokosuka service.
export function correctTokyoCorridor(routes, lines) {
 const id=name=>lines.find(line=>line.name===name&&line.operator==='東日本旅客鉄道')?.id;
 const tokaido=id('東海道線'), yokosuka=lines.find(line=>line.name==='横須賀線'&&line.service)?.id;
 const service=routes.find(route=>route[0]===yokosuka);
 if(!service)return routes;
 const corrections=routes.filter(route=>route[0]===tokaido&&route[3].every(([lat])=>lat>35.60));
 const distance=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500);
 for(const route of corrections){
  const points=service[3],branch=route[3];
  const nearest=point=>{
   let best=0;
   for(let i=1;i<points.length;i++)if(distance(points[i],point)<distance(points[best],point))best=i;
   return best;
  };
  let start=nearest(branch[0]),end=nearest(branch.at(-1));
  const replacement=start<end?branch:branch.toReversed();
  if(start>end)[start,end]=[end,start];
  if(distance(points[start],replacement[0])>200||distance(points[end],replacement.at(-1))>200)
   throw Error('Tokyo corridor correction no longer matches the source geometry');
  // Keep the existing lane assignment through the transition.
  const from=points[start][2],to=points[end][2];
  const path=replacement.map(([lat,lng],i)=>[lat,lng,from+(to-from)*i/(replacement.length-1)]);
  points.splice(start,end-start+1,...path);
 }
 return routes.filter(route=>!corrections.includes(route));
}
