import {smooth} from './form.js';

// Ankle path and contact occlusion share one stride phase. The simulation
// integrates strides so changing speed never rewinds the gait cycle.
export function phaseOf(a,t){
  const distance=a.distance??(t-(a.since||0))*Math.abs(a.speed??3.42);
  return (a.strides??distance/2.17)+(a.id||0)*.417;
}
export const runBlend=a=>smooth(1.65,3.2,Math.abs(a.speed??3.42));
export const movement=a=>smooth(.04,.935,Math.abs(a.speed??3.42));

export const ankleMotion=/* glsl */`
vec3 footPath(float stride,float running,float moving){
  const float pi=3.14159265;
  float lengthOfStride=mix(1.442,2.17,running);
  float stance=mix(.524,.348,running);
  float swing=clamp((stride-stance)/(1.-stance),0.,1.);
  float reach=.5*lengthOfStride*stance;
  float along=stride<stance?stride*lengthOfStride-reach:
     reach*cos(swing*pi)+mix(.074,.176,running)*sin(swing*2.*pi);
  float high=sin(pi*swing)*mix(.078,.351-.206*swing,running);
  return vec3(.091+high*moving,along*moving,swing);
}
`;
