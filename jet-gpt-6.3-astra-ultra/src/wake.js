import {condensation} from './condensation.js';
import {waterFilm} from './rain.js';
import {sprayFans} from './spray.js';
import * as T from 'three';
import {mesh,rng,smooth} from './math.js';
import {sprayState,events} from './flight.js';
import {exhaust} from './exhaust.js';
import {sunDir} from './sky.js';
import {turbulence} from './haze.js';

// Sprays and vortices live at earlier positions on the same track. There is
// no listener, camera or view switch in the emission calculation.
export function wake(scene,jet){
 const fans=sprayFans(scene),flame=exhaust(jet),rand=rng(7489);
 const count=921;
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 const centers=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
 const pack=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('centre',centers);geo.setAttribute('vars',pack);geo.instanceCount=count;
 const seed=Float32Array.from({length:count*7},()=>rand());
 const spray=mesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{flow:{value:turbulence()},sun:{value:sunDir}},
    vertexShader:`attribute vec4 centre,vars;varying vec2 xy;
     varying float depth,height; varying vec4 attrib;varying vec3 ray;
     void main(){
      if(centre.w<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec4 w=viewMatrix*vec4(centre.xyz,1.);
      ray=normalize(centre.xyz-cameraPosition);
      depth=-w.z;xy=uv-.5;attrib=vars;
      mat2 spin=mat2(cos(vars.y),sin(vars.y),-sin(vars.y),cos(vars.y));
      vec2 d=spin*(position.xy*centre.w*vec2(1.,vars.z));
      height=centre.y+d.x*viewMatrix[1][0]+d.y*viewMatrix[1][1];
      w.xy+=d;gl_Position=projectionMatrix*w;
     }`,
    fragmentShader:`uniform highp sampler3D flow;uniform vec3 sun;
      varying vec2 xy;varying float depth,height;varying vec4 attrib;varying vec3 ray;
      void main(){
       float r=length(xy)*2.;if(height<.01||r>=1.||depth<.153)discard;
       vec3 p=vec3(xy*.48,attrib.w*2.6)+attrib.y*2.;
       float v=.7*textureLod(flow,p,0.).r+.3*textureLod(flow,p*3.27,0.).g;
       float a=pow(1.-r,1.58)*smoothstep(.236,.771,v)*attrib.x*smoothstep(.0,.11,height);
       float key=pow(max(0.,dot(ray,sun)),4.);
       vec3 c=(vec3(.55,.592,.629)+vec3(.668,.382,.142)*key)*(.68+.63*v+.26*xy.y);
       gl_FragColor=vec4(c,a*smoothstep(.097,.74,depth));
      }`}),scene);
 spray.userData.noProbe=true;spray.frustumCulled=false;spray.renderOrder=8;
 const src={};
 function water(t){
   spray.visible=t<8.1;
   if(!spray.visible)return;
   for(let i=0;i<count;i++){
     const j=i*7,phase=seed[j],a=seed[j+1],b=seed[j+2],c=seed[j+3],d=seed[j+4],e=seed[j+5],h=seed[j+6];
     const sign=i%2===0?1:-1,main=i<339,nose=i>=339&&i<425,tyre=nose||main;
     const life=tyre?1.31:2.14;
     const age=(t+phase*life)%life,emitted=t-age;
     const cut=main?events.mainsOff:nose?events.frontOff:6.13;
     if(emitted>cut||emitted< -1.96){centers.setW(i,0);continue;}
     sprayState(emitted,src);
     const omega=age/life;
     const contact=tyre?smooth(0,.16,(main?src.mainLoad:src.noseLoad*5)+.061):smooth(5.82,.73,src.y);
     const weight=(1-omega)**1.83*smooth(0,.065,age)*contact;
     if(weight<.001){centers.setW(i,0);continue;}
     let x,y,z,w,density;
     if(tyre){
       // Small droplets initially share vehicle momentum, then drag and
       // entrained air carry them back into two low fans.
       x=src.x+(nose?6.04:0)+src.vx*(1-Math.exp(-age*9))*.023-age*(6.2+4.23*b);
       y=.035+age*(1.28+6.33*c)/(1+age*1.9)+.084*Math.sin(9*age+31*h);
       z=(nose?.076:1.82)*sign+(a-.38)*sign*(.45+age*5.51);
       w=.4+age*(3.16+6.2*h);
       const pool=.22+1.34*waterFilm(src.x+(nose?6.04:0),nose?0:1.82*sign);
       density=weight*pool*(nose?.72:1.17);
     }else{
       // Ground-hugging mist entrained behind the hot jet breaks into
       // vortices and is left behind as the aircraft climbs.
       x=src.x-6.86-7.9*(1-Math.exp(-13*age))-(8+4*a)*age;
       z=sign*(1.09+.83*(d-.5)+(2.15+6.3*b)*age);
       y=.139+.73*d+age*(.32+2.77*c)+.16*Math.sin(e*18+4.13*age);
       w=(1.8+10.16*age)*(.66+.81*e);
       density=weight*.251*smooth(6.09,5.14,emitted)*smooth(1.,-5.9,x);
     }
     centers.setXYZW(i,x,y,z,w);
     pack.setXYZW(i,density,(e-.5)*.32+omega*(h-.5)*.64,.319+d*.41,a*.79+.146*age);
   }
   centers.needsUpdate=pack.needsUpdate=true;
 }
 const vortex=condensation(scene,jet);
 return (t,plane,wall,shutter)=>{fans(t,plane,shutter);flame(plane,wall);water(t);vortex(t,plane,wall)};
}
