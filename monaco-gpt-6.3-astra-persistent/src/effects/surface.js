// World-space motion around the surveyed circuit. The nearest station is
// local to the source vehicle so the tunnel roof cannot catch a tire mark.
import {sample} from '../track.js';

const {abs,max,min,sign}=Math;
export const sat=x=>max(0,min(1,x));

export function project(dst,s,x,z){
  sample(s,dst);
  for(let i=0;i<2;i++){
    const dx=x-dst.x,dz=z-dst.z;
    const d=dx*dst.rx+dz*dst.rz;
    const step=(dx*dst.tx+dz*dst.tz)/max(.45,1-d*dst.k);
    if(abs(step)<.0002)break;
    sample(s+=step,dst);
  }
  dst.station=s;
  dst.d=(x-dst.x)*dst.rx+(z-dst.z)*dst.rz;
  const height=dst.kerb===sign(dst.d)?sat((abs(dst.d)-dst.half+.93)/.93)*.076:0;
  dst.ground=dst.y+dst.bank*dst.d+(height>0?height+.018:0);
  return dst;
}

export function axes(frame,c){
  const r=sample(c.s,frame);
  const u=Math.cos(c.yaw),v=Math.sin(c.yaw);
  r.ax=r.tx*u+r.rx*v;r.az=r.tz*u+r.rz*v;
  r.ox=r.x+r.rx*c.d;r.oz=r.z+r.rz*c.d;
  return r;
}

export function socket(out,r,s,x,fwd){
  out.x=r.ox+r.ax*fwd-r.az*x;
  out.z=r.oz+r.az*fwd+r.ax*x;
  const p=project(ground,s+fwd,out.x,out.z);
  out.y=p.ground;
  out.s=p.station;
  return out;
}
const ground={};

const before={},after={};
export function rail(dst,s,side,h){
  // The boards join at whole metre chords, including through the hairpin.
  // Match both endpoints to keep a long scuff flush with the actual panel.
  const i=Math.floor(s),u=s-i;
  const a=sample(i,before),b=sample(i+1,after);
  const x=(a.half-.009)*side,z=(b.half-.009)*side;
  dst.x=(a.x+x*a.rx)*(1-u)+(b.x+z*b.rx)*u;
  dst.y=(a.y+x*a.bank)*(1-u)+(b.y+z*b.bank)*u+h;
  dst.z=(a.z+x*a.rz)*(1-u)+(b.z+z*b.rz)*u;
  dst.s=s;
  return dst;
}
