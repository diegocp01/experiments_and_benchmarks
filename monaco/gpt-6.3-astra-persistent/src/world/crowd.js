import {stands} from './spectators.js'
import * as T from 'three'
import {vec,rng,col,tint} from './mesh.js'
import {sample,wrap,L} from '../track.js'
const {sin,cos,PI,floor,min,max}=Math
const U=vec(0,1,0)
const skin=[0xb57850,0xdba479,0x945831,0xeec098,0xc38768,0x693927,0xd69771,0xce9f80,0xeaaf90]
const hair=[0x281e1b,0x654837,0x242428,0x966f43,0x3d271d,0xe5ddcf,0xd7ac73]
const wardrobe=[0xefe4d7,0xeee2d3,0xb9c9e4,0xfefdf6,0xf9f0e6,0xf3f0e8,0xe4161d,0xf24728,0x062039,0x274172,0xebb02d,0x1c7cb0,0x242532,0x394756,0x1b4484,0xb9d4e5,0x9b152a,0xf5ebe3,0x88b9a2,0xe59272,0x474245,0xb7e0ef,0xf45a13,0x4993c3,0xfaf3ec,0xfbf8ee,0xfffffc,0xfff9f1,0xede4d5,0xfffdf8,0xeedfe1,0xe3edff,0xf6f2eb,0xf3e1bd,0xf7e6c9]
const pick=(r,a)=>a[(r()*a.length)|0]
// A spectator is a tiny rig. Shoulder weights, hand weights and body colors
// are shared across a block of seats. Pose and reaction timing vary per person.
function spectator(lod){
 const p=[],n=[],c=[],ids=[],bone=[],index=[]
 function ring(y,w,d,z,tag,shade,b,segments,xc=0,rot=0){
  let start=p.length/3
  for(let j=0;j<segments;j++){
    let a=j*2*PI/segments
    const q=sin(a),s=cos(a)
    p.push(q*w+xc,y,z+s*d)
    n.push(q*.94,rot,s*.94)
    c.push(shade,shade,shade);ids.push(tag);bone.push(b)
  }
  return start
 }
 function lathe(profile,count,xc=0,b=0){
  let base
  for(let j=0;j<profile.length;j++){
   const [h,w,d,z,id,color=.9,dy=j===profile.length-1?.6:0]=profile[j]
   const next=ring(h,w,d,z,id,color,b,count,xc,dy)
   if(j>0)for(let k=0;k<count;k++){
    let l=(k+1)%count
    index.push(base+k,base+l,next+k,base+l,next+l,next+k)
   }
   base=next
  }
  for(let i=1;i<count-1;i++)index.push(base,base+i,base+i+1)
 }
 if(lod===-1){
   lathe([[.081,.179,.136,.014,1,.222],[1.514,.306,.189,-.019,0,.94,.419]],3)
   lathe([[1.485,.128,.128,-.037,2,.769],[1.793,.119,.118,-.046,3,.91]],3)
 }else if(lod===1){
   // Small groups alongside the Armco can be as close as a few metres
   // in the mirrors or on a guest's phone. Give them a proper silhouette.
   lathe([[.839,.167,.112,.019,1,.63],[1.027,.185,.146,.008,0,.828],
     [1.408,.244,.162,-.012,0,.983],[1.511,.128,.11,-.026,0,.91]],6)
   lathe([[1.499,.081,.08,-.023,2,.634],[1.643,.119,.125,-.048,2,1],
     [1.731,.116,.133,-.057,3,.91],[1.795,.074,.101,-.039,3,1]],5)
   for(const side of [-1,1]){
     lathe([[.034,.082,.133,-.051,5,.59],[.497,.097,.099,0,1,.786],[.956,.109,.131,.016,1,.778]],4,.111*side)
     lathe([[.792,.053,.046,-.16,2,.83],[1.121,.049,.064,-.032,2,.978],
       [1.239,.071,.074,-.014,0,.894],[1.42,.073,.09,-.023,0,.942]],4,.223*side,side)
   }
 }else{
   // At 90–150 m the knee still breaks the lower silhouette, and a waving
   // forearm reads against sky. Keep both within 46 triangles per spectator.
   lathe([[.064,.187,.128,-.037,1,.38],[.52,.212,.119,.004,1,.54],
     [.917,.201,.142,.014,1,.714],[1.429,.258,.173,-.017,0,1],[1.532,.146,.117,-.022,0,.958]],3)
   lathe([[1.503,.117,.12,-.043,2,.811],[1.792,.112,.131,-.062,3,.96]],3)
   for(const side of [-1,1]){
     lathe([[.841,.048,.061,-.138,2,.92],[1.417,.077,.09,-.038,0,.912]],3,.224*side,side)
   }
 }
 const g=new T.BufferGeometry()
 for(let [key,v,size]of [['position',p,3],['normal',n,3],['color',c,3],['part',ids,1],['bone',bone,1]])g.setAttribute(key,new T.Float32BufferAttribute(v,size))
 g.setIndex(index)
 return g
}
const poseGLSL=`
  attribute vec4 guest;
  attribute vec3 complexion;
  attribute vec3 hairColor;
  attribute float part;
  attribute float bone;
  uniform vec4 crowdClock;
  uniform sampler2D routeCues;
  mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  float random(float k){return fract(k*12.177+fract(k*.81517)*17.719);}
  vec3 animateGuest(vec3 p){
    float t=crowdClock.x,phase=guest.x,role=guest.z;
    vec2 cue=texture2D(routeCues,vec2(abs(guest.y)/3337.,.5)).rg;
    float reaction=cue.x,finish=smoothstep(.29,.86,crowdClock.w);
    float energy=clamp(.755*reaction+crowdClock.z*reaction+.68*finish,0.,1.);
    float rhythm=t*(.771+.442*random(phase*2.77))+phase;
    float seat=random(phase*1.1);
    float motion=.017*sin(rhythm*.784)+.009*cos(rhythm*.941);
    float stand=role==1.?smoothstep(.864,.944,seat+motion+.219*energy+.511*finish):1.;
    float rest=1.-stand;
    float h=p.y;
    p.y-=rest*clamp(h-.502,0.,.425);
    p.z+=rest*mix(-.324,.061,smoothstep(.518,.897,h));
    if(role==1.){
      p.y+=rest*smoothstep(.51,.917,h)*(.406/instanceMatrix[1].y-.492);
      p.z-=.262*stand/length(instanceMatrix[2].xyz);
    }
    if(abs(bone)==1.){
      float cheer=.351*random(phase*.788)+.262*sin(rhythm*1.114)+energy*.517;
      float urge=smoothstep(.419,.612,cheer);
      float wave=urge*mix(.217,1.,step(.44,random(phase*7.891+bone)));
      float angle=.117+rest*.475+.185*random(phase+bone)+wave*(1.961+.28*sin(t*5.+phase));
      float lift=1.42-rest*(.917-.406/instanceMatrix[1].y);
      float offset=role==1.?-.262*stand/length(instanceMatrix[2].xyz):0.;
      p.yz-=vec2(lift,0.);
      p.z-=offset;
      p.yz=spin(angle)*p.yz;
      p.z+=offset;
      p.yz+=vec2(lift,0.);
      p.x+=bone*wave*(.053+.106*sin(t*5.07+phase));
    }
    float shift=.016*sin(rhythm)+.047*(random(phase*9.15)-.5);
    p.x+=shift*p.y;
    p.z-=(.019+.062*rest)*smoothstep(.88,1.744,h);
    p.xz=spin(sign(guest.y)*(cue.y-.5)*.89*smoothstep(1.04,1.647,h))*p.xz;
    p.y+=.007*sin(t*1.84+phase)*smoothstep(.823,1.472,h);
    if(finish>.1&&random(phase*2.21)>.71)p.y+=.098*max(0.,sin(9.3*t+phase))*finish;
    return p;
  }`

