const serving=new Set([595,596,597,598,601,602,354,435,606]);
export const tokyoPlatform=[35.681085,139.767];
export const isTokyoJr=group=>[...group.lines].some(line=>serving.has(line));
export function alignTokyoPlatform(byLine,gap,project,unproject){
 const center=project(tokyoPlatform),south=project([35.6801,139.7666]);
 const dx=south.x-center.x,dy=south.y-center.y,length=Math.hypot(dx,dy);
 const nx=-dy/length,ny=dx/length;
 const slots=new Map([[598,3.8],[601,1.5],[602,1.5],[597,.5],[596,-.5],[595,-1.5],[354,-2.5],[435,-2.5]]);
 for(const [line,slot]of slots){
  for(const path of byLine.get(line)||[]){
   const points=path.map(project);
   let index=0;
   if([354,435,598,601,602].includes(line)){
    index=Math.hypot(points[0].x-center.x,points[0].y-center.y)<Math.hypot(points.at(-1).x-center.x,points.at(-1).y-center.y)?0:points.length-1;
   }else for(let i=1;i<points.length;i++){
    if(Math.hypot(points[i].x-center.x,points[i].y-center.y)<Math.hypot(points[index].x-center.x,points[index].y-center.y))index=i;
   }
   const localReach=Math.abs(project([tokyoPlatform[0]+.008,tokyoPlatform[1]]).y-center.y)+gap*6;
   if(Math.hypot(points[index].x-center.x,points[index].y-center.y)>localReach)continue;
   const target={x:center.x+nx*slot*gap,y:center.y+ny*slot*gap};
   const origin=points[index];
   if([601,602,598].includes(line)){
    const step=index===0?1:-1;
    const reach=Math.max(gap*7,Math.abs(project([tokyoPlatform[0]+.004,tokyoPlatform[1]]).y-center.y));
    let last=index;
    while(last+step>=0&&last+step<points.length&&Math.hypot(points[last].x-target.x,points[last].y-target.y)<reach)last+=step;
    const end=points[last],previous=points[Math.max(0,Math.min(points.length-1,last+step))];
    const scale=Math.hypot(end.x-target.x,end.y-target.y);
    const north=line===602||line===598;
    const direction=north?-1:1;
    const c1={x:target.x+direction*dx/length*scale*.4,y:target.y+direction*dy/length*scale*.4};
    const tangentLength=Math.hypot(previous.x-end.x,previous.y-end.y)||1;
    const c2={x:end.x-(previous.x-end.x)/tangentLength*scale*.3,y:end.y-(previous.y-end.y)/tangentLength*scale*.3};
    const count=Math.abs(last-index);
    if(count){
     for(let j=0;j<=count;j++){
      const t=j/count,u=1-t;
      path[index+j*step]=unproject({x:u*u*u*target.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*end.x,y:u*u*u*target.y+3*u*u*t*c1.y+3*u*t*t*c2.y+t*t*t*end.y});
     }
    }
    continue;
   }
   const reach=Math.max(gap*4,Math.abs(project([tokyoPlatform[0]+.0015,tokyoPlatform[1]]).y-center.y));
   for(let i=0;i<points.length;i++){
    const p=points[i],influence=Math.max(0,1-Math.hypot(p.x-origin.x,p.y-origin.y)/reach);
    if(influence)path[i]=unproject({x:p.x+(target.x-origin.x)*influence,y:p.y+(target.y-origin.y)*influence});
   }
  }
 }
 const a={x:center.x+nx*3.8*gap,y:center.y+ny*3.8*gap};
 const b={x:center.x-nx*2.5*gap,y:center.y-ny*2.5*gap};
 return {a,b,distance:6.3*gap};
}
