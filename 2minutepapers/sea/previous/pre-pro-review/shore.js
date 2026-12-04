import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

// Block size and camera were solved from the block's corners in the reference frame (2.3 px RMS).
export const L=24,W=12.13,HMEAN=3.35;
export const CAMERA={position:[-18.32,19.15,34.81],yaw:.4826,pitch:.4068,fov:23.48,aspect:16/9};
export const SUN=new THREE.Vector3(.02,1,-1.7).normalize();
const FOCAL=1082.65;
const cy=Math.cos(CAMERA.yaw),sy=Math.sin(CAMERA.yaw),cp=Math.cos(CAMERA.pitch),sp=Math.sin(CAMERA.pitch);
export const FORWARD=[sy*cp,-sp,-cy*cp];
const RIGHT=[cy,0,sy],UP=[RIGHT[1]*FORWARD[2]-RIGHT[2]*FORWARD[1],RIGHT[2]*FORWARD[0]-RIGHT[0]*FORWARD[2],RIGHT[0]*FORWARD[1]-RIGHT[1]*FORWARD[0]];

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
`;

// Seabed profile traced from the cut face: flat sea floor, sharp ramp at s≈8, long beach slope.
const PROFILE=[[-2,1.02],[0,.98],[2.46,.72],[5.03,.64],[7.22,.86],[8.17,1.12],[8.74,1.82],[9.7,2.38],[11.47,3.03],[14.1,4.0],[16.84,5.07],[20.19,5.89],[24,6.54],[26,6.8]];
function profile(s){
 s=Math.min(Math.max(s,PROFILE[1][0]),PROFILE[PROFILE.length-2][0]);
 let i=1;while(i<PROFILE.length-3&&s>PROFILE[i+1][0])i++;
 const [x1,y1]=PROFILE[i],[x2,y2]=PROFILE[i+1],[x0,y0]=PROFILE[i-1],[x3,y3]=PROFILE[i+2];
 const t=(s-x1)/(x2-x1),m1=(y2-y0)/(x2-x0)*(x2-x1),m2=(y3-y1)/(x3-x1)*(x2-x1),t2=t*t,t3=t2*t;
 return (2*t3-3*t2+1)*y1+(t3-2*t2+t)*m1+(-2*t3+3*t2)*y2+(t3-t2)*m2;
}
// The rock field sits on a low mound along the back half of the block.
const mound=(x,z)=>1.9*Math.exp(-((x-6.5)**2/42+(z+5)**2/13));
export function ground(x,z){
 const s=x+L/2;
 return profile(s)+mound(x,z)+.09*(noise(x*.9,3,z*.9)-.5)+.03*(noise(x*3.1,7,z*3.1)-.5);
}
const groundAtFront=x=>profile(x+L/2);

function rayAt(px,py){const a=(px/2-400)/FOCAL,b=(225-py/2)/FOCAL;return [0,1,2].map(i=>FORWARD[i]+a*RIGHT[i]+b*UP[i]);}
function onPlaneY(px,py,y){const d=rayAt(px,py),t=(y-CAMERA.position[1])/d[1];return new THREE.Vector3(CAMERA.position[0]+t*d[0],y,CAMERA.position[2]+t*d[2]);}
// px,py are coordinates in the 1600×900 reference frame.
function fromImage(px,py,offset=0){let y=3,p;for(let k=0;k<80;k++){p=onPlaneY(px,py,y);y+=(ground(p.x,p.z)+offset-y)*.25;}return onPlaneY(px,py,y);}

const ROCKS=[
 [1030,115,1.95,1.55,1.75],[935,180,1.15,.9,1.05],[1005,190,1.15,.95,1.05],[1072,175,.75,.6,.7],[1050,235,.85,.7,.8],[945,215,.95,.7,.9],[965,255,1.05,.75,1],
 [1040,268,.8,.55,.72],[915,278,.9,.6,.82],[990,310,1.25,.7,1.15],[872,345,1.15,.75,1.05],[790,250,1.45,.8,1.25],[735,285,1.25,.7,1.15],[842,292,.95,.6,.88],[665,270,1.05,.55,1],
 [708,410,1.42,1.02,1.12],[792,466,.95,.5,.85],[842,420,.62,.5,.6],[680,482,.95,.34,.9],[1040,472,.5,.24,.5],[960,502,.48,.2,.5],[905,395,.55,.38,.5]
];

export function buildBed(Ns,Nw,placed){
 const data=new Float32Array(Ns*Nw*4);
 for(let j=0;j<Nw;j++)for(let i=0;i<Ns;i++){
  const x=(i+.5)/Ns*L-L/2,z=W/2-(j+.5)/Nw*W,k=(j*Ns+i)*4;
  data[k]=ground(x,z);data[k+3]=1;
 }
 const stamp=(cx,cz,rx,rz,fn)=>{
  const i0=Math.max(0,Math.floor((cx-rx+L/2)/L*Ns)),i1=Math.min(Ns-1,Math.ceil((cx+rx+L/2)/L*Ns));
  const j0=Math.max(0,Math.floor((W/2-cz-rz)/W*Nw)),j1=Math.min(Nw-1,Math.ceil((W/2-cz+rz)/W*Nw));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=(i+.5)/Ns*L-L/2,z=W/2-(j+.5)/Nw*W,k=(j*Ns+i)*4;const top=fn(x,z);if(top>data[k]){data[k]=top;data[k+1]=1;}}
 };
 for(const r of placed.rocks)stamp(r.x,r.z,r.rx,r.rz,(x,z)=>{const q=1-((x-r.x)/r.rx)**2-((z-r.z)/r.rz)**2;return q>0?r.y+r.ry*Math.sqrt(q)*.9:-9;});
 for(const p of placed.posts)stamp(p.x,p.z,p.r,p.r,(x,z)=>Math.hypot(x-p.x,z-p.z)<p.r?p.top:-9);
 return data;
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
 const m=new THREE.MeshStandardMaterial({color,roughness:kind==='rock'?.96:1,metalness:0});
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{uFoamTex:shared.uFoamTex});
  shader.vertexShader='varying vec3 vWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 wTmp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwTmp=instanceMatrix*wTmp;\n#endif\nvWorld=(modelMatrix*wTmp).xyz;');
  shader.fragmentShader='varying vec3 vWorld;uniform sampler2D uFoamTex;\n'+NOISE_GLSL+shader.fragmentShader;
  const relief={
   sand:`float ripple=sin((vWorld.x*1.6+vWorld.z*.7+fbm(vWorld*vec3(.8,0.,.8))*7.)*7.);float pits=fbm(vWorld*vec3(9.,0.,9.));float h=ripple*.045*pits+pits*.13+noise3(vWorld*vec3(34.,0.,34.))*.018;`,
   rock:`float h=fbm(vWorld*5.)*.09+fbm(vWorld*19.)*.024+noise3(vWorld*67.)*.006;`,
   stone:`float h=fbm(vWorld*vec3(11.,3.,11.))*.03+noise3(vWorld*50.)*.008;`,
   concrete:`float h=noise3(vWorld*30.)*.006;`
  }[kind];
  const paint={
   sand:`float tone=fbm(vWorld*vec3(9.,0.,9.));diffuseColor.rgb*=.74+tone*.42+noise3(vWorld*vec3(120.,0.,120.))*.1;float dark=smoothstep(.68,.82,noise3(vWorld*vec3(19.,0.,19.)));diffuseColor.rgb*=1.-dark*.16;`,
   rock:`float tone=fbm(vWorld*2.3);float crack=pow(1.-abs(2.*noise3(vWorld*7.)-1.),10.);diffuseColor.rgb*=.66+tone*.68+noise3(vWorld*60.)*.1;diffuseColor.rgb*=1.-crack*.42;`,
   stone:`float tone=fbm(vWorld*vec3(8.,1.6,8.));diffuseColor.rgb*=.7+tone*.55;`,
   concrete:`diffuseColor.rgb*=.94+noise3(vWorld*9.)*.1;`
  }[kind];
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   ${paint}
   vec2 wetUv=vec2((vWorld.x+${(L/2).toFixed(2)})/${L.toFixed(2)},(${(W/2).toFixed(3)}-vWorld.z)/${W.toFixed(3)});
   float wet=texture2D(uFoamTex,wetUv).g*(1.-smoothstep(.6,2.4,vWorld.y-${kind==='sand'?'9.':'3.'}));
   diffuseColor.rgb*=mix(1.,${kind==='sand'?'.56':'.62'},wet);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   ${relief}
   vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
   normal=normalize(abs(det)*normal-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));`);
 };
 m.customProgramCacheKey=()=>kind;
 return m;
}