// One small circular lookup replaces a full field scan in every vertex.
// Neighbouring texels correspond to 13 metres of track. The two channels
// describe the nearest car's approach and the direction in which to look.
function signals(){
 const n=256,bytes=new Uint8Array(n*2)
 const map=new T.DataTexture(bytes,n,1,T.RGFormat,T.UnsignedByteType)
 map.minFilter=map.magFilter=T.LinearFilter;map.wrapS=T.RepeatWrapping
 let last=-1
 function update(cars,time){
   const tick=floor(time*18)
   if(tick===last)return
   last=tick
   for(let i=0;i<n;i++){bytes[i*2]=0;bytes[i*2+1]=128}
   for(const c of cars){
     const offset=wrap(c.s)*n/L
     for(let k=floor(offset)-6;k<=floor(offset)+6;k++){
       const i=(k+n)%n*2,d=(offset-k-.5)*L/n
       const action=max(0,min(1,(83-Math.abs(d))/69))
       if(action*255<bytes[i])continue
       bytes[i]=Math.round(255*action)
       bytes[i+1]=Math.round(127.5+127.5*action*d/Math.sqrt(d*d+223))
     }
   }
   map.needsUpdate=true
 }
 return {map,update}
}
function crowdMat(clock,reactions){
 const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
   s.uniforms.crowdClock={value:clock};s.uniforms.routeCues={value:reactions.map}
   s.vertexShader=poseGLSL+'\n'+s.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    vec3 clothes=instanceColor.rgb;
    if(part==1.)clothes=mix(vec3(.011,.017,.028),vec3(.18,.18,.24),random(guest.x*3.));
    if(part==2.)clothes=complexion;
    if(part==3.)clothes=random(guest.x*1.27)<.369?clothes:hairColor;
    if(part==4.)clothes=mix(clothes,vec3(.88),step(.59,random(guest.x*3.4)));
    if(part==5.)clothes=vec3(.016,.018,.021);
    if(part==6.)clothes=vec3(.98,.89,.61);
    vColor.xyz=clothes*color*guest.w;
    `).replace('#include <begin_vertex>','vec3 transformed=animateGuest(position);')
 }
 return m
}
export function audience(parent,bank,cast){
 const r=rng(1505),blocks=new Map,clock=new T.Vector4(),reactions=signals(),material=crowdMat(clock,reactions)
 const base=[0,-1,1].map(spectator)
 const seated=stands(parent,bank,cast,clock)
 let count=0
 function add(p,theta,role=0,s=0,color,scale=1){
   let key=floor(p.x/34)+'/'+floor(p.z/34)+'/'+floor(p.y/20)
   if(!blocks.has(key))blocks.set(key,[])
   let side=1
   if(role===1){
      const near=sample(s)
      const u=(p.x-near.x)*near.tx+(p.z-near.z)*near.tz
      side=(p.x-near.x)*near.rx+(p.z-near.z)*near.rz>0?1:-1
      if(Math.abs(u)<39)s+=u
   }
   const dye=role===2?0xfa5519:role===3?0xd7d6d0:color||pick(r,wardrobe)
   blocks.get(key).push({p,theta:theta+(r()-.5)*(role===5?.68:.47),role,s:wrap(s),side,shirt:tint(dye,.72+r()*.423),skin:col(pick(r,skin)),hair:col(pick(r,hair)),seed:r()*100,scale:(.855+r()*.161)*scale})
   count++
 }
 const groups=[]
 function bake(){
  for(const list of blocks.values()){
    if(!list.length)continue
    let options=new Float32Array(4*list.length),skin=new Float32Array(3*list.length),hair=new Float32Array(3*list.length)
    const geometry=base.map(b=>{
      let geo=new T.BufferGeometry()
      geo.index=b.index
      for(let key in b.attributes)geo.setAttribute(key,b.attributes[key])
      geo.setAttribute('guest',new T.InstancedBufferAttribute(options,4))
      geo.setAttribute('complexion',new T.InstancedBufferAttribute(skin,3))
      geo.setAttribute('hairColor',new T.InstancedBufferAttribute(hair,3))
      return geo
    })
    const mesh=new T.InstancedMesh(geometry[0],material,list.length),mat=new T.Matrix4(),q=new T.Quaternion()
    mesh.name='Spectator block';mesh.receiveShadow=true
    for(let [i,v] of list.entries()){
      const w=v.scale*(.82+.27*r())
      mat.compose(v.p,q.setFromAxisAngle(U,v.theta),vec(w,v.scale+.041,w))
      mesh.setMatrixAt(i,mat);mesh.setColorAt(i,v.shirt)
      options.set([v.seed,v.s*v.side,v.role,.58+r()*.43],i*4)
      v.skin.toArray(skin,i*3);v.hair.toArray(hair,i*3)
    }
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1
    parent.add(mesh);groups.push({geometry,mesh});seated.prepare(groups.at(-1),list)
  }
  blocks.clear()
 }
 function update({camera,time,sim,cars,quality=1}){
   let since=20
   for(let i=sim.events.length-1;i>=0;i--){
    const e=sim.events[i];if(e.time<time-3.5)break
    if(e.type==='overtake'&&e.id===3)since=Math.min(since,time-e.time)
   }
   const player=sim.player
   clock.set(time,wrap(player.s),Math.max(0,1-since*.33),player.finish!=null?.95:player.lap===2?.13:0)
   reactions.update(sim.cars,time)
   seated.update(groups,sim,camera,quality,cars)
 }
 return {add,bake,update,groups,seated,get count(){return count}}
}
