// Water contact uses the actual airframe trajectory, independent of draw rate.
// The local axes are +X toward the right of the track and -Z forward. A fluid
// sheet, spray clusters and ballistic drops share one impact origin.
import * as T from 'three';
import {rng,shaderEnd,sunDir} from '../../util.js';
import {waterTravel} from '../../flight/gear.js';
import {waterHeight} from '../../render/waterHeight.js';

const sheetVertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
${waterHeight}
uniform float time;
uniform float age;
uniform float path;
uniform float moved;
uniform float energy;
uniform vec2 impact;
varying vec2 p;
varying vec3 worldPoint;
varying float swell;
void main(){
  p=vec2(position.x*130.,(position.y+.5)*(path+108.)-54.);
  float shock=length(p-impact)-(age*(7.+energy*2.3));
  float bow=length(vec2(p.x,.63*(p.y-moved)))-6.;
  swell=.41*exp(-shock*shock*.57)*exp(-age*.76)+.29*exp(-bow*bow*.232)*exp(-age*.91);
  worldPoint=(modelMatrix*vec4(p.x,.034+swell,-p.y,1.)).xyz;
  float range=distance(worldPoint,cameraPosition);
  float bias=(.049+.071*smoothstep(53.,106.,range))*(1.-smoothstep(134.,227.,range));
  worldPoint.y+=surfaceRise(worldPoint,time)+bias;
  gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
  #include <logdepthbuf_vertex>
}`;

const sheetFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D foam;
uniform float age;
uniform float path;
uniform float moved;
uniform float energy;
uniform float speed;
uniform vec2 impact;
uniform vec2 belly;
varying vec2 p;
varying vec3 worldPoint;
varying float swell;
float gauss(float x){return exp(-x*x);}
void main(){
  #include <logdepthbuf_fragment>
  vec2 w=worldPoint.xz+vec2(.49,.55)*age;
  vec3 a=texture2D(foam,w*.00107).rgb-.5;
  vec3 b=texture2D(foam,w*.00461+a.xy*.0032).rgb-.5;
  vec3 c=texture2D(foam,w*.0167+b.yz*.0091).rgb-.5;
  vec3 d=texture2D(foam,w*.0397).rgb-.5;
  vec3 turbulence=a*.63+b*.62+c*.47+d*.41;
  float noisy=clamp(.49+turbulence.r*1.19+.42*turbulence.g,.02,1.);
  float behind=moved-p.y;
  float wakeAge=max(0.,age*(1.-clamp(p.y/max(.1,path),0.,1.)*.67));
  float wet=smoothstep(belly.x-.06,belly.x+.16,age);
  float delta=length(p-impact+turbulence.gb*1.2);
  float wave=delta-(7.+energy*2.3)*age;
  float rings=gauss(wave/(.81+age*.39))+.6*gauss((wave+2.39)/(1.+age*.28));
  float first=(.75*gauss(delta/(1.8+age*3.8))+rings*1.13)*exp(-age*.42);
  float mask=smoothstep(-6.,3.,p.y-belly.y);
  float forward=smoothstep(-14.,-6.,behind+2.3*turbulence.b);
  float extent=1.-smoothstep(35.,52.,max(abs(p.x),abs(p.y-clamp(p.y,0.,path))));
  float x=abs(p.x+turbulence.y*(1.9+1.2*wakeAge));
  float breadth=2.1+4.72*wet+min(8.,wakeAge*2.98);
  float crest=x-breadth-.069*max(0.,behind);
  float track=gauss(x/(breadth*.38))+.73*gauss((x-5.91)/(breadth*.19));
  float whiteTrail=track+.81*gauss(crest/1.11)+.34*gauss((crest-2.7)/1.38);
  whiteTrail*=mask*forward*wet*exp(-wakeAge*.241);
  float gear=gauss((x-3.8)/(1.1+wakeAge*.66))*smoothstep(-.9,1.3,behind);
  gear*=smoothstep(-4.,-.8,p.y)*exp(-age*.88)*smoothstep(.02,.18,belly.x);
  float leading=gauss((behind+4.)/8.)*gauss((x-6.)/2.01)*smoothstep(0.,14.,speed);
  float bow=gauss((length(vec2(1.5*p.x,behind+6.)+turbulence.x*2.)-9.48)/1.32);
  float froth=(leading+.77*bow+.53*gauss(x/6.7)*gauss(behind/16.))*wet;
  froth*=exp(-max(0.,age-2.5)*.34);
  float base=smoothstep(-.005,.032,age)*(first+gear+whiteTrail+froth);
  float cover=(1.-exp(-.94*base))*(.34+1.13*noisy)+swell*.21;
  cover=clamp(cover,0.,.946)*extent;
  float shadow=(1.-smoothstep(0.,8.,x))*gauss(behind/14.);
  float opacity=(cover+(1.-cover)*.38*shadow)*smoothstep(-.003,.074,age)*(1.-smoothstep(12.,18.,age));
  if(opacity<.006)discard;
  vec3 salt=mix(vec3(.057,.212,.21),vec3(.95,.92,.804),clamp(.37*noisy+.69*cover+swell*.3,0.,1.));
  salt=mix(vec3(.016,.054,.061),salt,cover/max(.001,opacity));
  salt*=1.-.37*shadow;
  gl_FragColor=vec4(salt,opacity);
  ${shaderEnd}
}`;

const sprayVertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
${waterHeight}
uniform float time;
uniform float age;
attribute vec4 start;
attribute vec4 velocity;
attribute vec4 appearance;
varying vec2 q;
varying vec4 life;
varying vec3 worldPoint;
void main(){
  float t=age-start.w;
  float drag=velocity.w;
  float grav=9.81/drag;
  float glide=(1.-exp(-drag*max(t,0.)))/drag;
  vec3 origin=start.xyz+velocity.xyz*glide;
  origin.y+=grav*(glide-t);
  vec3 v=velocity.xyz*exp(-drag*t);
  v.y-=9.81*glide;
  float fine=max(0.,appearance.w);
  float sheet=max(0.,-appearance.w);
  float lifetime=mix(.17+velocity.y*.165,.26+velocity.y*.018,sheet);
  float progress=clamp(t/lifetime,0.,1.);
  float radius=appearance.x*mix(.43+min(2.43,t*1.62)+.36*sheet,1.,fine);
  float strength=smoothstep(0.,.044-.029*sheet,t)*smoothstep(-.24,.25,origin.y);
  strength*=(1.-smoothstep(.61,1.,progress))*appearance.z;
  q=uv*2.-1.;
  worldPoint=(modelMatrix*vec4(origin,1.)).xyz;
  // Drop trajectories start on the displaced surface at the birth instant.
  vec3 launch=(modelMatrix*vec4(start.xyz,1.)).xyz;
  worldPoint.y+=surfaceRise(launch,time-max(0.,t));
  vec4 center=viewMatrix*vec4(worldPoint,1.);
  // Project the instantaneous droplet velocity for a short shutter streak.
  vec3 viewSpeed=mat3(modelViewMatrix)*v;
  vec2 along=normalize(viewSpeed.xy+vec2(.00011,0.));
  vec2 across=vec2(along.y,-along.x);
  float stretch=radius*mix(.052,.21,fine);
  float height=radius+length(viewSpeed.xy)*mix(.017,.0047,fine+sheet*.37);
  center.xy+=across*q.x*(radius-stretch)+along*q.y*height;
  gl_Position=projectionMatrix*center;
  if(strength<.001)gl_Position=vec4(0.,0.,2.,1.);
  life=vec4(t,appearance.y,strength,fine);
  #include <logdepthbuf_vertex>
}`;

const sprayFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D foam;
uniform vec3 lightDir;
varying vec2 q;
varying vec4 life;
varying vec3 worldPoint;
void main(){
  #include <logdepthbuf_fragment>
  float radius=dot(q,q);
  if(radius>1.)discard;
  vec2 field=q*vec2(.027,.022)+vec2(life.y,.47*life.y-.015*life.x);
  float foamPatch=texture2D(foam,field).r;
  float lace=texture2D(foam,field*4.175).b;
  float fine=life.w;
  float clump=smoothstep(.13,.98,.64*foamPatch+.36*lace);
  float volume=1.-smoothstep(.04,1.,radius+.21*(.44-foamPatch));
  float coverage=life.z*volume*mix(.15+clump*1.16,1.,fine);
  if(coverage<.003)discard;
  vec3 eye=normalize(cameraPosition-worldPoint);
  float rim=pow(max(0.,dot(-eye,lightDir)),3.);
  float lit=clamp(.34+.044*(worldPoint.y+3.5)+.42*clump+.13*q.y,0.,1.);
  vec3 color=mix(vec3(.216,.286,.322),vec3(1.023,.941,.812),lit);
  color+=vec3(.37,.23,.17)*(rim+fine*.41);
  gl_FragColor=vec4(color,min(.91,coverage));
  ${shaderEnd}
}`;

const count=4800;
const sheetStart=3120;
const hardCap=820;
function attributes(){
  const quad=new T.PlaneGeometry(2,2);
  const geo=new T.InstancedBufferGeometry();
  geo.index=quad.index;
  geo.setAttribute('position',quad.attributes.position);
  geo.setAttribute('uv',quad.attributes.uv);
  for(const name of ['start','velocity','appearance']){
    geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(count*4),4));
  }
  geo.instanceCount=count;
  return geo;
}

