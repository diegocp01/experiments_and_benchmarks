import * as T from 'three'
import {assetURL} from '../assets.js'
import {rng,vec} from './mesh.js'
import {diff,sample} from '../track.js'
const {max,min,abs,cos,sin,atan2,sqrt,exp}=Math
const bounded=(x,a,b)=>max(a,min(b,x))
export async function loadAudience(){
 const raw=await fetch(assetURL('assets/world/grandstands.bin'))
 const buffer=await new Response(raw.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let n=new DataView(buffer).getUint32(0,true)
 const head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)))
 let ofs=n+4
 function read(type,n){
   const bytes=n*type.BYTES_PER_ELEMENT
   const a=new type(buffer.slice(ofs,ofs+bytes));ofs+=bytes;return a
 }
 const actors=head.actors.map(info=>{
  const n=info.vertices,attributes=new T.InterleavedBuffer(read(Float32Array,n*5),5)
  // A texel stores quantized position and a folded octahedral surface normal.
  const words=read(Uint16Array,4*head.modes.length*n)
  const vat=new T.DataTexture(words,n,head.modes.length,T.RGBAIntegerFormat,T.UnsignedShortType)
  vat.internalFormat='RGBA16UI';vat.minFilter=vat.magFilter=T.NearestFilter;vat.needsUpdate=true
  const levels=info.levels.map(ct=>new T.BufferAttribute(read(Uint16Array,ct),1))
  const profile=info.figure?Uint8Array.from(atob(info.figure),q=>q.charCodeAt(0)):new Uint8Array(4*n)
  if(!info.figure)for(let i=0;i<n;i++){
    const y=attributes.array[i*5+4]
    profile.set([128,128,0,y>1.54?255:0],4*i)
  }
  const figure=new T.BufferAttribute(profile,4,true),joints=new Float32Array(31*3)
  if(info.pivots)joints.set(info.pivots)
  else for(let i=0;i<16;i++)joints.set([0,info.height-(i>=13?.63:.19),.04],3*i)
  return {attributes,vat,levels,info,figure,joints}
 })
 if(ofs!==buffer.byteLength)throw Error('Grandstand geometry mismatch')
 return actors
}
const dancing=`
uniform highp usampler2D keyframes;
uniform vec4 crowdClock;
uniform vec3 neck[31];
uniform float seatContact;
attribute vec4 guest;
attribute vec3 complexion;
attribute vec4 hairColor;
attribute vec3 fabric;
attribute vec4 figure;
varying vec4 cloth;
varying vec3 shades;
varying vec3 tinting;
varying vec3 outfit;
varying vec4 tailoring;
float h(float p){return fract(p*12.177+fract(p*.81517)*17.719);}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 decodeNormal(uint u){
 vec2 st=vec2(u&255u,u>>8u)/127.5-1.;
 vec3 n=vec3(st,1.-abs(st.x)-abs(st.y));
 n.xy-=sign(st)*max(0.,-n.z);
 return n;
}
struct Posture {vec3 p;vec3 n;vec3 joint;};
Posture samplePose(int index){
 #ifdef CLASSIC_STANDS
 if(index>=16)index=index>=24?(index==24?5:index==25?6:index==26?4:3):(index==18?15:13);
 #endif
 uvec4 bytes=texelFetch(keyframes,ivec2(gl_VertexID,index),0);
 return Posture(vec3(bytes.xyz)/20480.-vec3(1.5,.35,1.5),decodeNormal(bytes.w),neck[index]);
}
Posture blend(Posture a,Posture b,float t){
 return Posture(mix(a.p,b.p,t),mix(a.n,b.n,t),mix(a.joint,b.joint,t));
}
Posture pair(int a,int b,float t){
 if(t<.007)return samplePose(a);
 if(t>.993)return samplePose(b);
 return blend(samplePose(a),samplePose(b),t);
}
vec3 live(out vec3 surface){
 float t=crowdClock.x,seed=guest.x,kind=guest.z;
 float rhythm=t*(.771+.442*h(seed*2.77))+seed;
 float proximity=clamp(guest.w,0.,1.);
 float finish=smoothstep(.29,.86,crowdClock.w);
 float energy=clamp(proximity+.084*crowdClock.w+finish*.68,0.,1.);
 float seat=h(seed*1.1),habit=h(seed*3.93),reaction=h(seed*1.429);
 bool stand=kind<.5||kind>1.5;
 bool crew=kind>1.5&&kind<4.5;
 bool press=kind==3.;
 bool movie=habit<.183&&!crew;
 bool cap=h(seed*1.27)<(kind==2.?.83:.369);
 bool lens=h(seed*6.21)<.52;
 bool badge=crew||h(seed*4.3)>.83;
 float code=fabric.x;
 // Hidden accessory triangles collapse at one shared point, before any
 // deformations. A capless fan saves its full sequence of texture fetches.
 if(code==8.&&!cap||code==9.&&!lens||code==10.&&!movie||code==11.&&!press||code==12.&&!badge){
   surface=vec3(0.,1.,0.);return vec3(0.);
 }
 float waver=.017*sin(rhythm*.784)+.009*cos(rhythm*.941);
 float urge=seat+waver+.219*energy+.511*finish;
 float rise=stand?1.:smoothstep(.864,.944,urge);
 bool seated=rise<.5;
 float invite=h(seed*.788);
 float pulse=.219*sin(1.114*rhythm)+.105*sin(1.76*rhythm+.71);
 float action=crew||movie?0.:smoothstep(.401,.596,.352*invite+pulse+energy*(.309+.213*reaction));
 float wave=.5+.5*sin(4.74*rhythm+.143*sin(rhythm*3.));
 int base=seated?(habit<.467?16:habit<.727?17:13):(habit<.43?1:habit<.6?3:habit<.77?2:0);
 Posture anim;
 if(press||movie){
   float focus=smoothstep(-.297,.669,sin(.711*rhythm)+1.03*energy);
   if(press)anim=pair(11,12,focus);
   else if(rise<.005)anim=pair(15,18,focus);
   else if(rise>.995)anim=pair(9,10,focus);
   else anim=blend(pair(15,18,focus),pair(9,10,focus),rise);
 }else{
   if(action<.995){
     int other=seated?(base==17?13:base==16?17:16):(base+1)%4;
     float adjust=smoothstep(.189,.871,.5+.652*sin(.437*rhythm));
     anim=pair(base,other,adjust);
   }
   if(action>.005){
     Posture gesture;
     if(reaction<.268){
       float clap=.5+.5*cos(13.84*rhythm+.16*sin(rhythm*2.93));
       gesture=pair(seated?19:7,seated?20:8,clap);
     }else if(reaction<.486||finish>.5&&reaction>.742){
       gesture=pair(seated?22:24,seated?23:25,wave);
     }else if(reaction<.676&&!seated){
       gesture=samplePose(4);
       if(action>.53)gesture=blend(gesture,pair(5,6,wave),smoothstep(.53,.94,action));
     }else if(reaction<.804){
       gesture=samplePose(seated?21:26);
     }else if(reaction<.911){
       gesture=samplePose(seated?28:27);
     }else gesture=samplePose(seated?30:29);
     if(action>=.995)anim=gesture;
     else anim=blend(anim,gesture,action);
   }
   if(rise>.004&&rise<.996)anim=blend(anim,samplePose(14),1.-abs(2.*rise-1.));
 }
 vec3 p=anim.p;surface=anim.n;
 // Upper spine, neck and hands turn together around the joints of this
 // particular blended pose. A phone stays in the same plane as the hands.
 float torso=max(smoothstep(.812,1.424,fabric.z),figure.z);
 float head=figure.w;
 if(code==2.&&cap){
   vec3 hair=p-anim.joint;
   float crown=smoothstep(.059,.147,hair.y);
   p.xz-=.247*crown*hair.xz;p.y-=.036*crown;
 }
 float scan=.082*sin(.672*rhythm)+.037*sin(1.73*rhythm);
 float yaw=guest.y+scan;
 float pitch=hairColor.w+.044*cos(.911*rhythm);
 float twist=movie||press?.68:.277;
 if(head>.001){
   mat2 nod=turn(pitch*head*(movie||press?.43:1.));
   mat2 follow=turn(yaw*head*(1.-twist));
   p-=anim.joint;
   p.yz=nod*p.yz;surface.yz=nod*surface.yz;
   p.xz=follow*p.xz;surface.xz=follow*surface.xz;
   p+=anim.joint;
 }
 mat2 pan=turn(yaw*twist*torso);
 p.xz=pan*p.xz;surface.xz=pan*surface.xz;
 float aspect=h(seed*9.15);
 float shift=sin(rhythm)*.017+(aspect-.5)*.047;
 p.x+=shift*smoothstep(.03,1.5,p.y);
 p.y+=.006*torso*sin(t*1.84+seed);
 float jump=step(.71,h(seed*2.21))*max(0.,sin(t*9.3+seed))*smoothstep(.58,1.,energy)*action;
 p.y+=.099*jump*rise;
 if(!stand){
   // Keep each pelvis just inside the bucket without moving the shoe soles.
   // The halfway pose itself has a 139 mm step, so ease the extra travel
   // after that key pose. Filming guests use a direct sit-to-stand blend.
   float leg=smoothstep(.109,.664,fabric.z);
   p.y+=leg*(1.-rise)*(.406/instanceMatrix[1].y-seatContact);
   float stride=movie?rise:rise*(.127+.873*rise);
   p.z+=.262*stride/length(instanceMatrix[2].xyz);
 }
 float dark=.626+.417*min(1.,max(0.,p.y-.13))-.042*float(seated);
 cloth=vec4(code,fabric.y,dark,h(seed*2.6));
 shades=hairColor.rgb;tinting=complexion;outfit=vec3(fabric.z,kind,h(seed*7.345));
 tailoring=vec4((figure.x-.5)/.72,figure.y/1.34-.33,h(seed*4.622),h(seed+.93));
 // Art faces +Z. Circuit and boat placements expect local -Z as forward.
 p.xz=-p.xz;surface.xz=-surface.xz;
 return p;
}
`
function humanMaterial(actor,atlas,clock){
 const m=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,alphaTest:.34,alphaToCoverage:true})
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 function inject(s){
   s.uniforms.keyframes={value:actor.vat};s.uniforms.crowdClock={value:clock}
   s.uniforms.neck={value:actor.joints}
   // Buttock/thigh contact along the centre of the chair in keyframe 13.
   s.uniforms.seatContact={value:({marc:.425,ana:.419,leon:.402,oliver:.379,sara:.368})[actor.info.name]??.406}
   s.vertexShader=dancing+'\n'+s.vertexShader.replace('void main() {','void main() {\n vec3 posedNormal;vec3 here=live(posedNormal);')
    .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(posedNormal);')
    .replace('#include <begin_vertex>','vec3 transformed=here;')
 }
 if(!actor.info.pivots){depth.defines={...depth.defines,CLASSIC_STANDS:1};m.defines={...m.defines,CLASSIC_STANDS:1}}
 depth.onBeforeCompile=inject
 m.onBeforeCompile=s=>{
    inject(s)
    s.uniforms.guestHeight={value:actor.info.height}
    s.uniforms.gown={value:['ana','sara'].includes(actor.info.name)?1:0}
    s.fragmentShader=`varying vec4 cloth;
    varying vec3 shades;
    varying vec3 tinting;
    varying vec3 outfit;
    varying vec4 tailoring;
    uniform float guestHeight,gown;
    float seam(float d,float width){
      return 1.-smoothstep(width,width+.0019+.56*fwidth(d),abs(d));
    }
    `+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
     float id=cloth.x;
     vec3 dye=vColor.rgb;
     vec3 tex=diffuseColor.rgb;
     float v=dot(tex,vec3(.299,.587,.114));
     vec3 c=tex;
     if(id<.5){
       c=mix(tex,tinting*clamp(v*2.34,.29,1.29),.797);
     }else if(id<1.5){
       float x=abs(tailoring.x),y=outfit.x/guestHeight,z=tailoring.y;
       float slacks=(1.-gown)*(1.-smoothstep(.543,.566,y));
       float crew=step(1.75,outfit.y)*step(outfit.y,4.21);
       float linen=tailoring.z;
       vec3 navy=vec3(.012,.023,.049),ivory=vec3(.901,.853,.78);
       vec3 ink=dot(dye,vec3(.24,.63,.13))>.27?navy:ivory;
       vec3 chinos=mix(navy,vec3(.601,.498,.372),step(.752,cloth.w));
       if(cloth.w>.37&&cloth.w<.629)chinos=vec3(.06,.084,.141);
       vec3 weave=mix(dye,chinos,.946*slacks*(1.-crew));
       float upper=step(.567,y)*step(y,.852);
       if(linen<.166){
          float edge=seam(y-.813+.117*x,.0092)*step(.068,x);
          float fold=seam(x-.138,.0151)*step(.595,y)*step(y,.757);
          weave=mix(weave,ink,max(fold,edge)*.896);
          vec2 mark=vec2(tailoring.x-.083,(y-.738)*1.7);
          if(z>.055&&abs(mark.x)<.036&&abs(mark.y)<.027){
             weave=abs(mark.y)>.016?vec3(.577,.036,.021):ink;
          }
       }else if(linen<.268){
          float scale=y*18.+.113*sin(17.*x);
          float stripe=seam(fract(scale)-.5,.116)*(1.-smoothstep(.16,.69,fwidth(scale)));
          weave=mix(weave,ink,.617*upper*stripe);
       }else if(linen<.41){
          float scale=tailoring.x*23.73+.311*sin(y*13.);
          float stripe=seam(fract(scale)-.5,.043)*(1.-smoothstep(.26,.83,fwidth(scale)));
          weave=mix(weave,ink,.482*upper*stripe);
       }else if(linen<.493){
          float bib=seam(y-.716,.024)*step(x,.109);
          float stitch=seam(y-.751,.004)*step(x,.129);
          weave=mix(weave,ink,step(.05,z)*max(.723*bib,stitch));
       }
       float belt=seam(y-.552,.0097)*(1.-gown);
       weave=mix(weave,navy,.719*belt);
       c=mix(tex*.983,weave*(.744+v*.95),.801+.184*smoothstep(.05,.21,v));
       c*=1.088;
     }else if(id<2.5){
       c=shades*(.58+v*2.01);
     }else if(id<3.5){
       c=mix(tex,vec3(cloth.w*.27),.34);
     }else if(id>=7.5){
       diffuseColor.a=1.;
       c=id<8.5?mix(dye,vec3(.94,.92,.871),step(.69,cloth.w)):id<9.5?vec3(.015,.028,.044):id<10.5?vec3(.028,.026,.032):id<11.5?vec3(.019,.021,.025):vec3(.84,.79,.69);
       if(id==8.&&tailoring.w<.199)c=vec3(.733,.026,.028);
       if(id==8.&&tailoring.w>.863)c=vec3(.017,.034,.068);
     }
     diffuseColor.rgb=c*(.323+.677*cloth.y)*cloth.z;
    `).replace('#include <opaque_fragment>',`
     float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
     if(id==0.)outgoingLight+=diffuseColor.rgb*vec3(.16,.085,.049);
     if(id==1.)outgoingLight+=diffuseColor.rgb*vec3(.067,.078,.095);
     if(id==9.||id==10.)outgoingLight+=vec3(.052,.084,.113)*(.13+.74*edge);
     #include <opaque_fragment>
    `)
 }
 return {mat:m,depth}
}
function instanced(g,key,stride,n){
 let attrib=new T.InstancedBufferAttribute(new Float32Array(n*stride),stride).setUsage(T.DynamicDrawUsage)
 g.setAttribute(key,attrib);return attrib
}
function createPool(parent,template,material,n,level){
 const g=template
 const options=instanced(g,'guest',4,n),skin=instanced(g,'complexion',3,n),hair=instanced(g,'hairColor',4,n)
 const mesh=new T.InstancedMesh(g,material.mat,n)
 mesh.layers.set(1);mesh.name='Grandstands · articulated spectators '+level
 mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=level<2
 if(material.depth)mesh.customDepthMaterial=material.depth
 parent.add(mesh)
 const arrays=[mesh.instanceMatrix,mesh.instanceColor,options,skin,hair]
 const rows=options.array,matrix=mesh.instanceMatrix.array
 function push(v,pass,energy){
   const j=mesh.count++,i=j*4
   matrix.set(v.transform,j*16)
   v.shirt.toArray(mesh.instanceColor.array,j*3)
   rows[i]=v.seed;rows[i+1]=pass;rows[i+2]=v.role;rows[i+3]=energy
   v.skin.toArray(skin.array,j*3);v.hair.toArray(hair.array,j*4);hair.array[j*4+3]=v.pitch||0
 }
 function send(){
   mesh.visible=mesh.count>0
   if(!mesh.count)return
   for(let a of arrays){
      a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
   }
 }
 mesh.count=0
 return {mesh,push,send}
}
export function spectatorPools(parent,bank,cast,clock,capacities=[384,1024,2048,4064]){
 return bank.map(act=>{
   const map=cast.find(person=>person.key===act.info.name).data.map
   const material=humanMaterial(act,map,clock)
   return act.levels.map((index,i)=>{
    const geo=new T.BufferGeometry();geo.setIndex(index)
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(act.info.vertices*3),3))
    geo.setAttribute('uv',new T.InterleavedBufferAttribute(act.attributes,2,0))
    geo.setAttribute('fabric',new T.InterleavedBufferAttribute(act.attributes,3,2))
    geo.setAttribute('figure',act.figure)
    return createPool(parent,geo,material,capacities[i],i)
   })
 })
}
export function stands(parent,bank,cast,clock){
 const models=spectatorPools(parent,bank,cast,clock)
 const batches=models.flat(),personBounds=new T.Sphere(vec(),1.28)
 const viewProjection=new T.Matrix4(),frustum=new T.Frustum()
 const r=rng(1908)
 const candidates=[],targets=[]
 const studio=new T.Matrix4(),q=new T.Quaternion(),up=vec(0,1,0)
 function prepare(group,list){
   for(let v of list){
     const k=r()
     v.model=(v.role>=2&&v.role<=4)?(k<.54?0:2):(k<.34?0:k<.485?1:k<.745?2:k<.86?3:4)
     const w=v.scale*(.91+.266*r())
     const h=(v.scale+.055)*(v.model===3?.963:1)
     v.transform=Float32Array.from(studio.compose(v.p,q.setFromAxisAngle(up,v.theta),vec(w,h,w)).elements)
     v.height=h
     v.sine=sin(v.theta);v.cosine=cos(v.theta)
     v.pitch=0;v.look=0;v.energy=0;v.last=-Infinity;v.tracking=-1
     v.lag=.113+.052*(.5+.5*sin(v.seed*11.31))
     v.focus=.84+.15*sin(v.seed*10.913)
     v.favourite=(v.seed*3.267|0)%5
   }
   group.rows=list
   const p=list[0]
   group.s=p.s
   group.cut=77+3.1*sin(p.seed*1.43)
 }
 function eyes(v,t,cheer){
   const dt=t-v.last
   if(dt===0)return
   let target=-1,score=Infinity,dx=0,dz=0,range=0
   // Give the current subject a short advantage. Otherwise two abreast
   // would make every head flick between cars as they traded centimetres.
   for(let c of candidates){
     const x=c.x-v.p.x,z=c.z-v.p.z,sq=x*x+z*z
     if(sq>91*91||sq<.25||x*v.sine+z*v.cosine>2.4)continue
     const cost=sq*(v.tracking===c.id?.539:1)*(v.favourite===c.id%5?.706:1)
     if(cost>=score)continue
     target=c.id;dx=x;dz=z;score=cost;range=sq
   }
   let turn=0,tilt=0,near=0
   if(target>=0){
     range=sqrt(range)
     const interest=bounded((91-range)/49,0,1)
     turn=atan2(v.cosine*dx-v.sine*dz,-v.sine*dx-v.cosine*dz)
     turn=interest*v.focus*bounded(turn,-1.23,1.23)
     const elevation=v.p.y+v.height*(v.role===1?1.23:1.587)-targets[target].y-.63
     tilt=interest*bounded(atan2(elevation,range)-.224,-.319,.418)
     near=bounded((72-range)/57,0,1)
   }
   const influence=dt>.381||dt<0?1:1-exp(-dt/(target<0?.431:v.lag))
   const peak=max(cheer,.755*near)
   const rise=dt>.381||dt<0?1:1-exp(-dt/(peak>v.energy?.171:.725))
   v.look+=influence*(turn-v.look)
   v.pitch+=influence*(tilt-v.pitch)
   v.energy+=rise*(peak-v.energy)
   v.last=t;v.tracking=target
 }
 function update(groups,sim,camera,quality,cars){
   let scale=Math.max(.073,Math.min(1.72,Math.tan(camera.fov*.00872664626)*1.68))/quality
   const eye=camera.position
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(let c of sim.cars){
     const id=c.id
     const p=targets[id]??(targets[id]=vec())
     if(cars?.[id]?.root)p.copy(cars[id].root.position)
     else{
       const r=sample(c.s),d=c.d||0
       p.set(r.x+r.rx*d,r.y+r.bank*d,r.z+r.rz*d)
     }
     p.id=id
   }
   for(let bucket of batches)bucket.mesh.count=0
   for(let block of groups){
     const b=block.mesh.boundingSphere,dist=eye.distanceTo(b.center)-b.radius
     const visible=frustum.intersectsSphere(b)
     let lod=dist*scale
     block.mesh.visible=dist<545
     // Layer two is the compact representation for mirrors and live video.
     // Keep arm and leg motion discernible on the close pavement.
     const feedOnly=lod<block.cut&&(visible||dist<=25)
     const nearFeed=feedOnly&&dist<12&&block.rows.length<=168
     block.mesh.geometry=block.geometry[nearFeed?2:feedOnly?(dist<21?0:1):lod>149||!visible?1:0]
     if(!block.mesh.visible||lod>=block.cut||!visible&&dist>25){
       block.mesh.layers.set(0)
       continue
     }
     block.mesh.layers.set(2)
     candidates.length=0
     for(let c of sim.cars){
       if(abs(diff(c.s,block.s))<123)candidates.push(targets[c.id])
     }
     const cheer=clock.z*(1-min(1,abs(diff(block.s,sim.player.s))/110))
     for(let v of block.rows){
       personBounds.center.copy(v.p);personBounds.center.y+=1.113
       let d=eye.distanceTo(personBounds.center)
       personBounds.radius=d<21?1.735:1.397
       if(!frustum.intersectsSphere(personBounds))continue
       let z=d*scale,level=z<9.2?0:z<20.3?1:z<39.4?2:3
       if(!visible)level=max(2,level)
       const pools=models[v.model]
       while(level<3&&pools[level].mesh.count>=pools[level].mesh.instanceMatrix.count)level++
       if(pools[level].mesh.count<pools[level].mesh.instanceMatrix.count){
         eyes(v,clock.x,cheer)
         pools[level].push(v,v.look,v.energy)
       }
     }
   }
   for(let b of batches)b.send()
 }
 return {prepare,update,batches}
}
