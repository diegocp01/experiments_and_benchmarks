// At screen sizes of a few dozen pixels a second full-resolution scene would
// spend most of its work on sub-pixel details. Trace a compact proxy of the
// airshow jet from each screen's actual orientation instead. Tilting a phone,
// losing the subject or swinging the tripod changes its picture immediately.
import * as T from 'three';
import {v3,mesh,clamp} from './math.js';
import {gustAt,listeners} from './response.js';
const frame={
    position:{value:v3()},rotation:{value:new T.Matrix3()},
    clock:{value:0},dust:{value:0}
};
const tr=new T.Matrix4();
export function finderFrame(f,t){
  frame.position.value.copy(f.pos);
  frame.rotation.value.setFromMatrix4(tr.makeRotationFromQuaternion(f.orientation)).transpose();
  frame.clock.value=t;
  frame.dust.value=clamp(gustAt(t,listeners[1].p));
}
export function finder(parent,x,y,z,w,h,stand=false){
 const lens=stand?.621:w>h?.596:1.232;
 const m=new T.ShaderMaterial({uniforms:{
   stamp:frame.clock,modelEye:frame.position,craft:frame.rotation,haze:frame.dust,
   aperture:{value:new T.Vector2(lens*w/h,lens)}
 },
 vertexShader:`
     varying vec3 origin,ray,eyeDirection;
     varying vec2 coord;
     uniform vec2 aperture;
     void main(){
       vec3 a=vec3((uv-.5)*aperture,-1.);
       vec4 p=modelMatrix*vec4(position,1.);
       ray=mat3(modelMatrix)*a;
       origin=modelMatrix[3].xyz;
       eyeDirection=cameraPosition-p.xyz;
       coord=uv;
       gl_Position=projectionMatrix*viewMatrix*p;
     }`,
 fragmentShader:`
    varying vec2 coord;
    varying vec3 origin,ray,eyeDirection;
    uniform vec3 modelEye;
    uniform mat3 craft;
    uniform float stamp,haze;
    float lobe(vec3 o,vec3 d,vec3 r){
      vec3 u=o/r,v=d/r;
      float k=dot(u,v)/dot(v,v);
      vec3 e=u-v*min(k,0.);
      return 1.-smoothstep(.69,1.29,dot(e,e));
    }
    void main(){
       vec3 d=normalize(ray);
       vec3 o=craft*(origin-modelEye),look=craft*d;
       // The horizon and silhouette rotate with the physical device.
       float peak=.034+.016*cos(d.z*25.)+.014*sin(d.x*18.4);
       vec3 c=mix(vec3(.477,.523,.639),vec3(.029,.111,.297),smoothstep(.024,.78,d.y));
       c+=vec3(.49,.224,.092)*pow(max(0.,dot(d,vec3(-.379,.165,-.925))),8.);
       c=mix(c,vec3(.071,.102,.158),1.-smoothstep(peak-.016,peak+.015,d.y));
       c=mix(c,vec3(.129,.097,.059),1.-smoothstep(-.035,.012,d.y));
       if(origin.x>80.){
          float band=abs(d.z-.0018);
          float width=max(.0,-d.y*12.8);
          if(d.x<.0&&band<width)c=mix(vec3(.075,.071,.079),vec3(.82,.65,.38),1.-smoothstep(.006,.017,band));
       }
       float hull=lobe(o-vec3(1.3,2.46,0.),look,vec3(9.43,1.,1.45));
       for(int j=0;j<2;j++){
         float s=j==0?-1.:1.;
         hull=max(hull,lobe(o-vec3(-1.57,2.53,s*3.22),look,vec3(2.53,.341,4.19)));
         hull=max(hull,lobe(o-vec3(-4.71,3.97,s*2.147),look,vec3(1.79,1.74,.413)));
       }
       c=mix(c,vec3(.026,.037,.051),hull);
       c+=vec3(1.77,1.53,.995)*lobe(o-vec3(6.12,1.16,0.),look,vec3(.522));
       if(origin.x>80.)c=mix(c,vec3(.446,.298,.148),haze*.735);
       vec2 uv=abs(coord-.5);
       vec2 focus=abs(uv-vec2(.171,.221));
       float mark=(1.-smoothstep(.0,.016,min(focus.x,focus.y)))*(1.-step(.103,max(focus.x,focus.y)));
       c+=vec3(.298,.371,.363)*mark;
       c*=1.-.36*step(.408,uv.y);
       c+=vec3(.17)*step(.856,coord.y)*step(coord.x,.37)*step(.61,fract(coord.x*25.1));
       float red=1.-smoothstep(.041,.071,length((coord-vec2(.9,.839))*vec2(1.,.67)));
       c=mix(c,vec3(1.32,.017,.009),red*step(.194,fract(stamp*1.2+.47)));
       c+=vec3(.059,.077,.116)*pow(1.-abs(dot(d,normalize(eyeDirection))),2.);
       gl_FragColor=vec4(c*.532,1.);
    }`});
 const display=mesh(new T.PlaneGeometry(w,h),m,parent,x,y,z);
 if(stand)display.rotation.y=Math.PI/2;
 return display;
}
