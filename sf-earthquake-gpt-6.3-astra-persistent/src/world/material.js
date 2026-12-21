import * as T from 'three';
import {Batch} from '../geometry.js';
import {air,output} from './air.js';
export {Batch};
const yAxis=new T.Vector3(0,1,0);
export const yaw=a=>new T.Quaternion().setFromAxisAngle(yAxis,a);
export const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);

export function painted(shared,{facades=false,ship=false}={}){
  return new T.ShaderMaterial({
    uniforms:shared,vertexColors:true,side:facades?T.FrontSide:T.DoubleSide,
    vertexShader:`
      varying vec3 tint;
      varying vec3 world;
      varying vec3 local;
      varying vec3 face;
      void main(){
        local=position;
        world=(modelMatrix*vec4(position,1.)).xyz;
        face=normalize(mat3(modelMatrix)*normal);
        tint=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      ${ship?'uniform sampler2D freightMark;':''}
      varying vec3 tint;
      varying vec3 world;
      varying vec3 local;
      varying vec3 face;
      void main(){
        vec3 N=normalize(face)*(gl_FrontFacing?1.:-1.);
        float lambert=sat(dot(N,sunVector));
        vec3 V=normalize(cameraPosition-world);
        vec3 halfVec=normalize(V+sunVector);
        vec3 fill=mix(vec3(.179,.192,.239),vec3(.551,.637,.793),N.y*.5+.5);
        vec3 color=tint*(fill+vec3(1.487,.961,.521)*lambert);
        color+=pow(sat(dot(N,halfVec)),74.)*vec3(.35,.214,.145)*lambert;
        ${facades?`
        if(abs(N.y)<.31 && world.y>10.){
          float band=fract(world.y*.327);
          float row=mix(.725,1.,smoothstep(.16,.21,band)*smoothstep(.91,.89,band));
          color*=mix(row,.90,smoothstep(.21,.8,fwidth(band)));
          color+=vec3(.107,.081,.049)*pow(sat(dot(N,halfVec)),8.);
        }`:''}
        ${ship?`
        vec3 grain=texture2D(front,vec2(local.x+local.z,local.y*1.3)*.012).rgb;
        color*=mix(.81,1.14,grain.r)*(.39+.61*smoothstep(-.4,3.,world.y));
        float dist=distance(world,cameraPosition);
        float lod=1.-smoothstep(88.,388.,dist);
        bool container=local.y>11.16&&local.y<31.5&&abs(N.y)<.2&&(local.x< -85.||local.x> -65.)&&local.x<95.;
        if(container){
          vec2 spacing=vec2(13.05,2.65);
          vec2 q=vec2(local.x+113.525,local.y-11.18);
          vec2 panel=mod(q,spacing);
          float type=fract(sin(dot(floor(q/spacing),vec2(10.713,81.279)))*24.619);
          float rib=abs(fract((local.x+local.z)*3.74)-.5);
          float rim=smoothstep(.023,.151,min(panel.y,2.65-panel.y));
          color*=mix(.67,1.,rim)*(.852+.31*lod*(smoothstep(.061,.147,rib)-.52));
          vec2 uv=vec2((panel.x-5.69)*sign(local.z)/6.1+.5,(panel.y-.39)/1.84);
          float mark=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
          vec2 label=vec2((floor(type*4.)+sat(uv.x))*.25,.5+sat(uv.y)*.5);
          float stencil=texture2D(freightMark,label).a;
          float wear=.61+.65*grain.r;
          color+=vec3(.216,.202,.166)*stencil*mark*step(.391,fract(type*2.478))*lod*wear;
          float id=step(11.3,panel.x)*step(panel.x,12.34)*step(1.6,panel.y)*step(panel.y,2.21);
          color+=vec3(.178,.168,.144)*id*step(.25,fract(panel.y*6.5))*lod;
          color*=.89+.211*grain.b;
          if(abs(N.x)>.7)color*=.7+.34*step(.074,fract(local.z*1.52));
        }
        if(abs(local.z)>18.8&&local.y>1.7&&local.y<10.4&&abs(local.x+6.)<61.){
          vec2 label=vec2((local.x+6.)*sign(local.z)/87.+.5,.5*sat((local.y-2.)/7.2));
          float lettering=texture2D(freightMark,label).a;
          color=mix(color,vec3(.637,.621,.57)*(fill+vec3(1.2,.74,.436)*lambert),lettering*.876);
          float scuff=texture2D(front,vec2(local.x*.041+grain.r*.0028,local.y*.0032)).g;
          color+=vec3(.071,.028,.008)*smoothstep(.62,.97,scuff);
          color*=1.-.26*smoothstep(9.05,10.3,local.y);
        }
        if(local.x>92.&&local.y<8.&&abs(N.z)>.5){
          float draft=(1.-smoothstep(.17,.33,abs(local.x-99.1)))*step(.56,fract(local.y*2.16));
          color+=vec3(.53,.46,.35)*draft;
        }`:''}
        gl_FragColor=vec4(haze(color,world),1.);
        ${output}
      }`
  });
}
export function merged(parent,name,batch,material){
  const mesh=new T.Mesh(batch.geo(),material);
  mesh.name=name;
  parent.add(mesh);
  return mesh;
}
