import * as T from '../vendor/three.module.min.js';
import {random,TAU,cos,sin,hypot,tint,mix} from './math.js';
import {MeshWriter,M,C} from './mesh.js';
import {bough} from './vegetation.js';
import {shared} from './shading.js';

// The distant tree line is drawn from the same recursive spruce silhouette
// at three headings. Each atlas column is a different tree grown at startup.
function spruceAtlas(){
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;
 const ctx=canvas.getContext('2d'),r=random(59172);
 function branch(x,y,u,v,size,k,ink){
  ctx.lineCap='round';ctx.lineWidth=size;ctx.strokeStyle='rgb('+ink+','+ink+','+ink+')';
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+u,y+v);ctx.stroke();
  if(!k)return;
  for(let j=0;j<(k===2?10:6);j++){
   let f=.06+.94*r(),s=r(.146,.46)*(1.-f*.46);
   let dx=u*s+r(-5,5),dy=v*s+Math.abs(u)*r(-.119,.29)*(1.-f*.39);
   branch(x+f*u,y+f*v,dx,dy,size*.576,k-1,Math.min(245,Math.floor(ink*r(.79,1.511))));
  }
 }
 for(let j=0;j<4;j++){
  ctx.save();ctx.translate(384*j+192,1024);const lean=r(-22,22);
  branch(0,0,lean,-1000,6,0,66);branch(0,0,lean*.6,-600,15,0,58);
  for(let i=0;i<231;i++){
   const f=r(.06,.994),len=(1.-f)**.701*147*r(.28,1.08)*(.89+.18*sin(94*f));
   const x=lean*f;
   branch(x,-f*1000,len*r.sign(),len*r(-.37,.31)-15,5.1,2,Math.floor(r(46,116)+f*29));
  }
  ctx.restore();
 }
 const tex=new T.CanvasTexture(canvas);tex.anisotropy=2;
 return tex;
}
const vertex=`
in vec4 forest;
in vec2 spread;
out vec3 pos;
out float tint;
out vec2 st;
uniform float time;
void main(){
 float a=spread.x;
 vec3 p=position*forest.w;
 p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xz*spread.y);
 pos=forest.xyz+p;
 pos.x+=sin(time*1.4137167+pos.z*.4+pos.x*.21)*p.y*.0172*uv.y;
 st=vec2((uv.x+floor(fract(forest.x*17.138)*4.))*.25,uv.y);
 tint=fract(forest.z*13.31);
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`;
const frag=shared+`
uniform sampler2D foliage;
in vec3 pos;
in float tint;
in vec2 st;
out vec4 fragColor;
void main(){
 vec4 leaf=texture(foliage,st);
 if(leaf.a<.33)discard;
 vec3 col=mix(vec3(.004,.009,.009),vec3(.024,.047,.058),(.72+.56*tint)*leaf.r*(.52+st.y));
 float hill=smoothstep(231.,372.,length(pos.xz));
 vec3 air=haze(col*(1.+flash*2.49),pos);
 fragColor=vec4(air*(1.-hill*.347),1.);
}`;
function pine(r){
 const g=new MeshWriter();
 g.rod([0,-.061,0],[0,1,0],.016,C.dark,M.oak,7,.0019);
 for(let j=0;j<13;j++){
  let f=.122+j*.068,s=.197*(1.-f)**.75+.006;
  const offset=r(0,TAU);
  for(let k=0;k<6;k++){
   let a=offset+TAU*k/6,x=sin(a),z=cos(a),l=s*r(.52,1.167);
   const p=[0,f+r(-.021,.012),0],tip=[l*x,f+l*r(-.32,.14),l*z];
   g.rod(p,tip,.0031,C.dark,M.oak,4,.0008,false);
   bough(g,p,tip,x,z,l,tint(0x354733,r(.67,1.436)));
  }
 }
 return g.geometry();
}
export function instances(geo,list){
 const inst=new T.InstancedBufferGeometry().copy(geo);
 inst.instanceCount=list.length;
 inst.setAttribute('forest',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(t=>t.slice(0,4))),4));
 const width=list[0].length-4;
 inst.setAttribute('spread',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(t=>t.slice(4))),width));
 let box=new T.Box3();
 for(let [x,y,z,h,yaw,w,sx,sz] of list){
  const reach=width===4?(.692*w+.145)*h:.3*h;
  const rise=width===4?reach*(Math.abs(sx)+Math.abs(sz)):0;
  box.expandByPoint(new T.Vector3(x-reach,y-.18*h-rise,z-reach));
  box.expandByPoint(new T.Vector3(x+reach,y+h*1.17+rise,z+reach));
 }
 inst.boundingBox=box;inst.boundingSphere=box.getBoundingSphere(new T.Sphere());
 return inst;
}
export function forest(w,scene,u,addSolid){
 if(!w.trees)return;
 const f=new MeshWriter(),r=random(1136);
 for(let j=0;j<3;j++){
  const a=j*TAU/6,x=.207*sin(a),z=.207*cos(a);
  f.quad([-x,0,-z],[x,0,z],[x,1,z],[-x,1,-z],0x293422,M.leaf,[[0,0],[1,0],[1,1],[0,1]]);
 }
 const coarse=f.geometry(),fine=[pine(r),pine(r),pine(r)];
 const groves=new Map(),specimens=new Map();
 for(const t of w.trees){
  const [x,y,z]=t;
  if(hypot(x,z)<123&&r()>.582){
   let id=Math.floor(x/44)*17+Math.floor(z/44);
   if(!specimens.has(id))specimens.set(id,[]);
   specimens.get(id).push(t);continue;
  }
  const id=Math.floor(x/135)*17+Math.floor(z/135);
  if(!groves.has(id))groves.set(id,[]);
  groves.get(id).push(t);
 }
 for(let list of specimens.values())addSolid(instances(r.pick(fine),list),{GROVE:1},null,null,false);
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:frag,glslVersion:T.GLSL3,
  uniforms:{...u,foliage:{value:spruceAtlas()}},side:T.DoubleSide});
 for(let list of groves.values())scene.add(new T.Mesh(instances(coarse,list),mat));
}