function wallMaterial(){
 return new THREE.ShaderMaterial({
  vertexShader:`attribute float aSurface;varying vec3 vWorld;varying float vSurface;varying vec3 vN;void main(){vWorld=position;vSurface=aSurface;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:NOISE_GLSL+`varying vec3 vWorld;varying float vSurface;varying vec3 vN;
  void main(){
   float below=vSurface-vWorld.y,along=vWorld.x+vWorld.z;
   float slope=vWorld.y-(vWorld.x+12.)*.235;
   vec3 q=vec3(along*.55,slope*5.5,1.);
   float bands=fbm(q),grain=noise3(vec3(along*22.,vWorld.y*34.,2.)),blot=fbm(vec3(along*.9,vWorld.y*1.6,5.));
   vec3 earth=mix(S(.40,.32,.25),S(.62,.53,.42),bands*1.25-.1);
   earth=mix(earth,S(.5,.39,.28),smoothstep(.42,.68,fbm(vec3(along*2.6,slope*6.,5.)))*.78);
   earth*=.86+grain*.26;
   vec3 topsoil=mix(S(.56,.52,.45),S(.70,.66,.58),fbm(vec3(along*1.2,vWorld.y*5.,9.)))*(.92+grain*.14);
   float band=smoothstep(.55,1.75,below+(blot-.5)*1.3);
   vec3 col=mix(topsoil,earth,band);
   float floorLight=1.-smoothstep(0.,1.2,vWorld.y);
   col=mix(col,S(.60,.56,.49)*(.92+grain*.12),floorLight*.82);
   float seaSlab=1.-smoothstep(4.,8.5,vWorld.x+12.);
   col=mix(col,S(.71,.68,.62)*(.92+grain*.12),seaSlab);
   col*=.9+.1*abs(vN.z);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`});
}

const STAIR_PIXELS=[[1128,272],[1148,215],[1158,160],[1148,110],[1110,70],[1062,42]];

export function buildShore(scene,shared){
 seed=1982;
 const sandMat=surfaceMaterial('#d6d2c4','sand',shared),rockMat=surfaceMaterial('#bebdb8','rock',shared),postMat=surfaceMaterial('#b6b7b4','stone',shared),concrete=surfaceMaterial('#dededa','concrete',shared);

 // Terrain surface.
 const terrain=new THREE.PlaneGeometry(L,W,384,192);terrain.rotateX(-Math.PI/2);
 const tp=terrain.attributes.position;for(let i=0;i<tp.count;i++)tp.setY(i,ground(tp.getX(i),tp.getZ(i)));terrain.computeVertexNormals();
 const land=new THREE.Mesh(terrain,sandMat);land.receiveShadow=true;land.castShadow=true;scene.add(land);

 // Cut faces.
 const wallPos=[],wallSurface=[],wallNormal=[];
 const quad=(ax,az,bx,bz,nx,nz)=>{const ay=ground(ax,az),by=ground(bx,bz);for(const [x,z,y,s] of [[ax,az,0,ay],[bx,bz,0,by],[bx,bz,by,by],[ax,az,0,ay],[bx,bz,by,by],[ax,az,ay,ay]]){wallPos.push(x,y,z);wallSurface.push(s);wallNormal.push(nx,0,nz);}};
 for(let i=0;i<480;i++){const a=-L/2+L*i/480,b=-L/2+L*(i+1)/480;quad(a,W/2,b,W/2,0,1);quad(b,-W/2,a,-W/2,0,-1);}
 for(let i=0;i<240;i++){const a=W/2-W*i/240,b=W/2-W*(i+1)/240;quad(-L/2,b,-L/2,a,-1,0);quad(L/2,a,L/2,b,1,0);}
 const wallGeo=new THREE.BufferGeometry();wallGeo.setAttribute('position',new THREE.Float32BufferAttribute(wallPos,3));wallGeo.setAttribute('normal',new THREE.Float32BufferAttribute(wallNormal,3));wallGeo.setAttribute('aSurface',new THREE.Float32BufferAttribute(wallSurface,1));
 const walls=new THREE.Mesh(wallGeo,wallMaterial());walls.material.side=THREE.DoubleSide;scene.add(walls);
 // A shadow-only caster keeps the custom wall shader out of the shadow pass.
 const caster=new THREE.Mesh(wallGeo,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide}));caster.castShadow=true;scene.add(caster);

 // Rocks.
 const variants=Array.from({length:7},(_,i)=>rockGeometry(5,i*17.3));
 const placed={rocks:[],posts:[]};
 const addRock=(x,z,rx,ry,rz,y)=>{
  const mesh=new THREE.Mesh(variants[Math.floor(random()*variants.length)],rockMat);
  mesh.position.set(x,y,z);mesh.scale.set(rx,ry,rz);mesh.rotation.set((random()-.5)*.7,random()*6.28,(random()-.5)*.5);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  placed.rocks.push({x,z,rx:rx*.86,rz:rz*.86,ry,y});
 };
 for(const [px,py,rx,ry,rz] of ROCKS){const p=fromImage(px,py,ry*.42);addRock(p.x,p.z,rx,ry,rz,p.y);}
 for(let i=0;i<84;i++){
  const x=-2.2+random()*11.5,z=-5.8+random()*7,t=.2+random()*random()*1.05;
  if(x>4.6&&z>-1.4&&x<9.8)continue;
  addRock(x,z,t*(1+random()*.5),t*.7,t*(1+random()*.4),ground(x,z)+t*.18);
 }

 // Five round posts traced from the frame; their tops climb gently with the beach.
 const POSTS=[[.42,5.02,5.3],[1.87,5.02,5.48],[3.2,5.06,5.68],[4.52,5.12,5.78],[5.86,5.14,5.96]];
 for(const [x,z,top] of POSTS){
  const bottom=groundAtFront(x)-.7,h=top-bottom;
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.285,.3,h,28,10),postMat);post.position.set(x,bottom+h/2,z);post.castShadow=post.receiveShadow=true;scene.add(post);
  const cap=new THREE.Mesh(new THREE.CircleGeometry(.285,28),concrete);cap.rotation.x=-Math.PI/2;cap.position.set(x,top+.002,z);cap.receiveShadow=true;scene.add(cap);
  placed.posts.push({x,z,r:.29,top});
 }

 // S-curved staircase, traced through the calibrated camera with a steady climb.
 const n=STAIR_PIXELS.length,points=STAIR_PIXELS.map(([px,py],i)=>{const y=5.6+3.15*i/(n-1);return onPlaneY(px,py,y);});
 const curve=new THREE.CatmullRomCurve3(points,false,'centripetal');
 const stairWidth=1.62,wallW=.3,steps=20,tread=new THREE.BoxGeometry(1,1,1);
 for(let i=0;i<steps;i++){
  const a=(i+.5)/steps,p=curve.getPointAt(a),v=curve.getTangentAt(a);
  const depth=curve.getLength()/steps*1.04,flare=1+Math.pow(1-a,10)*.28;
  const h=2.2,step=new THREE.Mesh(tread,concrete);
  step.scale.set(stairWidth*flare,h,depth);step.position.set(p.x,p.y-h/2,p.z);step.rotation.y=Math.atan2(v.x,v.z);step.castShadow=step.receiveShadow=true;scene.add(step);
 }
 for(const side of [-1,1]){
  const verts=[],idx=[],SEG=120,prof=[[-.5,-2.6],[.5,-2.6],[.5,.3],[.36,.42],[-.36,.42],[-.5,.3]];
  for(let i=0;i<=SEG;i++){
   const a=i/SEG,p=curve.getPointAt(a),v=curve.getTangentAt(a),nv=new THREE.Vector3(v.z,0,-v.x).normalize(),flare=1+Math.pow(1-a,10)*.34;
   for(const [o,h] of prof){const q=p.clone().addScaledVector(nv,side*(stairWidth*.5*flare+wallW*.5)+o*wallW);verts.push(q.x,q.y+h,q.z);}
  }
  const m=prof.length;for(let i=0;i<SEG;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;if(side>0)idx.push(a,b,a+m,b,b+m,a+m);else idx.push(a,a+m,b,b,a+m,b+m);}
  idx.push(0,1,2);idx.push(0,2,3);
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
  const parapet=new THREE.Mesh(g,concrete);parapet.material.side=THREE.DoubleSide;parapet.castShadow=parapet.receiveShadow=true;scene.add(parapet);
 }
 return placed;
}
