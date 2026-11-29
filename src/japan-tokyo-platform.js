const serving=new Set([595,596,597,598,601,602,354,435]);
export const tokyoPlatform=[35.681085,139.767];
export const isTokyoJr=group=>[...group.lines].some(line=>serving.has(line));
export function alignTokyoPlatform(byLine,gap,project,unproject){
 const center=project(tokyoPlatform),south=project([35.6801,139.7666]);
 const dx=south.x-center.x,dy=south.y-center.y,length=Math.hypot(dx,dy);
 const nx=-dy/length,ny=dx/length;
 const slots=new Map([[598,2.5],[597,1.5],[596,.5],[595,-.5],[354,-1.5],[435,-1.5],[601,-2.5],[602,-2.5]]);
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
   const reach=Math.max(gap*4,Math.abs(project([tokyoPlatform[0]+.0015,tokyoPlatform[1]]).y-center.y));
   for(let i=0;i<points.length;i++){
    const p=points[i],influence=Math.max(0,1-Math.hypot(p.x-origin.x,p.y-origin.y)/reach);
    if(influence)path[i]=unproject({x:p.x+(target.x-origin.x)*influence,y:p.y+(target.y-origin.y)*influence});
   }
  }
 }
 const a={x:center.x+nx*2.5*gap,y:center.y+ny*2.5*gap};
 const b={x:center.x-nx*2.5*gap,y:center.y-ny*2.5*gap};
 return {a,b,distance:5*gap};
}
