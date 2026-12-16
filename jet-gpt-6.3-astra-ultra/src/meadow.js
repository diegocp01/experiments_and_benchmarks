import * as T from 'three';
import {rng,mesh,placements} from './math.js';
import {breeze,windTexture} from './field.js';
import {sunDir} from './sky.js';
// Blade strips bend along the arc while preserving the rest length. Clusters
// are instanced with random headings, colour, growth direction and water stress.
export function meadow(parent,contact){
 const rnd=rng(7315),r=(a,b)=>a+(b-a)*rnd();
 const time={value:0},clock={value:0};
 const mat=new T.ShaderMaterial({side:T.DoubleSide,
   uniforms:{projectedShade:{value:contact},simTime:time,airTime:clock,flowField:{value:windTexture()},sun:{value:sunDir}},
   vertexShader:`
   attribute vec4 tuft;
   attribute vec3 pigment;
   attribute vec4 seed;
   uniform sampler2D projectedShade;uniform vec3 sun;
   varying vec3 shade;
   ${breeze}
   void main(){
     float level=position.y,len=tuft.w*seed.z;
     vec2 dir=seed.xy,root=tuft.xy+dir*seed.w*tuft.w;
     vec3 force=localWind(tuft.xy);
     float flutter=sin(21.*tuft.x+16.21*tuft.y+airTime*8.11+position.y*1.61);
     vec2 sway=force.xy*(.057+.014*flutter+.025*len);
     float cs=cos(tuft.z),sn=sin(tuft.z);
     vec2 angle=mat2(cs,-sn,sn,cs)*dir;
     vec2 tangent=angle*position.z+sway;
     float tilt=min(1.525,length(tangent)*level);
     tilt*=1.+.089*force.z;

     vec2 direction=normalize(tangent);
     vec2 stem=root+direction*len*level*sin(tilt*.84);
     vec3 wp=vec3(stem.x,len*level*cos(tilt*.84),stem.y);
     vec3 toCam=cameraPosition-wp;
     float dist=length(toCam);
     vec2 across=normalize(vec2(-toCam.z,toCam.x));
     float area=max(.95,min(2.1,.84+.0010*dist*160./projectionMatrix[1][1]));
     wp.xz+=across*position.x*area;
     vec3 phase=normalize(toCam);
     float rim=pow(max(0.,-dot(phase,sun)),3.);
     float grain=.82+.18*dot(angle,sun.xz);
     vec3 tint=pigment*(.36+.9*level)*grain*(1.-.16*force.z);
     tint+=vec3(.65,.31,.084)*rim*pow(level,3.)*(.74+.5*grain);
     if(abs(wp.x-101.)<12.8&&abs(wp.z)<20.){
       vec2 uv=vec2((wp.x-101.)/26.+.5,wp.z/84.+.75);
       tint*=1.-(.67-.3*level)*textureLod(projectedShade,uv,2.24).r;
     }
     tint*=.75+.25*smoothstep(.0,.084,len);
     shade=mix(tint,vec3(.255,.24,.252),smoothstep(87.,570.,dist)*.64);
     gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
   fragmentShader:`varying vec3 shade;
   void main(){gl_FragColor=vec4(shade,1.);}`});
 function patch(amount,blades,delicate,spawn){
   const pos=[],orientation=[],index=[],tufts=[],pigments=[];
   for(let j=0;j<blades;j++){
     const a=r(0,Math.PI*2),height=r(.57,1.28),spread=r(.012,.39);
     const seed=delicate&&j===0, slender=seed?r(.0016,.0023):r(.0028,.0061);
     const bias=seed?r(.094,.28):r(.3,.99);
     const levels=seed?[[0,1],[.34,.94],[.68,.67],[.84,.52],[.87,2.57],[.964,2.04],[1,.03]]:
       delicate?[[0,1],[.37,.91],[.71,.74],[1,.039]]:[[0,1],[.58,.73],[1,.07]];
     for(let n=0;n<levels.length;n++){
       const [y,width]=levels[n],i=pos.length/3;
       for(let s of [-1,1]){
         pos.push(s*width*slender,y,bias);
         orientation.push(Math.sin(a),Math.cos(a),height*(seed?1.43:1),spread);
       }
       if(n!==0)index.push(i-2,i-1,i,i-1,i+1,i);
     }
   }
   const g=new T.InstancedBufferGeometry();
   g.setIndex(index); g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('seed',new T.Float32BufferAttribute(orientation,4));
   const bounds=new T.Box3();
   for(let i=0;i<amount;i++){
     const [x,z,h,heat]=spawn(i);
     const brush=.17*Math.sin(x*1.61+z*1.4)+.15*Math.sin(z*.59-x*.415)+.125*Math.sin(z*3.23+x*.71);
     const size=h*(.83+brush)*r(.44,1.36);
     const dry=rnd()-.24*brush+heat;
     const c=new T.Color(dry>.87?0xcca771:dry>.65?0xa48350:dry>.43?0x736c3d:dry>.18?0x66673d:0x4d552e);
     c.multiplyScalar(r(.265,.76)*(1+.29*brush));
     tufts.push(x,z,r(0,6.28),size);
     pigments.push(c.r,c.g,c.b);
     bounds.expandByPoint(new T.Vector3(x,0,z));
   }
   g.setAttribute('tuft',new T.InstancedBufferAttribute(new Float32Array(tufts),4));
   g.setAttribute('pigment',new T.InstancedBufferAttribute(new Float32Array(pigments),3));
   g.instanceCount=amount;
   g.boundingSphere=bounds.expandByScalar(1).getBoundingSphere(new T.Sphere());
   const field=mesh(g,mat,parent);field.renderOrder=-3;
 }
 // The kerb and centre of the dirt path stay clear. Taller growth survives
 // in the drainage strip where mowing is less frequent.
 for(let j=-3;j<=2;j++){
   const start=j*16;
   patch(1670,5,true,i=>{
     const z=i%5===0?r(23,29):r(29.3,31.84);
     return [start+r(0,16),z,z<30?.215:.327,.031];
   });
 }
 for(let j=0;j<5;j++)for(let s of [-1,1]){
   patch(620,4,j>1,i=>{
     const x=52+j*14+r(0,14),z=r(0,1)**1.2;
     const offset=Math.max(.18,1.24+1.15*Math.sin(x*.35)+.52*Math.sin(x*.68));
     return [x,s*(offset+z*12),(.081+.3*z)*r(.51,1.25),.32];
   });
 }
 // The worn centre has crushed straw. Seed heads and old perennial clumps
 // survive in the pockets between footpaths and beside the posts.
 for(const s of [-1,1]){
    const free=(x,z)=>!placements.slice(13).some(([a,_,b])=>(x-a)**2+(z-b)**2<.145);
    patch(3020,3,false,()=>{
      let x,z;
      do{
        x=r(89,111);z=s*r(.26,10.);
      }while(!free(x,z));
      const edge=Math.abs(z)+.65*Math.sin(x*.78)+.34*Math.cos(z*4.);
      const h=edge>2.2?.077:.032;
      return [x,z,h*r(.41,1.5),r(.04,.38)];
    });
    const bushes=[];
    for(let i=0;i<156;i++){
      const x=r(83,111),z=s*r(1.59,10.4);
      if(free(x,z))bushes.push([x,z,r(.051,.264)]);
    }
    patch(2480,4,true,()=>{
       const [x,z,h]=bushes[Math.floor(rnd()*bushes.length)];
       const rad=.44*rnd(),a=rnd()*6.283;
       return [x+Math.cos(a)*rad,z+Math.sin(a)*rad,h*(1.18-rad*1.54),.174];
    });
    patch(1260,3,true,()=>{
       const x=r(64,98),z=s*(1.33+.63*Math.sin(x*.577)+r(.1,.92));
       return [x,z,.158*r(.51,1.39),.29];
    });
 }
 // Beyond the photographers only sparse, short stubble is visible.
 for(let j=0;j<4;j++)for(let s of [-1,1]){
   patch(1690,3,false,i=>{
     const x=-465+132*j+r(0,132);
     return [x,s*(r(22.45,s<0?58:31.58)),.185,r(-.08,.14)];
   });
 }
 return (t,wall)=>{time.value=t;clock.value=wall};
}
