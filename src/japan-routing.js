// Distance is the primary cost; equal-distance alternatives prefer fewer transfers.
export function buildAdjacency(network) {
 const adj=Array.from({length:network.stations.length},()=>[]);
 network.edges.forEach((e,i)=>{if(e.passenger===false)return;adj[e.a].push({to:e.b,edge:i,forward:true});adj[e.b].push({to:e.a,edge:i,forward:false});});
 return adj;
}
class Heap {
 items=[];
 less(a,b){return a[0]<b[0]-1e-7||(Math.abs(a[0]-b[0])<1e-7&&a[3]<b[3]);}
 push(v){let i=this.items.length;this.items.push(v);while(i){const p=(i-1)>>1;if(!this.less(v,this.items[p]))break;this.items[i]=this.items[p];i=p;}this.items[i]=v;}
 pop(){const top=this.items[0],last=this.items.pop();if(this.items.length){let i=0;while(i*2+1<this.items.length){let c=i*2+1;if(c+1<this.items.length&&this.less(this.items[c+1],this.items[c]))c++;if(!this.less(this.items[c],last))break;this.items[i]=this.items[c];i=c;}this.items[i]=last;}return top;}
}
export function shortestRoute(network,adj,start,end){
 if(start===end)return {km:0,transfers:0,legs:[],stations:[start]};
 const heap=new Heap(),best=new Map(),previous=new Map(),key=(s,l)=>`${s}:${l}`;
 const initial=key(start,-1);best.set(initial,{km:0,transfers:0});heap.push([0,start,-1,0]);
 let finish=null;
 while(heap.items.length){
  const [distance,s,line,transfers]=heap.pop(),k=key(s,line),known=best.get(k);
  if(distance>known.km+1e-7||transfers>known.transfers)continue;
  if(s===end){finish=k;break;}
  for(const step of adj[s]){
   const edge=network.edges[step.edge],km=distance+edge.km,t=transfers+(line!==-1&&line!==edge.line?1:0),next=key(step.to,edge.line),old=best.get(next);
   if(!old||km<old.km-1e-7||(Math.abs(km-old.km)<1e-7&&t<old.transfers)){
    best.set(next,{km,transfers:t});previous.set(next,{previous:k,from:s,...step});heap.push([km,step.to,edge.line,t]);
   }
  }
 }
 if(finish===null)return null;
 const steps=[];let at=finish;while(previous.has(at)){const p=previous.get(at);steps.push(p);at=p.previous;}steps.reverse();
 const legs=[];for(const step of steps){const e=network.edges[step.edge];let leg=legs.at(-1);if(!leg||leg.line!==e.line){leg={line:e.line,km:0,stations:[step.from],path:[]};legs.push(leg);}leg.km+=e.km;leg.stations.push(step.to);leg.path.push(...(step.forward?e.path:e.path.toReversed().map(([g,f])=>[g,!f])));}
 return {km:best.get(finish).km,transfers:Math.max(0,legs.length-1),legs,stations:[start,...steps.map(s=>s.to)]};
}
