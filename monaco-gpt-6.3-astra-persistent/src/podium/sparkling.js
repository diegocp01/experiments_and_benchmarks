// Frame-independent celebration. At any time the same birthday of a drop
// means the same release pose, air drag, gravity, and first impact location.
import * as T from 'three'
import {rng,vec,tint,std} from '../world/mesh.js'
import {batch,clearKit} from '../terrace/kit.js'
import {axis} from '../terrace/people.js'
import {SPRAY_AT,PODIUM_AT} from '../story.js'
import {places,jets} from './rostrum.js'
const {sin,cos,PI,min,max,floor}=Math
export const pop=SPRAY_AT-PODIUM_AT
const release=[.009,.176,.34]
export function bearing(i,t,pouring){
 const d=Math.sign(places[i].x)
 if(!pouring)return d*.148
 return d*.839
}
function pose(actor,i,t,pt,dir){
 // The terrace rig rotates the bottle in YXZ space. Evaluate the same
 // release pose at a droplet's birth without rewinding a skeleton.
 const {x,y,z}=places[i],h=actor.actor.info.height
 const u=t+actor.variant*1.117
 const turn=.487*sin(2.28*u+.37*sin(2*u)),elevation=.35+.159*sin(4.91*u+.183)
 const q=axis(0,PI+bearing(i,t,true))
 dir.set(0,1,0).applyQuaternion(axis(PI/2-elevation,turn,.17*cos(u*2))).applyQuaternion(q)
 pt.set(-.044+.049*sin(2.03*u),h*(.665+.041*sin(2.63*u)),.219+.011*cos(u*2)+.34*min(0,h-1.792)).applyQuaternion(q)
 pt.x+=x;pt.y+=y+.0022;pt.z+=z
 pt.addScaledVector(dir,.33)
}
// The stopper stays seated until each separate pressure pulse. From that
// instant its motion is independent of the driver's moving hands.
function stoppers(parent){
 const cork=std({roughness:.68})
 const b=batch('Bouchon',{cork})
 b.lathe('cork',0xb78c5a,0,0,0,[[0,-.021],[.009,-.021],[.011,-.017],[.011,-.002],[.014,.001],[.016,.004],[.016,.018],[.013,.021],[0,.021]],14)
 b.torus('cork',0x896041,0,.006,0,.016,.0009,undefined,13,4)
 b.cyl('cork',0xcfa463,0,.021,0,.011,.001)
 const mesh=new T.InstancedMesh(b.finish().children[0].geometry,cork,3)
 clearKit();mesh.layers.set(1);mesh.frustumCulled=false;mesh.name='Champagne · corks'
 parent.add(mesh)
 const p=vec(),dir=vec(),up=vec(0,1,0),unit=vec(1,1,1)
 const q=new T.Quaternion(),matrix=new T.Matrix4()
 return (actors,t)=>{
   mesh.visible=t>=pop&&t<pop+1.14
   if(!mesh.visible)return
   mesh.count=0
   for(let i=0;i<3;i++){
     const age=max(0,t-pop-release[i])
     if(age>.79)continue
     pose(actors[i],i,t-age,p,dir)
     p.addScaledVector(dir,11.3*(1.-Math.exp(-.38*age))/.38)
     p.y+=age*(.49-4.905*age)
     q.setFromUnitVectors(up,dir).multiply(axis(22*age,14*age,17*age))
     mesh.setMatrixAt(mesh.count++,matrix.compose(p,q,unit))
   }
   mesh.instanceMatrix.needsUpdate=true
 }
}
const air=`
 uniform float t;
 uniform vec3 lips[72];
 uniform vec3 aim[72];
 attribute vec4 burst;
 attribute vec4 spray;
 vec3 accelerate(float a,vec3 v,float drag){
   float free=(1.-exp(-drag*a))/drag;
   return free*v+vec3(1.24,-9.81,.46)*((a-free)/drag);
 }
 void dataAt(float age,out vec3 p,out vec3 dir){
    float q=clamp(age*60.,0.,70.99);
    int j=int(floor(q));
    p=mix(lips[j],lips[j+1],fract(q));
    dir=normalize(mix(aim[j],aim[j+1],fract(q)));
 }
`
function plume(parent,i){
 const r=rng(227+i*33),n=5840,seed=new Float32Array(n*4),surface=new Float32Array(n*4)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3))
 for(let j=0;j<n;j++){
    const k=j*4,core=j<n*.35
    seed[k]=r();seed[k+1]=(r()>.81?1.56:1)*(.72+.58*r())
    seed[k+2]=core?.006+r()*.008:.0025+(.011*r()**3)
    seed[k+3]=core?.432+r()*.419:.19+r()*.65
    surface[k]=PI*2*r();surface[k+1]=r()**.496*(core?.046:.479)
    surface[k+2]=core?.18+.23*r():.29+.76*r();surface[k+3]=core?1:0
 }
 geometry.setAttribute('burst',new T.BufferAttribute(seed,4))
 geometry.setAttribute('spray',new T.BufferAttribute(surface,4))
 const lips=Array.from({length:72},()=>vec()),aim=Array.from({length:72},()=>vec())
 const uniforms={lips:{value:lips},aim:{value:aim},t:{value:0},height:{value:900},offset:{value:i},start:{value:release[i]}}
 const material=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:air+`
    uniform float height,offset,start;
    varying vec3 drop;
    void main(){
       float life=mix(1.152,.489,spray.w);
       float age=mod(t+burst.x*life,life),birth=t-age;
       float tail=3.62+offset*.136;
       if(birth<start||birth>tail){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=0.;return;}
       vec3 p,dir;
       dataAt(age,p,dir);
       vec3 x=normalize(cross(vec3(0.,1.,0.),dir));
       vec3 y=cross(dir,x);
       float angle=spray.x+birth*3.41;
       vec3 v=normalize(dir+(cos(angle)*x+sin(angle)*y)*spray.y);
       float pressure=mix(1.38,1.,smoothstep(start,start+.413,birth))*(1.-.61*smoothstep(tail-.6,tail,birth));
       float pulse=.925+.096*sin(13.1*birth+offset)+.056*cos(17.32*birth);
       vec3 pos=p+accelerate(age,v*(7.15+1.45*burst.y)*pressure*pulse,spray.z);
       if(pos.y<.099){
          float tailY=.093-pos.y;
          pos.y=.102+.47*tailY-.618*tailY*tailY;
       }
       vec4 view=modelViewMatrix*vec4(pos,1.);
       gl_Position=projectionMatrix*view;
       float pixel=.5*height*projectionMatrix[1][1]/max(.281,-view.z)*burst.z;
       float fade=1.-smoothstep(.71,1.,age/life);
       float shine=pow(max(0.,cos(31.*age+spray.x*.54)),16.)*2.21;
       drop=vec3(1.26+shine,burst.w*fade*min(1.,pixel)*smoothstep(.286,.88,-view.z)*smoothstep(.079,.144,pos.y),spray.w);
       gl_PointSize=clamp(pixel,1.13,9.);
    }`,
   fragmentShader:`
    varying vec3 drop;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float d=dot(p,p);
      if(d>1.)discard;
      float k=1.-smoothstep(.21,1.,d);
      float glint=2.*max(0.,1.-4.2*length(p-vec2(-.236,.274)));
      gl_FragColor=vec4((drop.x+glint)*mix(vec3(1.,.914,.764),vec3(1.,.967,.912),drop.z),drop.y*k);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.Points(geometry,material)
 mesh.name='Champagne · beads and foam';mesh.frustumCulled=false;mesh.renderOrder=18
 mesh.layers.set(1);parent.add(mesh)
 const viewport=new T.Vector4()
 mesh.onBeforeRender=renderer=>{renderer.getCurrentViewport(viewport);uniforms.height.value=viewport.w}
 const direction=vec(),start=vec(),end=vec(),origin=vec()
 function update(actor,t){
   uniforms.t.value=t-pop
   mesh.visible=t>=pop&&t<10.92
   if(!mesh.visible)return
   actor.nozzle.updateWorldMatrix(true,false)
   actor.nozzle.getWorldPosition(origin)
   actor.nozzle.getWorldDirection(direction).negate()
   start.copy(origin);end.copy(origin).add(direction)
   parent.worldToLocal(start);parent.worldToLocal(end)
   for(let j=0;j<72;j++)pose(actor,i,t-j/60,lips[j],aim[j])
   // Attach the first cross-section to the physical lip, so even a remote
   // replay at the first spray frame has no gap or warm-up.
   lips[0].copy(start);aim[0].subVectors(end,start).normalize()
 }
 return {mesh,update}
}
function foil(parent){
 const n=1742,r=rng(2803452),geo=new T.PlaneGeometry(1,1)
 const flakes=new T.InstancedBufferGeometry()
 flakes.setIndex(geo.index);for(const a of Object.keys(geo.attributes))flakes.setAttribute(a,geo.getAttribute(a))
 const a=new Float32Array(n*4),v=new Float32Array(n*4),b=new Float32Array(n*4)
 for(let i=0;i<n;i++){
   const k=i*4,d=r()<.5?-1:1,jet=r()>.49,back=r()>.44
   const nozzle=jets[+back]
   a[k]=d*(nozzle.x+(r()-.5)*.089)
   a[k+1]=nozzle.y+r()*.028
   a[k+2]=nozzle.z+.086*(r()-.5)
   a[k+3]=(jet?5.48:1.04)+1.46*r()**2
   v[k]=d*(r()*10-8.71)
   v[k+1]=7.25+9.21*r()
   v[k+2]=(r()-.5)*7.826+(back?-.56:.197)
   v[k+3]=r()*27.114
   const tone=[0xffb140,0xffe597,0xf8f8e7,0xd81a23,0xffffff,0x9e1c2a,0xf5c06b][floor(r()*7)]
   tint(tone,.93+.412*r()).toArray(b,k)
   b[k+3]=.011+.022*r()
 }
 flakes.instanceCount=n
 flakes.setAttribute('launch',new T.InstancedBufferAttribute(a,4))
 flakes.setAttribute('velocity',new T.InstancedBufferAttribute(v,4))
 flakes.setAttribute('paper',new T.InstancedBufferAttribute(b,4))
 const material=new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{time:{value:0}},
   vertexShader:`
   uniform float time;
   attribute vec4 launch;
   attribute vec4 velocity;
   attribute vec4 paper;
   varying vec3 glint;
   void main(){
     float age=time-launch.w;
     if(age<0.||age>9.26){gl_Position=vec4(3.,3.,3.,1.);return;}
     float t=velocity.w;
     float a=age*(3.27+mod(t,3.46))+t;
     float b=age*(5.+mod(t,4.74))+t;
     float drag=.887+sin(t)*.188;
     float q=(1.-exp(-age*drag))/drag;
     vec3 p=launch.xyz+velocity.xyz*q;
     // Two drag regimes: the dense initial slug and the paper's fluttering
     // terminal fall. Blend after the peak to keep translation continuous.
     float peak=log(1.+velocity.y*drag/9.81)/drag;
     float asc=min(age,peak),s=(1.-exp(-asc*drag))/drag;
     float fall=max(age-peak,0.);
     p.y=launch.y+velocity.y*s-9.81*(asc-s)/drag-(.86+.24*cos(t))*(fall-(1.-exp(-fall*3.1))/3.1);
     float lift=smoothstep(.18,.94,age);
     p+=vec3(.39*sin(t+age*2.83)+.13*age,.152*cos(t+age*2.17),.372*sin(t+age*2.47)-.06*age)*lift;
     float h=abs(p.x)<3.||p.z< -5.39||p.z>5.39?-10.:.117;
     float rest=1.-smoothstep(h,h+.19,p.y);
     p.y=max(h,p.y);
     vec3 axis=vec3(cos(a),0.,sin(a)),side=mix(vec3(-sin(a)*cos(b),sin(b),cos(a)*cos(b)),vec3(-sin(a),0.,cos(a)),rest);
     p+=paper.w*(axis*position.x+side*position.y*1.73);
     vec4 view=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*view;
     if(-view.z<1.58)gl_Position=vec4(3.,3.,3.,1.);
     vec3 normal=normalize(cross(axis,side));
     vec3 light=normalize(vec3(-.49,.69,.602));
     float gloss=pow(abs(dot(normal,normalize(light+normalize((vec4(-view.xyz,0.)*viewMatrix).xyz*mat3(modelMatrix))))),28.);
     glint=paper.rgb*(.414+1.48*abs(dot(normal,light))+3.7*gloss);
   }`,
   fragmentShader:`varying vec3 glint;void main(){
     gl_FragColor=vec4(glint,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(flakes,material);parent.add(mesh)
 mesh.name='Confetti · foil ribbons';mesh.frustumCulled=false;mesh.layers.set(1)
 return t=>{mesh.visible=t>1.038;material.uniforms.time.value=t}
}
export function sparkling(stage){
 const group=new T.Group();stage.add(group);group.visible=false
 const sprays=[0,1,2].map(i=>plume(group,i)),streamers=foil(group),corks=stoppers(group)
 return {group,update(drivers,t){
   group.visible=t>=0
   if(!group.visible)return
   streamers(t);corks(drivers,t)
   for(let i=0;i<3;i++)sprays[i].update(drivers[i],t)
 }}
}
