import {height,STEP,FIRST} from '../math.js';
import * as T from 'three';
import {air,output} from './air.js';

import {disturbances,rankSplashes} from './impact.js';
import {soundings,submerged} from './submerged.js';

function oceanSurface(n){
  // A perspective-dependent tessellation budget concentrated below the
  // observer. The phase of every wave remains anchored in world coordinates.
  const g=new T.PlaneGeometry(2,2,n,n);
  g.rotateX(-Math.PI/2);
  const coarse=[];
  const step=n>130?4:3;
  for(let i=0;i<n;i+=step)for(let j=0;j<n;j+=step){
    const end=Math.min(j+step,n),bottom=Math.min(i+step,n)*(n+1);
    const a=i*(n+1)+j,b=bottom+j,c=bottom+end,d=i*(n+1)+end;
    coarse.push(a,b,d,b,c,d);
  }
  const base=g.index.array;
  const indices=new Uint16Array(base.length+coarse.length);
  indices.set(base);indices.set(coarse,base.length);
  g.setIndex(new T.BufferAttribute(indices,1));
  g.userData.full=base.length;
  g.userData.mirror=coarse.length;
  return g;
}
const sheltered=`
float lee(vec2 p){
  if(p.y< -2110.){
    float west=smoothstep(-3271.,-3160.,p.x)*(1.-smoothstep(-2610.,-2471.,p.x))*
      (1.-smoothstep(-2270.,-2173.,p.y));
    float east=smoothstep(-3951.,-3870.,p.x)*(1.-smoothstep(-3600.,-3501.,p.x))*
      (1.-smoothstep(-2321.,-2259.,p.y));
    return max(west,east);
  }
  if(p.y<575.)return 0.;
  return smoothstep(-623.,-537.,p.x)*(1.-smoothstep(-239.,-143.,p.x))*
    smoothstep(639.,698.,p.y)*(1.-smoothstep(878.,928.,p.y));
}
`;
const seaVertex=sheltered+`
varying vec3 wavePos;
varying vec2 gradient;
varying float roller;
varying float churn;
varying float runup;
uniform float hour;
uniform vec4 vessel;
uniform int impactCount;
uniform vec4 impacts[${disturbances}];
uniform vec2 momentum[${disturbances}];

void swell(vec2 pos,vec2 dir,float k,float a,float v,float phase,inout float h,inout vec2 grad){
  float theta=k*dot(pos,dir)-v*hour+phase;
  h+=a*sin(theta);
  grad+=dir*(a*k*cos(theta));
}
void main(){
  vec2 axis=position.xz;
  float span=clamp(abs(cameraPosition.y)*2.2+24.,36.,630.);
  vec2 q=axis*span/(1.+span/22400.-abs(axis));
  vec2 pos=cameraPosition.xz+q;
  vec2 grad=vec2(0.);
  float height=0.;
  swell(pos,vec2(-.984,.178),.202,.301,1.409,.49,height,grad);
  swell(pos,vec2(-.754,-.657),.126,.194,1.112,1.37,height,grad);
  swell(pos,vec2(-.547,.837),.449,.086,2.098,-2.07,height,grad);
  swell(pos,vec2(-.997,-.076),.327,.113,1.791,-2.49,height,grad);
  float shelter=1.-.687*lee(pos);
  height*=shelter;
  grad*=shelter;
  vec2 bow=(pos-vessel.xy)*vessel.z;
  float astern=vessel.w*.5-bow.x;
  if(astern> -10.&&astern<75.&&abs(bow.y)<37.){
    float side=abs(bow.y)-17.9*smoothstep(-1.,34.,astern)-1.;
    float beam=exp(-side*side*.077)*exp(-.00155*(astern-13.)*(astern-13.));
    height+=.667*beam;
    grad.y-=sign(bow.y)*side*.103*beam*vessel.z;
  }
  roller=height;
  float turbulence=0.;
  float level=0.;
  float energySum=0.;
  vec2 surgeSlope=vec2(0.);
  for(int j=0;j<${disturbances};j++){
    if(j>=impactCount)break;
    vec4 splash=impacts[j];
    vec2 delta=pos-splash.xy;
    float r=length(delta);
    if(r>147.)continue;
    float age=splash.z, power=splash.w;
    vec2 unit=delta/max(r,.1);
    float leading=dot(unit,momentum[j]);
    r*=1.-.16*leading;
    float radial=r-12.6*age-3.;
    float fade=power*(1.-smoothstep(4.,8.,age));
    float energy=fade*(1.-smoothstep(3.,24.+age,abs(radial)))*smoothstep(0.,.26,age);
    float a=3.72*energy/(1.+age*.73)*(1.+.32*leading);
    float wave=.309*radial+.00089*radial*radial;
    level+=a*cos(wave);
    surgeSlope+=unit*(-a*(.309+.00178*radial)*sin(wave));
    energySum+=energy*energy;
    turbulence+=fade*(1.-smoothstep(age*2.4,age*7.+12.,r))*.73+energy*.47;
  }
  // The first corner, main face and trailing edge all excite the same
  // water. Share their energy across a coupled wave packet instead of
  // summing independent crests into spikes. Compress the orbital slopes
  // with the derivative of the same soft limiter used for displacement.
  float overlap=inversesqrt(1.+.45*energySum);
  level*=overlap;
  float steepness=inversesqrt(1.+level*level*.091);
  runup=level*steepness;
  height+=runup;
  grad+=surgeSlope*(overlap*steepness*steepness*steepness);
  float near=1.-smoothstep(214.,680.,length(q));
  gradient=grad*near;
  wavePos=vec3(pos.x,height*near-.13,pos.y);
  churn=1.-exp(-turbulence*.81);
  gl_Position=projectionMatrix*viewMatrix*vec4(wavePos,1.);
}`;
const seaFragment=air+soundings+sheltered+`
varying vec3 wavePos;
varying vec2 gradient;
varying float roller;
varying float churn;
varying float runup;
uniform sampler2D fetchMap;
uniform sampler2D spine;
uniform sampler2D bathymetry;
uniform sampler2D island;
uniform sampler2D freightProfile;
uniform vec4 vessel;
uniform float rangeOfDetail;

vec3 bridgeSample(float z){
  vec3 t=texture2D(spine,vec2((z+2120.)/2800.,.5)).rgb;
  return vec3(t.r*32.-16., t.g*100.-10., t.b);
}
float tower(vec3 p,vec3 d,float z) {
  vec2 path=vec2(p.x,p.z-z);
  float t=-dot(path,d.xz)/max(.001,dot(d.xz,d.xz));
  if(t<0.)return 0.;
  vec2 q=path+d.xz*t;
  float h=p.y+d.y*t;
  float w=abs(abs(q.x)-14.4+.010*h);
  float foot=(1.-smoothstep(19.,21.,length(q)))*(1.-smoothstep(8.,13.,h));
  float beam=(1.-smoothstep(1.2,3.2,abs(fract((h-81.)/21.)-.4)*21.))*step(76.,h);
  float opening=max(beam,(1.-smoothstep(2.8,4.9,w)));
  float legs=(1.-smoothstep(16.,20.,abs(q.x)))*(1.-smoothstep(5.2,9.9,abs(q.y)))*opening;
  return max(foot,legs*(1.-smoothstep(226.,229.,h)));
}
float deck(vec3 p,vec3 d){
  float dy=max(.005,d.y);
  vec2 view=d.xz/dy;
  float z=p.z+65.*view.y;
  vec3 section=bridgeSample(z);
  vec2 q=p.xz+view*(section.y-5.2);
  float occ=(1.-smoothstep(12.,16.5,abs(q.x-section.x)))*section.z;
  return occ*smoothstep(-1914.,-1890.,q.y)*(1.-smoothstep(510.,547.,q.y));
}
float shipHit(vec3 p,vec3 ray,vec3 low,vec3 high){
  vec3 inv=1./(sign(ray)*max(abs(ray),vec3(.00001))+vec3(.000001));
  vec3 a=(low-p)*inv,b=(high-p)*inv;
  vec3 enter=min(a,b),leave=max(a,b);
  float near=max(0.,max(max(enter.x,enter.y),enter.z));
  float far=min(min(leave.x,leave.y),leave.z);
  return smoothstep(-.32,1.68,far-near);
}
vec4 cargoReflection(vec3 origin,vec3 ray,vec3 sun){
  // Intersect the local hull projection with the wave's reflected ray.
  // A low grazing angle subtends more of the vessel, so use a wider mip.
  vec2 dir=ray.xz;
  vec2 hit=(-sign(dir)*vec2(128.,20.)-origin.xz)/(dir+vec2(.00001));
  float t=max(hit.x,hit.y);
  if(t<=0.||t>690.)return vec4(0.);
  vec3 q=origin+t*ray;
  if(q.y>51.||abs(q.x)>128.01||abs(q.z)>20.01)return vec4(0.);
  bool end=hit.x>hit.y;
  float s=end?sign(q.x):sign(q.z);
  float row=(s>0.?0.:1.)+(end?2.:0.);
  vec2 uv=vec2(.5+(end?q.z:q.x)/256.,(row+(q.y+8.)/64.)*.25);
  float relief=textureLod(freightProfile,uv,0.).a;
  if(relief<.238)return vec4(0.);
  float gap=sat((.95-relief)*2.5)*(end?128.:20.);
  q+=ray*gap/max(.09,abs(end?ray.x:ray.z));
  if(q.y>51.||abs(q.x)>125.||abs(q.z)>20.01)return vec4(0.);
  uv=vec2(.5+(end?q.z:q.x)/256.,(row+(q.y+8.)/64.)*.25);
  float spread=clamp(log2(1.71+t*.106),.7,4.66);
  vec4 profile=textureLod(freightProfile,uv,spread);
  profile.a=sat(profile.a*1.116);
  float light=sat(s*(end?sun.x:sun.z));
  vec3 sky=vec3(.293,.372,.459)+light*vec3(1.151,.678,.352);
  return vec4(profile.rgb*sky+vec3(.008,.01,.015)*profile.a,profile.a);
}
void main(){
  vec3 view=cameraPosition-wavePos;
  float dist=length(view);
  vec3 eye=view/max(dist,.001);
  vec2 p=wavePos.xz;
  float harbor=lee(p);
  float time=hour;
  vec2 fp=p+vec2(1.34,-.296)*time;
  vec3 swell=texture2D(fetchMap,fp*.0104).rgb-.5;
  vec3 chop=texture2D(fetchMap,vec2(-p.y,p.x)*.0301+time*vec2(-.006,.035)).rgb-.5;
  vec3 ripple=texture2D(fetchMap,p*.095+time*vec2(.084,.016)).rgb-.5;
  vec3 eddies=texture2D(front,p*.00099+time*vec2(.0007,-.00027)).rgb;
  vec2 slopes=swell.rg*.494+vec2(chop.g,-chop.r)*.421+ripple.rg*.337;
  slopes*=mix(.51,1.07,eddies.r)*(1.-.69*smoothstep(1460.,5800.,dist));
  vec2 swellSky=texture2D(fetchMap,(p+vec2(3.25,.33)*time)*.00356).rg-.5;
  vec2 tilt=mix(gradient,swellSky*.408,smoothstep(96.,330.,dist));
  slopes*=1.+churn*1.49;
  slopes*=1.-.43*harbor;
  vec3 N=normalize(vec3(-tilt.x-slopes.x,1.,-tilt.y-slopes.y));
  if(!gl_FrontFacing&&cameraPosition.y<2.){
    // Snell's window and the critical angle as viewed from underwater.
    // The final camera pass applies the water-column absorption to all
    // submerged objects, including the underside of the wave surface.
    vec3 ray=refract(-eye,-N,1.333);
    vec3 below=vec3(.036,.109,.132);
    if(ray.y>.001){
      float mask=max(deck(wavePos,ray),max(tower(wavePos,ray,0.),tower(wavePos,ray,-1280.)));
      vec3 through=clearSky(ray);
      through=through/(1.+through*.26)*vec3(.29,.603,.718);
      below=mix(below,through,smoothstep(.0,.23,ray.y)*(1.-mask*.861));
    }
    gl_FragColor=vec4(below+vec3(.12,.31,.37)*churn,1.);
    ${output}
    return;
  }
  vec3 reflected=reflect(-eye,N);
  float unobstructed=smoothstep(-.045,.084,reflected.y);
  reflected.y=max(.008,reflected.y);
  reflected=normalize(reflected);
  float glint=clamp(dot(N,normalize(sunVector+eye)),.001,1.);
  float F=.023+.907*pow(1.-sat(dot(N,eye)),5.);
  vec3 sky=clearSky(reflected);
  sky=sky/(1.+sky*.56)*mix(vec3(.225,.334,.421),vec3(.527,.319,.214),pow(sat(dot(sunVector,reflected)),5.));
  // Simplified beam and roadway intersections are evaluated per reflected
  // ray. The strip of floor-beam heights is updated by the live simulation.
  float shade=0.;
  float object=0.;
  vec4 shipReflection=vec4(0.);
  if(abs(p.x)<1100.&&dist<3300.){
    shade=max(deck(wavePos,sunVector),max(tower(wavePos,sunVector,0.),tower(wavePos,sunVector,-1280.)));
    object=max(deck(wavePos,reflected),max(tower(wavePos,reflected,0.),tower(wavePos,reflected,-1280.)));
  }
  float deep=.318+.88*eddies.b;
  float coast=smoothstep(47.,10.,min(abs(p.y),abs(p.y+1280.)))*smoothstep(58.,9.,abs(p.x));
  float foam=smoothstep(.47,.78,swell.b+chop.b*.58+roller*.39)*(1.-smoothstep(550.,3400.,dist));
  // Propeller wash follows the container ship, with a second pair of diverging
  // transverse Kelvin seams at 19.5 degrees to the track.
  if(vessel.w>.1){
    vec2 rel=(p-vessel.xy)*vessel.z;
    float flank=abs(rel.y);
    float behind=-rel.x+vessel.w*.48;
    float age=behind/vessel.w;
    float trail=sat(.68-age*.158)*smoothstep(.12,.61,age);
    float wave=flank-(.296*behind+5.);
    float wash=flank-vessel.w*.061-behind*.032;
    vec3 streak=texture2D(front,p*vec2(.0025,.012)+vec2(.003*time,0.)).rgb;
    float clotted=smoothstep(-.248,.346,chop.b+swell.b+ripple.b*.74+(streak.g-.55)*.6);
    float stream=1.-smoothstep(-3.,5.,wash+(streak.b-.46)*21.);
    float washStart=smoothstep(.48,.904,age);
    float rib=abs(wave+chop.b*8.+(streak.r-.5)*9.);
    float peak=1.-smoothstep(1.7,8.+3.*age,rib);
    float mottle=smoothstep(.04,.38,clotted*.5+streak.g*.52-.17);
    foam+=trail*(clotted*.898*stream*washStart+.541*mottle*peak);
    float bow=1.-smoothstep(.02,.203,abs(age-.131));
    foam+=.95*(1.-smoothstep(1.,7.,rib))*(.131+.869*clotted)*bow;
    float fringe=abs(flank-18.2-3.2*age+chop.b*3.7);
    foam+=.82*clotted*(1.-smoothstep(.1,6.4,fringe))*smoothstep(.08,.37,age)*(1.-smoothstep(.75,1.27,age));
    float astern=vessel.w*.50-rel.x;
    float side=flank-17.9*smoothstep(-1.,34.,astern)-1.;
    float bowFlow=exp(-sq(side+chop.r*4.57)*.087)*exp(-.00123*sq(astern-13.));
    foam+=bowFlow*(.5+.76*clotted);
    if(abs(rel.x)<580.&&flank<570.){
      vec3 loc=vec3(rel.x,wavePos.y,rel.y);
      vec3 sun=sunVector*vec3(vessel.z,1.,vessel.z);
      vec3 ray=reflected*vec3(vessel.z,1.,vessel.z);
      vec3 lo=vec3(-114.,-.38,-18.1),hi=vec3(92.,17.9,18.1);
      vec3 aft=vec3(-86.,11.,-16.6),top=vec3(-64.,36.4,16.6);
      float shadow=max(shipHit(loc,sun,lo,hi),shipHit(loc,sun,aft,top));
      shade=max(shade,shadow);
      shipReflection=cargoReflection(loc,ray,sun);
    }
  }
  vec3 bubbles=texture2D(front,p*.00622+vec2(time*.00431,0.)).rgb;
  float cap=smoothstep(.268,.527,swell.b+.39*roller+.33*chop.b);
  float streak=smoothstep(.51,.762,bubbles.g+.482*ripple.b+.19*chop.g);
  foam+=.498*cap*streak*(1.-smoothstep(391.,1450.,dist));
  if(abs(p.x)<77.){
    // Residual foam remains above immersed deck bodies after the shorter
    // wave impulses are gone. The body timestamps come from the live solver.
    vec4 submerged=texture2D(spine,vec2((p.y+2120.+bubbles.r*16.-8.)/2800.,.5));
    float swath=abs(p.x+6.+19.*(bubbles.g-.5));
    float residue=submerged.a*(1.-smoothstep(4.,48.,swath));
    foam+=.71*residue*smoothstep(.19,.72,.23+chop.b+swell.b+1.26*ripple.b+.24*bubbles.b);
  }
  float crest=smoothstep(-.57,1.58,runup+.45*roller+.43*chop.b);
  float wash=ripple.b*.73+chop.b*.95+swell.b*.85+(bubbles.g-.48)*.88;
  float breakup=smoothstep(.068,.638,.21+wash+.52*crest);
  float burst=churn*breakup*(.44+1.14*crest);
  foam+=coast*sat(swell.b*2.+.28)*(1.-.74*churn)+burst;
  vec2 uvCoast=(p+vec2(1344.,2816.))/vec2(2688.,4416.);
  float nearCoast=sat(20.*(.5-max(abs(uvCoast.x-.5),abs(uvCoast.y-.5))));
  vec3 tidal=texture2D(bathymetry,uvCoast).rgb*nearCoast;
  vec2 uvRock=(p+vec2(5140.,575.))/512.;
  float edge=max(abs(uvRock.x-.5),abs(uvRock.y-.5));
  bool rock=edge<.5;
  if(rock)tidal=vec3(texture2D(island,uvRock).a*(1.-smoothstep(.473,.5,edge)),.19,0.);
  float coastDist=sq(1.-tidal.r)*112.;
  float darkHeadland=0.;
  if(tidal.r>.025){
    // Reflect the nearby coastal bluff against a disrupted horizontal
    // ray, and cast the surveyed horizon on the water below.
    shade=max(shade,tidal.g*smoothstep(.027,.31,tidal.r));
    vec2 stepIn=reflected.xz/vec2(2688.,4416.);
    vec3 reach=texture2D(bathymetry,uvCoast+stepIn*(coastDist+28.)).rgb;
    if(rock)reach=vec3(texture2D(island,uvRock+reflected.xz*(coastDist+28.)/512.).a,0.,.152);
    darkHeadland=smoothstep(-2.,9.,reach.b*140.-reflected.y*(coastDist+28.))*
      smoothstep(.35,.85,reach.r)*sat(1.-coastDist*.01);
    float bank=coastDist+4.*(bubbles.g-.51)+swell.r*9.65+chop.g*11.;
    float breakline=1.-smoothstep(.87,4.98,abs(mod(time*3.8+bank+13.,16.)-8.));
    float tide=1.-smoothstep(-4.,15.,bank);
    float backwash=smoothstep(.05,.58,.27+bubbles.b*.48+chop.b+swell.b+ripple.r*.7);
    foam+=tide*backwash*(1.-sat(bank*.071))+.19*breakline*tide;
  }
  sky=mix(sky,vec3(.128,.044,.019),object*.93*unobstructed);
  sky+=(shipReflection.rgb-sky*shipReflection.a)*(.922*unobstructed);
  sky=mix(sky,vec3(.074,.064,.05),darkHeadland*.85);
  foam*=1.-.97*harbor;
  if(harbor>.1){
    vec2 hit=p+reflected.xz/max(.011,reflected.y);
    float slips=(1.-smoothstep(6.,11.,abs(hit.x+478.)))*step(691.,hit.y)*step(hit.y,761.);
    float fingers=(1.-smoothstep(5.,9.,abs(hit.y-683.)))*step(-465.,hit.x)*step(hit.x,-371.);
    float quay=max(fingers,slips);
    sky=mix(sky,vec3(.049,.056,.053),quay*.78);
  }
  // Clear blue-green transmission through the upwind shoulders of swells.
  // A deeper trough shows less of the surface radiance and more absorption.
  float roll=sat(dot(N,sunVector)+.06)*sat(.51+swell.b+chop.g);
  vec3 scatter=vec3(.006,.046,.067)*deep+vec3(.001,.022,.019)*roller;
  scatter+=vec3(.001,.09,.077)*roll;
  float soundingDepth=bathymetryAt(p);
  vec3 shelf=exp(-soundingDepth*vec3(.68,.22,.145));
  scatter+=vec3(.039,.079,.062)*shelf*(.52+.86*eddies.g);
  scatter+=vec3(.002,.064,.052)*sat(1.-coastDist*.042);
  scatter=mix(scatter,vec3(.005,.038,.056)+vec3(.004,.103,.117)*crest,churn);
  scatter*=1.-shade*.51;
  vec3 col=mix(scatter,sky,F*(.517+.244*unobstructed));
  float rough=.034+.071*sat(dist*.00048)+.056*churn;
  float D=sq(rough)/sq(1.+(sq(rough)-1.)*sq(glint));
  vec3 gold=vec3(1.,.582,.25);
  col+=gold*(.045*D)*(1.-shade*.934);
  vec3 white=vec3(.63,.69,.68);
  float illumination=sat(dot(N,sunVector)+.21);
  vec3 breaker=vec3(.16,.206,.239)+vec3(.73,.734,.662)*(.32+.65*crest)*(.33+1.13*illumination);
  white=mix(white,breaker,sat(churn*1.73));
  col=mix(col,white*(1.-shade*.49),sat(foam)*.89);
  vec3 color=haze(col,wavePos);
  gl_FragColor=vec4(color,1.);
  ${output}
}`;
export function strait(scene,shared,waiting){
  const ripples=Array.from({length:disturbances},()=>new T.Vector4());
  const flow=Array.from({length:disturbances},()=>new T.Vector2());
  const scores=new Float64Array(disturbances);
  const line=new Uint8Array(256*4);
  const strip=new T.DataTexture(line,256,1,T.RGBAFormat);
  strip.minFilter=strip.magFilter=T.LinearFilter;
  shared.spine={value:strip};
  const u={...shared,impacts:{value:ripples},momentum:{value:flow},impactCount:{value:0},
    rangeOfDetail:{value:2},vessel:{value:new T.Vector4(0,0,1,0)}};
  const depths=submerged(scene,u,waiting);
  const material=new T.ShaderMaterial({uniforms:u,vertexShader:seaVertex,fragmentShader:seaFragment,side:T.DoubleSide});
  const geometries=[oceanSurface(82),oceanSurface(120),oceanSurface(166)];
  const mesh=new T.Mesh(geometries[2],material);
  mesh.name='Golden Gate Strait • swell, Kelvin wake and displacement';
  mesh.frustumCulled=false;
  mesh.renderOrder=900;
  mesh.onBeforeRender=(renderer,scene,camera,g)=>{
    const {full,mirror}=g.userData;
    if(camera.userData?.mirror)g.setDrawRange(full,mirror);
    else g.setDrawRange(0,full);
  };
  scene.add(mesh);
  let last=-1;
  function update(state,ship){
    depths(state);
    const t=state.time, events=state.events||[];
    u.impactCount.value=rankSplashes(events,t,state.camera?.position,ripples,flow,scores);
    if(ship)u.vessel.value.set(ship.x,ship.z,ship.dx,ship.length);
    mesh.geometry=geometries[state.quality??2]||geometries[2];
    if(last===-1||t>18||last>t){
      let nodes=state.span?.nodes;
      for(let i=0;i<256;i++){
        const s=2120-(i+.5)*2800/256;
        let node=nodes?.[Math.round(s/STEP-FIRST)];
        let y=node?.y??height(s);
        line[i*4]=Math.max(0,Math.min(255,128+8*(node?.x||0)));
        line[i*4+1]=Math.max(0,Math.min(255,(y+10)*2.55));
        line[i*4+2]=Math.min(255,Math.max(0,(y-.3)*50));
        line[i*4+3]=0;
      }
      for(const body of state.span?.groups||[]){
        const age=t-body.wet;
        if(!body.wet||age<0||age>=33)continue;
        const p=body.points;
        let lo=p[0].z,hi=lo;
        for(let j=1;j<p.length;j++){
          lo=Math.min(lo,p[j].z);hi=Math.max(hi,p[j].z);
        }
        const a=Math.max(0,Math.floor((lo+2111-age*.54)*256/2800));
        const b=Math.min(255,Math.ceil((hi+2129+age*.54)*256/2800));
        const residual=255*Math.min(1,age*.41)*(1-age/33)*(body.lane===-1?1:.43);
        for(let j=a;j<=b;j++)line[j*4+3]=Math.max(residual,line[j*4+3]);
      }
      strip.needsUpdate=true;
      last=t;
    }
  }
  return update;
}
