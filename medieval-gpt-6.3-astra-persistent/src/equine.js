import * as T from '../vendor/three.module.min.js';
import {pixelReader,pixels,binary} from './library.js';

async function horsehide(mobile){
 const size=mobile?512:1024;
 const c=pixelReader(size);
 const [base,slope,orm]=await Promise.all(['coat','hide','sheen'].map(k=>pixels(k+'.jpg',c,size)));
 const stride=4*size*size;
 const data=new Uint8Array(stride*2);
 data.set(base);data.set(slope,stride);
 for(let i=0;i<stride;i+=4){
  data[i+3]=orm[i+1];data[stride+i+3]=orm[i];
 }
 c.canvas.width=1;
 const tex=new T.DataArrayTexture(data,size,size,2);
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.anisotropy=mobile?2:4;tex.needsUpdate=true;
 return tex;
}
export async function loadEquine(mobile){
 const [data,coat]=await Promise.all([binary('steed.bin.gz'),horsehide(mobile)]);
 const [n,indexCount]=new Uint32Array(data,0,2);
 if(n>65535||indexCount%3||data.byteLength!==8+n*40+indexCount*2)throw Error('Invalid equine mesh cache');
 const attributes=new T.InterleavedBuffer(new Float32Array(data,8,n*8),8);
 const bones=new T.InterleavedBuffer(new Uint8Array(data,8+n*32,n*8),8);
 const g=new T.InstancedBufferGeometry();
 g.setIndex(new T.BufferAttribute(new Uint16Array(data,8+n*40),1));
 for(let [key,len,offset] of [['position',3,0],['normal',3,3],['uv',2,6]])
  g.setAttribute(key,new T.InterleavedBufferAttribute(attributes,len,offset));
 g.setAttribute('parts',new T.InterleavedBufferAttribute(bones,4,0,false));
 g.setAttribute('influence',new T.InterleavedBufferAttribute(bones,4,4,true));
 const dye=new Uint8Array(n*4).fill(255);
 for(let i=0;i<n;i++)dye[i*4+3]=49;
 g.setAttribute('pigment',new T.BufferAttribute(dye,4,true));
 return {geo:g,coat};
}

