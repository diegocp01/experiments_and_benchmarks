import { S,clamp,mix,sub,cross,unit } from './form.js';

// The laminated windscreen stays together. Side windows, instead, consist
// of small convex fragments whose shared edges and tangent normals match
// until an impact rotates them apart. All vehicles share the cut patterns.
const patterns=new Map();
function pattern(cols,rows){
  const key=cols*64+rows;
  if(patterns.has(key))return patterns.get(key);
  const sites=[];
  let seed=11*key+812;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    sites.push([i+.067+.866*random(),j+.067+.866*random()]);
  }
  const polygons=sites.map(([x,y],i)=>{
    let points=[[0,0],[cols,0],[cols,rows],[0,rows]];
    const col=i%cols,row=Math.floor(i/cols);
    for(let j=Math.max(row-2,0);j<=Math.min(row+2,rows-1);j++){
      for(let k=Math.max(col-2,0);k<=Math.min(col+2,cols-1);k++){
        const neighbor=j*cols+k;if(neighbor===i)continue;
        const [a,b]=sites[neighbor];
        const nx=a-x,ny=b-y,d=.5*(a*a+b*b-x*x-y*y);
        const clipped=[];
        let p=points[points.length-1],last=nx*p[0]+ny*p[1]-d;
        for(const q of points){
          const next=nx*q[0]+ny*q[1]-d;
          if((last<0)!==(next<0)){
            const t=last/(last-next);
            clipped.push([mix(p[0],q[0],t),mix(p[1],q[1],t)]);
          }
          if(next<0)clipped.push(q);
          p=q;last=next;
        }
        points=clipped;
      }
    }
    return {center:[x/cols,y/rows],points:points.map(([u,v])=>[clamp(u/cols),clamp(v/rows)])};
  });
  patterns.set(key,polygons);
  return polygons;
}

export function sideWindow(g,s,fn,front){
  const pane=front?[S.SIDE,0x17242a]:[S.PRIVACY,0x10191d];
  if(!g.hi){g.patch(2,2,pane,fn,s>0);return}
  const len=(a,b)=>Math.hypot(...sub(a,b));
  const w=len(fn(.0,.5),fn(1,.5));
  const h=len(fn(.5,0),fn(.5,1));
  const columns=Math.max(5,Math.round(w/.089)),rows=Math.max(5,Math.round(h/.081));
  const cuts=pattern(columns,rows);
  const corners=new Map();
  for(const cell of cuts){
    const center=fn(...cell.center);
    g.rig(0,center);
    const base=g.p.length/3;
    for(let i=0;i<cell.points.length;i++){
      const [u,v]=cell.points[i];
      const key=Math.round(1e6*u)*1e7+Math.round(1e6*v);
      let data=corners.get(key);
      if(!data){
        const position=fn(u,v);
        const du=sub(fn(u+.0001,v),position),dv=sub(fn(u,v+.0001),position);
        const normal=unit(s>0?cross(dv,du):cross(du,dv));
        data={position,normal};corners.set(key,data);
      }
      g.normals.push(base+i,...data.normal);
      g.vertex(data.position,pane,u,v);
      if(i>1){
        if(s>0)g.i.push(base,base+i,base+i-1);
        else g.i.push(base,base+i-1,base+i);
      }
    }
  }
  g.rig();
}
