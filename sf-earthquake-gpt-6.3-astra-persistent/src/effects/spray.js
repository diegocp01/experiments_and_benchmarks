import * as T from 'three'
import {clamp,mix,smooth,rng} from '../math.js'
import {output,sun,texture} from '../world/air.js'
import noiseURL from '../../public/world/billows.jpg'
const {max,min,cos,sin,abs,exp,PI,sqrt}=Math

// A fan of water leaves the surface at the impact velocity. Each sector
// has a slightly different launch direction and flight time. The sheet
// thins, develops holes, then atomises into spray and drifting mist.
function waterSheet(scene,uniforms){
 let segments=156,levels=24,geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,1,segments,levels))
 const field=instanced(geo,'contact',4,24),param=instanced(geo,'power',4,24)
 let material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms,
  vertexShader:`
   attribute vec4 contact;
   attribute vec4 power;
   varying vec3 world;
   varying vec4 plume;
   varying vec2 radius;
   void main(){
    float a=uv.x*6.2831853,f=uv.y;
    vec2 axis=vec2(cos(a),sin(a));
    float span=contact.w,t=power.x,seed=power.y;
    float bias=.23*sin(3.*a+seed)+.26*sin(7.*a+seed*.3);
    float lace=.39*sin(13.*a+seed*2.)+.29*sin(24.*a+seed)+.17*cos(46.*a+seed);
    float jet=.57+.58*bias+.37*lace;
    float v=span*(8.5+jet*18.);
    float local=max(.001,t-.22*(1.-f)-.2*(.5+.5*sin(a*7.+seed*.5)));
    float h=max(.01,v*local-4.905*local*local);
    float r=(1.53+4.9*pow(1.-f,3.)+6.1*local+2.*f*local+2.1*bias+f*lace*1.7)*span;
    vec2 radial=axis*r+power.zw*local*.17*f;
    radial+=vec2(sin(a*3.+f*2.),cos(4.*a+f*3.))*f*span;
    world=contact.xyz+vec3(radial.x,h*f-1.18,radial.y);
    plume=vec4(t,f,jet,h);radius=axis;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   uniform sampler2D turbulent;
   uniform vec3 lightDirection;
   varying vec3 world;
   varying vec4 plume;
   varying vec2 radius;
   void main(){
    float t=plume.x,f=plume.y;
    vec2 surf=vec2(world.x-world.z*.67,world.y*.46+world.z*.68);
    vec3 swirl=texture2D(turbulent,surf*.021+vec2(.016*t,-.062*t)).rgb;
    vec3 grain=texture2D(turbulent,surf*.133+swirl.rg*.127).rgb;
    float pattern=swirl.r*.61+grain.b*.55;
    float area=(1.-.87*f)+pattern-.31*t;
    float a=smoothstep(.19,.71,area)*smoothstep(0.,4.,plume.w);
    a*=smoothstep(.0,.27,t)*(1.-smoothstep(3.5,4.8,t))*(1.-smoothstep(.78,1.,f+.22*swirl.g));
    if(a<.002)discard;
    vec3 N=normalize(cross(dFdx(world),dFdy(world)));
    float light=.5+.5*dot(N,lightDirection);
    vec3 hue=mix(vec3(.061,.091,.106),vec3(.62,.71,.77),clamp(pattern*.85+f,0.,1.));
    hue*=.58+swirl.g*.35+grain.g*.41;
    hue+=vec3(1.28,.81,.38)*light*light*.52;
    gl_FragColor=vec4(hue,a*.82);
    ${output}
   }`})
 let m=renderable(scene,geo,material,'Impact • displaced crown',21)
 let i=0
 return {push(e,t,k){
 if(i>=24||t>4.9||k<.28)return
 field.setXYZW(i,e.x,.12,e.z,k);param.setXYZW(i++,t,e.id%76,e.normal?.[0]||0,e.normal?.[1]||0)
 },finish(){draw(m,i,field,param);i=0}}
}
function instanced(geometry,key,n,count){
 const a=new T.InstancedBufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute(key,a)
 return a
}
function renderable(scene,g,m,name,order){
 let mesh=new T.Mesh(g,m);mesh.name=name;mesh.frustumCulled=false
 mesh.renderOrder=order;mesh.visible=false;scene.add(mesh);return mesh
}
function draw(mesh,n,...attribs){
 mesh.visible=n>0
 mesh.geometry.instanceCount=n
 if(n)for(let a of attribs){
 a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
 }
}
const vertexPlume=`
 attribute vec4 center;
 attribute vec4 shape;
 attribute vec4 flow;
 varying vec3 world;
 varying vec2 point;
 varying vec4 shade;
 varying vec2 travel;
 void main(){
  vec3 t=(mat3(viewMatrix)*flow.xyz);
  vec2 v=normalize(t.xy+vec2(.00002,.0));
  vec2 u=vec2(v.y,-v.x);
  vec2 delta=position.xy;
  vec3 viewU=vec3(u*delta.x*center.w+v*delta.y*shape.x,0.);
  world=center.xyz+viewU*mat3(viewMatrix);
  point=delta;
  shade=vec4(shape.yzw,flow.w);
  travel=t.xy*.032;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }
`
const fragmentPlume=`
 uniform sampler2D turbulent;
 uniform vec3 lightDirection;
 uniform float seconds;
 varying vec3 world;
 varying vec2 point;
 varying vec4 shade;
 varying vec2 travel;
 void main(){
   float r2=dot(point,point);
   if(r2>1.)discard;
   vec3 ray=world-cameraPosition;
   float d=length(ray);
   ray/=max(.001,d);
   float age=shade.z;
   float kind=shade.x;
   float key=shade.w;
   bool water=kind<1.5;
   vec2 u=point*.24+vec2(.447,.637)*key;
   u.y*=kind<.5?.53:.93;
   u+=vec2(.009,-.026)*age;
   vec3 wind=texture2D(turbulent,u+vec2(.151,-.12)*key).rgb;
   vec3 field=texture2D(turbulent,u*1.72+wind.rb*.136-vec2(.011,.018)*age).rgb;
   vec3 grains=texture2D(turbulent,u*6.37+field.gr*.17+sin(age*1.018)*.012).rgb;
   float froth=.39*wind.g+.44*field.r+.27*grains.b;
   float edge=froth*1.31-.55*r2;
   float light=clamp(.56+point.y*.24+field.g*.62-.27*wind.r+.088*(grains.g-.5),0.,1.);
   float align=max(0.,dot(ray,lightDirection));
   vec3 color;
   float alpha=shade.y;
   if(water){
     float shower=kind<.5?1.:.0;
     float erosion=shower*(.044+.074*age);
     float coverage=smoothstep(.063+erosion,.645+erosion,edge);
     float scatter=grains.r*.53+grains.g*.54+.16;
     vec2 spat=(world.xz*vec2(.072,.09)+vec2(.027,.054)*world.y);
     vec3 filament=texture2D(turbulent,spat*.83+grains.rg*.16+vec2(.05*age,-.21*age)).rgb;
     vec3 knots=texture2D(turbulent,spat*.277+vec2(.016,-.051)*age).rgb;
     float density=filament.g*.81+grains.g*.67+knots.b*.52;
     float leak=smoothstep(.52,1.24,density)*1.47;
     alpha*=coverage*scatter*(1.-smoothstep(.57,1.,r2))*leak;
     float sunlit=clamp(dot((mat3(viewMatrix)*lightDirection).xy,point.xy)*.5+.3+grains.r*.36+align*.26,0.,1.);
     float thin=smoothstep(.55,1.63,density);
     float depth=clamp(.86*knots.r-.56*knots.g+.43+world.y*.002,0.,1.);
     color=mix(vec3(.049,.082,.117),vec3(.72,.782,.835),depth*depth*.52+thin*.49+light*.116);
     color+=vec3(.56,.47,.39)*max(.0,filament.b-.44);
     
     color+=vec3(1.22,.718,.322)*sunlit*sunlit*(.28+pow(align,4.))*density*(1.-.28*coverage);
     color*=.675+.188*field.r+.414*grains.r;
     color=mix(color,vec3(.7,.7,.664),smoothstep(60.,600.,d)*.39);
   }else{
     float a=smoothstep(.016,.708,edge)*(1.-smoothstep(.26,1.,r2));
     alpha*=a;
     float direct=pow(align,6.);
     vec3 fill=kind<2.5?vec3(.255,.23,.209):kind<3.5?vec3(.27,.28,.29):vec3(.079,.074,.074);
     vec3 lit=kind<2.5?vec3(.785,.574,.379):kind<3.5?vec3(.786,.729,.625):vec3(.257,.207,.169);
     color=mix(fill,lit,light*light);
     color+=vec3(1.03,.647,.331)*direct*(.16+.76*(1.-a)+wind.b*.42);
     color*=.65+.37*wind.r+.23*field.g;
     alpha*=smoothstep(.025,.83,d)*(.16+.84*smoothstep(.21,5.62,d));
   }
   if(alpha<.005)discard;
   gl_FragColor=vec4(color,clamp(alpha,0.,.96));
   ${output}
 }`
