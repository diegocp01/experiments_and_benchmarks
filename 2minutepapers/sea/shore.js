import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {heightEnvelope} from './collision.js?v=sea-9';
import {buildRuins} from './ruins.js';
import {buildHouse,FLOOR,FACING,slabLevel} from './house.js?v=sea-9';

// Camera and block dimensions inherited from the earlier single-frame fit.
// These parameters are not a new measurement of reconstruction error.
export const L=24,W=12.13,HMEAN=3.35;
// Each landscape has its own framing. The house block is cut shorter than the sea that
// feeds it, as in its reference: the swell builds over a stretch past its seaward face.
export const VIEWS={
 ruins:{position:[-15.8,9.91,23.76],yaw:.564,pitch:.256,fov:38.24},
 house:{position:[-13.6,9.35,23.2],yaw:.62,pitch:.22,fov:30},
};
export const SEA_EDGE={ruins:-L/2,house:-6.4},BLOCK_BASE={ruins:0,house:1};
export const FRAME_ASPECT=1519/1036;
export const viewForward=({yaw,pitch})=>[Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
// Low and behind the scene, so its mirror image falls on the water facing the camera.
export const SUN=new THREE.Vector3(.02,1,-1.7).normalize();
const FOCAL=1082.65;
// The ruins were placed by ray from the frame they were first composed in.
const COMPOSED_YAW=.4826,COMPOSED_PITCH=.4068,cy=Math.cos(COMPOSED_YAW),sy=Math.sin(COMPOSED_YAW),cp=Math.cos(COMPOSED_PITCH),sp=Math.sin(COMPOSED_PITCH);
const COMPOSED_FORWARD=[sy*cp,-sp,-cy*cp],RIGHT=[cy,0,sy],UP=[RIGHT[1]*COMPOSED_FORWARD[2]-RIGHT[2]*COMPOSED_FORWARD[1],RIGHT[2]*COMPOSED_FORWARD[0]-RIGHT[0]*COMPOSED_FORWARD[2],RIGHT[0]*COMPOSED_FORWARD[1]-RIGHT[1]*COMPOSED_FORWARD[0]];

let seed=1982;
export function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const fract=x=>x-Math.floor(x);
const hash=(x,y,z)=>fract(Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453);
export function noise(x,y,z){
 const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let u=fract(x),v=fract(y),w=fract(z);u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 const mix=(a,b,t)=>a+(b-a)*t;
 return mix(mix(mix(hash(ix,iy,iz),hash(ix+1,iy,iz),u),mix(hash(ix,iy+1,iz),hash(ix+1,iy+1,iz),u),v),mix(mix(hash(ix,iy,iz+1),hash(ix+1,iy,iz+1),u),mix(hash(ix,iy+1,iz+1),hash(ix+1,iy+1,iz+1),u),v),w);
}
export const NOISE_GLSL=`
float hash3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return noise3(p)*.53+noise3(p*2.07)*.27+noise3(p*4.13)*.13+noise3(p*8.37)*.07;}
vec3 S(float r,float g,float b){return pow(vec3(r,g,b),vec3(2.2));}
vec2 cell2(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),h=fract(sin(vec2(dot(i+o,vec2(127.1,311.7)),dot(i+o,vec2(269.5,183.3))))*43758.5453),c=o+h-f;float d=dot(c,c);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
float crackLines(vec2 p,float width){vec2 w=p+vec2(noise3(vec3(p*2.7,1.)),noise3(vec3(p*2.7,5.)))*.32;vec2 c=cell2(w);return 1.-smoothstep(0.,width,c.y-c.x);}
`;

// Seabed profile traced from the cut face: flat sea floor, sharp ramp at s≈8, long beach slope.
const PROFILE=[[-2,.72],[0,.68],[2.46,.42],[5.03,.36],[7.22,.62],[8.17,1.02],[8.74,1.82],[9.7,2.38],[11.47,3.03],[14.1,4.0],[16.84,5.07],[20.19,5.89],[24,6.54],[26,6.8]];
// The house stands on a lower, gentler beach. Offshore the two beds match, so the same
// waves arrive at both shores at the same moment.
const HOUSE_PROFILE=[[-2,.72],[0,.68],[2.46,.42],[3.4,.6],[4.6,1.1],[5.6,1.35],[7.5,1.42],[9,1.7],[10.5,1.98],[12,2.4],[13.5,2.72],[15,2.9],[17,3],[18.7,3.05],[20,3.1],[21,3.2],[23,3.6],[24,3.9],[26,4.1]];
function profile(s,table=PROFILE){
 s=Math.min(Math.max(s,table[1][0]),table[table.length-2][0]);
 let i=1;while(i<table.length-3&&s>table[i+1][0])i++;
 const [x1,y1]=table[i],[x2,y2]=table[i+1],[x0,y0]=table[i-1],[x3,y3]=table[i+2];
 const t=(s-x1)/(x2-x1),m1=(y2-y0)/(x2-x0)*(x2-x1),m2=(y3-y1)/(x3-x1)*(x2-x1),t2=t*t,t3=t2*t;
 return (2*t3-3*t2+1)*y1+(t3-2*t2+t)*m1+(-2*t3+3*t2)*y2+(t3-t2)*m2;
}
// The rock field sits on a low mound along the back half of the block.
const mound=(x,z)=>1.9*Math.exp(-((x-6.5)**2/42+(z+5)**2/13));
export function ground(x,z){
 const s=x+L/2;
 return profile(s)+mound(x,z)+.09*(noise(x*.9,3,z*.9)-.5)+.03*(noise(x*3.1,7,z*3.1)-.5);
}
const ruinsGround=ground;
// Rocks sit on a low reef. Along the front cut the sand rises a little earlier into a
// thin berm, so the sediment section starts sooner, as it does in the reference.
const houseMound=(x,z)=>.12*Math.exp(-((x-2.5)**2/12+(z+1.8)**2/12));
const BERM=[[-2,.72],[0,.68],[2.46,.42],[3.4,.6],[4.6,1.1],[5.6,1.4],[7,1.75],[9,2.4],[11,2.98],[13.5,3.3],[15,3.85],[16,4],[18.5,4.05],[21,4.1],[24,4.25],[26,4.4]];
export function houseGround(x,z){
 const s=x+L/2,t=Math.min(Math.max((z-5.45)/.55,0),1),front=t*t*(3-2*t);
 const y=profile(s,HOUSE_PROFILE)*(1-front)+profile(s,BERM)*front+houseMound(x,z)+.05*(noise(x*.9,3,z*.9)-.5)+.015*(noise(x*3.1,7,z*3.1)-.5);
 const level=slabLevel(x,z);
 return level?Math.min(y,level-.22):y;
}

function rayAt(px,py){const a=(px/2-400)/FOCAL,b=(225-py/2)/FOCAL;return [0,1,2].map(i=>COMPOSED_FORWARD[i]+a*RIGHT[i]+b*UP[i]);}
// The ruins were placed by ray from the frame they were first composed in, so this stays fixed.
const COMPOSED_FROM=[-18.32,19.15,34.81];
function onPlaneY(px,py,y){const d=rayAt(px,py),t=(y-COMPOSED_FROM[1])/d[1];return new THREE.Vector3(COMPOSED_FROM[0]+t*d[0],y,COMPOSED_FROM[2]+t*d[2]);}
// px,py are coordinates in the 1600×900 reference frame.
function fromImage(px,py,offset=0){let y=3,p;for(let k=0;k<80;k++){p=onPlaneY(px,py,y);y+=(ground(p.x,p.z)+offset-y)*.25;}return onPlaneY(px,py,y);}

const ROCKS=[
 [1030,115,1.95,1.55,1.75],[935,180,1.15,.9,1.05],[1005,190,1.15,.95,1.05],[1072,175,.75,.6,.7],[1050,235,.85,.7,.8],[945,215,.95,.7,.9],[965,255,1.05,.75,1],
 [1040,268,.8,.55,.72],[915,278,.9,.6,.82],[990,310,1.25,.7,1.15],[872,345,1.15,.75,1.05],[790,250,1.45,.8,1.25],[735,285,1.25,.7,1.15],[842,292,.95,.6,.88],[665,270,1.05,.55,1],
 [708,410,1.42,1.02,1.12],[792,466,.95,.5,.85],[842,420,.62,.5,.6],[680,482,.95,.34,.9],[1040,472,.5,.24,.5],[960,502,.48,.2,.5],[905,395,.55,.38,.5]
];

export function buildBed(Ns,Nw,placed){
 return heightEnvelope(placed.colliders,L,W,Ns,Nw,placed.ground??ground);
}

function rockGeometry(detail,offset){
 let geo=new THREE.IcosahedronGeometry(1,detail);geo.deleteAttribute('normal');geo.deleteAttribute('uv');geo=mergeVertices(geo,1e-5);
 const pos=geo.attributes.position;
 // Random cut planes give the broken, faceted silhouette; noise adds the crags.
 const planes=Array.from({length:14},()=>{const n=new THREE.Vector3(random()*2-1,random()*2-1,random()*2-1).normalize();return [n,.6+random()*.32];});
 const dir=new THREE.Vector3();
 for(let i=0;i<pos.count;i++){
  dir.fromBufferAttribute(pos,i).normalize();
  let r=1;for(const [n,d] of planes){const c=dir.dot(n);if(c>.02)r=Math.min(r,d/c);}
  const ox=dir.x+offset,oy=dir.y,oz=dir.z;
  const ridge=1-Math.abs(2*noise(ox*5,oy*5,oz*5)-1);
  r*=.84+noise(ox*2.3,oy*2.3,oz*2.3)*.2+ridge*.1+noise(ox*11,oy*11,oz*11)*.07+noise(ox*27,oy*27,oz*27)*.03;
  pos.setXYZ(i,dir.x*r,dir.y*r,dir.z*r);
 }
 geo.computeVertexNormals();return geo;
}

function surfaceMaterial(color,kind,shared){
 const m=new THREE.MeshStandardMaterial({color,roughness:{rock:.58,plaster:.86,floor:.3}[kind]??1,metalness:0});
 shared.uFoamSplat??={value:null};shared.uCaustics??={value:null};shared.uDisplay??={value:null};
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{uFoamTex:shared.uFoamTex,uFoamSplat:shared.uFoamSplat,uCaustics:shared.uCaustics,uDisplay:shared.uDisplay});
  shader.vertexShader='varying vec3 vWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 wTmp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwTmp=instanceMatrix*wTmp;\n#endif\nvWorld=(modelMatrix*wTmp).xyz;');
  shader.fragmentShader='varying vec3 vWorld;uniform sampler2D uFoamTex,uFoamSplat,uCaustics,uDisplay;\n'+NOISE_GLSL+shader.fragmentShader;
  const relief={
   sand:`float ripple=sin((vWorld.x*1.6+vWorld.z*.7+fbm(vWorld*vec3(.8,0.,.8))*7.)*7.);float pits=fbm(vWorld*vec3(9.,0.,9.));float h=ripple*.004*pits+pits*.014+noise3(vWorld*vec3(60.,0.,60.))*.0012;`,
   rock:`float h=fbm(vWorld*2.6)*.1+fbm(vWorld*9.)*.036+fbm(vWorld*27.)*.006-crackLines(vWorld.xz*1.5+vWorld.y*vec2(.8,-.6),.03)*.016;`,
   plaster:`float h=noise3(vWorld*46.)*.0012+fbm(vWorld*7.)*.0016;`,
   floor:`float h=noise3(vWorld*90.)*.0004;`,
   stone:`float h=fbm(vWorld*vec3(11.,3.,11.))*.018+noise3(vWorld*50.)*.004;`,
   concrete:`float h=noise3(vWorld*30.)*.006;`
  }[kind];
  const paint={
   sand:`float tone=fbm(vWorld*vec3(5.,0.,5.));diffuseColor.rgb*=.86+tone*.26+noise3(vWorld*vec3(150.,0.,150.))*.11;float dark=smoothstep(.72,.86,noise3(vWorld*vec3(190.,0.,190.)));diffuseColor.rgb*=1.-dark*.2;`,
   rock:`float tone=fbm(vWorld*1.7);float crack=pow(1.-abs(2.*noise3(vWorld*vec3(2.6,4.4,2.6))-1.),18.);diffuseColor.rgb*=.5+tone*.95+noise3(vWorld*90.)*.1;diffuseColor.rgb*=1.-crack*.3;diffuseColor.rgb*=1.-crackLines(vWorld.xz*1.5+vWorld.y*vec2(.8,-.6),.03)*.42;`,
   plaster:`diffuseColor.rgb*=.97+fbm(vWorld*vec3(3.,5.,3.))*.05;
    float hurt=exp(-dot(vWorld-vec3(7.9,4.6,-2.4),vWorld-vec3(7.9,4.6,-2.4))/2.2)+exp(-dot(vWorld-vec3(6.5,6.3,-4.4),vWorld-vec3(6.5,6.3,-4.4))/1.6)+exp(-dot(vWorld-vec3(9.6,5.2,-2),vWorld-vec3(9.6,5.2,-2))/1.2);
    if(hurt>.12)diffuseColor.rgb*=1.-crackLines(vec2(vWorld.x+vWorld.z,vWorld.y)*.8,.005+.006*hurt)*smoothstep(.12,.6,hurt)*.12;`,
   floor:`vec2 tile=vec2(dot(vWorld.xz,vec2(${Math.cos(FACING).toFixed(4)},${Math.sin(FACING).toFixed(4)})),dot(vWorld.xz,vec2(${(-Math.sin(FACING)).toFixed(4)},${Math.cos(FACING).toFixed(4)})))/1.32;vec2 cellId=floor(tile),inTile=abs(fract(tile)-.5);
    float joint=smoothstep(.492,.497,max(inTile.x,inTile.y))*step(${(FLOOR-.01).toFixed(2)},vWorld.y);
    diffuseColor.rgb*=.93+fract(sin(dot(cellId,vec2(12.9,78.2)))*437.)*.07+fbm(vec3(vWorld.x*2.5,vWorld.z*7.,cellId.x))*.08;
    diffuseColor.rgb*=1.-joint*.42;
    float hurt=exp(-dot(vWorld.xz-vec2(6.9,.2),vWorld.xz-vec2(6.9,.2))/3.)+exp(-dot(vWorld.xz-vec2(7.8,-1.2),vWorld.xz-vec2(7.8,-1.2))/1.3);
    if(hurt>.1)diffuseColor.rgb*=1.-crackLines(vWorld.xz*.9,.006+.008*hurt)*smoothstep(.1,.6,hurt)*.3;`,
   stone:`float tone=fbm(vWorld*vec3(3.,1.1,3.));diffuseColor.rgb*=.82+tone*.28;`,
   concrete:`diffuseColor.rgb*=.94+noise3(vWorld*9.)*.1;`
  }[kind];
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   ${paint}
   vec2 wetUv=vec2((vWorld.x+${(L/2).toFixed(2)})/${L.toFixed(2)},(${(W/2).toFixed(3)}-vWorld.z)/${W.toFixed(3)});
   vec4 exposure=texture2D(uFoamTex,clamp(wetUv,vec2(0.),vec2(1.)));
   float edgeNoise=(noise3(vWorld*7.)-.5)*.045;
   float wet=exposure.g*(1.-smoothstep(exposure.a-.025,exposure.a+.075,vWorld.y+edgeNoise));
   ${kind==='rock'?'wet=max(wet,(1.-smoothstep(3.6,6.4,vWorld.y+edgeNoise*8.))*.8);':''}
   diffuseColor.rgb*=mix(1.,${{sand:'.6',rock:'.62',plaster:'.84',floor:'.7'}[kind]??'.67'},wet);
   ${kind==='sand'?`// Foam left stranded where the water has just drained from the sand.
   float residue=texture2D(uFoamSplat,clamp(wetUv,vec2(0.),vec2(1.))).r*(1.-smoothstep(exposure.a-.03,exposure.a+.05,vWorld.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92),smoothstep(.25,.55,residue)*.9);`:''}
   ${kind==='rock'?`// Water sheeting off a boulder leaves white runs down its lower faces.
   float lip=vWorld.y-texture2D(uDisplay,clamp(wetUv,vec2(0.),vec2(1.))).x;
   float sheet=textureLod(uFoamSplat,clamp(wetUv,vec2(0.),vec2(1.)),4.5).r*(1.-smoothstep(.02,.3,lip))*step(-.12,lip);
   float runs=smoothstep(.42,.7,noise3(vec3(vWorld.xz*8.,vWorld.y*1.6))+sheet*.5);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95),clamp(sheet*1.5,0.,.85)*runs);`:''}
   ${kind==='stone'||kind==='rock'?`float algae=wet*(1.-smoothstep(3.45,4.25,vWorld.y))*smoothstep(.48,.72,fbm(vWorld*2.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.68,.77,.55),algae*.32);`:''}`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,${{sand:'.55',rock:'.3',plaster:'.5',floor:'.07'}[kind]??'.32'},wet);`);
  // Under water the bed is lit by the real caustic map, dimmed along the sun's path.
  shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
   vec4 above=texture2D(uDisplay,clamp(wetUv,vec2(0.),vec2(1.)));float under=above.x-vWorld.y;
   // The side of a slab sits under its column's level without being under water.
   if(above.a>.5&&under>0.&&above.y>.008${kind==='floor'||kind==='plaster'?'&&vWorld.y>above.z-.02':''}){
    vec2 split=vec2(.0004,.0008)*under;
    vec3 caustic=vec3(texture2D(uCaustics,wetUv-split).r,texture2D(uCaustics,wetUv).r,texture2D(uCaustics,wetUv+split).r);
    float blend=smoothstep(0.,.06,under)*smoothstep(.02,.18,above.y);
    caustic=caustic/(1.+caustic*.3);
    reflectedLight.directDiffuse*=mix(vec3(1.),caustic*exp(-vec3(1.1,.3,.2)*under),blend);
    reflectedLight.directSpecular*=1.-blend;
    reflectedLight.indirectDiffuse*=mix(vec3(1.),exp(-vec3(.7,.1,.04)*under),blend);
    reflectedLight.indirectSpecular*=1.-blend*.9;
   }`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   ${relief}
   vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
   normal=normalize(abs(det)*normal-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));`);
 };
 m.customProgramCacheKey=()=>'surface-'+kind;
 return m;
}

