import * as T from 'three'
import {footprints} from './footprints.js'
import {Batch,at,vec,root,rng,tint,drawTex,lambert,std,basic,yaw} from './mesh.js'
import {sample,L} from '../track.js'
export function ground(scene,maps){
 const g=root(scene),land=new T.BufferGeometry(),buffer=maps.terrain
 const [n,nt]=new Uint32Array(buffer,0,2),p=new Float32Array(buffer,8,n*3),c=new Uint8Array(buffer,8+n*12,3*n),idx=new Uint32Array(buffer,8+Math.ceil(n*15/4)*4,3*nt)
 const colors=new Float32Array(c.length)
 for(let i=0;i<c.length;i++)colors[i]=Math.pow(c[i]/255,2.16)
 land.setAttribute('position',new T.BufferAttribute(p,3));land.setAttribute('color',new T.BufferAttribute(colors,3));land.setIndex(new T.BufferAttribute(idx,1))
 land.computeVertexNormals()
 const mtl=lambert({side:T.DoubleSide})
 mtl.onBeforeCompile=s=>{
   s.uniforms.noiseMap={value:maps.noise};s.uniforms.rock={value:maps.stone};s.uniforms.ortho={value:maps.ortho};s.uniforms.closeOrtho={value:maps.closeOrtho}
   s.vertexShader='varying vec3 landPos; varying float landSlope;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlandPos=position;landSlope=normal.y;')
   s.fragmentShader='varying vec3 landPos; varying float landSlope; uniform sampler2D noiseMap; uniform sampler2D rock; uniform sampler2D ortho; uniform sampler2D closeOrtho;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=landPos.xz+landPos.y*vec2(-.36,1.);
   float patch1=texture2D(noiseMap,p*.00027).r;
   float patch2=texture2D(noiseMap,p*.00146).w;
   float patch3=texture2D(noiseMap,p*.0062).r;
   float patch4=texture2D(noiseMap,p*.031).w;
   float rocky=smoothstep(.12,.43,1.-landSlope+(patch1-.5)*.24+(patch2-.5)*.14);
   float outside=length(landPos.xz-vec2(250.,-120.));
   float town=1.-smoothstep(600.,1080.,outside);
   float relief=.8*(patch1-.5)+.59*(patch2-.5)+.61*(patch3-.5)+.27*(patch4-.5);
   diffuseColor.rgb*=clamp(1.+relief*(1.44-town*1.19),.26,1.9);
   vec3 stone=texture2D(rock,p*.039).rgb;
   vec2 uv=vec2(.5,.35714286)+landPos.xz/vec2(9806.77339,-9467.24262);
   vec2 margin=min(uv,1.-uv);
   vec3 survey=texture2D(ortho,uv).rgb;
   vec2 townUV=vec2(landPos.x+1200.,1400.-landPos.z)/3000.;
   vec2 border=min(townUV,1.-townUV);
   float closeMap=smoothstep(.0,.16,min(border.x,border.y));
   survey=mix(survey,texture2D(closeOrtho,townUV).rgb,closeMap);
   float more=smoothstep(25.,105.,distance(cameraPosition,landPos));
   float cover=(1.-town*(1.-more*.56*(1.-rocky)))*smoothstep(.0,.05,min(margin.x,margin.y))*(1.-smoothstep(.53,.91,survey.b));
   float forest=1.-smoothstep(.034,.104,survey.r);
   vec3 woodTint=mix(vec3(1.15,1.08,1.035),vec3(.88,1.24,.78),forest);
   vec3 ridge=mix(vec3(.069,.076,.048),vec3(.256,.226,.17),smoothstep(.35,.79,rocky));
   ridge*=.79+.64*relief;
   vec3 nearCliff=mix(diffuseColor.rgb,stone*vec3(1.04,.98,.94),.74*rocky);
   diffuseColor.rgb=mix(ridge,nearCliff,town);
   diffuseColor.rgb=mix(diffuseColor.rgb,survey*woodTint*(.96+.32*rocky)*(.87+.43*patch2),cover);
   diffuseColor.rgb*=mix(.87,1.,town);
   // Raw faces of the escarpment between the planted terraces.
   float escarpment=smoothstep(349.,366.,landPos.z+max(0.,landPos.x-168.)*.253)
        *smoothstep(3.,14.,landPos.y)*smoothstep(0.,23.,landPos.x+148.)
        *smoothstep(0.,40.,501.-landPos.x)*smoothstep(0.,18.,495.-landPos.z);
   vec3 rockFace=(sqrt(stone)*.87+vec3(.13,.114,.09))*(.74+.8*patch3)*vec3(1.22,1.14,1.11);
   vec3 stepFace=mix(vec3(.075,.083,.039),rockFace,smoothstep(.08,.73,rocky+.33*(patch2-.23)));
   diffuseColor.rgb=mix(diffuseColor.rgb,stepFace,escarpment*.89);
   
   `)
 }
 let ground=new T.Mesh(land,mtl);ground.name='Alpes-Maritimes · Copernicus GLO-30';ground.receiveShadow=true;g.add(ground)
 const quay=new Batch,roads=new Batch,tarmac=new Batch,edge=footprints.edge
 for(let i=3;i<edge.length;i+=3){
  let a=vec(...edge.slice(i-3,i)),b=vec(...edge.slice(i,i+3))
  let ad=a.clone(),bd=b.clone();ad.y=bd.y=-.35
  quay.quad(ad,bd,b,a,0x917c66)
  if(a.x>50&&a.x<760&&a.z>-250&&a.z<390&&Math.abs(b.y-a.y)<1.2&&b.distanceTo(a)<110)quay.beam(a,b,.23,0xdcceb4,4)
 }
 for(const pts of footprints.piers){
  for(let j=2;j<pts.length;j+=2){
   const a=vec(pts[j-2],.71,pts[j-1]),b=vec(pts[j],.71,pts[j+1])
   const l=a.distanceTo(b)
   if(l>170)continue
   const rot=Math.atan2(b.x-a.x,b.z-a.z)
   const mid=a.clone().lerp(b,.5)
   quay.box(mid,1.73,.51,l+.1,0xaaa399,rot)
   quay.box(mid.add(vec(0,.28,0)),1.5,.082,l,0xc5a27a,rot)
   for(let k=.1;k<l;k+=13)quay.pole(a.clone().lerp(b,k/l).add(vec(.74,-.26,.1)),.11,1.65,0x4d5256,6)
  }
 }
 for(const [width,pts] of footprints.roads){
  for(let j=3;j<pts.length;j+=3){
   const a=vec(pts[j-3],pts[j-2]+.15,pts[j-1]),b=vec(pts[j],pts[j+1]+.15,pts[j+2])
   if(Math.abs(a.y-b.y)>.52*a.distanceTo(b))continue
   if(a.z>330&&a.z<460&&a.x> -143&&a.x<401)continue // custom ramps and stairs of Monaco-Ville
   const perp=vec(b.z-a.z,0,a.x-b.x).normalize().multiplyScalar(.47*width)
   roads.quad(a.clone().sub(perp),b.clone().sub(perp),b.clone().add(perp),a.clone().add(perp),0x777373)
  }
 }
 // Mirabeau Haute and the return from the hairpin are only 12.3 m apart.
 // Taper the upper retaining wall down to a narrow sidewalk so its footing
 // stays behind the opposite guardrail on the lower road.
 function verge(p,side){
  if(p.tunnel)return side*6.5
  if(side>0||p.s<=1168||p.s>=1264)return side*9.1
  const u=T.MathUtils.smoothstep(p.s,1168,1192)*(1-T.MathUtils.smoothstep(p.s,1244,1264))
  return side*T.MathUtils.lerp(9.1,p.half+.86,u)
 }
 // Continuous verges bridge the high-resolution track to the coarser terrain.
 for(let s=0;s<L;s+=2){
  let a=sample(s),b=sample(Math.min(s+2,L))
  for(let sign of [-1,1]){
   let u=a.half*sign,v=b.half*sign,w=verge(a,sign),z=verge(b,sign)
   tarmac.quad(at(a,u,-.08),at(a,w,-.115),at(b,z,-.115),at(b,v,-.08),0x8d8886)
   tarmac.quad(at(a,w,-.115),at(b,z,-.115),at(b,z,-18),at(a,w,-18),0x9e8e80)
   tarmac.quad(at(a,u+.38*sign,.012),at(a,w,.012),at(b,z,.012),at(b,v+.38*sign,.012),0xa59c8f)
  }
 }
 // A masonry face closes the stepped cut between the two decks. Its cap
 // follows the upper sidewalk, so the palm roots, fence and slab have a
 // continuous footing even where the DEM is below the lower street.
 const masonry=new Batch
 const cut=s=>{
  const p=sample(s)
  const far=s<1320?1251-.8*(s-1300):s<1340?1235-(s-1320):
    s<1356?1215-1.44*(s-1340):1192-.69*(s-1356)
  const up=sample(far),h=up.y-p.y-.165
  const offset=p.half+.76+.24*T.MathUtils.smoothstep(s,1320,1328)
    +2.9*(1-T.MathUtils.smoothstep(s,1298,1306))+4.8*T.MathUtils.smoothstep(s,1383,1393)
  const lower=at(p,-offset,-.25),upper=at(p,-offset,h)
  const edge=at(up,-up.half-.47,-.21)
  return {p,lower,upper,edge,h,offset}
 }
 let run=0
 const baseStone=tint(0xe9e5df,1.42),capStone=tint(0xfdeed9,2.22)
 function course(a,b,c,d){
  const u=run
  run+=a.distanceTo(b)/2.62
  masonry.quad(a,b,c,d,0xffffff,u,a.y/2.62,run,d.y/2.62,[baseStone,baseStone,capStone,capStone])
  masonry.uv[masonry.uv.length-5]=b.y/2.62
  masonry.uv[masonry.uv.length-3]=c.y/2.62
 }
 for(let s=1298;s<1393;s++){
  const a=cut(s),b=cut(s+1)
  const {p,h,offset}=a
  if(s===1298)course(a.edge.clone().setY(a.lower.y),a.lower,a.upper,a.edge)
  course(a.lower,b.lower,b.upper,a.upper)
  if(s===1392)course(b.lower,b.edge.clone().setY(b.lower.y),b.edge,b.upper)
  tarmac.quad(a.upper,b.upper,b.edge,a.edge,0x999182)
  tarmac.beam(a.upper,b.upper,.138,0xd4cab9,6)
  tarmac.beam(at(p,-offset,h-.29),at(b.p,-b.offset,b.h-.29),.061,0x786c59,4)
  if(s%10===0){
   const toe=at(p,-offset+.037,-.1)
   tarmac.beam(toe,at(p,-offset+.037,h-.085),.145,0x9d9182,4)
   tarmac.beam(at(p,-offset+.12,.11,.24),at(p,-offset+.12,h-.25,.24),.048,0x565553,7)
  }
 }
 masonry.mesh(g,lambert({side:T.DoubleSide,map:maps.stone}),true,true,'Mirabeau retaining wall')
 const surface=lambert({side:T.DoubleSide})
 tarmac.mesh(g,surface,false,true,'Verges');quay.mesh(g,surface,false,true,'Seawall & pontoon');roads.mesh(g,surface,false,true,'Neighbourhood streets')
 return g
}
