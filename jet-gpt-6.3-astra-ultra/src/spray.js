import {filmGLSL} from './rain.js';
import * as T from 'three';
import {mesh,rng,glNoise} from './math.js';
import {events} from './flight.js';
import {sunDir} from './atmosphere.js';

// Near-field spray. Material displaced by the tyres separates into
// two thin fans. Each packet keeps its own release time and world position.
export function sprayFans(scene){
 const n=4290,r=rng(9941);
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 const particles=new Float32Array(n*4),motion=new Float32Array(n*3);
 for(let i=0;i<n;i++){
    particles.set([r(),r(),r(),r()],i*4);
    motion.set([i%5===1?0:(i%2?.5:-.5),i%7<3?1:0,r()],i*3);
 }
 g.setAttribute('particle',new T.InstancedBufferAttribute(particles,4));
 g.setAttribute('motion',new T.InstancedBufferAttribute(motion,3));
 g.instanceCount=n;
 const sample={value:new T.Vector4()},clock={value:0},open={value:.0106};
 const water=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{samplePath:sample,sceneTime:clock,tip:{value:new T.Vector2(events.frontOff,events.mainsOff)},
      exposureSec:open,sun:{value:sunDir}},
   vertexShader:`
    attribute vec4 particle;
    attribute vec3 motion;
    uniform float sceneTime,exposureSec;
    uniform vec2 tip;
    uniform vec4 samplePath;
    uniform vec3 sun;
    varying vec2 coord;varying vec4 lit;
    ${glNoise}
    ${filmGLSL}
    void main(){
       bool front=motion.x==0.;
       bool droplet=motion.y>.5;
       float run=droplet?.128:.181;
       float age=fract(sceneTime/run+particle.x)*run;
       float stamp=sceneTime-age;
       float cutoff=front?tip.x:tip.y;
       if(stamp>=cutoff){gl_Position=vec4(2.,2.,2.,1.);return;}
       float f=age/run;
       float vx=samplePath.y;
       float from=samplePath.x+age*(-vx+.5*samplePath.z*age);
       float x0=from+(front?6.04:0.);
       float lane=3.64*motion.x;
       float right=particle.y<.5?-1.:1.;
       float vx0=mix(2.,8.3,particle.z);
       float vy0=(.68+particle.w*particle.w*8.72)*(.68+.32*vx/80.);
       float vz0=right*(1.15+motion.z*6.11);
       float air=1.-exp(-age*8.5);
       float stream=air/8.5;
       float y=.022+vy0*stream-.41*age*age*9.807;
       float z=lane+right*(.052+.081*particle.z)+vz0*stream;
       float x=x0-(front?.14:.192)-vx0*stream+age*.13*vx;
       vec3 point=vec3(x,y,z);
       vec3 view=point-cameraPosition;
       float distance=length(view);
       vec4 w=viewMatrix*vec4(point,1.);
       float pool=waterFilm(vec2(x0,lane));
       float loaded=1.-smoothstep(cutoff-.224,cutoff,stamp);
       float flux=(front?.677:1.)*(.204+1.45*pool)*(.35+.65*loaded);
       float width=droplet?.006+.015*motion.z:.094+.56*f;
       width+=droplet?.00033*distance/projectionMatrix[1][1]:0.;
       float key=pow(max(0.,dot(view/distance,sun)),4.);
       vec3 towards=vec3(-vx0*(1.-air)+.13*vx,vy0*(1.-air)-age*8.,vz0*(1.-air));
       // Near the rubber, expose the shape in the moving wheel frame.
       vec2 smear=(mat3(viewMatrix)*(towards-vec3(vx,0.,0.))).xy*exposureSec;
       vec2 dir=normalize(smear+vec2(.01,.0));
       vec2 side=vec2(-dir.y,dir.x);
       float stretch=droplet?min(.083,.38*length(smear)):width*.87;
       w.xy+=position.x*(width+stretch)*dir+position.y*width*side;
       float a=(.68+.32*exp(-f*8.5))*flux*smoothstep(.0,.003,age)*(1.-smoothstep(.23,1.,f))*smoothstep(.0,.021,y);
       a*=(1.-smoothstep(67.,181.,distance))*(droplet?1.32:.197);
       float gleam=pow(max(0.,sin(543.7*age+particle.z*74.)),10.);
       vec3 color=mix(vec3(.366,.437,.526),vec3(1.15,.711,.387),key);
       if(droplet)color+=vec3(1.4,1.24,1.)*gleam;
       lit=vec4(color,a);
       coord=uv-.5;
       gl_Position=projectionMatrix*w;
    }`,
   fragmentShader:`varying vec2 coord;varying vec4 lit;
    void main(){
      float fall=1.-smoothstep(.0,.25,dot(coord,coord));
      gl_FragColor=vec4(lit.rgb,lit.a*fall);
    }`
 });
 const fan=mesh(g,water,scene);fan.userData.noProbe=true;fan.renderOrder=7;fan.frustumCulled=false;
 return (t,f,shutter)=>{
   fan.visible=t<events.mainsOff+.249;
   sample.value.set(f.x,f.vx,f.ax,f.pitch);
   clock.value=t;open.value=shutter;
 };
}