function plumes(scene,uniforms){
 const size=5100,g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
 let pos=instanced(g,'center',4,size),flow=instanced(g,'flow',4,size),shape=instanced(g,'shape',4,size)
 const m=renderable(scene,g,new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:vertexPlume,fragmentShader:fragmentPlume,uniforms}),'Dust • entrained air and atomised water',22)
 let n=0
 return {add(x,y,z,r,h,type,a,t,d,vx=0,vy=1,vz=0){
 if(n>=size||a<.002||r<=.01)return
 pos.setXYZW(n,x,y,z,r);shape.setXYZW(n,h,type,a,t);flow.setXYZW(n++,vx,vy,vz,d)
 },finish(){draw(m,n,pos,flow,shape);n=0}}
}
// Fast droplets, aggregate grains, annealed glass and metal sparks. Align
// the streak to the projected velocity over a fraction of a frame.
function streaks(scene,uniforms){
 let g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
 const limit=21120,root=instanced(g,'root',4,limit),velocity=instanced(g,'sweep',4,limit),tone=instanced(g,'tint',4,limit)
 const mat=new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,
 vertexShader:`
 attribute vec4 root;
 attribute vec4 sweep;
 attribute vec4 tint;
 varying vec4 shade;
 varying vec2 coord;
 void main(){
   vec3 cameraP=(viewMatrix*vec4(root.xyz,1.)).xyz;
   vec3 dir=mat3(viewMatrix)*sweep.xyz;
   vec2 s=dir.xy*max(.0001,sweep.w);
   float l=length(s);
   vec2 v=s/max(.00001,l),u=vec2(v.y,-v.x);
   vec2 q=position.xy;
   float r=clamp(-cameraP.z*.00053,root.w,root.w*3.);
   cameraP.xy+=u*q.x*r+v*q.y*(r+l);
   coord=q;shade=vec4(tint.rgb,tint.a*root.w/r);
   gl_Position=projectionMatrix*vec4(cameraP,1.);
 }`,
 fragmentShader:`
 varying vec4 shade;
 varying vec2 coord;
 void main(){
  float a=(1.-smoothstep(.25,1.,abs(coord.x)))*(1.-coord.y*coord.y);
  gl_FragColor=vec4(shade.rgb,shade.a*a);
  ${output}
 }`})
 const m=renderable(scene,g,mat,'Spindrift, flying grit and sparks',23)
 let n=0
 return {add(x,y,z,r,vx,vy,vz,length,red,green,blue,a){
 if(n===limit||a<=.001)return
 root.setXYZW(n,x,y,z,r);velocity.setXYZW(n,vx,vy,vz,length);tone.setXYZW(n++,red,green,blue,a)
 },finish(){draw(m,n,root,velocity,tone);n=0}}
}
// A thin, fast spray fan is expelled where a truss and the underside of
// the road close on the surface. Only a small part of the displaced water
// enters it. The submerged mass produces the broad lower crown separately.
function impactFan(e,t,cells,motes,close){
 const v=e.velocity
 if(!e.normal||v<18||e.mass<320000||t>7.82)return
 const random=rng(e.id*31353+831)
 const slope=Math.atan2(e.normal[1],e.normal[0])
 const basis=max(0,min(v,39))*1.29,scale=clamp(sqrt(e.mass/835000),.54,1.25)
 const jetCount=15
 for(let j=0;j<jetCount;j++){
  let a=slope+(j%2?1:-1)*(1.16+.76*random())+1.13*cos(j*.83)
  const dx=cos(a),dz=sin(a)
  const horizontal=2.5+random()*5.1
  const speed=basis*(.781+.278*random()+.07*cos(j*3.61))
  let delay=.055+.33*random(),radius=(1.9+random()*3.5)*scale
  const seed=random()*106
  let x0=e.x+dx*radius,z0=e.z+dz*radius
  for(let k=0;k<12;k++){
   const q=t-delay-k*.022
   const vy=speed*(1-k*.027)
   let height=q*(vy-4.905*q)
   let vx=horizontal*dx+cos(k*4.73+a)*.58,vz=horizontal*dz+sin(k*3.12+a)*.67
   let s=(1.09+.817*q+.071*k)*scale*(1.+.19*cos(6.34*seed+k*.364))
   let alpha=(.81-k*.026)*smooth(0,.26,q)*smooth(7.73,2.74,q)*smooth(1.,7.,height)
   if(q<=0||alpha<.013)continue
   let x=x0+vx*q-.421*q*q,z=z0+vz*q
   cells.add(x,height,z,s,2.26*s,0,alpha,q,seed+k*.217,vx-.84*q,max(6,vy-9.81*q),vz)
   if(k%3===0)cells.add(x-.3*q,height-.86*s,z,s*1.77,2.55*s,1,alpha*.4,q,seed+k*17.16,vx-.93*q,vy-7.85*q,vz)
  }
  if(close)for(let k=0;k<151;k++){
   let q=t-delay-random()*.146,vy=speed*(.831+.21*random()),height=q*(vy-4.905*q)
   let vx=horizontal*dx+1.88*(random()-.5),vz=horizontal*dz+2.166*(random()-.5)
   let b=.676+random()*2.77,d=.017+.059*random()**2
   if(q<.142||height<2)continue
   let alpha=smooth(7.1,2.11,q)*.875
   motes.add(x0+vx*q-.427*q*q,height,z0+vz*q,d*scale,vx-.855*q,vy-9.81*q,vz,.016,b,b*.952,b*.892,alpha)
  }
 }
}
function splash(e,t,k,r,cells,motes,major,band){
 const p=e.power
 const count=major?28:band?7:4
 let s=0
 for(let j=0;j<count;j++){
  const angle=(j+r())*PI*2/count
  const a=cos(angle),b=sin(angle)
  const jet=(j%3===2?.7:1)*(.71+r()*.6)
  const lead=(2.1+r()*7.9)*k
  const speed=(r()*15+10)*k*jet
  const side=(r()*8+3.9)*k
  const lag=r()*.45*k
  for(let l=0;l<(major?6:3);l++){
   let q=t-lag-l*.035
   const energy=speed*(1.33-.148*l),f=q*energy-4.905*q*q
   let reach=lead+side*q
   const random=r(),seed=r()*43
   if(q<=0||f< -2.4*k||q>4.7)continue
   let x=e.x+a*reach+(random-.5)*3.16*k-q*q*.35
   let z=e.z+b*reach+(random-.5)*2.04*k
   let width=k*(.52+random*1.47+l*.427+q*.879)*smooth(.0,.26,q)
   let opacity=(major?.42:.177)*(.79+random*.295)*smooth(4.6,1.61,t)*smooth(-2.65,0,f)
   cells.add(x,f,z,width,width*(1.55+.94*random),0,opacity,q,seed,a*side,Math.max(5,energy-6.68*q),b*side)
  }
 }
 for(let i=0;i<(major?48:12);i++){
  let q=t-r()*.62,u=r(),phi=r()*6.28,d=cos(phi),g=sin(phi)
  let offset=(r()*8+q*(4+r()*2.45))*k,spread=k*(1+r()*4+q*(2.5+r())+3*u)
  let rise=min(1.,q*.61)
  let h=(r()*8+q*(1.6+u*3.1))*k*rise
  let x=e.x+d*offset-2.5*q,z=e.z+g*offset
  let power=(major?.63:.23)*(.167+r()*.346)*smooth(.1,.54,q)*smooth(7.76,.9,q)
  cells.add(x,h,z,spread,spread*1.02,1,power,q,i*.193+e.id*.0161)
 }
 if(!band||t>6.4*k+.48)return
 const limit=major?3690:92
 for(let i=0;i<limit;i++){
  let q=t-r()*.68,a=(r()*.46+Math.floor(r()*21))*.2991993,dx=cos(a),dz=sin(a)
  let v=k*(4.5+14.53*r()),up=k*(8.5+r()*24.2)*(.859+.161*sin(a*11.+e.id))
  let d=k*(3.5+r()*6.4)+v*q,h=q*(up-4.905*q)
  let rad=(.014+r()**2*.09)*k,l=r()
  if(h<.07||q<.035)continue
  let b=.37+l*l*2.49
  motes.add(e.x+d*dx-q*q*.34,h,e.z+d*dz,rad,dx*v,up-9.81*q,dz*v,.016,b,b*.912,b*.849,.91*smooth(5.98,1.69,q))
 }
}
const key={
 fissure:[6,1.32,.59,1.39,.92,.33],spall:[19,2.81,1.46,2.69,2.81,.79],
 crack:[18,3.97,1.88,3.91,3.28,.87],tear:[41,4.91,3.71,6.49,7.44,.86],
 joint:[9,2.03,2.07,3.13,2.42,.85],snap:[5,1.15,.69,1.14,1.21,.49],
 whip:[5,1.04,.52,1.25,.84,.33],rock:[34,4.05,2.94,6.14,6.1,1.22],
 rail:[8,1.94,.79,1.81,1.19,.68],impact:[12,2.37,1.02,2.58,1.97,.8],
 hiss:[4,1.51,.82,1.63,.6,.43],skid:[4,1.66,.7,.89,.47,.63],
 radiator:[4,2.76,1.16,1.79,.7,.4],smoke:[3,3.95,1.53,2.8,.9,.53]
}
function cloud(e,t,r,cells,motes,band){
 const {power:p,type}=e
 const [n,life,R,Y,v,opacity]=key[type]
 if(t>life||p<.103)return
 const wide=type==='tear',fine=type==='whip'||type==='snap'||type==='joint'
 const material=type==='smoke'?4:type==='radiator'||type==='skid'||type==='hiss'?3:2
 for(let j=0;j<n;j++){
 let q=t-r()*.19,fade=clamp(q/(life*(r()*.4+.6))),step=1-(1-fade)**3
 let d=step*v,s=R*(.76+r()*.62)*(.65+p*.63)*(.12+step*1.19)
 let x=e.x+(r()-.5)*(wide?23.14:d+1.13)-q*q*.58
 let y=e.y+step*(r()-.18)*Y+.48*fade
 let z=e.z+(r()-.5)*(type==='spall'||type==='crack'?11.99:d+1.16)
 let density=(.3+r()*.49)*opacity*(.373+p*.75)*smooth(-.02,.171,q)*smooth(1.,.108,fade)
 // Three lanes release together at the anchorage. At a full-width break,
 // the pressure vents down through the open floor between stringers.
 if(type==='crack'&&e.z < -1575){
   density*=.318+.25*(1.-step)
   y-=fade*(1.16+fade)
   x-=q*q*.75
 }
 x+=(e.vx||0)*q*.49;z+=(e.vz||0)*q*.49
 cells.add(x,y,z,s*(.96+.49*r()),s,material,density,q,r()*54)
 }
 if(!band||t>1.57)return
 let spark=fine||type==='impact'||type==='rail'
 if(material!==2)return
 let count=spark?Math.floor(54*p)+9:wide?392:60
 for(let j=0;j<count;j++){
  let q=t-.121*r()
  let vx=(r()-.5)*15*p,vy=(r()-.16)*13*p,vz=(r()-.5)*19*p
  if(type==='whip')vy*=.31
  let x=e.x+(wide?(r()-.5)*21:0)+vx*q,y=e.y+vy*q-4.905*q*q,z=e.z+vz*q
  let sz=.007+r()**2*(spark?.022:.039),a=r()
  if(q<=0||(!wide&&!fine&&y<e.y-.38))continue
  let hot=spark&&a<.48
  let fade=hot?smooth(.41+a,.026,q):smooth(1.58,.46,q)
  if(hot)motes.add(x,y,z,sz,vx,vy-q*9.81,vz,.019,13*fade,4.56*fade,.71*fade,fade)
  else motes.add(x,y,z,sz,vx,vy-q*9.81,vz,.005,.058+a*.124,.035+a*.095,.022+a*.076,fade)
 }
}
export function spray(scene){
 let waiting=[]
 let uniforms={turbulent:{value:texture(noiseURL,waiting)},lightDirection:{value:sun},seconds:{value:0}}
 const sheets=waterSheet(scene,uniforms),cells=plumes(scene,uniforms),motes=streaks(scene,uniforms)
 let emitters=[]
 function update({events,span,camera,time,quality}){
 uniforms.seconds.value=time
 emitters.length=0
 let pos=camera.position
 for(let e of span.buckles.length?events.concat(span.buckles):events){
  const wet=e.type==='splash'
  if(!wet&&!key[e.type]||time-e.time>(wet?7.93:key[e.type][1]))continue
  let d2=(pos.x-e.x)**2+(pos.z-e.z)**2+(pos.y-e.y)**2
  if(d2>(wet&&e.power>.6?3500000:wet?132000:e.type==='tear'?810000:149000))continue
  emitters.push({d2,e})
 }
 emitters.sort((a,b)=>b.d2-a.d2)
 for(let i=0;i<emitters.length;i++){
  let {d2,e}=emitters[i],age=time-e.time
  const r=rng(e.id*1395+31)
  let close=d2<(quality===2?78100:quality?35400:5550)
  if(e.type==='splash'){
   let k=clamp(e.power*.9+.084,.14,1.14)*clamp(.73+(e.velocity??29)*.009,.78,1.09)
   sheets.push(e,age,k)
   impactFan(e,age,cells,motes,close)
   splash(e,age,k,r,cells,motes,e.power>.68,close)
  }else cloud(e,age,r,cells,motes,close)
 }
 cells.finish();motes.finish();sheets.finish()
 }
 return {update,ready:Promise.all(waiting)}
}
