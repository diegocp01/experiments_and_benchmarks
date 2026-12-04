import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
let seed=1982;
export function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const fract=x=>x-Math.floor(x);
function hash(x,y,z){return fract(Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453);}
export function noise(x,y,z){
 const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let u=fract(x),v=fract(y),w=fract(z);u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 const mix=(a,b,t)=>a+(b-a)*t;
 return mix(mix(mix(hash(ix,iy,iz),hash(ix+1,iy,iz),u),mix(hash(ix,iy+1,iz),hash(ix+1,iy+1,iz),u),v),mix(mix(hash(ix,iy,iz+1),hash(ix+1,iy,iz+1),u),mix(hash(ix,iy+1,iz+1),hash(ix+1,iy+1,iz+1),u),v),w);
}
export function bed(x,z){return -.45-z*.16+Math.max(0,-z-2.5)*.20;}
function terrain(x,z){return bed(x,z)+.035*Math.sin(x*13+Math.sin(z*7)*2)+.022*Math.sin(z*24+x*5)+.018*(noise(x*12,0,z*12)-.5);}
export const NOISE_GLSL=`
float hash3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return noise3(p)*.53+noise3(p*2.07)*.27+noise3(p*4.13)*.13+noise3(p*8.37)*.07;}
`;
function texturedMaterial(color,kind){
 const m=new THREE.MeshStandardMaterial({color,roughness:kind==='stone'?.87:.97});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vTexturePosition;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTexturePosition=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='varying vec3 vTexturePosition;\n'+NOISE_GLSL+shader.fragmentShader;
  const stone=kind==='stone',sand=kind==='sand';
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 tex=vTexturePosition;float broad=fbm(tex*${stone?'3.1':'2.5'});float grain=noise3(tex*${sand?'130.':'76.'});
    float veins=pow(1.-abs(sin((tex.x+tex.z*.55+tex.y*1.7)*12.+fbm(tex*4.)*10.)),12.);
    ${kind==='strata'?'diffuseColor.rgb*=mix(vec3(.76,.68,.57),vec3(1.15,1.04,.89),fbm(vec3(tex.x*2.,tex.y*8.,tex.z*2.)));':''}
    diffuseColor.rgb *= ${stone?'(.47+broad*.85+grain*.12);diffuseColor.rgb+=veins*.07;':sand?'(.75+broad*.37+grain*.23);':'(.82+broad*.27+grain*.12);'}
    ${stone?'float wet=1.-smoothstep(.3,1.25,tex.y);diffuseColor.rgb*=1.-wet*.38;':''}
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float relief=fbm(vTexturePosition*${stone?'15.':'28.'})*${stone?'.032':'.009'}+noise3(vTexturePosition*96.)*.003;
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float determinant=dot(sx,r1);
    normal=normalize(abs(determinant)*normal-sign(determinant)*(dFdx(relief)*r1+dFdy(relief)*r2));
  `);
 };
 m.customProgramCacheKey=()=>kind;
 return m;
}
export function buildShore(scene){
 seed=1982;
 const sand=texturedMaterial('#c0b9a2','sand');
 const sandSide=texturedMaterial('#bbaa8b','strata');
 const geo=new THREE.PlaneGeometry(10,18,220,360);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,terrain(p.getX(i),p.getZ(i)));geo.computeVertexNormals();
 const land=new THREE.Mesh(geo,sand);land.receiveShadow=true;scene.add(land);
 const edgeVerts=[];
 for(let edge=0;edge<4;edge++)for(let i=0;i<360;i++){
  const pt=u=>edge===0?[-5+10*u,9]:edge===1?[5,9-18*u]:edge===2?[5-10*u,-9]:[-5,-9+18*u];
  const [x,z]=pt(i/360),[xx,zz]=pt((i+1)/360);
  edgeVerts.push(x,-3.1,z,xx,-3.1,zz,xx,terrain(xx,zz),zz,x,-3.1,z,xx,terrain(xx,zz),zz,x,terrain(x,z),z);
 }
 const edgeGeo=new THREE.BufferGeometry();edgeGeo.setAttribute('position',new THREE.Float32BufferAttribute(edgeVerts,3));edgeGeo.computeVertexNormals();
 const edge=new THREE.Mesh(edgeGeo,sandSide);edge.castShadow=true;edge.receiveShadow=true;scene.add(edge);
 const rockMat=texturedMaterial('#91938d','stone');
 const obstacles=[];
 function rock(x,z,sx,sy,sz,rotation=0){
  let geo=new THREE.IcosahedronGeometry(1,12);geo.deleteAttribute('normal');geo.deleteAttribute('uv');geo=mergeVertices(geo,1e-5);
  const pos=geo.attributes.position;const offset=random()*100;
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const block=Math.pow(Math.max(Math.abs(x),Math.abs(y),Math.abs(z)),-.65);
   const d=block*(.85+noise(x*2.5+offset,y*2.5,z*2.5)*.32+noise(x*7+offset,y*7,z*7)*.15+noise(x*22+offset,y*22,z*22)*.06);
   pos.setXYZ(i,x*d,y*d,z*d);
  }
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,rockMat);mesh.position.set(x,bed(x,z)+sy*.55,z);mesh.scale.set(sx,sy,sz);mesh.rotation.set(random()*.35,rotation,random()*.25);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  if(z>-4.5 && Math.max(sx,sz)>.38)obstacles.push(new THREE.Vector4(x,z,Math.max(sx,sz)*.75,Math.max(.6,mesh.position.y+sy)));
 }
 // Individual silhouettes traced from the video: a tall left outcrop descends into isolated boulders.
 const rocks=[[-3.7,-7.8,1.35,1.6,1.15],[-2.0,-7.4,.95,1.1,.85],[-4.0,-6.0,1.05,1.2,1.1],[-2.6,-5.7,1.15,.9,.9],[-3.7,-4.4,1.0,.9,.95],[-1.9,-4.1,.9,.8,.8],[-4.2,-3.1,.7,.8,.8],[-2.85,-2.7,1.1,.95,.75],[-1.2,-2.5,.65,.65,.75],[-3.5,-1.3,.95,.85,.8],[-2.0,-1.0,.75,.65,.65],[-3.85,.5,.8,.72,.85],[-2.1,.7,.58,.52,.65],[-.4,2.2,.78,.82,.72],[-3.4,2.8,.43,.45,.4]];
 for(const r of rocks)rock(...r,random()*6);
 for(let i=0;i<33;i++){const z=-7.7+random()*8.8,x=-4.7+random()*3.5,s=.13+random()*.3;rock(x,z,s,s*.75,s*.8,random()*6);}
 const pebbleMat=texturedMaterial('#a4a394','concrete');
 const pebbleGeo=new THREE.IcosahedronGeometry(1,1);
 const pebbles=new THREE.InstancedMesh(pebbleGeo,pebbleMat,650);const dummy=new THREE.Object3D();
 for(let i=0;i<650;i++){
  const x=-4.8+random()*9.6,z=-8.8+random()*7.7,s=.012+random()*.047;
  dummy.position.set(x,terrain(x,z)+s*.3,z);dummy.scale.set(s*1.4,s*.45,s);dummy.rotation.set(random()*3,random()*6,random()*2);dummy.updateMatrix();pebbles.setMatrixAt(i,dummy.matrix);
 }pebbles.receiveShadow=true;scene.add(pebbles);
 const concrete=texturedMaterial('#e3e2db','concrete');
 // The reference has solid, ribbon-like parapets, not thin handrails.
 function stairPath(t){return new THREE.Vector3(.2+Math.sin(t*Math.PI*2-.5)*.54,.55+t*2.05,-3.1-t*5.7);}
 const width=1.13;
 for(let i=0;i<28;i++){
  const t=i/27,p=stairPath(t),v=stairPath(Math.min(1,t+.001)).sub(stairPath(Math.max(0,t-.001))).normalize();
  const bottom=bed(p.x,p.z)-.15,h=p.y-bottom;
  const step=new THREE.Mesh(new THREE.BoxGeometry(width,h,.24),concrete);step.position.set(p.x,p.y-h/2,p.z);step.rotation.y=Math.atan2(v.x,v.z);step.castShadow=true;step.receiveShadow=true;scene.add(step);
 }
 for(const side of [-1,1]){
  const vertices=[],indices=[];
  for(let i=0;i<=180;i++){
   const t=i/180,p=stairPath(t),v=stairPath(Math.min(1,t+.001)).sub(stairPath(Math.max(0,t-.001))).normalize();
   const norm=new THREE.Vector3(v.z,0,-v.x).normalize();
   for(const [offset,h] of [[-.09,-.13],[.09,-.13],[.09,.44],[-.09,.44]]){const q=p.clone().addScaledVector(norm,side*(width*.5+.07)+offset);vertices.push(q.x,q.y+h,q.z);}
  }
  for(let i=0;i<180;i++)for(let j=0;j<4;j++){const a=i*4+j,b=i*4+(j+1)%4;indices.push(a,b,a+4,b,b+4,a+4);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
  const wall=new THREE.Mesh(g,concrete);wall.castShadow=true;wall.receiveShadow=true;scene.add(wall);
 }
 const postMat=texturedMaterial('#9b9e99','stone');
 for(let i=0;i<5;i++){
  const x=3.8,z=2.15-i*1.24,bottom=bed(x,z),h=1.35-bottom;
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.22,.25,h,24,12),postMat);post.position.set(x,bottom+h/2,z);post.castShadow=true;post.receiveShadow=true;scene.add(post);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.221,.221,.035,24),concrete);cap.position.set(x,bottom+h+.005,z);cap.receiveShadow=true;scene.add(cap);
  obstacles.push(new THREE.Vector4(x,z,.26,bottom+h));
 }
 return obstacles.slice(0,24);
}