// The cut faces: layered sediment, cream and caramel beds sweeping up with the beach.
function wallMaterial(base){
 return new THREE.ShaderMaterial({
  vertexShader:`attribute float aSurface;varying vec3 vWorld;varying float vSurface;varying vec3 vN;void main(){vWorld=position;vSurface=aSurface;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:NOISE_GLSL+`varying vec3 vWorld;varying float vSurface;varying vec3 vN;
  void main(){
   float along=vWorld.x+vWorld.z*.2,below=vSurface-vWorld.y;
   // Marbled beds that climb toward the land, wandering as they go.
   float warpA=fbm(vec3(along*.14,vWorld.y*.3,1.)),warpB=fbm(vec3(along*.5,vWorld.y*1.1,4.));
   float t=vWorld.y-along*.5+warpA*1.5+warpB*.26,s=along+vWorld.y*.5;
   // Wide soft masses of brown, torn along the bedding into streaks and hairlines.
   float mass=fbm(vec3(s*.12,t*.8,7.)),streak=fbm(vec3(s*.32,t*8.5,3.)),hair=noise3(vec3(s*1.1,t*34.,9.)),thread=smoothstep(.6,.76,noise3(vec3(s*.5,t*20.,5.)));
   // Toward the sea, and close under any surface, the sand is clean and pale.
   float inland=smoothstep(-3.5,3.,vWorld.x),clean=smoothstep(0.,.42+.4*warpB,below)*smoothstep(.05,.5+.3*warpA,vWorld.y-${base.toFixed(2)});
   float brown=inland*clean*smoothstep(.36,.62,mass+streak*.22);
   vec3 pale=vec3(.228,.205,.188),tan=vec3(.135,.1,.08),umber=vec3(.098,.069,.056),light=vec3(.37,.29,.235);
   vec3 col=mix(pale,tan,brown);
   col=mix(col,umber,brown*thread*.7);
   col=mix(col,light,smoothstep(.55,.75,streak)*(.25+.35*brown));
   col*=.93+hair*.14;
   float grain=noise3(vec3(along*70.,vWorld.y*95.,2.));col*=.93+grain*.14;
   col*=1.-smoothstep(.7,.88,noise3(vec3(along*120.,vWorld.y*150.,7.)))*.2;
   col*=.92+.08*abs(vN.z);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`});
}

const STAIR_PIXELS=[[1128,272],[1148,215],[1158,160],[1148,110],[1110,70],[1062,42]];

// Boulders for the house shore, placed by hand: x, z, radius x, height, radius z.
// x, z, radius. Every boulder measured from the reference top view.
const HOUSE_ROCKS=[[5.49,-3.65,.99],[3.78,-2.96,1.07],[2.5,-1.32,1.1],[1.31,-3.1,1.12],[.62,1.4,.89],[-.2,-1,.85],[1.65,.12,.71],[1.93,2.33,.69],[1.51,4,.48],[4.78,-4.8,.38],[4.97,-2.1,.38],[4.09,-1.51,.34],[3.68,-.56,.3],[3.16,-4.29,.3],[2.89,.03,.21],[2.41,.16,.25],[2.54,-3.26,.27],[2.09,-4.73,.41],[1.34,-4.84,.38],[.14,-3.99,.52],[1.38,-1.34,.21],[.76,-.93,.3],[.58,2.88,.3],[-.08,3.28,.27],[-.31,.85,.21],[-.45,1.37,.21],[4.09,.92,.34],[3.09,1.67,.34],[6.04,-4.91,.34],[5.9,-2.17,.25],[5.49,-2.1,.22]];

export function buildShore(scene,shared,kind='ruins'){
 seed=1982;
 const house=kind==='house',ground=house?houseGround:ruinsGround,edge=SEA_EDGE[kind],span=L/2-edge;
 const sandMat=surfaceMaterial('#c9bfb2','sand',shared),rockMat=surfaceMaterial('#60646d','rock',shared);rockMat.envMapIntensity=1.5;
 const limestone=surfaceMaterial('#d2c4a8','stone',shared),agedStone=surfaceMaterial('#b6aa91','stone',shared);

 // Terrain surface.
 const terrain=new THREE.PlaneGeometry(span,W,Math.round(384*span/L),192);terrain.rotateX(-Math.PI/2);terrain.translate((edge+L/2)/2,0,0);
 const tp=terrain.attributes.position;for(let i=0;i<tp.count;i++)tp.setY(i,ground(tp.getX(i),tp.getZ(i)));terrain.computeVertexNormals();
 const land=new THREE.Mesh(terrain,sandMat);land.receiveShadow=true;land.castShadow=true;land.userData.terrain=true;scene.add(land);

 // Cut faces.
 const wallPos=[],wallSurface=[],wallNormal=[];
 const base=BLOCK_BASE[kind];
 const quad=(ax,az,bx,bz,nx,nz)=>{const ay=ground(ax,az),by=ground(bx,bz);for(const [x,z,y,s] of [[ax,az,base,ay],[bx,bz,base,by],[bx,bz,by,by],[ax,az,base,ay],[bx,bz,by,by],[ax,az,ay,ay]]){wallPos.push(x,y,z);wallSurface.push(s);wallNormal.push(nx,0,nz);}};
 for(let i=0;i<480;i++){const a=edge+span*i/480,b=edge+span*(i+1)/480;quad(a,W/2,b,W/2,0,1);quad(b,-W/2,a,-W/2,0,-1);}
 for(let i=0;i<240;i++){const a=W/2-W*i/240,b=W/2-W*(i+1)/240;quad(edge,b,edge,a,-1,0);quad(L/2,a,L/2,b,1,0);}
 const wallGeo=new THREE.BufferGeometry();wallGeo.setAttribute('position',new THREE.Float32BufferAttribute(wallPos,3));wallGeo.setAttribute('normal',new THREE.Float32BufferAttribute(wallNormal,3));wallGeo.setAttribute('aSurface',new THREE.Float32BufferAttribute(wallSurface,1));
 const walls=new THREE.Mesh(wallGeo,wallMaterial(base));walls.material.side=THREE.DoubleSide;scene.add(walls);
 // A shadow-only caster keeps the custom wall shader out of the shadow pass.
 const caster=new THREE.Mesh(wallGeo,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide}));caster.castShadow=true;scene.add(caster);

 // Rocks.
 const variants=Array.from({length:7},(_,i)=>rockGeometry(5,i*17.3));
 const placed={rocks:[],posts:[],colliders:[land],ground};
 const addRock=(x,z,rx,ry,rz,y)=>{
  const mesh=new THREE.Mesh(variants[Math.floor(random()*variants.length)],rockMat);
  mesh.position.set(x,y,z);mesh.scale.set(rx,ry,rz);mesh.rotation.set((random()-.5)*.7,random()*6.28,(random()-.5)*.5);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  placed.rocks.push({x,z,rx:rx*.86,rz:rz*.86,ry,y});
  placed.colliders.push(mesh);
 };
 if(house){
  for(const [x,z,r] of HOUSE_ROCKS){const top=HMEAN+r*(r>.6?.86:.68)+.04,ry=Math.min((top-ground(x,z)+.12)/1.72,r*1.15);addRock(x,z,r*1.12,ry,r*1.06,top-ry*.86);} // each shows about its own radius above the water
  for(let i=0;i<22;i++){
   const x=-.6+random()*6.2,z=-5.5+random()*9.2,t=.1+random()*random()*.24;
   if(slabLevel(x,z))continue;
   addRock(x,z,t*(1+random()*.5),t*.72,t*(1+random()*.4),ground(x,z)+t*.2);
  }
  const built=buildHouse(scene,{shared,surfaceMaterial,random,noise});
  placed.colliders.push(...built.colliders);
  return placed;
 }
 for(const [px,py,rx,ry,rz] of ROCKS){const p=fromImage(px,py,ry*.42);addRock(p.x,p.z,rx,ry,rz,p.y);}
 for(let i=0;i<84;i++){
  const x=-2.2+random()*11.5,z=-5.8+random()*7,t=.2+random()*random()*1.05;
  if(x>4.6&&z>-1.4&&x<9.8)continue;
  addRock(x,z,t*(1+random()*.5),t*.7,t*(1+random()*.4),ground(x,z)+t*.18);
 }

 // Keep the shoreline and curved approach; replace the pristine architecture
 // with the user's new ruined terrace and drowned colonnade.
 const n=STAIR_PIXELS.length,points=STAIR_PIXELS.map(([px,py],i)=>{const y=5.6+3.15*i/(n-1);return onPlaneY(px,py,y);});
 const curve=new THREE.CatmullRomCurve3(points,false,'centripetal');
 const ruins=buildRuins(scene,{ground,noise,curve,materials:[limestone,agedStone]});
 placed.posts.push(...ruins.posts);placed.colliders.push(...ruins.colliders);
 return placed;
}
