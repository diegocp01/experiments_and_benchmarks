// The two axles occupy a patch of runway at different times. Preserve that
// patch's own contact time and normal force, even after the wheels lift away.
import * as T from 'three';
import {getState,atX,events,Hz} from './flight.js';
import {propagation,texturePressure,resonator,pressureAt} from './response.js';
import {clamp,smooth} from './math.js';
const nx=1024,nz=49,left=-452,dx=.594;
export function wheelPrint(x){
 const s={};
 const time=(x,nose)=>{
   const offset=nose?6.04:0,r=nose?.249:.375;
   let t=atX(x-offset);
   for(let i=0;i<3;i++){
      getState(t,s);
      const p=s.x+offset*Math.cos(s.pitch)-(r+(nose?s.nose:s.main))*Math.sin(s.pitch);
      t+=(x-p)/Math.max(10,s.vx);
   }
   return t;
 };
 const main=time(x,false);
 const load=main>=events.mainsOff?0:getState(main,s).mainLoad/.854;
 const front=time(x,true);
 const small=front>=events.frontOff?0:getState(front,s).noseLoad/.146;
 return {main,front,load:clamp(load),small:clamp(small)};
}
export function filmResponse(){
 const grid=new Uint16Array(nx*(nz+2)*4);
 const put=(i,k,a,b,c,d)=>{
    const q=(i+k*nx)*4;
    grid[q]=T.DataUtils.toHalfFloat(a);grid[q+1]=T.DataUtils.toHalfFloat(b);
    grid[q+2]=T.DataUtils.toHalfFloat(c);grid[q+3]=T.DataUtils.toHalfFloat(d);
 };
 const capillary=resonator(21.3,.31),gravity=resonator(7.24,.41);
 let power=0;
 for(let i=0;i<nx;i++){
   const x=left+dx*i;
   const {main,front,load,small}=wheelPrint(x);
   put(i,nz,main,front,load,small);
   for(let j=0;j<nz;j++){
     const z=(j-24)*2,p=propagation(x,0,z);
     put(i,j,p.sound,p.pressure,p.distance,p.wash);
   }
   const age=(i-342)/Hz;
   const excitation=texturePressure(age,{x:0})*pressureAt(age,{sound:0,distance:17,pressure:1});
   const fine=capillary(excitation),low=gravity(excitation);
   power+=.092*(Math.abs(fine)+Math.abs(low)-power);
   put(i,nz+1,fine,low,power,smooth(-.48,.18,age));
 }
 const tex=new T.DataTexture(grid,nx,nz+2,T.RGBAFormat,T.HalfFloatType);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex;
}
export const wetResponse=`
uniform sampler2D poolHistory;
// The soft-edged clearing behind the contact patch, two displaced lips,
// and the small transverse waves those lips send across adjacent water.
vec3 wheelMark(float age,float load,float d,float radius,float blur){
 float width=radius*(.86+.14*load);
 float contact=smoothstep(-.0003,.0026,age)*sqrt(max(0.,load));
 float dt=max(age,0.);
 float groove=smoothstep(.003,.011,abs(d-.46*width));
 float sweep=contact*(1.-smoothstep(width-blur,width+.012+blur,d))*(.9+.1*groove);
 float lip=contact*exp(-abs(d-width-.048-.107*dt)*22.-dt*2.2);
 float edge=d-width;
 float ring=contact*exp(-abs(edge-.412*dt)*9.5-dt*2.4)*sin(edge*83.-dt*17.4);
 return vec3(sweep*exp(-dt*1.24),lip,ring);
}
vec3 stamped(vec2 p,float sharp,float blur){
 float z=abs(p.y);
 if(z>3.2||p.x< -450.||p.x>0.)return vec3(0.);
 float u=((p.x+452.)/.594+.5)/1024.;
 vec4 axle=textureLod(poolHistory,vec2(u,49.5/51.),0.);
 vec3 a=wheelMark(simTime-axle.r,axle.b,abs(z-1.82),.113,blur);
 vec3 b=wheelMark(simTime-axle.g,axle.a,abs(z-.117),.053,blur);
 return (a+b)*sharp;
}
vec3 resonate(vec2 p,float energy){
 if(energy<.008||p.x< -446.||p.x>131.||abs(p.y)>47.)return vec3(0.);
 float u=((p.x+452.)/.594+.5)/1024.;
 vec4 arrival=textureLod(poolHistory,vec2(u,(24.5+p.y*.5)/51.),0.);
 float age=simTime-arrival.r;
 if(age< -1.34||age>2.74)return vec3(0.);
 vec3 motion=textureLod(poolHistory,vec2((age*240.+342.5)/1024.,50.5/51.),0.).rgb;
 return motion*arrival.g*energy;
}
`;
