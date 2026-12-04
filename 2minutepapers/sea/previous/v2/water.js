import * as THREE from 'three';
import {random,NOISE_GLSL} from './shore.js';
export const WAVE_GLSL=NOISE_GLSL+`
uniform float uTime;uniform float uSwell;
float bedHeight(vec2 p){return -.45-p.y*.16+max(0.,-p.y-2.5)*.20;}
float waveHeight(vec2 p){
 float phase=p.y*.65+uTime*1.05+p.x*.065;
 float swell=sin(phase)*.68+sin(phase*2.-.65)*.22;
 float shore=1.-smoothstep(-3.8,-.5,p.y);
 float ripples=sin(p.x*3.4+p.y*2.3+uTime*2.2)*.026+sin(p.y*6.2-p.x*2.1+uTime*3.0)*.023;
 float chop=(noise3(vec3(p*3.,uTime*.4))-.5)*.23*shore;
 float r1=length(p-vec2(-2.9,-1.5)),r2=length(p-vec2(-.4,2.2));
 chop+=sin(r1*7.-uTime*4.)*exp(-r1*.75)*.22+sin(r2*8.-uTime*4.3)*exp(-r2*1.5)*.13;
 return .12+uSwell*(swell*(1.-shore*.53)+ripples+chop);
}
vec3 surfacePoint(vec2 p){return vec3(p.x,waveHeight(p),p.y);}
`;
export function buildWater(scene,obstacles,environment,pixelRatio){
 const rocks=Array.from({length:24},(_,i)=>obstacles[i]||new THREE.Vector4(100,100,0,0));
 const uniforms={uTime:{value:2.4},uSwell:{value:1},uFoam:{value:1},uRocks:{value:rocks},uEnvironment:{value:environment},uPixelRatio:{value:pixelRatio}};
 const waterMaterial=new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,
 vertexShader:WAVE_GLSL+`varying vec3 vPosition;void main(){vPosition=surfacePoint(position.xz);gl_Position=projectionMatrix*modelViewMatrix*vec4(vPosition,1.);}`,
 fragmentShader:WAVE_GLSL+`
 uniform float uFoam;uniform vec4 uRocks[24];uniform samplerCube uEnvironment;varying vec3 vPosition;
 float fineHeight(vec2 p){
  vec2 q=p+vec2(uTime*.07,-uTime*.17);
  return noise3(vec3(q*14.,1.))*.006+noise3(vec3(q*37.,2.))*.0028+sin(q.y*93.+sin(q.x*43.))*.0007;
 }
 void main(){
  vec2 p=vPosition.xz;float y=vPosition.y,bed=bedHeight(p);
  if(y<bed+.012)discard;
  float dx=(waveHeight(p+vec2(.018,0.))-waveHeight(p-vec2(.018,0.)))/.036;
  float dz=(waveHeight(p+vec2(0.,.018))-waveHeight(p-vec2(0.,.018)))/.036;
  float microX=(fineHeight(p+vec2(.008,0.))-fineHeight(p-vec2(.008,0.)))/.016;
  float microZ=(fineHeight(p+vec2(0.,.008))-fineHeight(p-vec2(0.,.008)))/.016;
  vec3 normal=normalize(vec3(-dx-microX,1.,-dz-microZ));
  vec3 view=normalize(cameraPosition-vPosition),reflection=reflect(-view,normal);
  float fresnel=.025+.975*pow(1.-max(dot(view,normal),0.),5.);
  float depth=max(0.,y-bed);
  vec3 sea=mix(vec3(.055,.12,.135),vec3(.007,.025,.039),smoothstep(.1,2.4,depth));
  vec3 sky=mix(vec3(.035,.045,.065),vec3(.27,.32,.35),smoothstep(-.05,.65,reflection.y));
  vec3 reflected=textureCube(uEnvironment,reflection).rgb;
  sky=mix(sky,reflected,.23);
  vec3 col=mix(sea,sky,clamp(fresnel*.9+.19,0.,1.));
  vec3 sunDir=normalize(vec3(-.45,1.,-.35));
  float spec=pow(max(dot(reflect(-sunDir,normal),view),0.),230.);
  float wideSpec=pow(max(dot(reflect(-sunDir,normal),view),0.),26.);
  col+=vec3(1.,.96,.84)*(spec*1.9+wideSpec*.15);
  vec2 flow=p+vec2(sin(p.y*.8)*.18,uTime*.34);
  float cell=fbm(vec3(flow*7.,1.));
  float filaments=1.-smoothstep(.035,.11,abs(cell-.49));
  float fine=noise3(vec3(flow*76.,2.));
  float shallow=1.-smoothstep(.05,.95,depth);
  float shoreMask=(1.-smoothstep(-2.,2.,p.y));
  float foam=shallow*(.15+filaments*.7)*shoreMask;
  float turbulence=0.;float shadow=1.;
  for(int i=0;i<24;i++){
   vec2 delta=p-uRocks[i].xy;float dist=length(delta)-uRocks[i].z;
   float ring=1.-smoothstep(.03,.55,dist);
   float wake=exp(-abs(delta.x)*3.2)*exp(-abs(delta.y+.4)*1.3);
   float breaking=.55+.45*sin(uTime*1.05+uRocks[i].y*.65);
   turbulence=max(turbulence,(ring*.8+wake*.5)*breaking);
   shadow*=1.-.18*exp(-length(delta-vec2(.3,.4))*2.5)*step(0.,dist);
  }
  foam=max(foam,turbulence*(.22+filaments*.62));
  float ridge=pow(max(sin(p.y*.65+uTime*1.05+p.x*.065+.6),0.),18.);
  foam=max(foam,ridge*(.05+.18*shoreMask)*smoothstep(.45,.65,cell));
  foam=clamp(foam*uFoam*(.65+fine*.6),0.,.94);
  col*=shadow;
  col=mix(col,vec3(.76,.79,.77),foam);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const waterGeo=new THREE.PlaneGeometry(10,18,210,390);waterGeo.rotateX(-Math.PI/2);
 const surface=new THREE.Mesh(waterGeo,waterMaterial);surface.renderOrder=2;scene.add(surface);
 // Each cut face uses the same height equation as the surface and the same sloping seabed.
 const sidePos=[],uv=[];
 for(let side=0;side<4;side++)for(let i=0;i<390;i++){
  const pt=u=>side===0?[-5+10*u,9]:side===1?[5,9-18*u]:side===2?[5-10*u,-9]:[-5,-9+18*u];
  const a=pt(i/390),b=pt((i+1)/390);
  for(const [p,top]of[[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]]){sidePos.push(p[0],0,p[1]);uv.push(side,top);}
 }
 const sideGeo=new THREE.BufferGeometry();sideGeo.setAttribute('position',new THREE.Float32BufferAttribute(sidePos,3));sideGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 const sides=new THREE.Mesh(sideGeo,new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,
 vertexShader:WAVE_GLSL+`varying vec3 vPosition;varying float vTop;void main(){vTop=uv.y;vPosition=position;vPosition.y=mix(bedHeight(position.xz)+.02,max(bedHeight(position.xz)+.02,waveHeight(position.xz)),uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(vPosition,1.);}`,
 fragmentShader:WAVE_GLSL+`varying vec3 vPosition;varying float vTop;void main(){if(waveHeight(vPosition.xz)<bedHeight(vPosition.xz)+.025)discard;vec3 col=mix(vec3(.002,.009,.016),vec3(.015,.064,.079),pow(vTop,3.));gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>}`
 }));sides.renderOrder=2;scene.add(sides);
 // Spray and whitewater are world-space particles; they remain 3D when the viewer orbits.
 const sprayCount=10000,positions=[],seeds=[],emitters=[];
 const splashRocks=obstacles.filter(r=>r.y>-3.9);
 for(let i=0;i<sprayCount;i++){
  const rock=splashRocks[i%splashRocks.length];positions.push(0,0,0);seeds.push(random(),random(),random(),random());emitters.push(rock.x,rock.y,rock.z,rock.w);
 }
 const sprayGeo=new THREE.BufferGeometry();sprayGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));sprayGeo.setAttribute('aSeed',new THREE.Float32BufferAttribute(seeds,4));sprayGeo.setAttribute('aEmitter',new THREE.Float32BufferAttribute(emitters,4));
 const sprayMaterial=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:WAVE_GLSL+`
 uniform float uFoam;uniform float uPixelRatio;attribute vec4 aSeed;attribute vec4 aEmitter;varying float vAlpha;
 void main(){
  float life=.9+aSeed.z*1.2,age=mod(uTime+aSeed.w*15.,life);
  float birth=uTime-age;float impact=pow(max(sin(aEmitter.y*.65+birth*1.05+.6),0.),2.);
  float angle=aSeed.x*6.2831853;vec2 radial=vec2(cos(angle),sin(angle));
  vec2 start=aEmitter.xy+radial*aEmitter.z*.8;
  float initialY=max(bedHeight(start)+.12,waveHeight(start));
  float power=(1.4+aSeed.y*4.0)*impact*uSwell;
  vec3 pos=vec3(start.x,initialY,start.y)+vec3(radial.x*.6*age,power*age-2.8*age*age,radial.y*.5*age-age*.45);
  float alive=step(waveHeight(pos.xz)-.02,pos.y)*step(bedHeight(pos.xz),pos.y);
  vAlpha=(1.-age/life)*impact*alive*uFoam*(.5+aSeed.z*.45);
  vec4 mv=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp((1.3+aSeed.y*3.4)*uPixelRatio*24./-mv.z,1.,9.);
 }`,
 fragmentShader:`varying float vAlpha;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vAlpha<.01)discard;gl_FragColor=vec4(.87,.89,.86,vAlpha*(1.-smoothstep(.1,.5,d)));}`
 });
 const spray=new THREE.Points(sprayGeo,sprayMaterial);spray.frustumCulled=false;spray.renderOrder=3;scene.add(spray);
 const foamPositions=[],foamSeeds=[];
 for(let i=0;i<42000;i++){foamPositions.push(-4.98+random()*9.96,0,-4.8+random()*13.7);foamSeeds.push(random(),random(),random());}
 const foamGeo=new THREE.BufferGeometry();foamGeo.setAttribute('position',new THREE.Float32BufferAttribute(foamPositions,3));foamGeo.setAttribute('aSeed',new THREE.Float32BufferAttribute(foamSeeds,3));
 const foamMat=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:WAVE_GLSL+`
 uniform float uFoam;uniform float uPixelRatio;uniform vec4 uRocks[24];attribute vec3 aSeed;varying float vAlpha;
 void main(){
  vec2 p=position.xz;p.x+=sin(uTime*.2+aSeed.x*6.)*.07;p.y+=sin(uTime*.6+aSeed.y*6.)*.12;
  float h=waveHeight(p),depth=h-bedHeight(p);
  float white=(1.-smoothstep(.05,.9,depth))*(1.-smoothstep(-1.,2.,p.y));
  for(int i=0;i<24;i++){
   float d=length(p-uRocks[i].xy)-uRocks[i].z;float wake=exp(-abs(p.x-uRocks[i].x)*3.)*exp(-abs(p.y-uRocks[i].y+.7)*1.2);
   white=max(white,((1.-smoothstep(.05,.65,d))*.8+wake*.5)*(.6+.4*sin(uTime*1.05+uRocks[i].y*.65)));
  }
  float pattern=fbm(vec3(p*8.+vec2(0.,uTime*.3),1.));
  float gate=step(aSeed.z*.85,white)*step(abs(pattern-.5),.14);
  vAlpha=gate*step(.04,depth)*uFoam*(.2+aSeed.y*.45);
  vec4 mv=modelViewMatrix*vec4(p.x,h+.018,p.y,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((.6+aSeed.x*1.5)*uPixelRatio*22./-mv.z,.65,4.);
 }`,
 fragmentShader:`varying float vAlpha;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vAlpha<.01)discard;gl_FragColor=vec4(.81,.85,.83,vAlpha*(1.-d));}`
 });
 const foam=new THREE.Points(foamGeo,foamMat);foam.renderOrder=3;foam.frustumCulled=false;scene.add(foam);
 // Larger, low-opacity droplets form the soft spray veil visible in the reference.
 const mistMaterial=new THREE.ShaderMaterial({uniforms,vertexShader:sprayMaterial.vertexShader,fragmentShader:sprayMaterial.fragmentShader,transparent:true,depthWrite:false});
 mistMaterial.vertexShader=mistMaterial.vertexShader.replace('(.5+aSeed.z*.45)','(.045+aSeed.z*.075)').replace('(1.3+aSeed.y*3.4)','(7.+aSeed.y*10.)').replace('1.,9.','2.,24.');
 const mist=new THREE.Points(sprayGeo,mistMaterial);mist.frustumCulled=false;mist.renderOrder=4;scene.add(mist);
 return {uniforms,surface,spray,foam};
}