export function mount(pipe,actors,uniforms){
 if(!pipe.equine)return;
 const {geo:g,coat}=pipe.equine;
 const animals=actors.filter(a=>a.role==='horse');
 const a=new T.InstancedBufferAttribute(new Float32Array(4*animals.length),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('personData',a);g.instanceCount=0;
 const mesh=new T.Mesh(g);mesh.frustumCulled=false;
 pipe.addSolid(g,{PEOPLE:1,EQUINE:1},{...uniforms,horsehide:{value:coat}},mesh,true,animals,null);
 let count=0;
 return {
  add(actor){a.setXYZW(count++,actor.id,1,actor.coat||0,actor.seed)},
  commit(){g.instanceCount=count;mesh.visible=count>0;if(count)a.needsUpdate=true;count=0}
 };
}
export const horseVertex=`
#ifdef EQUINE
in vec4 parts,influence;
out vec3 bindP,lay;
flat out float breed;
vec3 pivot(int j){
 if(j==0)return vec3(0.,1.19,0.);
 if(j==1)return vec3(0.,1.314,.532);
 if(j==2)return vec3(0.,1.978,.792);
 if(j==15)return vec3(0.,1.373,-.869);
 int limb=(j-3)%4;
 float side=limb%2==0?-1.:1.;
 float signZ=limb<2?1.:-1.;
 float z=limb<2?.582:-.573;
 return vec3(.203*side,j<7?1.162:j<11?.673:.352,
  z+(j<7?0.:j<11?(limb<2?.032:.078)*signZ:0.));
}
void articulate(inout vec3 p,inout vec3 N,out vec3 colour,int id){
 bindP=p;breed=personData.z;
 // Delay the last locks of tail hair behind the last swish.
 float t=time*.07853981634;
 float tail=1.-smoothstep(-1.243,-1.05,p.z);
 p.x+=tail*(.068*sin(69.*t+5.186*p.y+float(id))+.037*cos(99.*t+p.y*8.61));
 p.z+=tail*.023*cos(47.*t+p.y*13.+float(id));
 float ear=smoothstep(2.16,2.363,p.y)*smoothstep(.683,.932,p.z);
 p.x+=sign(p.x)*ear*.031*sin(25.*t+2.134*float(id)+sign(p.x));
 p.z+=ear*(.019*sin(19.*t+9.573*float(id))-.068);
 // Leave the end of the snout inside the sculpted muzzle. The upper
 // part of the bridge and the poll keep the four original bone weights.
 vec2 fromBase=p.yz-vec2(1.708,1.136);
 vec2 profile=mat2(.821,.57,-.57,.821)*fromBase;
 float jaw=(1.-smoothstep(.052,.113,profile.x))*smoothstep(-.167,-.089,profile.y)*smoothstep(.971,1.066,p.z);
 p.x*=1.-.462*jaw;
 p.yz-=vec2(.57,.821)*profile.y*.563*jaw;
 // Lay the coat along the skull, down the neck and back across
 // the haunch. Skin this direction with the coat. Deriving it from
 // screen-space UV derivatives put hard creases along triangle edges.
 float head=smoothstep(.741,.938,p.z)*smoothstep(1.472,1.831,p.y);
 float neck=smoothstep(.322,.755,p.z)*smoothstep(1.121,1.591,p.y);
 float leg=1.-smoothstep(.69,1.153,p.y);
 vec3 flow=mix(vec3(.207*p.x,-.527,-.95),vec3(.331*p.x,-1.,-.411),neck);
 flow=mix(flow,vec3(.489*p.x,-.821,.57),head);
 flow=mix(flow,vec3(.083*p.x,-1.,-.091),leg);
 vec3 pos=vec3(0.),normalSum=vec3(0.);
 lay=vec3(0.);
 for(int i=0;i<4;i++){
  if(influence[i]<=0.)break;
  int j=int(parts[i]+.5);
  mat3x4 m=pose(id,j);
  pos+=influence[i]*(vec4(p-pivot(j),1.)*m);
  normalSum+=influence[i]*(vec4(N,0.)*m);
  lay+=influence[i]*(vec4(flow,0.)*m);
 }
 p=pos;N=normalize(normalSum);
 colour=texelFetch(dyes,ivec2(3,id),0).rgb;
}
#endif
`;

export const horseVaryings=`
#ifdef EQUINE
in vec3 bindP,lay;
flat in float breed;
uniform highp sampler2DArray horsehide;
#endif
`;
export const coatShader=`
#ifdef EQUINE
 vec4 albedo=textureGrad(horsehide,vec3(tex,0.),tx,ty);
 vec4 slope=textureGrad(horsehide,vec3(tex,1.),tx,ty);
 vec2 body=vec2(bindP.z+.519*bindP.x,bindP.y+.34*bindP.x);
 vec4 hide=cloud(body*1.214+vec2(complexion,.441));
 vec4 patches=cloud(body*3.149+.094*hide.rg);
 vec4 hair=cloud(body*vec2(7.32,4.74));
 float gray=smoothstep(1.8,2.,breed)*(1.-smoothstep(2.,2.19,breed));
 vec3 bay=mix(vec3(.532,.307,.175),vec3(.297,.182,.143),smoothstep(.52,.74,breed));
 vec3 pigment=mix(bay,vec3(.838,.82,.778),gray);
 pigment=mix(pigment,vec3(.583,.381,.236),smoothstep(2.5,3.,breed));
 vec3 tint=albedo.rgb/.658;
 float contrast=.73+.096*smoothstep(.2,.7,complexion);
 rgb=pow(tint,vec3(contrast))*pigment*(1.023+.124*complexion);
 // Fleabitten grey, dapple, stockings and an irregular narrow blaze.
 float spot=smoothstep(.451,.799,.45*hide.r+.59*patches.b+.186*(hair.r-.5));
 rgb*=1.+(.281*gray+.132)*(spot-.426)+.079*(hide.b-.5)+.072*(hair.b-.5);
 float lower=1.-smoothstep(.119,.31,bindP.y+.109*hide.g);
 float sock=smoothstep(.636,.793,fract(complexion*3.264+.423*sign(bindP.x)+.812*sign(bindP.z)));
 rgb=mix(rgb,vec3(.758,.735,.665)*tint,lower*sock);
 float delta=bindP.x+.019*(hide.r-.5)+.008*(patches.b-.5);
 float nose=smoothstep(.861,1.101,bindP.z)*smoothstep(1.664,1.775,bindP.y);
 float star=1.-smoothstep(.006,.021,abs(delta)+.011*(hair.a-.5));
 rgb=mix(rgb,vec3(.787,.739,.673)*tint,nose*star*smoothstep(.284,.491,complexion));
 float tail=smoothstep(.694,.878,-bindP.z);
 rgb=mix(rgb,vec3(.128,.111,.097),tail);
 float mud=(1.-smoothstep(.021,.426,bindP.y+.21*(patches.b-.5)))*smoothstep(.042,.693,hair.b+.47*hide.b);
 rgb=mix(rgb,vec3(.236,.153,.094),.447*mud);
 microAO=.822+.178*slope.w;
 grain=.976+.146*(hair.a-.5);
 rough=clamp(.307+.294*albedo.a+.123*(hair.g-.5),.306,.719);
 n=perturb(N,(slope.rg-.5)*vec2(1.827,-1.827),dx,dy,tx,ty);
 // Short, close-lying hair changes direction along the face and shoulder.
 // Use derivatives of the skinned rest coordinates to filter the combed
 // strands as the camera pulls back to the entire mounted column.
 float face=smoothstep(1.42,1.67,bindP.y)*smoothstep(.656,.936,bindP.z);
 float side=smoothstep(.102,.258,abs(bindP.x));
 float curl=.016*(hide.b-.5)+.003*(patches.r-.5);
 float track=mix(bindP.y+.314*bindP.z+.114*bindP.x,
     abs(bindP.x)+.208*bindP.z-.209*bindP.y,face)+curl;
 float root=mix(bindP.z+.19*bindP.x,.749*bindP.y-.43*bindP.z,face);
 vec2 fur=vec2(track*6.23,root*1.271);
 vec4 locks=cloud(fur+vec2(.125,.674));
 vec4 nap=cloud(fur*vec2(2.79,2.109)+.017*locks.rg);
 float filterWidth=length(vec2(dFdx(track),dFdy(track)));
 float detail=1.-smoothstep(.00063,.004,filterWidth);
 float fleck=detail*(.253*(locks.b-.5)+.319*(nap.b-.5));
 grain*=.996+fleck+.187*(patches.b-.5)+.14*(hair.r-.5);
 n=normalize(n+vec3(nap.rg-.5,locks.b-.5)*(.207*detail+.031)+vec3(.419,.644,-.58)*fleck);
 float velvet=smoothstep(1.082,1.192,bindP.z)*(1.-smoothstep(1.734,1.866,bindP.y));
 rough=clamp(rough-.061+.182*fleck+.086*(patches.r-.5),.426,.743);
 rgb=mix(rgb,vec3(.155,.129,.126),.876*velvet);
 rough=mix(rough,.413,velvet);
#endif
`;

