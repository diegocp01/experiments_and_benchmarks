export const {sin,cos,sqrt,abs,min,max,pow,exp,PI,hypot,atan2,floor} = Math;
export const clamp=(x,l=0,h=1)=>min(h,max(l,x)), mix=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const unit=a=>{let m=hypot(...a)||1;return a.map(x=>x/m)};
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const sub=(a,b)=>a.map((x,i)=>x-b[i]);
export const add=(a,b,t=1)=>a.map((x,i)=>x+b[i]*t);
export function mul(a,b){
 let c=new Float32Array(16);
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)
   for(let k=0;k<4;k++) c[j*4+i]+=a[k*4+i]*b[j*4+k];
 return c;
}
export function view(eye,f,r,v){
 return new Float32Array([r[0],v[0],f[0],0,r[1],v[1],f[1],0,r[2],v[2],f[2],0,-dot(eye,r),-dot(eye,v),-dot(eye,f),1]);
}
export function perspective(aspect,tan,ox,oy,n=.24,f=6300){
 return [1/(tan*aspect),0,0,0,0,1/tan,0,0,ox,oy,f/(f-n),1,0,0,-n*f/(f-n),0];
}
export function sunMatrix(sun,width,center){
 const f=sun.map(x=>-x), r=unit(cross(f,[0,1,0])), v=cross(r,f);
 return mul([2/width,0,0,0,0,2/width,0,0,0,0,1/500,0,0,0,.5,1],view(center,f,r,v));
}
export function randomStream(seed=9131){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
const rand=randomStream(), table=Float32Array.from({length:65536},()=>rand()*2-1);
export function noise(x,y){
 let i=floor(x),j=floor(y),a=x-i,b=y-j,k=i+j*317;
 a=a*a*(3-2*a); b=b*b*(3-2*b);
 return mix(mix(table[k&65535],table[(k+1)&65535],a),mix(table[(k+317)&65535],table[(k+318)&65535],a),b);
}
export function fbm(x,y,n=6,g=.51){
 let a=1,s=0;
 for(let i=0;i<n;i++){
  s+=a*noise(x,y); const tx=1.755*x+1.082*y+21.7; y=-1.082*x+1.755*y+77.1;x=tx;a*=g;
 }
 return s;
}