function emit(geo,initial,point){
  const r=rng(507029),{start,velocity,appearance}=geo.attributes;
  const sink=Math.max(0,-initial.vy),speed=initial.speed;
  const end=waterTravel(initial,6.5);
  const severe=Math.min(32,sink);
  const track=Math.atan2(initial.vx,-initial.vz);
  const drift=initial.heading-track;
  const co=Math.cos(drift),si=Math.sin(drift);
  // The wheels may meet the surface before either engine or the fuselage.
  const gap=Math.max(0,initial.y+3.5-2.47);
  const delay=Math.min(.67,(Math.sqrt(sink*sink+2*9.81*gap)-sink)/9.81);
  for(let i=0;i<count;i++){
    const sheet=i>=sheetStart;
    const fine=i>=hardCap && !sheet,burst=r()<.21 && !sheet;
    const side=r()<.5?-1:1;
    const lead=r()<(sheet?.52:.27);
    const station=lead?(sheet?-14.66:-12.47):(sheet?-4.96:-3.84);
    const wheel=initial.gear>.71 && r()<.21 && !sheet;
    const beam=wheel?3.8:lead?1.61:5.89;
    const early=wheel?.01:delay;
    const birth=burst?r()**2*.29:early+r()**(sheet?1.23:1.44)*Math.max(.13,end.duration-early);
    const motion=waterTravel(initial,birth);
    const strength=Math.min(1,.1+motion.speed/26+sink*.08*Math.exp(-birth*3));
    const u=beam*side+(r()-.5)*(sheet?.48:1.91);
    const w=(wheel?1.6:station)+(r()-.5)*(sheet?1.27:4.23);
    const x=burst?point.x+side*r()*.94:u*co-w*si;
    const z=burst?-point.y:w*co+u*si;
    if(sheet){
      // Water peeled from the forward fuselage and each submerged intake
      // travels nearly with the airframe at first, then breaks up at the rim.
      const rise=(motion.speed*.162+severe*.12*Math.exp(-birth*3))*(.38+r()*.45);
      const cross=side*motion.speed*(.159+r()*.087)*(lead?1:1.33);
      const along=-motion.speed*(.64+r()*.24);
      const wet=Math.min(1,Math.max(0,motion.speed/17));
      start.setXYZW(i,x,.04+r()*.09,z-motion.distance,birth);
      velocity.setXYZW(i,cross,rise,along,1.1+r()*.45);
      appearance.setXYZW(i,.28+r()*.47,7*r(),wet*(.22+r()*.43),-1);
      continue;
    }
    let upward=1.96+motion.speed*.145+severe*.46*Math.exp(-birth*2.3);
    let lateral=2.11+motion.speed*.219+severe*.207*Math.exp(-birth);
    if(burst && initial.gear>.7){upward*=.56;lateral*=.64}
    if(lead){upward*=.66;lateral*=.74}
    const high=upward*(burst && !fine?.12+r()*.95:.39+r()*.72)*(fine?1.31:1);
    const spread=side*lateral*(.4+r()*.72);
    const along=-motion.speed*(.08+r()*.36)+(r()-.5)*2.31;
    const drag=fine?.51+r()*.65:.72+r()*.53;
    start.setXYZW(i,x,.062+r()*.14,z-motion.distance,birth);
    velocity.setXYZW(i,spread,high,along,drag);
    const bulk=fine?.014+r()*.048:(.36+r()**1.65*1.24)*(.78+.48*strength);
    const opacity=(fine?.39+r()*.56:.12+r()*.26)*strength;
    appearance.setXYZW(i,bulk,7*r(),opacity,+fine);
  }
  start.needsUpdate=velocity.needsUpdate=appearance.needsUpdate=true;
  return {...end,delay};
}

export function splash(parent,texture,water){
  const group=new T.Group();
  group.name='Water contact';
  parent.add(group);
  const u={time:{value:0},age:{value:0},path:{value:0},moved:{value:0},energy:{value:0},
    speed:{value:0},impact:{value:new T.Vector2()},belly:{value:new T.Vector2()},
    foam:{value:texture},lightDir:{value:sunDir}};
  function mesh(geo,vertexShader,fragmentShader,name,order){
    const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,
      transparent:true,depthWrite:false});
    const m=new T.Mesh(geo,mat);
    m.frustumCulled=false;m.name=name;m.renderOrder=order;
    group.add(m);
    return m;
  }
  const sheet=mesh(new T.PlaneGeometry(1,1,80,128),sheetVertex,sheetFragment,'Displaced surface',5);
  const spray=mesh(attributes(),sprayVertex,sprayFragment,'Water spray',6);
  let previous=null;
  group.visible=false;
  function update(s){
    const t=s.t-s.endTime,origin=s.impact;
    group.visible=s.impactMode==='water' && !!origin && t<18;
    if(!group.visible)return;
    if(origin!==previous){
      previous=origin;
      const track=Math.atan2(origin.vx,-origin.vz),co=Math.cos(track),si=Math.sin(track);
      const dx=(origin.point?.x??origin.x)-origin.x,dz=(origin.point?.z??origin.z)-origin.z;
      u.impact.value.set(co*dx+si*dz,si*dx-co*dz);
      const end=emit(spray.geometry,origin,u.impact.value);
      u.path.value=end.distance;
      u.belly.value.set(end.delay,waterTravel(origin,end.delay).distance);
      u.energy.value=Math.min(1,-origin.vy/24+origin.speed/171);
      group.position.set(origin.x,water,origin.z);
      group.rotation.y=-track;
    }
    u.time.value=s.t;
    u.age.value=Math.max(0,t);
    u.moved.value=Math.hypot(s.x-origin.x,s.z-origin.z);
    u.speed.value=s.groundSpeed;
    spray.visible=t<7;
    sheet.visible=t<18;
  }
  return {group,update};
}
