// A shared, deformable head. Each portrait is a single instance, with
// muscle displacements in vertex-indexed half-float texture layers.
import * as T from '../vendor/three.module.min.js';
import {faceIndices} from './visibility.js';
import {binary,pixels,pixelReader} from './library.js';

async function makeUp(mobile){
 const size=mobile?512:1024,stride=size*size*4;
 const map=new Uint8Array(stride*4),context=pixelReader(size);
 const faces=await Promise.all(['skin','pores','mouth','iris','dermis'].map(k=>pixels(k+'.jpg',context,size)));
 for(let i=0;i<4;i++)map.set(faces[i],i*stride);
 for(let i=0;i<stride;i+=4)map[stride+i+3]=faces[4][i];
 context.canvas.width=1;
 const tex=new T.DataArrayTexture(map,size,size,4);
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.anisotropy=mobile?2:4;tex.needsUpdate=true;
 return tex;
}
export async function loadLikeness(mobile){
 const [raw,skin]=await Promise.all([binary('head.bin.gz'),makeUp(mobile)]);
 const [n,count,bases,rows]=new Uint32Array(raw,0,4);
 const indexOffset=16+n*9*4,sculptOffset=indexOffset+count*2;
 if(bases!==11||count%3||n>65535||raw.byteLength!==sculptOffset+1024*rows*bases*16)throw Error('Invalid head cache');
 const g=new T.InstancedBufferGeometry();
 const body=new Float32Array(raw,16,n*9);
 const ab=new T.InterleavedBuffer(body,9);
 g.setAttribute('position',new T.InterleavedBufferAttribute(ab,3,0));
 g.setAttribute('normal',new T.InterleavedBufferAttribute(ab,3,3));
 g.setAttribute('uv',new T.InterleavedBufferAttribute(ab,2,6));
 g.setIndex(new T.BufferAttribute(new Uint16Array(raw,indexOffset,count),1));
 const dye=new Uint8Array(n*4).fill(255),joint=new Uint8Array(n*2);
 for(let i=0;i<n;i++){
  const zone=body[i*9+8];dye[i*4+3]=zone;
  joint[2*i]=2;joint[2*i+1]=zone===41?1:zone===44?2:0;
 }
 g.setAttribute('pigment',new T.BufferAttribute(dye,4,true));
 g.setAttribute('joint',new T.BufferAttribute(joint,2));
 const tex=new T.DataArrayTexture(new Uint16Array(raw,sculptOffset),1024,rows,2*bases);
 tex.type=T.HalfFloatType;tex.magFilter=tex.minFilter=T.NearestFilter;tex.needsUpdate=true;
 const simplify=distant=>{
  const shape=new T.InstancedBufferGeometry();
  for(const [name,attribute] of Object.entries(g.attributes))shape.setAttribute(name,attribute);
  shape.setIndex(new T.BufferAttribute(faceIndices(body,g.index.array,distant),1));
  return shape;
 };
 return {jaw:(actor,scalp)=>contour(actor,body,g.index.array,tex.image.data,1024*rows,scalp),geo:g,coarse:simplify(false),far:simplify(true),uniforms:{sculpt:{value:tex},flesh:{value:skin}}};
}
const ages={king:.984,bishop:1.126,monk:.74,guard:.637,noble:.59,page:.016,runner:.18,smith:.62,prisoner:.71,maid:.21};
function character(actor){
 const {role,seed}=actor;
 const woman=['maid','villager','cook'].includes(role),youth=role==='page';
 let age=actor.veteran?1.117:ages[role]??.41;
 age=Math.max(.017,age+(youth?.02:.242)*Math.sin(seed*3.753));
 const breadth=(woman?-.78:youth?-.176:actor.veteran?1.381:1.116)+.314*Math.cos(57.91*seed);
 const shadow=woman||youth?0:Math.min(.97,age+.29+.134*Math.sin(seed));
 // Keep the surface treatment with this head even as it changes LOD.
 // The sign selects field grime. The magnitude is its anatomical scale.
 const soldier=role==='guard'||role==='raider';
 return [breadth,age,shadow,soldier?-.906:youth?.953:.906];
}
// A tilt is solved about a point on the lower lip. Acquire it once
// after the age and facial proportions have been assigned.
export function lipPoint(actor,scan){
 const height=.069;
 const hit=scan(0,(height-.013)/.906,1);
 const depth=hit?hit.point[2]*.906*(1.+.038*Math.cos(actor.id*6.477)):.122;
 return [0,height,depth+.00081];
}
export function installHeads(pipe,actors,uniforms){
 if(!pipe.head)return;
 for(const a of actors){
  if(a.style==='eat'||a.style==='toast')a.lip=lipPoint(a,pipe.head.jaw(a));
 }
 const faces=actors.map(character);
 const group=geo=>portraitGroup(pipe,actors,uniforms,geo,faces);
 const near=group(pipe.head.geo),middle=group(pipe.head.coarse),far=group(pipe.head.far);
 return {
  add(actor,speech,detail,distant){(detail?near:distant?far:middle).add(actor,speech)},
  commit(){near.commit();middle.commit();far.commit()}
 };
}
function portraitGroup(pipe,actors,uniforms,g,features){
 const a=new T.InstancedBufferAttribute(new Float32Array(4*actors.length),4).setUsage(T.DynamicDrawUsage);
 const b=new T.InstancedBufferAttribute(new Float32Array(4*actors.length),4).setUsage(T.DynamicDrawUsage);
 const aim=new T.InstancedBufferAttribute(new Float32Array(3*actors.length),3).setUsage(T.DynamicDrawUsage);
 g.setAttribute('eyeAim',aim);
 g.setAttribute('personData',a);g.setAttribute('traits',b);g.instanceCount=0;
 const mesh=new T.Mesh(g);mesh.frustumCulled=false;
 pipe.addSolid(g,{PEOPLE:1,PORTRAIT:1},{...uniforms,...pipe.head.uniforms},mesh,false);
 let count=0;
 return {
  add(actor,speech){
   a.setXYZW(count,actor.id,0,+(actor.style==='sleep'),speech);
   aim.setXYZ(count,actor.eyeX,actor.eyeY,actor.fixation);
   b.setXYZW(count,...features[actor.id]);count++;
  },
  commit(){
   g.instanceCount=count;mesh.visible=count>0;
   if(count)a.needsUpdate=b.needsUpdate=aim.needsUpdate=true;
   count=0;
  }
 };
}


