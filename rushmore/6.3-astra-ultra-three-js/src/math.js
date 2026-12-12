import * as T from 'three';
export const {abs,min,max,sin,cos,sqrt,exp,pow,floor,PI}=Math;
export const clamp=(a,lo=0,hi=1)=>max(lo,min(hi,a));
export const mix=(a,b,t)=>a+(b-a)*t;
export function s(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function bell(x,y=0){return exp(-x*x-y*y)}
export function smoothMax(x,y,r){const d=max(r-abs(x-y),0);return max(x,y)+d*d*.25/r}
export function profile(knots,y){
  let j=2;
  if(y<=knots[0])return knots[1];
  while(j<knots.length && knots[j]<y)j+=2;
  if(j>=knots.length)return knots[j-1];
  const u=knots[j-2], v=knots[j],a=knots[j-1],b=knots[j+1],t=(y-u)/(v-u);
  const da=j===2?(b-a):(b-knots[j-3])*(v-u)/(v-knots[j-4]);
  const db=j+2>=knots.length?(b-a):(knots[j+3]-a)*(v-u)/(knots[j+2]-u);
  return a+t*(da+t*((b-a)*3-2*da-db + t*(da+db-2*(b-a))));
}
export function rng(a){return ()=>{a^=a<<13;a^=a>>>17;a^=a<<5;return (a>>>0)/4294967296}}
const random=rng(498263);
const lut = Float32Array.from({length:65536},()=>random()*2-1);
export function noise(x,y){
  const X=floor(x),Y=floor(y);let i=X+271*Y;
  x-=X;y-=Y;x*=x*(3-2*x);y*=y*(3-2*y);
  return mix(mix(lut[i&65535],lut[(i+1)&65535],x),mix(lut[(i+271)&65535],lut[(i+272)&65535],x),y)
}
export function grid(cols,rows,sample){
  const count=(cols+1)*(rows+1),verts=new Float32Array(count*3),data=new Float32Array(count*3);
  const triangles=new (count<65536?Uint16Array:Uint32Array)(cols*rows*6);
  for(let j=0,i=0,k=0;j<=rows;j++)for(let c=0;c<=cols;c++,i++){
    const [x,y,z,finish=0,ao=1,hue=0]=sample(c/cols,j/rows);
    verts[3*i]=x;verts[3*i+1]=y;verts[3*i+2]=z;data[i*3]=finish;data[i*3+1]=ao;data[i*3+2]=hue;
    if(c<cols && j<rows){
      const l=i+cols+1;
      triangles[k++]=i;triangles[k++]=i+1;triangles[k++]=l;
      triangles[k++]=l;triangles[k++]=i+1;triangles[k++]=l+1;
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(verts,3));
  geo.setAttribute('stone',new T.BufferAttribute(data,3));
  geo.setIndex(new T.BufferAttribute(triangles,1));
  geo.computeVertexNormals();
  return geo;
}
