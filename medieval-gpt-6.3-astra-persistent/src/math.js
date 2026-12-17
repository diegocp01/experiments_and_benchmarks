export const TAU=Math.PI*2, PI=Math.PI, {sin,cos,sqrt,atan2,abs,floor,min,max,hypot,pow}=Math;
export const clamp=(a,l=0,h=1)=>max(l,min(h,a));
export const mix=(a,b,f)=>a+(b-a)*f;
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a)); return x*x*(3-2*x)};
export const mod=(x,n)=>((x%n)+n)%n;
export const loop=80;
export const phase=(t,n=1)=>t*n*TAU/loop;
export function random(seed=731991) {
  function rng(a=0,b=1) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*(seed/4294967296);
  }
  rng.int=(a,b)=>floor(rng(a,b+1));
  rng.pick=list=>list[floor(rng(0,list.length))];
  rng.sign=()=>rng()>.5?1:-1;
  return rng;
}
export function hash(x,y=0,s=0) {
  let h=Math.imul(x,1597334677)^Math.imul(y,3812015801)^Math.imul(s+17,2798796415);
  h=Math.imul(h^(h>>>15),0x2c1b3c6d); h=Math.imul(h^(h>>>12),0x297a2d39);
  return ((h^(h>>>15))>>>0)/4294967296;
}
export function noise(x,y,s=0,n=0) {
  let ix=floor(x),iy=floor(y),fx=x-ix,fy=y-iy;
  fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy);
  if(n){ ix=mod(ix,n);iy=mod(iy,n) }
  const j=n?(ix+1)%n:ix+1,k=n?(iy+1)%n:iy+1;
  return mix(mix(hash(ix,iy,s),hash(j,iy,s),fx),mix(hash(ix,k,s),hash(j,k,s),fx),fy);
}
export function fbm(x,z,s=0,k=4) {
  let f=0,a=.55;
  for(let i=0;i<k;i++){f+=a*(noise(x,z,s+i*11)*2-1);x=x*2.03+38.6;z=z*2.03-7.2;a*=.5}
  return f;
}
export const add=([x,y,z],[a,b,c])=>[x+a,y+b,z+c];
export const sub=([x,y,z],[a,b,c])=>[x-a,y-b,z-c];
export const mul=([x,y,z],k)=>[x*k,y*k,z*k];
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
export const unit=([x,y,z])=>{const s=1/(hypot(x,y,z)||1);return [x*s,y*s,z*s]};
export const lerp3=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k)];
export const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export const hex=(r,g,b)=>((clamp(r,0,255)|0)<<16)|((clamp(g,0,255)|0)<<8)|(clamp(b,0,255)|0);
export const tint=(c,a,b=a,d=a)=>hex(((c>>16)&255)*a,((c>>8)&255)*b,(c&255)*d);
export function blend(c,d,k) {return hex(mix(c>>16,d>>16,k),mix((c>>8)&255,(d>>8)&255,k),mix(c&255,d&255,k))}
export const yaw=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)];
