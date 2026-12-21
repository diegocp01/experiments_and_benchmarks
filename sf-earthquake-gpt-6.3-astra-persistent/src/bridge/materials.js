import * as T from 'three'
import aggregateUrl from '../../public/span/aggregate.jpg'
import oxideUrl from '../../public/span/oxide.jpg'
import tracksUrl from '../../public/span/tracks.jpg'
import {Batch} from '../geometry.js'
import {STEP} from '../math.js'

export const PAINT=0xb84e36, LIT=0xc75a3d, SHADE=0x853c2b, RUST=0x633a2e, SEAM=0x613026, BRONZE=0x794535
export const STEEL=0,ROAD=1,CONCRETE=2,EDGE=3,GLOW=4,RUBBER=5,MARK=6
export const BARRIER=7,SCAR=8,STRIPE=9,BROKEN=10
export const TOWER=11,FLUTE=12,PIER=13,ANCHOR=14
export const MASTIC=15,STONE=16

export class Fabrication extends Batch {
 constructor(){super();this.finishes=[];this.key=STEEL}
 coat(k=STEEL){this.key=k;return this}
 add(...args){let n=this.pos.length/3;super.add(...args);this.tag(n);return this}
 tag(n){for(let i=n;i<this.pos.length/3;i++)this.finishes.push(this.key)}
 triangle(a,b,c,col,light=1){
 const n=this.pos.length/3
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,ex=c.x-a.x,ey=c.y-a.y,ez=c.z-a.z
 const x=dy*ez-dz*ey,y=dz*ex-dx*ez,z=dx*ey-dy*ex
 const size=Math.sqrt(x*x+y*y+z*z)
 if(size<1e-12)return
 for(let p of [a,b,c]){
 this.pos.push(p.x,p.y,p.z);this.nor.push(x/size,y/size,z/size)
 this.rgb.push(col.r*light,col.g*light,col.b*light)
 this.uv.push(p.x,p.z);this.finishes.push(this.key)
 }
 this.index.push(n,n+1,n+2)
 }
 quad(a,b,c,d,col){
 let start=this.pos.length/3, n=new T.Vector3().crossVectors(new T.Vector3().subVectors(b,a),new T.Vector3().subVectors(c,a)).normalize()
 let color=new T.Color(col)
 for(let p of [a,b,c,d]){
 this.pos.push(p.x,p.y,p.z);this.nor.push(n.x,n.y,n.z);this.uv.push(p.x,p.z)
 this.rgb.push(color.r,color.g,color.b);this.finishes.push(this.key)
 }
 this.index.push(start,start+1,start+2,start,start+2,start+3)
 }
 geo(){
 let g=super.geo()
 g.setAttribute('coat',new T.Uint8BufferAttribute(this.finishes,1));return g
 }
}

