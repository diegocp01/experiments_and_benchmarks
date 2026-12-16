import * as T from 'three';
import {mesh,glNoise,smooth,mix,clamp} from './math.js';
import {aerialGLSL} from './atmosphere.js';
import data from '../assets/highlands.bin';
import orchard from '../assets/orchards.jpg';
import aerialImage from '../assets/highlands.jpg';

// A rescaled fragment of a valley. The inner slopes taper to meet the
// fictional airport. Height and aerial colour use the same rotated grid.
const w=640, samples=new Uint16Array(data.buffer,data.byteOffset,w*w);
const C=.888581,S=.45872;
const wrap=x=>1-Math.abs(1-((x+2)%2));
function raw(x,z){
 const i=clamp(w*wrap(.443+(C*x-S*z)/9620)-.5,0,w-1.001);
 const j=clamp(w*wrap(.586+(S*x+C*z)/13200)-.5,0,w-1.001);
 const a=i|0,b=j|0,k=b*w+a,u=i-a,v=j-b;
 return mix(mix(samples[k],samples[k+1],u),mix(samples[k+w],samples[k+w+1],u),v)*.03125;
}
function base(x,z){
 const h=raw(x,z)-292;
 const q=(Math.abs((x+153)/1179)**3+Math.abs(z/782)**3)**(1/3);
 const edge=smooth(.99,2.06,q);
 const far=smooth(3600,5240,Math.hypot(x,z));
 const rim=(.65+.18*Math.cos(z*.004+x*.002)+.17*Math.cos(x*.009-z*.006));
 // Open a lower saddle towards the setting sun.
 const k=Math.max(0,(-x*.38-z*.925)/Math.max(1,Math.hypot(x,z)));
 const lift=.73-.424*k**5;
 return -4.5+edge*(10+lift*Math.max(0,h)+far*rim*(142-73*k));
}
export const elevation=(x,z)=>Math.max(0,base(x,z));
export function range(scene,sun){
 let resolve,reject;
 const ready=new Promise((ok,fail)=>{resolve=ok;reject=fail});
 const farm=new T.TextureLoader();
 let ok;
 const loaded=new Promise(f=>ok=f);
 const fields=farm.load(orchard,ok,undefined,reject);fields.wrapS=fields.wrapT=T.RepeatWrapping;fields.anisotropy=4;
 const colour=new T.TextureLoader().load(aerialImage,resolve,undefined,reject);
 colour.flipY=false;colour.wrapS=colour.wrapT=T.MirroredRepeatWrapping;colour.anisotropy=4;
 const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{sun:{value:sun},biome:{value:colour},field:{value:fields}},
   vertexShader:`varying vec3 wp;varying vec3 norm;varying float occ;
    attribute float shade;
    void main(){wp=position;norm=normal;occ=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);}`,
   fragmentShader:`varying vec3 wp,norm;varying float occ;uniform vec3 sun;
   uniform sampler2D biome,field;
   ${glNoise}
   ${aerialGLSL}
   void main(){
     vec2 uv=vec2(.443,.586)+mat2(.888581,.45872,-.45872,.888581)*wp.xz/vec2(9620.,13200.);
     vec3 img=texture2D(biome,uv).rgb;
     vec3 n=normalize(norm);
     if(n.y<0.)n*=-1.;
     float height=max(0.,wp.y);
     vec3 path=wp-cameraPosition;
     float dist=length(path);
     vec3 ray=path/dist;
     float facing=max(0.,dot(sun,ray));
     float patchy=noise(wp.xz*.006+17.);
     float detail=noise(wp.xz*.254+wp.y*.104);
     float green=(img.g-img.r)*6.43;
     float ridge=fbm(wp.xz*vec2(.025,.04)+vec2(.041,-.016)*height);
     float forest=clamp(1.31-2.7*img.r+.38*green+.28*(patchy-.5),0.,1.);
     vec3 pigment=pow(max(.035*vec3(1.),img),vec3(1.69))*vec3(.87,.786,.748);
     pigment=mix(pigment,vec3(.055,.076,.056),.17*forest);
     vec3 rock=mix(vec3(.092,.088,.083),vec3(.24,.219,.193),ridge);
     pigment=mix(pigment,rock,.43*smoothstep(.13,.57,1.-n.y));
     float side=max(0.,dot(n,sun)+.18*(ridge-.5)-.044*(detail-.5));
     vec3 ambient=vec3(.304,.449,.78)*(.89+.18*n.y);
     vec3 direct=vec3(2.18,1.04,.412)*(.13+.87*occ)*side;
     vec3 lit=pigment*(ambient+direct)*(.606+.452*ridge+.29*detail);
     float nearGround=1.-smoothstep(1.,31.,height);
     vec2 st=vec2(.466,.427)+vec2(wp.x*.000358,-wp.z*.000333);
     vec3 crops=pow(texture2D(field,st).rgb,vec3(2.17))*vec3(.592,.581,.591);
     lit=mix(lit,crops,nearGround*.87);
     vec3 c=aerial(lit,wp,sun);
     float inversion=exp(-height*.009)*smoothstep(570.,2350.,dist);
     float haze=fbm(wp.xz*.0016+height*.002);
     c+=mix(vec3(.039,.05,.073),vec3(.137,.082,.063),pow(facing,3.))*inversion*smoothstep(.27,.8,haze);
     c+=vec3(.078,.037,.011)*pow(facing,9.)*occ*side;
     float shelf=exp(-pow(abs(height-56.)*.012,2.))*smoothstep(580.,1520.,dist);
     c+=shelf*mix(vec3(.026,.03,.046),vec3(.138,.081,.042),pow(facing,5.))*(.36+.82*haze);
     c*=.954+.049*ridge+.032*detail;
     gl_FragColor=vec4(c,1.);
   }`});
 // Concentric strips retain detail all the way to the horizon and allow
 // per-sector frustum culling for the fixed, narrow field-of-view lenses.
 const C=1248,R=174,strips=16;
 for(let part=0;part<strips;part++){
   const p=[],idx=[],norm=[],shine=[],n=C/strips;
   for(let i=0;i<=n;i++){
     const theta=(part*n+i)*2*Math.PI/C,cos=Math.cos(theta),sin=Math.sin(theta);
     for(let j=0;j<=R;j++){
       const k=i*(R+1)+j,u=j/R;
       const radius=481+5260*u*(.545+.455*u);
       const x=cos*(radius+310)-80,z=sin*radius,h=base(x,z);
       p.push(x,h,z);
       const ds=13.1;
       const dx=base(x-ds,z)-base(x+ds,z),dz=base(x,z-ds)-base(x,z+ds);
       const len=Math.hypot(dx,2*ds,dz);
       norm.push(dx/len,2*ds/len,dz/len);
       let horizon=-.275;
       for(let d=42;d<782;d*=1.92){
          horizon=Math.max(horizon,(base(x+d*sun.x,z+d*sun.z)-h)/d);
       }
       shine.push(smooth(.235,.126,horizon));
       if(i*j)idx.push(k,k-1,k-R-1,k-R-1,k-1,k-R-2);
     }
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
   geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
   geo.setAttribute('shade',new T.Float32BufferAttribute(shine,1));
   geo.setIndex(idx);
   const ridge=mesh(geo,material,scene);ridge.renderOrder=-15;
 }
 return Promise.all([ready,loaded]);
}
