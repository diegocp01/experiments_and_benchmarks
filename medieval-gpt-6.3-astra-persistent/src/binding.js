import {unit,cross,sub,add,mul,sin,cos,TAU,distance} from './math.js';

// Sweep a continuous round section through the bend. The normal of the
// surface which carries the wire provides a stable reference for its seam.
export function welt(g,curve,guide,length,radius,colour,material,sides=7,closed=false){
 const points=Array.from({length:length+1},(_,i)=>curve(i/length));
 let arc=0;
 for(let i=0;i<=length;i++){
  const t=i/length,p=points[i];
  const start=i?i-1:closed?length-1:0;
  const end=i<length?i+1:closed?1:length;
  const tangent=unit(sub(points[end],points[start]));
  const U=unit(cross(tangent,typeof guide==='function'?guide(t):guide));
  const V=cross(tangent,U);
  if(i)arc+=distance(p,points[i-1]);
  for(let j=0;j<=sides;j++){
   const a=j*TAU/sides,N=add(mul(U,cos(a)),mul(V,sin(a)));
   const k=g.vertex(add(p,mul(N,radius)),N,[a*radius,arc],colour,material);
   if(i&&j)g.indices.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
  }
 }
}
