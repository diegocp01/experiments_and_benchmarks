import * as T from 'three';
import {wingStations} from './planform.js';
import {sunDir} from './atmosphere.js';
import {clamp,smooth,v3,mix,mesh,flight,bell} from './math.js';
import {turbulence} from './haze.js';

// The wing mesh and the volumetric cloud share cross-sections. Tabulate
// height, chord and thickness once. Even a grazing angle now integrates a
// continuous density instead of revealing a stack of transparent polygons.
export function crossSections(){
 const n=512,a=new Uint16Array(n*4);
 let j=1;
 for(let i=0;i<n;i++){
   const z=7.1*i/(n-1);
   while(j<wingStations.length-1&&wingStations[j][0]<z)j++;
   const L=wingStations[j-1],R=wingStations[j];
   for(let k=1;k<=4;k++){
     a[i*4+k-1]=T.DataUtils.toHalfFloat(mix(L[k],R[k],clamp((z-L[0])/(R[0]-L[0]))));
   }
 }
 const t=new T.DataTexture(a,n,1,T.RGBAFormat,T.HalfFloatType);
 t.minFilter=t.magFilter=T.LinearFilter;
 t.needsUpdate=true;
 return t;
}
export const wingMist=`
uniform vec3 mistSpread,sunLocal;
uniform sampler2D sections;
vec3 liftMist(vec3 background,vec3 line,float limit,float jitter){
 if(mistSpread.x<.002)return background;
 vec3 origin=eyeJet[3].xyz;
 vec3 dir=mat3(eyeJet)*line;
 vec3 safe=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir))*max(abs(dir),vec3(1.e-6));
 vec3 a=(vec3(-8.96,2.26,-7.1)-origin)/safe;
 vec3 b=(vec3(5.8,3.97,7.1)-origin)/safe;
 vec3 lo=min(a,b),hi=max(a,b);
 float from=max(0.,max(lo.x,max(lo.y,lo.z)));
 float to=min(limit,min(hi.x,min(hi.y,hi.z)));
 if(from>=to)return background;
 int samples=min(34,int(9.+4.26*(to-from)));
 float ds=(to-from)/float(samples);
 float thickness=0.,illum=0.;
 for(int i=0;i<34;i++){
    if(i==samples)break;
    vec3 p=origin+dir*(from+ds*(float(i)+jitter));
    float z=abs(p.z);
    if(z<1.65)continue;
    vec4 section=textureLod(sections,vec2((.5+511.*z/7.1)/512.,.5),0.);
    float x=(p.x-section.y)/(section.z-section.y);
    if(x<-.476||x>.993)continue;
    float chord=clamp(x,0.,1.);
    float curve=section.w*sqrt(1.-chord)*chord*(1.52+1.42*chord);
    float flex=mistSpread.y*pow(max(.0,(z-1.85)/5.25),2.);
    float y=p.y-(section.x+flex+curve+.013+.22*max(-x,0.));
    float puff=.18+.531*(1.-smoothstep(2.2,6.9,z));
    float v=y/puff;
    if(v<-.13||v>1.27)continue;
    vec3 uv=p*vec3(.072,.471,.288)+vec3(.072*mistSpread.z,0.,.018*mistSpread.z);
    vec2 warp=textureLod(heatNoise,uv,0.).rg;
    float eddy=textureLod(heatNoise,uv*vec3(2.62,2.63,3.96)+warp.r*.216,0.).r;
    float n=.534*warp.x+.223*warp.y+.243*eddy;
    float h=v+(.518-n)*.85;
    float span=smoothstep(1.68,2.64,z)*(1.-smoothstep(4.16,7.06,z));
    float surface=(1.-smoothstep(.08,1.04,h))*smoothstep(-.126,.124,v);
    float sweep=smoothstep(-.458,.61,x)*(1.-smoothstep(.77,.993,x));
    float tau=sweep*span*surface*(.143+2.29*smoothstep(.24,.755,n))*ds;
    thickness+=tau;
    illum+=tau*(.715+.52*n);
 }
 float transmission=exp(-mistSpread.x*thickness);
 float fwd=pow(max(0.,dot(dir,sunLocal)),4.);
 vec3 light=vec3(.585,.637,.712)+vec3(.849,.442,.217)*fwd;
 return background*transmission+light*(illum/max(.0001,thickness))*(1.-transmission);
}
`;
function surface(jet) {
 const mist=jet.userData.mist=new T.Vector3();
 return (t,f)=>{
    const humidity=.29+.641*bell(f.x+18,55)+.42*bell(f.x-116,39);
    const drive=humidity*smooth(1.17,1.62,f.lift)*smooth(.084,.156,f.alpha);
    mist.set(drive,f.flex,f.x+3.48*t);
 };
}
const steps=102,segments=12,life=.847;
export function condensation(scene,jet){
 const film=surface(jet);
 const trails=[];
 const shader=new T.ShaderMaterial({side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
   uniforms:{flow:{value:turbulence()},sun:{value:sunDir},clock:{value:0}},
   vertexShader:`attribute vec3 radial;attribute vec2 strength;
     varying vec3 world,offset;
     varying vec2 fibre;
     void main(){
        fibre=strength;offset=radial;world=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`uniform highp sampler3D flow;
    uniform vec3 sun;uniform float clock;
    varying vec2 fibre;varying vec3 world,offset;
    void main(){
       vec3 U=normalize(world-cameraPosition);
       float k=fibre.x;
       vec3 p=world*vec3(.049,.279,.332)+vec3(.176,-.065,-.215)*clock;
       float warp=textureLod(flow,p,0.).r;
       float ripple=textureLod(flow,p*2.67+offset*.153,0.).g;
       float breakup=smoothstep(.17,.761,.57*warp+.43*ripple);
       float axis=max(.09,length(U.yz));
       float across=abs(dot(U.yz,offset.yz))/axis;
       // Chord length across a soft cylinder with a denser, narrower core.
       float soft=pow(min(1.,across),2.46);
       float core=pow(soft,4.38);
       float forward=pow(max(0.,dot(U,sun)),4.);
       float opacity=fibre.y*(.343*soft+.514*core)*(.236+1.07*breakup)/max(.47,axis);
       vec3 light=mix(vec3(.48,.53,.63),vec3(1.03,.904,.716),.27+forward*.711);
       gl_FragColor=vec4(light,min(.387,opacity));
    }`});
 for(const s of [-1,1]){
   const line=new T.BufferGeometry(),a=new Float32Array((steps+1)*segments*3),r=new Float32Array(a.length);
   const w=new Float32Array((steps+1)*segments*2),ix=[];
   for(let i=0;i<=steps;i++)for(let j=0;j<segments;j++){
     const k=i*segments+j,l=i*segments+(j+1)%segments,angle=j*Math.PI*2/segments;
     r.set([0,Math.cos(angle),Math.sin(angle)],k*3);
     if(i<steps)ix.push(k,l,k+segments,l,l+segments,k+segments);
   }
   line.setAttribute('position',new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));
   line.setAttribute('radial',new T.BufferAttribute(r,3));
   line.setAttribute('strength',new T.BufferAttribute(w,2).setUsage(T.DynamicDrawUsage));line.setIndex(ix);
   const trail=mesh(line,shader,scene);
   trail.userData.noProbe=true;trail.frustumCulled=false;trail.renderOrder=9;trails.push({s,trail,a,r,w,line});
 }
 const pt=v3();
 return (t,f,wall)=>{
   film(t,f);
   shader.uniforms.clock.value=wall;
   const visible=t>4.46&&t<10.5;
   for(const {trail} of trails)trail.visible=visible;
   if(!visible)return;
   for(let i=0;i<=steps;i++){
     const k=i/steps,age=k*life,emit=t-age;
     const prev=flight(emit);
     const strength=.153*smooth(.96,1.61,prev.lift)*smooth(.0,.183,prev.wheelAge)*smooth(9.21,7.79,emit);
     for(const {s,a,w,r,line} of trails){
       pt.set(-3.69,2.414+prev.flex,7.063*s).applyQuaternion(prev.orientation).add(prev.pos);
       // Sink, roll inward, and shear sideways in the same crosswind as the
       // ground mist. Noise travels with the air instead of following the lens.
       const roll=age*24.+.117*prev.x+.83*s;
       const turn=Math.sin(prev.x*.284+s+age*7.26)+.43*Math.sin(prev.x*.717-4.2*age+s);
       pt.x-=3.48*age;
       pt.y+=k*(.226*Math.sin(roll)+.233*turn)-1.84*age*age-.326*age;
       pt.z+=s*k*(.216*Math.cos(roll)+.161*turn-.53)+.63*age;
       const radius=.054+(.207*k+.083*Math.sqrt(k))*(1+.19*Math.sin(roll*1.49)+.19*turn);
       const alpha=strength*(1-k)**1.456*smooth(.001,.043,k)*(1+.217*turn);
       for(let j=0;j<segments;j++){
          const n=i*segments+j,o=n*3;
          a[o]=pt.x;a[o+1]=pt.y+radius*r[o+1];a[o+2]=pt.z+radius*r[o+2];
          w[n*2]=k;w[n*2+1]=alpha;
       }
       if(i===steps)line.attributes.position.needsUpdate=line.attributes.strength.needsUpdate=true;
     }
   }
 };
}