// Find facial hair roots on the sculpted cheek, before its joint is
// posed. Each horizontal ray intersects only triangles in the same 2 mm
// slice. Its barycentric weights also interpolate the jaw movement.
export function contour(actor,data,index,muscle,stride,scalp=false){
 const [sex,age]=character(actor),id=actor.id;
 const weights=[sex,age,.704*Math.sin(id*5.954),.716*Math.cos(id*6.712),
  .843*Math.sin(id*4.549),.1,0.,.986,.13,0.,.5];
 const vertices=[],bins=Array.from({length:scalp?154:61},()=>[]);
 const half=T.DataUtils.fromHalfFloat;
 for(let i=0;i<data.length;i+=9){
  if(data[i+8]!==41||(!scalp&&(data[i+1]>.128||data[i+2]<-.062)))continue;
  const k=i/9;
  const delta=(j,w)=>half(muscle[4*(2*stride*j+k)+w]);
  const v=[];
  for(let a=0;a<3;a++){
   let d=data[i+a];
   for(let j=0;j<11;j++)d+=weights[j]*delta(j,a);
   v.push(d*[1.163,1.16,1.19][a]);
  }
  v[2]+=.037;
  // Index 6 opens the lower jaw and 9 purses the lips. Store the
  // displacement in metres, prior to head scaling.
  for(let a=0;a<3;a++)v.push((.686*delta(6,a)+.517*delta(9,a))*[1.163,1.16,1.19][a]);
  vertices[k]=v;
 }
 for(let i=0;i<index.length;i+=3){
  const a=vertices[index[i]],b=vertices[index[i+1]],c=vertices[index[i+2]];
  if(!a||!b||!c)continue;
  const j=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])*500));
  const k=Math.min(bins.length-1,Math.floor(Math.max(a[1],b[1],c[1])*500));
  const tri=[a,b,c].sort((a,b)=>a[1]-b[1]);
  for(let h=j;h<=k;h++)bins[h].push(tri);
 }
 return (x,y,z)=>{
  const length=Math.hypot(x,z-.024);
  const X=x/length,Z=(z-.024)/length;
  let depth=0,shift;
  for(const [a,b,c] of bins[Math.floor(y*500)]||[]){
   if(y<a[1]||y>=c[1])continue;
   const d=y<b[1]?a:c;
   const t=(y-a[1])/(c[1]-a[1]),k=(y-b[1])/(d[1]-b[1]);
   const at=i=>a[i]+(c[i]-a[i])*t;
   const end=i=>b[i]+(d[i]-b[i])*k;
   const r=at(0)*Z-(at(2)-.024)*X,s=end(0)*Z-(end(2)-.024)*X;
   if(r*s>0||r===s)continue;
   const f=r/(r-s);
   const cut=i=>at(i)*(1-f)+end(i)*f;
   const offset=cut(0)*X+(cut(2)-.024)*Z;
   if(offset>depth){
    depth=offset;
    shift=[cut(3),cut(4),cut(5)];
   }
  }
  if(!shift)return null;
  return {point:[X*depth,y,Z*depth+.024],shift};
 };
}
