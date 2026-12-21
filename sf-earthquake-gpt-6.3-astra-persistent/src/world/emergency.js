import * as T from 'three';
import {air,output} from './air.js';
import {rng} from './material.js';

// A fictional sequence at real building locations around Crissy Field,
// the Marina, Russian Hill, downtown and the Richmond. Each record stores
// the roof edge, first local shedding of dust, scale, then fire onset if any.
// Secondary smoke is carried inland by the same wind as the marine layer.
const sites=[
  [-165,52,-2044,25.4,.46,0],[-272,59,-2200,32.5,.64,74.6],
  [-644,12,-2242,24.8,.94,48.7],[-1078,8,-2610,29.6,.77,0],
  [-1509,9,-2646,27.8,1.15,63.5],[-1914,11,-2722,26.4,.73,0],
  [-2469,6,-2440,30.9,.86,0],[-2627,11,-2276,27.2,1.2,36.1],
  [-3213,15,-2707,29.4,1.38,59.7],[-4016,24,-3059,25.4,1.27,0],
  [-4388,32,-2569,32.9,1.33,42.4],[-5169,39,-2890,29.7,1.58,0],
  [-5624,55,-3578,34.8,1.14,0],[-6229,34,-3649,31.8,1.55,51.9],
  [-7003,65,-4481,35.1,1.86,0],[-1039,75,-4285,26.5,1.85,37.4],
  [520,37,-3686,27.7,1.17,0],[1944,89,-4742,30.2,1.39,64.3],
  [-509,86,-3644,37.2,1.37,0],[-2552,114,-3836,39.3,1.27,81.2],
  [74,72,-2322,25.6,.53,0],[-34,61,-2192,46.2,.57,0],
  [-95,31,-1829,43.1,.3,0],[193,49,-1940,35.5,.44,0],
  [84,78,112,30.4,.54,0],[147,98,212,55.2,.67,0]
];

