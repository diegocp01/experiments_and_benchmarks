import * as T from 'three'
import {STEP,mix} from '../math.js'
import {skinHeight} from '../physics/fracture.js'
import {poseAt} from '../physics/frame.js'
const spot={}
// A low profile ribbon follows each contact trace. The two edges are
// evaluated independently so it can reside on a twisting/falling panel.
export function tyreWear(scene){
 let geometry=new T.BufferGeometry(),cap=3456
 const pos=new T.BufferAttribute(new Float32Array(12*cap),3).setUsage(T.DynamicDrawUsage)
 const uv=new T.BufferAttribute(new Float32Array(12*cap),3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',pos);geometry.setAttribute('tread',uv)
 const index=[]
 for(let j=0;j<cap;j++){
  let n=j*4;index.push(n,n+1,n+2,n+1,n+3,n+2)
 }
 geometry.setIndex(index)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 polygonOffset:true,polygonOffsetFactor:-.55,polygonOffsetUnits:-1.5,
 vertexShader:`attribute vec3 tread;
 varying vec3 pattern;
 void main(){
 pattern=tread;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 varying vec3 pattern;
 float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
 }
 void main(){
 float v=pattern.x,w=pattern.y;
 float grit=hash(floor(vec2(v*19.,w*54.)));
 float side=abs(v);
 float f=abs(fract((v+.009*(grit-.5))*2.05)-.5);
 float line=mix(.52,1.,smoothstep(.03,.118,f));
 float alpha=(1.-smoothstep(.73,.934+.076*grit,side))*(.54+.31*grit)*line*pattern.z;
 gl_FragColor=vec4(vec3(.011,.009,.008),alpha*.74);
 #include <colorspace_fragment>
 }`})
 const m=new T.Mesh(geometry,mat)
 m.name='Tyre compound transferred under slip';m.renderOrder=1;m.frustumCulled=false;scene.add(m)
 return ({span,tracks,camera})=>{
  if(!tracks?.length){m.visible=false;return}
  let n=0
  for(let q of tracks){
   const p=span.panels[q.i][q.lane],a=span.nodes[q.i],b=span.nodes[q.i+1]
   if(Math.abs(p.s+camera.position.z)>115||p.drop< -85||n>=cap*4)continue
   for(let k=0;k<4;k++){
    let direction=(k&1)?1:-1
    let x=(k&2?q.x1:q.x0)+q.r*q.w*direction
    let u=(k&2?q.u1:q.u0)+q.f*q.w*direction,v=u/STEP
    let h=p.crack>.018?skinHeight(p,x,u):0
    if(p.pose){
     poseAt(p.pose,x,v,spot)
     pos.setXYZ(n,spot.x,spot.y+h+.005,spot.z)
    }else pos.setXYZ(n,x+mix(a.x,b.x,v),mix(a.y+a.r*x,b.y+b.r*x,v)+h+.005,-p.s-u)
    uv.setXYZ(n++,direction,q.length+(k&2?q.d:0),q.ink)
   }
  }
  m.visible=n>0;geometry.setDrawRange(0,n*1.5)
  for(let attr of [pos,uv]){attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true}
 }
}