const varying=`
varying vec3 vMetal;
varying float vCoat;
varying vec4 vSection;
`
const params=`
uniform sampler2D aggregateMap;
uniform sampler2D oxideMap;
uniform sampler2D trackMap;
uniform float coatingTime;
float square(float x){return x*x;}
float band(float x,float width,float blur){return 1.-smoothstep(width-blur,width+blur,abs(x));}
float phash(vec2 p){
 vec3 f=fract(p.xyx*vec3(.1031,.1030,.0973));
 f+=dot(f,f.yzx+33.33);
 return fract((f.x+f.y)*f.z);
}
// Disturb the normal in surface coordinates. Works on the twisted and
// detached slab as well as on the intact road, without a tangent buffer.
vec3 slopeNormal(vec3 base,vec3 surface,vec2 coords,vec2 slopes){
 vec3 a=dFdx(surface),b=dFdy(surface);
 vec3 e=cross(b,base),f=cross(base,a);
 vec2 dx=dFdx(coords),dy=dFdy(coords);
 float det=dot(a,e);
 vec3 change=dot(slopes,dx)*e+dot(slopes,dy)*f;
 return normalize(abs(det)*base+sign(det)*change);
}
`
const paintFragment=`
  vec3 P=vMetal;
  float dist=length(vViewPosition);
  float mt=0.085,rf=.52,softGlow=0.;
  vec2 slope=vec2(0.),ptex=P.xz;
  float detail=1.-smoothstep(45.,210.,dist);
  float recess=0.;
  // Road markings, orthotropic deck repairs, old sealant and wheel polish.
  if(vCoat>.5 && vCoat<1.5){
    vec2 road=vec2(P.x,-P.z);
    vec3 wear=texture2D(trackMap,road/vec2(19.,47.)+.5).rgb;
    vec3 chip=texture2D(aggregateMap,road*.3321).rgb;
    vec3 patches=texture2D(aggregateMap,road*vec2(.085,.034)).rgb;
    vec3 scatter=texture2D(aggregateMap,road*vec2(.05,.0093)).rgb;
    float abrasion=clamp(1.+(wear.x-.485)*1.6+(patches.x-.49)*.64+(scatter.x-.49)*.65,.47,1.64);
    float seal=clamp((.47-wear.g)*2.5,0.,1.);
    float tar=clamp((wear.g-.53)*2.2,0.,1.);
    float joint=abs(fract((road.y+.07)/15.23809524+.5)-.5)*15.23809524;
    float jointId=floor((road.y+7.69)/15.23809524);
    float bed=phash(vec2(jointId,floor(road.x/3.16)));
    float across=max(.0001,fwidth(road.x)*.63);
    float longitudinal=clamp(fwidth(road.y)*.59,.001,1.);
    float faded=clamp(1.+(chip.x-.49)*1.75,.34,1.86);
    float slabshade=mix(.939,1.06,bed);
    float faint=band(joint,.013,longitudinal)*.45*(1.-smoothstep(.02,.13,longitudinal));
    float strip=abs(fract((road.x/3.16)+.5)-.5)*3.16;
    float trackWear=wear.z;
    float apron=1.-smoothstep(.02,.56,min(abs(road.x),abs(9.46-abs(road.x))));
    float spill=1.-smoothstep(.6,1.95,abs(road.x));
    float dust=apron*.36+spill*.036;
    float crackFactor=0.,pale=0.,gravel=0.;
    #ifdef BRITTLE
    float fracture=smoothstep(.018,.87,vSection.y);
    float core=diffuseColor.b*fracture;
    float rim=diffuseColor.g;
    vec3 grit=texture2D(aggregateMap,road*1.069).rgb;
    float chalk=smoothstep(.595,1.016,rim+(chip.r-.5)*.47+(grit.x-.516)*.37);
    pale=core*(.33+.67*chalk)*clamp(.62+(chip.r-.5)*2.83+(grit.r-.49)*1.87,0.,1.43);
    gravel=core*(.49+chalk);
    crackFactor=(.45-diffuseColor.r)*fracture+core*chalk*.27;
    #else
    vec2 cracks=vec2(road.x,road.y-vSection.x);
    if(vSection.y>.001){
      float jit=chip.x*.03+patches.x*.085;
      float roughSeam=strip+jit+.04*sin(road.y*4.+road.x)-.072;
      crackFactor=smoothstep(.03,.75,vSection.y)*(
       band(roughSeam,.035+vSection.y*.043,across)+
       band(cracks.y-7.51+sin(road.x*4.)*.45+sin(road.x*11.)*.087+patches.x*.86,.11,longitudinal)*smoothstep(.2,.7,vSection.y));
    }
    #endif
    float damage=clamp(seal*.67+faint+crackFactor*.96,-.24,.97);
    vec3 asphalt=vec3(.091,.085,.082)*abrasion*faded*slabshade*(1.-damage);
    asphalt+=vec3(.061,.055,.045)*(dust+tar);
    float dashCycle=abs(mod(road.y+2.1,12.)-6.);
    float dash=band(dashCycle,1.836,longitudinal);
    float paintNoise=(chip.r-.49)*.032;
    float whiteLine=max(band(strip+paintNoise,.053,across)*dash*step(1.,abs(P.x))*step(abs(P.x),8.),
                  band(abs(P.x)-9.145+paintNoise,.059,across));
    float goldLine=band(abs(P.x)-.321+paintNoise,.051,across);
    float paint=clamp((goldLine+whiteLine)*(.89+(chip.x-.49)*1.15+bed*.16),0.,1.);
    float reflect=pow(max(0.,sin(road.y*.28)),9.)*.14;
    vec3 thermoplastic=mix(vec3(.715,.687,.572),vec3(.94,.562,.059),goldLine);
    diffuseColor.rgb=mix(asphalt,thermoplastic*(1.-.75*damage),paint*(1.-.77*pale));
    diffuseColor.rgb+=vec3(.105,.085,.059)*pale;
    mt=.013;rf=clamp(.742-.178*trackWear-.15*seal-.22*paint+(patches.g-.49)*.31+(scatter.b-.5)*.26,.32,.88);
    ptex=road;
    slope=(chip.gb-.5)*.67+(patches.gb-.5)*.24+(scatter.gb-.5)*.122;
    #ifdef BRITTLE
    slope+=(grit.gb-.5)*gravel;
    #endif
    slope*=.5+.5*detail;
  }else if(vCoat>14.5){
    // Spalled binder and exposed coarse aggregate. Millimetre-scale
    // texture is locked to panel coordinates through the fall.
    vec2 wall=vec2(P.x+P.z*.94,P.y-.317*P.z+.535*P.x);
    vec3 bed=texture2D(aggregateMap,wall*.914).rgb;
    vec3 stone=texture2D(aggregateMap,wall*3.74).rgb;
    vec3 sand=texture2D(aggregateMap,wall*8.31).rgb;
    float matrix=clamp(.95+2.08*(bed.x-.49)+2.7*(stone.x-.49)+1.88*(sand.x-.49),.13,2.17);
    float rock=smoothstep(.552,.685,stone.x+.67*(bed.x-.48));
    diffuseColor.rgb*=matrix;
    diffuseColor.rgb+=rock*(vCoat>15.5?vec3(.058,.051,.046):vec3(.036,.032,.027));
    ptex=wall;
    slope=(bed.gb-.5)*.48+(stone.gb-.5)*.16+(sand.gb-.5)*.078;
    mt=.008;rf=.874-.154*rock;
  }else if(vCoat>12.5){
    // Board forms and mineral runoff in stationary marine concrete.
    vec3 N=abs(vSection.xyz);
    vec2 uv=vec2(N.z>.55?P.x:P.z,N.y>.62?P.x+P.z*.32:P.y);
    float vertical=1.-smoothstep(.42,.78,N.y);
    vec2 washed=uv*vec2(.148,.022);
    vec3 rain=texture2D(oxideMap,washed).rgb;
    vec3 weather=texture2D(oxideMap,uv*vec2(.82,.139)+.11*rain.rb).rgb;
    vec3 chips=texture2D(aggregateMap,uv*.4551).rgb;
    vec3 sand=texture2D(aggregateMap,uv*1.263).rgb;
    float rise=1.346;
    float seam=abs(mod(uv.y+.27,rise)-rise*.5);
    float joint=abs(mod(uv.x+.95,2.18)-1.09);
    vec2 fw=clamp(fwidth(uv),.003,.45);
    float lift=(1.-smoothstep(.006,.006+fw.y,seam))*min(.81,.035/fw.y);
    float board=(1.-smoothstep(.008,.008+fw.x,joint))*min(.79,.026/fw.x);
    float wetHeight=P.y+.27*rain.g+.21*chips.b+.8*weather.g;
    float kelp=1.-smoothstep(.62,1.79,wetHeight);
    float soak=1.-smoothstep(1.23,3.81,wetHeight);
    float salt=smoothstep(1.73,2.55,wetHeight)*(1.-smoothstep(2.67,3.06,wetHeight));
    float forms=phash(floor((uv+vec2(.95,.27))/vec2(2.18,rise)));
    float varied=clamp(.928+(chips.x-.49)*1.36+(sand.x-.49)*1.37+(rain.b-.49)*.754+
        (weather.g-.49)*.544+.082*(forms-.5),.27,1.39);
    float leaks=clamp((rain.g*.71+weather.r*.19+weather.b*.16-.46)*3.98,.0,1.);
    diffuseColor.rgb*=varied*mix(vec3(1.),vec3(.68,.554,.444),leaks*vertical);
    diffuseColor.rgb*=1.-vertical*(lift*.34+board*.33);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.312,.358,.395),soak);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.019,.027,.024)*varied,kelp);
    diffuseColor.rgb+=vec3(.044,.052,.051)*salt*(.34+weather.g);
    slope=(sand.gb-.5)*.37+(chips.gb-.5)*.35+(weather.gb-.5)*.17;
    ptex=uv;mt=.01;rf=clamp(.833-.61*soak+.21*(rain.b-.5),.18,.949);
  }else if(vCoat<.5 || (vCoat>2.5 && vCoat<3.5) || vCoat>10.5){
    vec2 coord=vec2(P.x-P.z*.873,P.y-.395*P.z+P.x*.29);
    vec3 streaks=texture2D(oxideMap,coord*vec2(.23,.132)).rgb;
    vec3 metal=texture2D(oxideMap,coord*vec2(.912,.671)).rgb;
    vec3 grain=texture2D(aggregateMap,coord*.763).rgb;
    // Orange topcoat, lighter oxidized facets, and storm wash below joints.
    float oxide=clamp(.69-streaks.r,0.,.67);
    float variations=.936+(streaks.g-.5)*.24+(metal.b-.5)*.29-oxide*.3+(grain.r-.49)*.23;
    float streak=pow(max(0.,.53-streaks.g)*1.86,3.);
    vec3 chipTint=vec3(.091,.044,.019);
    diffuseColor.rgb=mix(diffuseColor.rgb*variations,chipTint,clamp(streak*.4+smoothstep(.48,.68,oxide)*.43,0.,1.));
    float shade=1.-.26*smoothstep(0.,4.,-P.y);
    diffuseColor.rgb*=shade;
    float polished=step(2.5,vCoat)*(1.-step(3.5,vCoat));
    mt=.255+.34*polished;
    rf=clamp(.495+oxide*.22-(metal.g-.5)*.31-.22*polished,.225,.78);
    ptex=coord;
    slope=(grain.gb-.5)*.132+(metal.bg-.5)*.034;
    if(vCoat>10.5){
     vec3 N=abs(vSection.xyz);
     vec2 wall=vec2(N.z>.5?P.x:P.z,P.y);
     vec3 run=texture2D(oxideMap,wall*vec2(.615,.027)).rgb;
     vec3 coat=texture2D(oxideMap,wall*vec2(.079,.04)).rgb;
     float dry=smoothstep(.5,.79,.71*run.g+.43*coat.b+.21*(grain.y-.5));
     float foot=1.-smoothstep(13.9,20.14,P.y+run.x+coat.g);
     float plateId=phash(floor(wall*vec2(1.12,.214)));
     float panel=1.+.104*(plateId-.5)+.42*(run.r-.49)+.24*(coat.r-.49);
     diffuseColor.rgb*=panel*vec3(1.,.917,.875)*(1.-.36*foot);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.036,.018),.34*dry+.31*foot);
     // Paired rivet lines on vertical field plates. Fade the dome and
     // contact stain together below the filter footprint.
     vec2 filterW=fwidth(wall);
     float resolvable=(1.-smoothstep(.022,.086,max(filterW.x,filterW.y)))*(1.-smoothstep(.23,.59,N.y));
     vec2 seamPoint=mod(wall+vec2(.633,.088),vec2(1.194,.176))-vec2(.597,.088);
     vec2 local=vec2(abs(seamPoint.x)-.066,seamPoint.y);
     float radius=length(local),pad=.5*max(filterW.x,filterW.y);
     float boss=(1.-smoothstep(.019-pad,.026+pad,radius))*resolvable;
     float stain=(1.-smoothstep(.022,.044+pad,radius))*resolvable;
     float joint=(1.-smoothstep(.003,.012+pad,abs(seamPoint.x)))*resolvable;
     diffuseColor.rgb*=1.-.57*stain+.69*boss-.37*joint;
     slope=vec2(sign(seamPoint.x)*local.x,local.y)*(boss*49.)+(grain.gb-.5)*.159;
     ptex=wall;
     mt=.153;
     rf=.52+.071*dry+.112*(1.-detail)+.107*foot;
     // Under grazing light the exposed fraction of a flute is tiny.
     // Integrate the recessed side's self-shadow over its pixel footprint.
     float grazing=abs(dot(normalize(vViewPosition),normalize(mat3(viewMatrix)*vSection.xyz)));
     recess=step(11.5,vCoat)*(1.-smoothstep(.09,.51,grazing));
     recess*=.61+.39*smoothstep(15.,90.,dist);
     diffuseColor.rgb*=1.-.3*recess;
    }
  }else if(vCoat<2.5){
    vec2 coord=vec2(P.x+P.z*.49,P.y-P.z*.94);
    vec3 grain=texture2D(aggregateMap,coord*.68).rgb;
    vec3 damp=texture2D(oxideMap,coord*vec2(.14,.077)).rgb;
    #ifdef BRITTLE
    vec3 stone=texture2D(aggregateMap,coord*1.89).rgb;
    float rock=clamp(.79+(grain.x-.492)*3.05+(stone.x-.49)*3.23,.093,2.36);
    diffuseColor.rgb*=rock*mix(vec3(.86,.82,.77),vec3(1.11,1.09,1.05),stone.x);
    slope=(grain.gb-.5)*.91+(stone.gb-.5)*.39;
    #else
    float dirt=clamp(.89+(grain.x-.49)*1.6+(damp.g-.5)*.49,.33,1.66);
    diffuseColor.rgb*=dirt;
    slope=(grain.gb-.5)*.4;
    #endif
    mt=.018;rf=.79;ptex=coord;
  }else if(vCoat<4.5){softGlow=1.7;rf=.29;mt=.18;}
   else if(vCoat<5.5){rf=.87;mt=.025;}
   else if(vCoat<6.5){rf=.36;mt=.15;}
   else{
    vec2 uv=vec2(P.z+.37*P.x,P.y+.131*P.x);
    vec3 mottled=texture2D(oxideMap,uv*vec2(.61,.32)).rgb;
    vec3 stone=texture2D(aggregateMap,uv*.64).rgb;
    vec3 grain=texture2D(aggregateMap,uv*2.2).rgb;
    float salt=clamp(.945+1.22*(stone.x-.49)+.85*(grain.x-.49)+.73*(mottled.g-.52),.37,1.29);
    float damp=1.-smoothstep(.04,.24,P.y+(stone.r-.5)*.163);
    float groove=1.-smoothstep(0.,.116,abs(P.y-.69));
    float stain=smoothstep(.515,.81,mottled.b+grain.r*.09);
    vec3 wet=mix(vec3(.67,.653,.594),vec3(1.),smoothstep(.021,.173,P.y));
    diffuseColor.rgb*=salt*wet*(1.-.337*stain-.205*damp+.096*groove);
    if(vCoat>7.5 && vCoat<8.5){
     float v=P.y+.113*sin(1.48*P.z)+.021*sin(4.31*P.z)+(grain.x-.5)*.112;
     float smeared=band(v-.291,.083,.086);
     float cut=smoothstep(.37,.71,.43+.052*sin(v*266.)+.048*sin(v*469.)+stone.r-.41);
     float rubber=clamp(smeared*(.11+.77*cut)+.71*band(v-.41,.009,.011)+.21*band(v-.152,.013,.011),0.,.89);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.011,.009),rubber);
    }
    if(vCoat>8.5&&vCoat<9.5){
     float flake=smoothstep(.085,.207,abs(stone.x-.49)+abs(grain.x-.49)*.56+.027);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.172,.149)*salt,flake*.94);
    }
    if(vCoat>9.5){
     diffuseColor.rgb*=clamp(1.+(grain.x-.51)*3.86+(stone.x-.46)*1.81,.24,1.97);
    }
    slope=(stone.gb-.5)*.576+(grain.gb-.5)*.476;
    ptex=uv;mt=.015;rf=.829;
   }
`
const deform=`
 attribute vec4 north;
 attribute vec4 south;
 attribute vec4 acrossA;
 attribute vec4 acrossB;
 uniform float coatingTime;
 void panelPose(vec3 p,out vec3 pos,out mat3 basis){
   float f=-p.z/${STEP.toFixed(8)};
   vec3 a=north.xyz+p.x*acrossA.xyz,b=south.xyz+p.x*acrossB.xyz;
   vec3 right=normalize(mix(acrossA.xyz,acrossB.xyz,f));
   vec3 up=normalize(cross(right,b-a));
   vec3 back=cross(right,up);
   pos=mix(a,b,f)+p.y*up;
   basis=mat3(right,up,back);
 }
`
function mainVertex(s,deformed,depth=false,torn=false){
 let v=(depth?'':'attribute float coat;\n'+varying)+(deformed?deform:'')+s.vertexShader
 if(deformed){
 if(torn)v='attribute vec3 fractureOffset;\n'+v
 const position=torn?'position+fractureOffset*smoothstep(.018,.88,south.w)':'position'
 v=v.replace('void main() {','void main() { vec3 worldP; mat3 panelAxes;panelPose('+position+',worldP,panelAxes);')
 .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n objectNormal=panelAxes*objectNormal;')
 }
 let body=deformed?'transformed=worldP;':''
 if(!depth)body+=deformed?'vCoat=coat;vMetal=position-vec3(0.,0.,north.w);vSection=vec4(north.w,south.w,acrossA.w,acrossB.w);':'vCoat=coat;vMetal=position;vSection=vec4(0.);'
 if(!depth&&!deformed)body+='\nif(coat>10.5)vSection.xyz=normal;\n#ifdef USE_INSTANCING\nif(coat>6.5)vMetal.z+=instanceMatrix[3].z;\n#endif\n'
 if(!depth&&torn)body+='vMetal.y+=fractureOffset.y*smoothstep(.018,.88,south.w);'
 s.vertexShader=v.replace('#include <begin_vertex>','#include <begin_vertex>\n'+body)
}
export function surfaceLibrary(renderer){
 let tasks=[]
 function read(url,anisotropy){
 let tex
 tasks.push(new Promise((r,j)=>{tex=new T.TextureLoader().load(url,r,undefined,j)}))
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(anisotropy,renderer.capabilities.getMaxAnisotropy())
 return tex
 }
 const maps={aggregateMap:{value:read(aggregateUrl,8)},oxideMap:{value:read(oxideUrl,4)},trackMap:{value:read(tracksUrl,8)},coatingTime:{value:0}}
 function surface(deformed,torn=false){
 // Fog is integrated once below. Applying the scene fog a second time
 // bleaches the far tower and makes the orange paint lose its hue.
 let mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.23,fog:false})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,maps)
  mainVertex(s,deformed,false,torn)
  s.fragmentShader=(torn?'#define BRITTLE\n':'')+varying+params+s.fragmentShader
  .replace('#include <color_fragment>','#include <color_fragment>\n'+paintFragment)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=rf;')
  .replace('#include <metalnessmap_fragment>','float metalnessFactor=mt;')
  .replace('#include <opaque_fragment>',`
   if(recess>.001)outgoingLight=mix(outgoingLight,min(outgoingLight,vec3(.207,.067,.035)+diffuseColor.rgb*.25),recess);
   float hazeDepth=1.-exp(-dist*.000237*mix(1.,.731,smoothstep(60.,190.,P.y)));
   vec3 hazeLight=mix(vec3(.276,.302,.36),vec3(.812,.493,.275),pow(max(0.,dot(normalize(-vViewPosition),normalize(mat3(viewMatrix)*vec3(.851,.142,-.94)))),3.));
   outgoingLight=mix(outgoingLight,hazeLight,hazeDepth);
   #include <opaque_fragment>
  `)
  .replace('#include <normal_fragment_maps>',`
   #ifdef BRITTLE
   if(vCoat>.5&&vCoat<1.5)normal=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)));
   #endif
   if(dot(slope,slope)>1e-9)normal=slopeNormal(normal,-vViewPosition,ptex,slope);
   totalEmissiveRadiance+=diffuseColor.rgb*softGlow;
  `)
 }
 mat.customProgramCacheKey=()=>torn?'torn35':deformed?'span35':'iron35'
 return mat
 }
 let depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 depth.onBeforeCompile=s=>{s.uniforms.coatingTime=maps.coatingTime;mainVertex(s,true,true)}
 const chip=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 chip.onBeforeCompile=s=>{s.uniforms.coatingTime=maps.coatingTime;mainVertex(s,true,true,true)}
 chip.customProgramCacheKey=()=> 'chip-depth'
 return {deck:surface(true),iron:surface(false),depth,torn:{deck:surface(true,true),depth:chip},ready:Promise.all(tasks),maps}
}
