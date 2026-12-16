import * as T from 'three';
import {mesh} from './math.js';
import {turbulence} from './haze.js';
// Integrate emission through each luminous exhaust volume in local space.
// The hot cell pattern fades into optically thin, unsteady violet fringes.
export function exhaust(jet){
 const heat={value:1},clock={value:0};
 const gas={value:turbulence()};
 const settings={transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
   
   vertexShader:`centroid varying vec3 point; varying vec3 eye;
   void main(){
     point=position;
     eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`centroid varying vec3 point; varying vec3 eye;
   uniform float clock,heat,phaseOffset; uniform highp sampler3D gas;
   void main(){
     vec3 ray=normalize(point-eye);
     // Solve both slab crossings from the eye. At a grazing edge an
     // MSAA pixel centre can sit off the face and behind the volume.
     vec3 safe=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))*max(abs(ray),vec3(1.e-6));
     vec3 a=(vec3(-8.6,-1.27,-1.27)-eye)/safe;
     vec3 b=(vec3(.0,1.27,1.27)-eye)/safe;
     vec3 inFace=min(a,b),outFace=max(a,b);
     float enter=max(0.,max(inFace.x,max(inFace.y,inFace.z)));
     float leave=min(outFace.x,min(outFace.y,outFace.z));
     float path=leave-enter;
     if(!(path>0.&&path<9.36))discard;
     vec3 origin=eye+ray*enter;
     vec3 c=vec3(0.);
     const int STEPS=22;
     float start=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
     float stepSize=path/float(STEPS);
     for(int i=0;i<STEPS;i++){
       vec3 p=origin+ray*(float(i)+start)*stepSize;
       float x=clamp(-p.x,0.,8.6);
       float u=x/8.6;
       vec3 sampleAt=p*vec3(.289,.41,.41)+vec3(21.42,.113,-.238)*clock+
           vec3(.286,.657,-.381)*phaseOffset;
       vec2 turb=textureLod(gas,sampleAt,0.).rg-.5;
       float phase=x*4.19+.06*x*x-.49+1.14*turb.g+.17*sin(clock*196.61+phaseOffset*2.99);
       float radial=length(p.yz+.22*u*turb);
       float radius=.528+.024*x+.043*sin(phase)+(.28+.78*u)*turb.x;
       float r=radial/max(.02,radius);
       float outside=1.-smoothstep(.72-.38*u,1.+.25*u,r);
       if(outside<.01)continue;
       float cell=pow(max(0.,cos(phase+2.6*r)),3.);
       float knot=exp(-r*r*4.6)*(.23+.95*cell);
       float fringe=exp(-pow(abs(r-.839)*4.3,2.));
       float fall=exp(-x*(.48+.22*(1.-heat)));
       float noise=max(.16,1.+turb.r*1.96+turb.g*.83);
       vec3 corona=mix(vec3(1.91,.43,.066),vec3(.51,.316,1.06),smoothstep(.08,2.7,x));
       vec3 inner=mix(vec3(6.1,2.49,.49),vec3(1.46,.743,1.49),smoothstep(.04,4.3,x));
       vec3 light=corona*(.53+.93*fringe)+inner*(.157+knot*.85);
       light+=vec3(.38,.119,.32)*u*fringe;
       c+=noise*outside*stepSize*fall*light*(1.-smoothstep(.6,.98,u));
     }
     gl_FragColor=vec4(c*heat*(.39+.042*sin(clock*113.+phaseOffset)),smoothstep(.036,.5,c.x+c.y));
   }`};
 const box=new T.BoxGeometry(8.6,2.54,2.54).translate(-4.3,0,0);
 for(const s of [-1,1]){
   const material=new T.ShaderMaterial({...settings,uniforms:{clock,heat,gas,phaseOffset:{value:s}}});
   const o=mesh(box,material,jet,-6.851,2.32,1.08*s);
   o.renderOrder=10;
 }
 const light=new T.PointLight(0xff7738,21,8,1.79);
 light.position.set(-7.4,2.34,0);jet.add(light);
 return (f,t)=>{
   heat.value=f.power*f.power*(.95+.035*Math.sin(t*124.24)+.035*Math.cos(t*156.88));
   clock.value=t;
   light.intensity=24*heat.value;
 };
}
