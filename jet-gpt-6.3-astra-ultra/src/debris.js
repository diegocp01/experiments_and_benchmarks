import {depthMetric} from './depth.js';
import * as T from 'three';
import {rng,mesh,clamp,smooth} from './math.js';
import {propagation,windAt} from './response.js';

// Integrate short-lived flecks once. At run time a scrub is just interpolation
// along a trajectory. Stone chips collide, dust and chaff shed momentum to air.
export function grit(seed=91558,contacts){
 const random=rng(seed),r=(a,b)=>a+(b-a)*random();
 const n=3984,dt=1/90,life=2.09,frames=Math.ceil(life/dt),out={};
 const paths=new Float32Array(n*frames*3),species=new Float32Array(n*4);
 const pieces=[],contact={};
 for(let i=0;i<n;i++){
   const earth=i<2216||i>=2848,pebble=i%11===0,straw=i%19===0&&!pebble;
   let x=earth?r(93,122):r(-7,41),z=earth?r(-8,8):r(26,34),y=.009;
   if(i>=2848){x=r(103,118);z=r(-5.4,5.4);}
   const spot=propagation(x,y,z);
   const radius=pebble?r(.006,.018):straw?r(.029,.088):r(.0015,.0112);
   const start=spot.wash+.022+random()**1.53*(i>=2848?.64:1.17);
   const curl=r(0,6.28),lift=r(.43,1.63),drag=pebble?.105:straw?2.86:1.36+random()*1.43;
   const air=windAt(start+.12,spot,out);
   let vx=air.x*r(.12,.48),vz=air.z*r(.14,.43)+r(-1.86,1.86);
   let vy=pebble?r(.35,2.32):r(2.7,i>=2848?9.6:7.96)*Math.sqrt(spot.force);
   let bounces=0,count=0;
   const idx=i*frames*3;
   for(let k=0;k<frames;k++){
     paths.set([x,Math.max(.004,y),z],idx+3*k);
     count=k+1;
     const t=k*dt;
     const flow=windAt(start+t,spot,out);
     const f=1-Math.exp(-drag*dt);
     const loft=pebble?0:flow.gust*(lift*1.63+2.3*Math.sin(t*6.53+curl)+flow.y*.57);
     vx+=f*(flow.x-vx+1.3*Math.sin(curl+t*14.5));
     vz+=f*(flow.z-vz+2.1*Math.cos(t*9.2+curl));
     vy+=f*(loft-vy)-9.80665*dt;
     x+=vx*dt;y+=vy*dt;z+=vz*dt;
     if(earth&&contacts?.deflect(start+t+dt,x,y,z,vx,vy,vz,radius*(straw?.27:.91),contact)){
       ({x,y,z,vx,vy,vz}=contact);
     }
     if(y<=.004){
       y=.004+(.004-y)*.51;vy=-vy*(pebble?.49:.19);vx*=.71;vz*=.74;bounces++;
       if(vy<.57||bounces>2)break;
     }
   }
   pieces.push({idx,start,count});
   species.set([radius,straw?1:pebble?.42:.08,r(0,1),curl],i*4);
 }
 return {n,dt,pieces,paths,species};
}
export function airborne(renderer,uniforms,contacts){
 const scene=new T.Scene();
 const target=new T.WebGLRenderTarget(2,2,{depthBuffer:false,type:T.HalfFloatType});
 uniforms.chaff={value:target.texture};
 uniforms.grainsOn={value:0};

 const {n,dt,pieces,paths,species}=grit(91558,contacts);
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 const here=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
 const prev=new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('current',here);geo.setAttribute('before',prev);
 geo.setAttribute('individual',new T.InstancedBufferAttribute(species,4));geo.instanceCount=n;
 const material=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:{value:0},pixel:uniforms.pixel,clipNear:uniforms.clipNear,glassMove:uniforms.backgroundMove,sceneZ:uniforms.depthMap,fogged:uniforms.air},
    vertexShader:`attribute vec4 current,individual;attribute vec3 before;
      varying vec2 v;varying vec4 shade;varying float distanceZ;uniform float clock;
      uniform mat4 glassMove;
      void main(){
       v=uv;
       if(current.w<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
       vec4 pos=modelViewMatrix*vec4(current.xyz,1.);
       vec4 last=glassMove*projectionMatrix*modelViewMatrix*vec4(before,1.);
       float depth=-pos.z;
       distanceZ=depth;
       vec2 shift=pos.xy-last.xy*depth/max(.001,last.w)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
       float angle=individual.w+clock*(19.+individual.z*35.);
       bool stalk=individual.y>.7;
       vec2 roll=vec2(cos(angle),sin(angle));
       float width=individual.x;
       float speed=length(shift);
       vec2 dir=stalk?roll:normalize(shift+roll*.002);
       float w=max(width*(stalk?.294:1.73),.0021*depth/projectionMatrix[1][1]);
       float blur=max(.0,1.-depth/3.8)*.019;
       vec2 ext=dir*(width*1.76+blur)+shift*(stalk?.69:.925);
       pos.xy+=position.x*ext+position.y*(w+.83*blur)*vec2(dir.y,-dir.x);
       float opacity=current.w*smoothstep(.13,.69,depth)*(1.-smoothstep(29.,78.,depth));
       opacity*=mix(.98,.831,clamp(speed/(width*3.),0.,1.))*(1.-.62*blur/.019);
       float spec=pow(max(0.,sin(angle)),12.);
       vec3 a=mix(vec3(.022,.012,.008),vec3(.134,.087,.032),individual.z);
       if(stalk)a=mix(vec3(.041,.019,.009),vec3(.55,.374,.138),individual.z)*(.63+spec);
       shade=vec4(a+vec3(1.56,.89,.36)*spec*step(.785,individual.z),opacity);
       gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`varying vec2 v;varying vec4 shade;varying float distanceZ;
    ${depthMetric}
    uniform vec2 pixel;uniform sampler2D sceneZ,fogged;
    void main(){
      vec2 screen=gl_FragCoord.xy*pixel;
      float visible=texture2D(sceneZ,screen).r;
      if(gl_FragCoord.z>visible+.000002)discard;
      float limit=metres(visible);
      float fog=texture2D(fogged,screen).a;
      float transmission=pow(max(.018,1.-fog),clamp(distanceZ/min(23.,limit),.0,1.));
      vec2 s=v*2.-1.;
      float bokeh=smoothstep(.32,3.28,distanceZ);
      vec2 k=vec2(s.x,s.y+.053*sin(s.x*8.9+shade.r*36.)*bokeh);
      float haze=exp(-dot(k,k)*2.43)*(1.-smoothstep(.72,1.,dot(k,k)));
      float edge=1.-smoothstep(.051,.986,dot(k,k));
      gl_FragColor=vec4(shade.rgb,shade.a*transmission*mix(haze,edge,bokeh)*1.11);
    }`
 });
 const obj=mesh(geo,material,scene);obj.renderOrder=38;obj.frustumCulled=false;
 return {resize(w,h){target.setSize(w,h)},render(camera,t,shutter){
   const active=t>6.62&&t<12&&camera.position.y<44;
   uniforms.grainsOn.value=active?1:0;
   if(!active)return;
   material.uniforms.clock.value=t;
   const lag=clamp(shutter/dt);
   for(let i=0;i<n;i++){
     const {idx,start,count}=pieces[i],age=(t-start)/dt;
     if(age<0||age>=count-1){here.setW(i,0);continue;}
     const k=age|0,j=idx+k*3,u=age-k;
     const alpha=smooth(0,2,age)*smooth(count-1,count-6,age);
     here.setW(i,alpha);
     for(let a=0;a<3;a++){
       const x=paths[j+a],dx=paths[j+a+3]-x;
       here.array[i*4+a]=x+u*dx;prev.array[i*3+a]=x+(u-lag)*dx;
     }
   }
   here.needsUpdate=prev.needsUpdate=true;
   const alpha=renderer.getClearAlpha();
   renderer.setRenderTarget(target);renderer.setClearAlpha(0);
   renderer.render(scene,camera);renderer.setClearAlpha(alpha);
 }};

}
