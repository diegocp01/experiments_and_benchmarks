// Sampled arrival time, local strength, crosswind and spread of the wake.
// Vertices look up the same wind field used for camera and crowd animation.
import * as T from 'three';
import {propagation} from './response.js';
let field;
export function windTexture(){
 if(field)return field;
 const width=296,height=84,map=new Uint16Array(width*height*4);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const p=propagation(i*2.5-458,0,(j-41.5)*2);
   const offset=(j*width+i)*4;
   map[offset]=T.DataUtils.toHalfFloat(p.wash);
   map[offset+1]=T.DataUtils.toHalfFloat(p.force);
   map[offset+2]=T.DataUtils.toHalfFloat(p.tilt);
   map[offset+3]=T.DataUtils.toHalfFloat(p.duration);
 }
 field=new T.DataTexture(map,width,height,T.RGBAFormat,T.HalfFloatType);
 field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
 return field;
}
export const breeze=`
uniform sampler2D flowField;
uniform float simTime,airTime;
float cell(float u){return exp(-u*u);}
float wakeProfile(float u){
 return smoothstep(0.,.32,u)*(.68*cell((u-.38)/.415)+.41*cell((u-.82)/.81)+.14*cell((u-1.92)/1.05));
}
vec3 localWind(vec2 point){
 vec4 parcel=textureLod(flowField,(point+vec2(459.25,84.))/vec2(740.,168.),0.);
 float u=simTime-parcel.r;
 float g=wakeProfile(u/parcel.w)*parcel.g*(1.-smoothstep(261.,312.,point.x))*smoothstep(-483.,-429.,point.x);
 float a=dot(point,vec2(.31,-.36))+2.64*airTime,b=dot(point,vec2(.77,.23))+6.27*airTime;
 float swirl=sin(a)+.47*sin(2.45*a-b)+.18*sin(3.7*b+2.3*a);
 float dir=parcel.b+(.15+.11*g)*swirl+.075*cos(18.3*u+point.y);
 float speed=g*(15.4+2.1*sin(b)+1.9*cos(a*2.2-b)+1.3*sin(u*22.+point.y));
 return vec3(-3.48+.69*sin(a*.53)-cos(dir)*speed,.61+.42*sin(b*.33)+sin(dir)*speed,g);
}
`;
