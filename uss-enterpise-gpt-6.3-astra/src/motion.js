import * as T from 'three';
import bright from '../assets/materials/caustic.jpg';
import film from '../assets/materials/polish.jpg';
import { caustic, polish, readField, flutter, runoff } from './detail.js';
import folds from '../assets/materials/flutter.jpg';
import water from '../assets/materials/runoff.jpg';
import dx from '../assets/materials/jetX.jpg';
import dy from '../assets/materials/jetY.jpg';

// Decode linear single-channel planes once. Spatial interpolation and smooth
// wrapping across the final time step then come free from sampler3D.
async function volume(slot, urls) {
  const images = await Promise.all(
    urls.map(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    }),
  );
  const n = images[0].width / 8,
    size = n * n,
    lanes = urls.length;
  const data = new Uint8Array(size * 48 * lanes);
  const canvas = document.createElement('canvas');
  canvas.width = n * 8;
  canvas.height = n * 6;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  images.forEach((img, lane) => {
    c.drawImage(img, 0, 0);
    const p = c.getImageData(0, 0, n * 8, n * 6).data;
    let dst = lane;
    for (let f = 0; f < 48; f++)
      for (let y = 0; y < n; y++) {
        let s = 4 * ((n * (f >> 3) + y) * 8 * n + (f % 8) * n);
        for (let x = 0; x < n; x++, s += 4, dst += lanes) data[dst] = p[s];
      }
  });
  const t = new T.Data3DTexture(data, n, n, 48);
  t.format = lanes === 1 ? T.RedFormat : T.RGFormat;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
  t.needsUpdate = true;
  slot.value = t;
}
export const thermal = {
  refraction: { value: null },
  jetToLocal: { value: new T.Matrix4() },
  nozzles: { value: new T.Vector4() },
  engineTime: { value: 0 },
};
export const motionReady = Promise.all([
  readField(polish, film),
  volume(caustic, [bright]),
  volume(thermal.refraction, [dx, dy]),
  volume(flutter, [folds]),
  volume(runoff, [water]),
]);

export function hotAir(jet, station, power, time, eye) {
  const u = thermal;
  u.engineTime.value = time;
  u.nozzles.value.w = 0;
  if (!station || power < 0.035 || !jet.visible || eye.position.distanceTo(jet.position) > 195) return;
  jet.updateWorldMatrix(true, false);
  const [x, y, z, r] = station;
  u.jetToLocal.value.copy(jet.matrixWorld).invert();
  u.jetToLocal.value.elements[13] -= y;
  u.jetToLocal.value.elements[14] -= z;
  u.nozzles.value.set(x, r, 4.7 + power * 13, power);
}

export const heatGLSL = /* glsl */ `
uniform highp sampler3D refraction;
uniform mat4 jetToLocal;
uniform vec4 nozzles;
uniform float engineTime;
// Closest approach to each expanding exhaust in jet space. Integrate only
// between the eye and the first opaque surface, including a tail-on view.
vec2 heatRay(vec3 o,vec3 v,float limit,float side,out float entry){
  o.x-=side*nozzles.x;
  float r=nozzles.y,L=nozzles.z,p=nozzles.w;
  float vz=abs(v.z)<.00001?.00001:v.z;
  vec2 ends=(vec2(.02,L)-o.z)/vz;
  float lo=max(0.,min(ends.x,ends.y)), hi=min(limit,max(ends.x,ends.y));
  entry=lo;
  if(hi<=lo)return vec2(0.);
  float cross2=max(.00001,dot(v.xy,v.xy));
  float mid=clamp(-dot(o.xy,v.xy)/cross2,lo,hi);
  float lateral=length(o.xy+v.xy*mid);
  if(lateral>r+L*.19)return vec2(0.);
  float span=(r+.122*(o.z+v.z*mid))*1.8*inversesqrt(cross2);
  lo=max(lo,mid-span);hi=min(hi,mid+span);
  entry=lo;
  float stepD=(hi-lo)*.2;
  vec2 bend=vec2(0.);
  for(int i=0;i<5;i++){
    float d=lo+(float(i)+.5)*stepD;
    vec3 q=o+v*d;
    float k=q.z/L;
    float width=r*.91+.106*q.z;
    q.y-=.43*k*k;
    float rr=length(q.xy)/width;
    float density=(1.-smoothstep(.25,1.32,rr))*(1.-smoothstep(.15,1.,k))*smoothstep(.01,.42,q.z);
    vec3 uv=vec3((q.z-.6*q.x)*.26,(q.y+.71*q.x)*.38+side*.31,engineTime*(.38+.49*p)+side*.18);
    vec2 eddy=textureLod(refraction,uv,0.).rg-.5;
    bend+=eddy*density*min(1.,stepD/(.51*r))*smoothstep(.0,.51,d);
  }
  return bend*(.0012+.0045*p);
}
vec2 refracted(vec2 uv,float depth){
 if(nozzles.w==0.) return uv;
 mat4 local=jetToLocal*eyeToHull;
 vec3 dir=vec3((uv*2.-1.+lens.zw)/lens.xy,-1.);
 float scale=length(dir);
 vec3 v=mat3(local)*(dir/scale);
 float first,second;
 vec2 disp=heatRay(local[3].xyz,v,depth*scale,1.,first);
 if(nozzles.x>0.){
    vec2 other=heatRay(local[3].xyz,v,depth*scale,-1.,second);
    if(dot(other,other)>dot(disp,disp))first=second;
    disp+=other;
 }
 vec2 warped=uv+clamp(disp*lens.xy*.5,vec2(-.009),vec2(.009));
 if(dot(disp,disp)<1.e-14||rangeAt(warped)*scale<first) return uv;
 return warped;
}
`;
