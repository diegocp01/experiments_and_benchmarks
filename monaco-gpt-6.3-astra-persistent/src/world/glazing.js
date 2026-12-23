// Window glass. Reflect the static city through the circuit radiance atlas.
// For live cars, intersect a ray with the vehicle's actual view plane. Its
// projected coverage and color were rendered from our models in window-cars.js.
import * as T from 'three'
import {sample,L} from '../track.js'
import {getCircuitAtlas,circuitProbeGLSL} from '../car/atlas.js'

const glassGLSL=circuitProbeGLSL+`
uniform sampler2D raceGlass;
uniform float reflectionPass;
uniform vec4 carView[6];
uniform vec2 carFacing[6];
varying vec3 pane;
varying vec4 nearestPane;
vec3 lookThroughWindow(vec3 inputLight,float density){
 vec3 V=normalize(cameraPosition-pane);
 vec3 N=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz);
 float cosEye=abs(dot(N,V));
 float fres=pow(1.-cosEye,4.);
 vec3 R=reflect(-V,N);
 vec3 horizon=mix(vec3(.024,.039,.05),vec3(.34,.58,.91),smoothstep(-.063,.29,R.y));
 float proximity=length(cameraPosition-pane);
 if(proximity<163.&&nearestPane.x>=0.){
   // Lift a street-level horizon to the actual height of this pane.
   vec3 ray=R+clamp((pane-nearestPane.yzw)*vec3(.017,.035,.017),-.55,.75);
   vec3 observed=circuitRadiance(ray,nearestPane.x,.137);
   observed=min(observed,vec3(1.98));
   horizon=mix(horizon,observed,.89*(1.-smoothstep(83.,163.,proximity)));
 }
 if(proximity<76.&&R.y<.161&&reflectionPass>.1){
   vec3 X=normalize(vec3(-R.z,0.,R.x));
   vec3 Y=cross(X,R);
   float front=64.;
   vec4 closest=vec4(0.);
   for(int i=0;i<6;i++){
     vec3 toCar=carView[i].xyz-pane;
     float depth=dot(toCar,R);
     if(depth<1.||depth>front)continue;
     vec3 error=depth*R-toCar;
     vec2 uv=vec2(dot(error,X)/6.4,-dot(error,Y)/4.8)+.5;
     if(any(greaterThan(abs(uv-.5),vec2(.483))))continue;
     vec2 sc=carFacing[i];
     vec2 localRay=vec2(dot(R.xz,sc*vec2(1.,-1.)),dot(R.xz,sc.yx));
     float direction=floor(.5+1.90985932*atan(-localRay.x,-localRay.y));
     float pitch=step(.164,-R.y)+step(.438,-R.y);
     float id=carView[i].w;
     vec2 tile=vec2(mod(direction,12.)+mod(id,2.)*12.,floor(id*.5)*3.+pitch);
     vec4 shape=textureLod(raceGlass,(tile+uv)/vec2(24.,33.),clamp(log2(.017*(depth+proximity)),0.,1.6));
     if(shape.a>.074){closest=shape;front=depth;}
   }
   horizon=mix(horizon,closest.rgb*1.13,closest.a*(1.-smoothstep(40.,64.,front)));
 }
 vec3 response=horizon*vec3(.68,.867,1.)+vec3(.031,.039,.047);
 return mix(inputLight,inputLight*(.77-.44*fres)+response*(.272+.57*fres),density);
}
`
const names=/Bevelled glass|Café · folded|Arcaded shopfronts|Pit glazing|Mirrored façade/
export function glazedDistrict(parent,maps){
 const bodies=Array.from({length:6},()=>new T.Vector4(0,-1e4,0,0)),heading=bodies.map(()=>new T.Vector2(1,0))
 const uniforms={carFacing:{value:heading},carView:{value:bodies},raceGlass:{value:maps.windows},circuitAtlas:{value:getCircuitAtlas()},reflectionPass:{value:1}}
 const samples=[]
 for(let s=0;s<L;s+=8){const p=sample(s);if(!p.tunnel)samples.push(p)}
 const decorated=new Set(),here=new T.Vector3(),buckets=new Map()
 function nearest(point){
  const x=point.x,y=point.y,z=point.z
  const hash=Math.floor(x/6)+256*(Math.floor(z/6)+512*Math.floor(y/14))
  if(buckets.has(hash))return buckets.get(hash)
  let min=8100,best=null
  for(const q of samples){
   const d=(x-q.x)**2+(z-q.z)**2+.31*(y-q.y)**2
   if(d<min){best=q;min=d}
  }
  buckets.set(hash,best)
  return best
 }
 function apply(o){
  if(!o.isMesh||!o.material||!o.geometry||o.material.isShaderMaterial)return
  const mat=o.material,mask=mat.userData.facade
  if(!mask&&!mat.userData.window&&!names.test(o.name))return
  const pos=o.geometry.attributes.position
  const sites=new Float32Array(pos.count*4)
  for(let i=0;i<pos.count;i++){
    const q=nearest(here.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld))
    const j=i*4
    sites[j]=q?(q.s<1525?q.s+L:q.s):-1
    if(q){sites[j+1]=q.x;sites[j+2]=q.y+1.11;sites[j+3]=q.z}
  }
  o.geometry.setAttribute('districtView',new T.BufferAttribute(sites,4))
  if(decorated.has(mat))return
  decorated.add(mat)
  const init=mat.onBeforeCompile,orig=mat.customProgramCacheKey()
  mat.onBeforeCompile=function(s,renderer){
   init.call(this,s,renderer);Object.assign(s.uniforms,uniforms)
   s.vertexShader='attribute vec4 districtView;varying vec4 nearestPane;varying vec3 pane;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      pane=(modelMatrix*vec4(transformed,1.)).xyz;nearestPane=districtView;
    `)
   s.fragmentShader=s.fragmentShader.replace('void main() {',glassGLSL+'\nvoid main() {')
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      ${mask?'if(glass>.001)':''}outgoingLight=lookThroughWindow(outgoingLight,${mask?'glass':'1.'});
      #include <opaque_fragment>
    `)
  }
  mat.customProgramCacheKey=()=>orig+'-windows-'+(mask?'facade':'pane')
 }
 parent.updateWorldMatrix(true,true);parent.traverse(apply)
 const seen=[]
 function update({camera,cars}){
  if(!cars)return
  seen.length=0
  for(let i=0;i<cars.length;i++)if(cars[i].root.visible)seen.push(i)
  uniforms.reflectionPass.value=seen.length>0?1:0
  const dist=i=>camera.position.distanceToSquared(cars[i].root.position)
  seen.sort((a,b)=>dist(a)-dist(b))
  for(let i=0;i<6;i++){
   const id=seen[i],car=cars[id]
   if(!car){bodies[i].y=-10000;continue}
   const pt=car.root.position,theta=car.root.rotation.y
   bodies[i].set(pt.x,pt.y+.538,pt.z,id)
   heading[i].set(Math.cos(theta),Math.sin(theta))
  }
 }
 return {update,uniforms}
}
