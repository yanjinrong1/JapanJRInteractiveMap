// A tiny closed platform loop can split an otherwise continuous service chain.
export function joinShonanChains(routes,line){
 let chains=routes.filter(route=>route[0]===line).filter(route=>{
  if(route[1]!==route[2])return true;
  const origin=route[3][0];
  return route[3].some(point=>Math.hypot((point[0]-origin[0])*111320,(point[1]-origin[1])*87500)>30);
 });
 const reverse=route=>[route[0],route[2],route[1],route[3].toReversed().map(([lat,lng,slot])=>[lat,lng,-slot])];
 for(;;){
  const nodes=new Map();
  chains.forEach((route,index)=>{
   for(const side of [1,2]){
    if(!nodes.has(route[side]))nodes.set(route[side],[]);
    nodes.get(route[side]).push({index,side});
   }
  });
  const pair=[...nodes.values()].find(entries=>entries.length===2&&entries[0].index!==entries[1].index);
  if(!pair)break;
  const [first,second]=pair;
  const a=first.side===2?chains[first.index]:reverse(chains[first.index]);
  const b=second.side===1?chains[second.index]:reverse(chains[second.index]);
  const merged=[line,a[1],b[2],[...a[3],...b[3].slice(1)]];
  chains=chains.filter((_,index)=>index!==first.index&&index!==second.index);
  chains.push(merged);
 }
 return [...routes.filter(route=>route[0]!==line),...chains];
}