function particles(uniforms,geo,additive){
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`
      uniform float hour;
      attribute vec4 source;
      attribute vec4 emit;
      attribute vec4 seed;
      varying vec2 offset;
      varying vec4 params;
      varying vec3 point;
      varying float variant;
      void main(){
        vec3 p=source.xyz;
        float t=hour-source.w;
        float scale=emit.x, kind=emit.y;
        float column=fract(sin(3.913*emit.z+8.43)*41.137);
        float crossflow=fract(cos(8.403*emit.z+1.97)*14.739);
        float h=1.,w=1.,opacity=0.;
        float roll=0.;
        float phase=0.;
        if(t<0.){
          gl_Position=vec4(0.,0.,2.,1.);
          return;
        }
        if(kind<.5){
          // Dust: short pressure front then a lofted, cooling suspension
          // with larger grains settling out through its lower half.
          float life=23.+seed.z*23.;
          float dt=t/life;
          float rise=1.-exp(-t*.138);
          float bulk=1.-exp(-t*.221);
          float f=6.28318*seed.x;
          p.x+=(cos(f)*seed.y*98.*bulk-1.74*t)*scale;
          p.z+=(sin(f)*seed.y*72.*bulk-.44*t)*scale;
          p.y+=scale*(rise*(21.+47.*seed.z)-.016*t*t*(.59+seed.x));
          w=scale*(5.+(28.+seed.w*39.)*bulk+1.03*t);
          h=w*(.33+.48*seed.y);
          opacity=.416*smoothstep(0.,1.7,t)*(1.-smoothstep(.19,1.,dt));
          phase=t*.028;
          roll=(seed.z-.5)*.74+t*.014;
        }else if(kind<1.5){
          // Hot parcels rise fast near their source, entrain ambient air,
          // then shear east with the increasing wind above the roofs.
          float life=32.+seed.x*16.;
          float a=mod(t,life);
          float u=a/life;
          float sway=sin(a*.227+seed.z*6.28);
          float curl=sin(a*.183+hour*.141+column*13.31);
          float eddy=cos(a*.231+hour*.065+crossflow*8.544);
          p.x+=scale*(-.939*a-(.041+.043*crossflow)*a*a+sway*.69*a+curl*.42*a);
          p.z+=scale*((seed.y-.5)*(1.13*a+13.)+(.2-1.28*crossflow)*a+eddy*.52*a);
          p.y+=scale*(a*(4.12+seed.y*.93-.027*a)*(.63+.74*column)-1.9+curl*.16*a);
          w=scale*(5.1+seed.w*6.+a*(.73+seed.x*.99));
          h=w*(.64+.62*seed.z);
          opacity=(.45+.21*column)*smoothstep(0.,1.4,a)*(1.-smoothstep(.34,1.,u));
          phase=a*.033;
          roll=seed.z*6.28+a*(.015+.042*seed.x);
        }else if(kind<2.5){
          // Electrical failures are brief, broken arc flashes. Restrict the
          // flash to the originating block and decay on the second strike.
          float a=t-.09*seed.w;
          opacity=step(0.,a)*exp(-8.5*max(a,0.))+
            .75*exp(-abs(a-.191)*52.)+.41*exp(-abs(a-.282)*32.);
          w=scale*78.;
          h=w*.86;
        }else{
          // Open flame and its low-frequency, warm spill on neighbouring
          // rooflines. Each source belongs to a previously damaged block.
          float flutter=.82+.13*sin(t*11.41+seed.x*44.)+.12*sin(t*17.9+seed.y*71.);
          float grow=smoothstep(0.,5.5,t)*(.6+.4*smoothstep(4.,27.,t));
          opacity=grow*flutter;
          p.y+=3.*scale*flutter;
          w=scale*17.6*grow;
          h=w*(1.11+.29*flutter);
          phase=t*.88;
          roll=-.31;
        }
        if(opacity<.0005||w<.03){
          gl_Position=vec4(0.,0.,2.,1.);
          return;
        }
        vec2 v=position.xy;
        offset=v;
        v=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*v;
        vec3 dp=(vec4(v*vec2(w,h),0.,0.)*viewMatrix).xyz;
        point=p+dp;
        variant=seed.w;
        params=vec4(opacity,kind,phase,seed.y+column);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:air+`
      varying vec2 offset;
      varying vec4 params;
      varying vec3 point;
      varying float variant;
      void main(){
        float r=dot(offset,offset);
        if(r>1.)discard;
        float t=params.z;
        vec2 uv=offset*.251+vec2(variant,params.w);
        vec3 noise=texture2D(front,uv+vec2(t*.36,-t*.21)).rgb;
        vec3 lace=texture2D(front,uv*1.69+noise.g*.059+vec2(t*.047,-t*.16)).rgb;
        float internals=.57*noise.b+.31*noise.g+.35*lace.g;
        float density=smoothstep(.06,.633,internals-r*.578);
        vec3 color;
        float opacity=params.x;
        if(params.y<1.5){
          bool smoke=params.y>.5;
          float core=density*(1.-r);
          vec3 ray=normalize(point-cameraPosition);
          float rim=pow(sat(dot(ray,sunVector)),5.);
          float sunward=sat(.5+offset.x*.4+offset.y*.48+.59*(noise.g-.5));
          float shadow=sat(.76-.42*internals+.56*sunward);
          vec3 ash=mix(vec3(.143,.108,.091),vec3(.641,.471,.298),shadow);
          vec3 soot=mix(vec3(.009,.011,.014),vec3(.192,.161,.129),shadow*.48+.196*t+.14*params.w);
          color=mix(ash,soot,float(smoke));
          color+=vec3(.62,.28,.103)*rim*(.47+.43*sunward)*(.31+.69*(1.-core));
          if(smoke)color+=vec3(.33,.074,.012)*sat(1.-t*9.)*.79;
          color=haze(color,point);
          opacity*=core;
        }else{
          float d=length(point-cameraPosition);
          float visibility=exp(-d*.000137);
          if(params.y<2.5){
            float light=exp(-r*4.9)*.49+exp(-r*34.)*3.31+exp(-r*194.)*14.1;
            color=vec3(.34,.718,1.61)*light;
          }else{
            float fire=sat(1.-r*5.4+(internals-.5)*.81);
            float light=.48*exp(-r*3.14)+2.6*fire+3.94*fire*fire;
            color=vec3(1.,.158,.017)*light;
            color+=vec3(1.15,.933,.163)*pow(fire,12.);
          }
          opacity*=visibility*(1.-r);
        }
        gl_FragColor=vec4(color,opacity);
        ${output}
      }`
  });
  const m=new T.Mesh(geo,mat);
  m.name=additive?'Neighborhood arcs and small fires':'Presidio, Marina and downtown • seismic dust and smoke';
  m.frustumCulled=false;
  m.renderOrder=additive?-82:-93;
  return m;
}

export function emergency(scene,shared){
  const random=rng(799450);
  const meshes=[];
  const plane=new T.PlaneGeometry(2,2);
  for(const additive of [false,true]){
    const pos=[],info=[],seed=[];
    const g=new T.InstancedBufferGeometry();
    g.setIndex(plane.index);
    g.setAttribute('position',plane.attributes.position);
    for(let i=0;i<sites.length;i++){
      const [x,y,z,arrival,scale,fire]=sites[i];
      const emit=(kind,start,amp=1)=>{
        pos.push(x,y,z,start);
        info.push(scale*amp,kind,i,0);
        seed.push(random(),random(),random(),random());
      };
      if(additive){
        if(i<22&&i%4!==1){
          const first=21.6+(i%7)*.832+(i%3)*.28+random()*.3;
          emit(2,first,.72);
          if(i%3===2)emit(2,arrival+3.8,1.);
          if(i%3===1)emit(2,arrival+16.7,.72);
          if(fire)emit(2,fire-1.79,.63);
        }
        if(fire)emit(3,fire);
      }else{
        for(let k=0;k<35;k++)emit(0,arrival+random()*4.7);
        if(i%3===0)for(let k=0;k<19;k++)emit(0,arrival+33.1+random()*3.2,.78);
        if(fire)for(let k=0;k<69;k++)emit(1,fire+k*.61);
      }
    }
    for(const [key,data] of [['source',pos],['emit',info],['seed',seed]]){
      g.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(data),4));
    }
    g.instanceCount=pos.length/4;
    const m=particles(shared,g,additive);
    scene.add(m);
    meshes.push(m);
  }
  return ({time})=>{meshes[0].visible=time>=24.8;meshes[1].visible=time>=21.6;};
}
