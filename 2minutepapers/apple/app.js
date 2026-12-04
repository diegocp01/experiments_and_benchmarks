import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {tracePhoton,pointAlongPath,colorAlongPath,waterHeight,WATER_HALF_X,WATER_HALF_Z,WATER_FLOOR} from './optics.js';
import {GradientEquirectTexture} from 'three-gpu-pathtracer';
import {createDarkroom,createTracer} from './realistic.js';
const $=id=>document.getElementById(id),stage=$('stage');
// ?bake=WIDTH&spp=N path traces the photo at that width (add &save to store it); otherwise the page shows the stored photo.
const query=new URLSearchParams(location.search),BAKE=+query.get('bake')||0,BAKE_SAMPLES=+query.get('spp')||1000;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const state={playing:!reduced,auto:!reduced,split:.345};
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.91;
$('canvas-wrap').appendChild(renderer.domElement);
const structure=new THREE.Scene();structure.background=new THREE.Color('#1a2438');
const camera=new THREE.PerspectiveCamera(42,16/9,.1,100);
camera.position.set(0,2.7,7.8);camera.lookAt(-.62,1.5,0);camera.rotateZ(-.13);

// Places things from pixel positions in the 2000×921 reference frame (the picture spans x 181–1819).
const framing=camera.clone();framing.aspect=16/9;framing.updateProjectionMatrix();framing.updateMatrixWorld();
function fromReference(px,py,z){
 const ray=new THREE.Vector3((px-181)/1638*2-1,1-py/921*2,.5).unproject(framing).sub(framing.position).normalize();
 const point=framing.position.clone().addScaledVector(ray,(z-framing.position.z)/ray.z);
 const depth=point.clone().sub(framing.position).dot(framing.getWorldDirection(new THREE.Vector3()));
 return {point,unitsPerPixel:2*Math.tan(framing.fov*Math.PI/360)*depth/921};
}

let seed=8107;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};

// Everything made in Blender; see blender/create_scene.py.
const assets=await (async()=>{
 const loader=new THREE.TextureLoader();
 const map=async(name,color)=>{const t=await loader.loadAsync(`./assets/${name}.png`);t.flipY=false;t.anisotropy=renderer.capabilities.getMaxAnisotropy();if(color)t.colorSpace=THREE.SRGBColorSpace;return t;};
 const [gltf,appleColor,appleRough,appleNormal,stemColor,stemRough,stemNormal,wireBytes,photoBytes]=await Promise.all([new GLTFLoader().loadAsync('./assets/apple.glb'),map('apple_color',true),map('apple_rough'),map('apple_normal'),map('stem_color',true),map('stem_rough'),map('stem_normal'),fetch('./assets/apple_wire.bin').then(r=>r.arrayBuffer()),BAKE?null:fetch('./assets/photo.bin').then(r=>r.arrayBuffer())]);
 return {gltf,appleColor,appleRough,appleNormal,stemColor,stemRough,stemNormal,wire:new Float32Array(wireBytes),photo:photoBytes};
})().catch(e=>{console.error(e);$('error').hidden=false;$('error').textContent='Unable to load scene.';throw e;});

const wave=`float wave(vec2 p){float r=length(p);return .006*sin(r*9.-uTime*.8)*exp(-r*.24)+.004*sin(p.x*3.+p.y*9.+uTime*.35)+.002*sin(p.x*5.-p.y*16.-uTime*.3);}`;
const waterVertex=`uniform float uTime;varying vec3 vWorld;${wave}void main(){vec3 p=position;p.z+=wave(p.xy);vWorld=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`;
// The shot is one frozen instant, as a fast shutter would catch it: path tracing converges on a still scene.
const MOMENT=0;
const photoScene=new THREE.Scene();photoScene.background=new THREE.Color(0x000000);
// A dim studio ceiling for bounce light. Straight-through rays still see the black backdrop, so droplets stay dark inside with bright rims.
if(BAKE){const room=new GradientEquirectTexture();room.topColor.setRGB(.8,.8,.83);room.bottomColor.setRGB(.012,.012,.012);room.exponent=1.5;room.update();photoScene.environment=room;}
const uniforms={uTime:{value:MOMENT}};
const waterGeo=new THREE.PlaneGeometry(26,5.5,280,90);
const addWater=(scene,material)=>{const mesh=new THREE.Mesh(waterGeo,material);mesh.rotation.x=-Math.PI/2;mesh.position.y=.45;mesh.renderOrder=3;scene.add(mesh);return mesh;};
// Viewport water: a flat blue slab with its surface relief drawn as faint engraved lines.
addWater(structure,new THREE.ShaderMaterial({uniforms:{uTime:uniforms.uTime},transparent:true,side:THREE.DoubleSide,depthWrite:false,vertexShader:waterVertex,
 fragmentShader:`uniform float uTime;varying vec3 vWorld;${wave}
 float relief(vec2 p){return sin(p.x*5.+sin(p.y*7.+p.x*1.3)*1.8+uTime*.12)*sin(p.y*14.+sin(p.x*3.1)*2.2);}
 void main(){vec2 p=vec2(vWorld.x,-vWorld.z);float e=.012,dx=relief(p+vec2(e,0.))-relief(p),dy=relief(p+vec2(0.,e))-relief(p);
  float engraved=smoothstep(.15,.5,length(vec2(dx,dy))/e*.022)*.055;float edge=smoothstep(2.68,2.74,abs(p.y))*.18;
  vec3 col=vec3(.024,.056,.125)+vec3(.09,.15,.22)*engraved+vec3(.2,.34,.48)*edge;gl_FragColor=vec4(col,.975);}`}));
{const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(26,.025,5.5)),new THREE.LineBasicMaterial({color:0x8fbfe0,transparent:true,opacity:.55}));edges.position.y=.45;structure.add(edges);}

// Droplets as a viewport draws selected liquid: flat fill, crisp silhouette line, faint contour rings.
const contourVertex=`varying vec3 vn;varying vec3 vv;void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*(n/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
#endif
vec4 mv=modelViewMatrix*p;vn=normalize(normalMatrix*n);vv=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
const contourFragment=`varying vec3 vn;varying vec3 vv;void main(){float f=1.-abs(dot(normalize(vn),normalize(vv)));float rim=smoothstep(.64,.8,f);float rings=smoothstep(.8,1.,sin(f*52.)*.5+.5)*.03*(1.-rim)*smoothstep(.25,.65,f);
vec3 fill=vec3(.058,.125,.195)+vec3(.02,.035,.045)*(1.-f);gl_FragColor=vec4(mix(fill+rings*.5,vec3(.5,.72,.85),rim),mix(.82,.98,rim));}`;
const contour=new THREE.ShaderMaterial({vertexShader:contourVertex,fragmentShader:contourFragment,transparent:true,side:THREE.FrontSide,depthWrite:false});

const shapes={};for(const o of assets.gltf.scene.children)if(o.isMesh&&o.name.startsWith('Splash_')){o.geometry.computeBoundingSphere();shapes[o.name.slice(7)]=o.geometry;}

// Each droplet in the shot: [shape, reference x, y, half length in px, thickness, depth scale, degrees on screen, world z].
const HERO=[
 ['dumbbell',503,70,84,.9,.75,29,.55],['bean',308,188,104,.92,.72,-29,.75],['egg',459,300,30,.92,.85,0,.3],['egg',586,311,33,.95,.85,20,.15],['pill',665,306,50,.85,.8,82,.45],
 ['bean',548,388,92,.82,.75,-24,.6],['egg',460,389,30,.95,.8,0,.35],['teardrop',688,472,78,.72,.7,-68,.55],
 ['egg',925,250,50,.88,.75,-22,-.1],['egg',1039,309,38,.86,.8,-14,-.15],['budded',930,390,58,.95,.8,-14,0],['pill',1138,398,74,.72,.7,-46,-.2],['egg',1272,445,36,.94,.8,0,-.3],['egg',792,421,34,.96,.8,0,.15],['egg',764,476,19,.95,.8,0,.2],
 ['hook',1020,470,82,1,.55,-8,.12],['ligament',910,520,120,1,.5,18,.3],['curl',1402,458,64,1,.55,0,-.2],
 ['sheet',946,547,66,.72,.55,0,.4],['sheet',925,574,62,.6,.55,4,.75],['ligament',852,585,44,.8,.6,2,.9],['ligament',804,553,34,1,.6,0,.7],['ligament',757,582,26,1,.6,8,.9],
 ['sheet',1275,506,36,.6,.55,12,-.5],['sheet',1362,515,104,.42,.5,6,-.9],['egg',1339,491,19,.95,.8,0,-.5],['egg',1075,430,20,.95,.8,0,-.1],['egg',1043,264,20,.95,.8,0,0],['egg',1147,262,26,.95,.8,0,0],['egg',1147,199,23,.9,.8,0,0],['egg',1059,166,24,.9,.8,0,0],['egg',1145,57,28,.9,.8,0,-.1],['egg',1517,96,24,.9,.8,0,-.2],['egg',1431,326,26,.94,.8,0,-.2],['egg',1544,381,22,.94,.8,0,-.3],['egg',1684,433,23,.94,.8,0,-.3],['egg',1284,212,23,.95,.8,0,-.2],['egg',1104,276,23,.95,.8,0,-.1],['pill',1470,190,30,.3,.5,18,-.4]
];
const drops=[];
for(const [shape,px,py,half,thick,deep,degrees,z] of HERO){
 const {point,unitsPerPixel}=fromReference(px,py,z),size=half*unitsPerPixel;
 drops.push({x:point.x,y:point.y,z:point.z,sx:size,sy:size*thick,sz:size*deep,tilt:(random()-.5)*.5,angle:degrees*Math.PI/180+.13,phase:random()*6.28,shape,size});
}
// Tilted so its broad flat side doesn't mirror the key light as one grey slab.
drops[1].tilt=.75;
const heroCount=drops.length;
// Fine spray at many depths, so the out-of-focus specks of the reference appear on their own.
for(let i=0;i<112;i++){const size=.012+Math.pow(random(),2.4)*.07,stretch=1+random()*.5;drops.push({x:-5.4+random()*10.8,y:.55+random()*4.9,z:-3.2+random()*5.4,sx:size,sy:size*stretch,sz:size*.82,tilt:random()*.6,angle:random()*3,phase:random()*6.28,size:size*stretch});}

function poseDrop(d,target){target.position.set(d.x+Math.sin(d.phase)*.025,d.y+Math.sin(d.phase)*.07,d.z);target.scale.set(d.sx,d.sy,d.sz);target.rotation.set(d.tilt,0,d.angle+Math.sin(d.phase)*.06);target.updateMatrix();}

const dropMaterial=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:0,metalness:0,transmission:1,ior:1.333,thickness:1,side:THREE.DoubleSide});
const pose=new THREE.Object3D();
const sprayGeo=new THREE.SphereGeometry(1,44,30);
{const p=sprayGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=1+.03*Math.sin(2*y+x)+.02*Math.cos(3*z-2*y);p.setXYZ(i,x*q,y*q,z*q);}sprayGeo.computeVertexNormals();}
const sprayCount=drops.length-heroCount,sprayBlue=new THREE.InstancedMesh(sprayGeo,contour,sprayCount);sprayBlue.frustumCulled=false;structure.add(sprayBlue);
drops.forEach((d,i)=>{
 poseDrop(d,pose);
 if(BAKE){const photo=new THREE.Mesh(d.shape?shapes[d.shape]:sprayGeo,dropMaterial);photo.matrixAutoUpdate=false;photo.matrix.copy(pose.matrix);photoScene.add(photo);}
 if(d.shape){const flat=new THREE.Mesh(shapes[d.shape],contour);flat.matrixAutoUpdate=false;flat.matrix.copy(pose.matrix);flat.frustumCulled=false;structure.add(flat);}
 else sprayBlue.setMatrixAt(i-heroCount,pose.matrix);
});
sprayBlue.instanceMatrix.needsUpdate=true;

// Water as a closed block of real geometry, so light enters, bends, reflects and leaves it. Fine wind
// streaks and a meniscus climbing the apple sit on top of the same wave the light rays bounce off.
function waterGeometry(){
 const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
 const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;};
 const streaks=(x,z)=>{let h=0,a=.008,qx=x*.5+Math.sin(z*1.7)*.5,qz=z*4.2+Math.sin(x*.6)*.5;for(let o=0;o<7;o++){h+=a*noise(qx+o*7.1,qz+o*3.3);a*=.62;qx=qx*2.05+3.1;qz=qz*2.02+1.7;}return h;};
 const height=(x,z)=>{const r=Math.hypot(x,z);return waterHeight(x,z,MOMENT)+streaks(x,z)+.024*Math.exp(-Math.max(r-1.13,0)/.05);};
 const NX=1100,NZ=460,positions=[],indices=[];
 const warp=t=>Math.sign(t)*(.55*Math.abs(t)+.45*t*t);// Grid cells gather near the fruit and spread toward the ends.
 for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){const x=warp(i/NX*2-1)*WATER_HALF_X,z=(j/NZ*2-1)*WATER_HALF_Z;positions.push(x,height(x,z),z);}
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i,b=a+1,c=a+NX+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const top=new THREE.BufferGeometry();top.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));top.setIndex(indices);top.computeVertexNormals();
 // Walls and floor share the rim of the wavy top so the block stays watertight.
 const wall=[],at=(i,j)=>{const k=(j*(NX+1)+i)*3;return [positions[k],positions[k+1],positions[k+2]];},quad=(p,q,flip)=>{const pb=[p[0],WATER_FLOOR,p[2]],qb=[q[0],WATER_FLOOR,q[2]];wall.push(...(flip?[p,pb,q,q,pb,qb]:[p,q,pb,q,qb,pb]).flat());};
 for(let i=0;i<NX;i++){quad(at(i,NZ),at(i+1,NZ),false);quad(at(i,0),at(i+1,0),true);}
 for(let j=0;j<NZ;j++){quad(at(NX,j+1),at(NX,j),false);quad(at(0,j+1),at(0,j),true);}
 const x=WATER_HALF_X,z=WATER_HALF_Z,f=WATER_FLOOR;wall.push(-x,f,z,-x,f,-z,x,f,z,x,f,z,-x,f,-z,x,f,-z);
 const sides=new THREE.BufferGeometry();sides.setAttribute('position',new THREE.Float32BufferAttribute(wall,3));sides.computeVertexNormals();
 return [top,sides];
}
const waterMaterial=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.035,metalness:0,transmission:1,ior:1.333,thickness:1,attenuationColor:new THREE.Color('#b9c2c4'),attenuationDistance:1.3,side:THREE.DoubleSide});
if(BAKE)for(const g of waterGeometry())photoScene.add(new THREE.Mesh(g,waterMaterial));

// The softbox studio as real glowing panels: unlike a backdrop, refracted light can see them, and the camera can't.
if(BAKE){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),glow=g.createRadialGradient(128,128,20,128,128,182);glow.addColorStop(0,'#fff');glow.addColorStop(.55,'#d8d8d8');glow.addColorStop(1,'#242424');g.fillStyle=glow;g.fillRect(0,0,256,256);
 const falloff=new THREE.CanvasTexture(c);falloff.colorSpace=THREE.SRGBColorSpace;
 for(const [x,y,z,w,h,power] of [[-6,4,2.5,3.4,9,24],[6.5,2.6,1,1.1,8,14],[0,6.5,-7,16,1.4,20],[2.5,6.5,9,6,1.6,10],[.4,9,3.5,7,5,8]]){
  const material=new THREE.MeshStandardMaterial({color:0x000000,emissive:0xffffff,emissiveMap:falloff,emissiveIntensity:power});material.matte=true;material.castShadow=false;
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);panel.position.set(x,y,z);panel.lookAt(0,1.2,0);photoScene.add(panel);
 }
}

// The photographed apple: Blender's baked skin under a thin wet coat. A low rim adds the wet edge.
const apple=new THREE.Group();photoScene.add(apple);
const appleMesh=assets.gltf.scene.getObjectByName('Apple'),stemMesh=assets.gltf.scene.getObjectByName('Stem');
appleMesh.material=new THREE.MeshPhysicalMaterial({color:new THREE.Color(1.7,1.7,1.7),map:assets.appleColor,roughnessMap:assets.appleRough,normalMap:assets.appleNormal,normalScale:new THREE.Vector2(.7,.7),roughness:1,metalness:0,clearcoat:.5,clearcoatRoughness:.14,ior:1.45,sheen:.25,sheenColor:new THREE.Color('#ff5a48'),sheenRoughness:.55});
stemMesh.material=new THREE.MeshPhysicalMaterial({map:assets.stemColor,roughnessMap:assets.stemRough,normalMap:assets.stemNormal,roughness:1,clearcoat:.35,clearcoatRoughness:.2});
// The path tracer needs tangents for normal maps; the poles and stem tip collapse to zero, which would turn the whole surface black.
for(const {geometry} of [appleMesh,stemMesh]){geometry.computeTangents();const t=geometry.attributes.tangent;for(let i=0;i<t.count;i++){const x=t.getX(i),y=t.getY(i),z=t.getZ(i);if(!(x*x+y*y+z*z>1e-8))t.setXYZW(i,1,0,0,1);}}
appleMesh.userData.albedo=[.30,.012,.02];stemMesh.userData.albedo=[.12,.25,.03];
apple.add(appleMesh);apple.add(stemMesh);

// The modeling-software apple: flat shaded, real quad grid on the surface, selection outline around it.
{
 const viewportShading=(color,low)=>new THREE.ShaderMaterial({polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,vertexShader:`varying vec3 vn;varying float vy;void main(){vn=normalize(normalMatrix*normal);vy=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 vn;varying float vy;void main(){float l=.5+.5*normalize(vn).y;vec3 c=mix(vec3(${low}),vec3(${color}),smoothstep(.1,.95,l));c=mix(c*.2,c,step(.43,vy));gl_FragColor=vec4(c,1.);}`});
 const outline=color=>new THREE.ShaderMaterial({side:THREE.BackSide,vertexShader:`uniform float uWidth;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vec4 clip=projectionMatrix*mv;clip.xy+=normalize(n.xy+1e-5)*uWidth*clip.w;gl_Position=clip;}`,uniforms:{uWidth:{value:.0036}},fragmentShader:`void main(){gl_FragColor=vec4(${color},1.);}`});
 for(const [mesh,lit,low,line] of [[appleMesh,'.44,.024,.075','.19,.012,.04','.8,.26,.38'],[stemMesh,'.17,.3,.045','.1,.19,.028','.42,.58,.15']]){
  structure.add(new THREE.Mesh(mesh.geometry,viewportShading(lit,low)));
  structure.add(new THREE.Mesh(mesh.geometry,outline(line)));
 }
 const wire=new THREE.BufferGeometry();wire.setAttribute('position',new THREE.BufferAttribute(assets.wire,3));
 structure.add(new THREE.LineSegments(wire,new THREE.LineBasicMaterial({color:0xe88aa6,transparent:true,opacity:.34})));
}

// Light rays are photons from one small lamp, followed by the path tracer in optics.js.
const PHOTONS=64,MAX_SEGMENTS=12,LIGHT_SPEED=3.8,AFTERGLOW=3;
const LAMP=new THREE.Vector3(-6.1,5.5,2.2),LAMP_RADIUS=.16,CONE_AXIS=new THREE.Vector3(.2,1.7,-.2).sub(LAMP).normalize(),CONE_COS=Math.cos(.62);
const raycaster=new THREE.Raycaster();raycaster.near=.001;
const rayMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const normalFrom=new THREE.Matrix3(),UP=new THREE.Vector3(0,1,0);
const dropOptics=drops.map(d=>{
 if(!d.shape)return {inverse:new THREE.Matrix4(),normal:new THREE.Matrix3()};
 const mesh=new THREE.Mesh(shapes[d.shape],rayMaterial);mesh.matrixAutoUpdate=false;
 return {mesh,
  intersect(origin,direction){raycaster.set(origin,direction);const hit=raycaster.intersectObject(mesh,false)[0];return hit?{distance:hit.distance,point:hit.point,normal:hit.face.normal.clone().applyNormalMatrix(normalFrom.getNormalMatrix(mesh.matrixWorld)).normalize()}:null;},
  contains(point){raycaster.set(point,UP);return raycaster.intersectObject(mesh,false).length%2===1;}};
});
drops.forEach((d,i)=>{poseDrop(d,pose);const o=dropOptics[i];if(o.mesh){o.mesh.matrix.copy(pose.matrix);o.mesh.matrixWorld.copy(pose.matrix);}else{o.inverse.copy(pose.matrix).invert();o.normal.getNormalMatrix(pose.matrix);}});
const solids=[appleMesh,stemMesh];apple.updateMatrixWorld(true);
const solidNormal=new THREE.Matrix3();
function hitSolid(origin,direction){
 raycaster.set(origin,direction);const hit=raycaster.intersectObjects(solids,false)[0];if(!hit)return null;
 return {distance:hit.distance,point:hit.point,normal:hit.face.normal.clone().applyNormalMatrix(solidNormal.getNormalMatrix(hit.object.matrixWorld)).normalize(),albedo:hit.object.userData.albedo};
}
const visibleDrops=drops.filter(d=>d.x>-5.5&&d.x<5.5&&d.y>.5&&d.y<5.6&&d.z>-1.2),dropWeights=visibleDrops.map(d=>d.size*d.size);
const totalDropWeight=dropWeights.reduce((a,b)=>a+b,0);
function pickDrop(){let r=random()*totalDropWeight;for(let i=0;i<visibleDrops.length;i++){r-=dropWeights[i];if(r<=0)return visibleDrops[i];}return visibleDrops.at(-1);}
// Sampling favors droplets and the fruit so the interesting optics stay on screen; a hit can land anywhere across a target's disk.
function aimAt(from,center,radius){
 const toward=center.clone().sub(from).normalize(),helper=Math.abs(toward.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0);
 const u=new THREE.Vector3().crossVectors(toward,helper).normalize(),v=new THREE.Vector3().crossVectors(toward,u),r=radius*Math.sqrt(random()),a=random()*2*Math.PI;
 return center.clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a)).sub(from).normalize();
}
function sampleDirection(from){
 const choice=random();
 if(choice<.56){
  const d=pickDrop();poseDrop(d,pose);
  return aimAt(from,pose.position,d.size*1.05);
 }
 if(choice<.66)return aimAt(from,new THREE.Vector3(0,.55,0),1.25);
 const cos=1-random()*(1-CONE_COS),sin=Math.sqrt(1-cos*cos),a=random()*2*Math.PI,helper=Math.abs(CONE_AXIS.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0);
 const u=new THREE.Vector3().crossVectors(CONE_AXIS,helper).normalize(),v=new THREE.Vector3().crossVectors(CONE_AXIS,u);
 return CONE_AXIS.clone().multiplyScalar(cos).addScaledVector(u,sin*Math.cos(a)).addScaledVector(v,sin*Math.sin(a)).normalize();
}
const VERTS=PHOTONS*MAX_SEGMENTS*2;
const linePositions=new Float32Array(VERTS*3),lineColors=new Float32Array(VERTS*3),lineDistances=new Float32Array(VERTS),lineStarts=new Float32Array(VERTS),lineLengths=new Float32Array(VERTS);
const trailGeometry=new THREE.BufferGeometry();
for(const [name,array,size] of [['position',linePositions,3],['aColor',lineColors,3],['aDistance',lineDistances,1],['aStart',lineStarts,1],['aLength',lineLengths,1]])trailGeometry.setAttribute(name,new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage));
const rayTime={value:0};
// White light reads as the reference's pale cyan; filtered light keeps its true hue. Brightness uses display gamma.
const PHOTON_COLOR=`vec4 photon(vec3 c,float a){float e=max(max(c.r,c.g),c.b);vec3 hue=c/max(e,.001);return vec4(hue*mix(vec3(1.),vec3(.63,.84,1.),min(min(hue.r,hue.g),hue.b)),a*sqrt(e));}`;
const trailMaterial=new THREE.ShaderMaterial({uniforms:{uTime:rayTime,uSpeed:{value:LIGHT_SPEED},uAfterglow:{value:AFTERGLOW}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:'attribute vec3 aColor;attribute float aDistance;attribute float aStart;attribute float aLength;varying vec3 vColor;varying float vDistance;varying float vStart;varying float vLength;void main(){vColor=aColor;vDistance=aDistance;vStart=aStart;vLength=aLength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float uTime;uniform float uSpeed;uniform float uAfterglow;varying vec3 vColor;varying float vDistance;varying float vStart;varying float vLength;${PHOTON_COLOR}void main(){float head=(uTime-vStart)*uSpeed;float behind=head-vDistance;if(behind<0.||vLength<=0.)discard;float trail=exp(-behind/1.8);float hot=exp(-behind*22.)*step(head,vLength);float fade=1.-smoothstep(vLength+uAfterglow-1.,vLength+uAfterglow,head);gl_FragColor=photon(vColor,(.028+trail*.48+hot*.4)*fade);}`
});
const trails=new THREE.LineSegments(trailGeometry,trailMaterial);trails.frustumCulled=false;trails.renderOrder=4;structure.add(trails);
const headPositions=new Float32Array(PHOTONS*3),headColors=new Float32Array(PHOTONS*3),headAlive=new Float32Array(PHOTONS),headGeometry=new THREE.BufferGeometry();
headGeometry.setAttribute('position',new THREE.BufferAttribute(headPositions,3).setUsage(THREE.DynamicDrawUsage));headGeometry.setAttribute('aColor',new THREE.BufferAttribute(headColors,3).setUsage(THREE.DynamicDrawUsage));headGeometry.setAttribute('aAlive',new THREE.BufferAttribute(headAlive,1).setUsage(THREE.DynamicDrawUsage));
const headSize={value:18};
const heads=new THREE.Points(headGeometry,new THREE.ShaderMaterial({uniforms:{uSize:headSize},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:'attribute float aAlive;attribute vec3 aColor;uniform float uSize;varying float alive;varying vec3 vColor;void main(){alive=aAlive;vColor=aColor;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=uSize;}',
 fragmentShader:`varying float alive;varying vec3 vColor;${PHOTON_COLOR}void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.||alive<.5)discard;float halo=exp(-r*5.)*.30;float core=exp(-r*65.)*1.6;gl_FragColor=photon(vColor,(halo+core)*alive);}`
}));heads.frustumCulled=false;heads.renderOrder=5;structure.add(heads);
const photons=Array.from({length:PHOTONS},()=>({launch:0,path:null}));
function launchPhoton(slot,launch){
 const origin=LAMP.clone().add(new THREE.Vector3(random()-.5,random()-.5,random()-.5).multiplyScalar(2*LAMP_RADIUS));
 const path=tracePhoton({origin,direction:sampleDirection(origin),random,dropsAt:()=>dropOptics,hitSolid,timeAt:()=>MOMENT,maxSegments:MAX_SEGMENTS});
 photons[slot].launch=launch;photons[slot].path=path;
 let vertex=slot*MAX_SEGMENTS*2;const end=vertex+MAX_SEGMENTS*2;
 for(let j=1;j<path.points.length;j++)for(const k of [j-1,j]){
  path.points[k].toArray(linePositions,vertex*3);lineColors.set(path.colors[(j-1)*2+(k===j?1:0)],vertex*3);lineDistances[vertex]=path.distances[k];lineStarts[vertex]=launch;lineLengths[vertex]=path.length;vertex++;
 }
 for(;vertex<end;vertex++)lineLengths[vertex]=0;
 for(const attr of Object.values(trailGeometry.attributes))attr.needsUpdate=true;
}
const photonPosition=new THREE.Vector3();
function updateLightPulses(){
 for(let i=0;i<PHOTONS;i++){
  const p=photons[i];
  if(!p.path||(rayTime.value-p.launch)*LIGHT_SPEED>p.path.length+AFTERGLOW)launchPhoton(i,rayTime.value);
  const distance=(rayTime.value-p.launch)*LIGHT_SPEED;
  headAlive[i]=distance>=0&&distance<=p.path.length?1:0;
  pointAlongPath(p.path,distance,photonPosition).toArray(headPositions,i*3);headColors.set(colorAlongPath(p.path,distance),i*3);
 }
 for(const attr of Object.values(headGeometry.attributes))attr.needsUpdate=true;
}
// Start with the air already full of light at every stage of flight.
function seedPhotons(){photons.forEach((_,i)=>launchPhoton(i,rayTime.value-random()*7));}
seedPhotons();
const darkroom=createDarkroom(renderer);
// Render both full views, then combine them along one diagonal line.
const blueTarget=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4});
const composite=new THREE.Scene(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const mixUniforms={real:{value:darkroom.texture},blue:{value:blueTarget.texture},split:{value:state.split},resolution:{value:new THREE.Vector2(1,1)}};
composite.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:mixUniforms,vertexShader:'varying vec2 uvv;void main(){uvv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D real;uniform sampler2D blue;uniform float split;uniform vec2 resolution;varying vec2 uvv;
void main(){float d=(uvv.x-split-.114*(uvv.y-.5))*resolution.x;vec3 a=texture2D(real,uvv).rgb,b=texture2D(blue,uvv).rgb;
a*=1.-.12*smoothstep(.45,1.05,length((uvv-.5)*vec2(1.25,1.)));
vec3 col=mix(a,b,smoothstep(-.5,.5,d));col+=vec3(.58,.78,.88)*exp(-abs(d)*.085)*.15;col=mix(col,vec3(.68,.85,.9),1.-smoothstep(.3,1.2,abs(d)));gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`})));
let width=1,height=1;
function setSplit(v){state.split=THREE.MathUtils.clamp(v,-.06,1.06);mixUniforms.split.value=state.split;$('divider').style.left=`${state.split*100}%`;$('divider').setAttribute('aria-valuenow',Math.round(THREE.MathUtils.clamp(state.split,0,1)*100));}
function resize(){if(!stage.clientWidth||!stage.clientHeight)return;width=stage.clientWidth;height=stage.clientHeight;if(BAKE)renderer.setPixelRatio(BAKE/width);renderer.setSize(width,height);camera.aspect=width/height;camera.fov=width/height<1?62:42;camera.updateProjectionMatrix();const pr=renderer.getPixelRatio();blueTarget.setSize(width*pr,height*pr);mixUniforms.resolution.value.set(width,height);headSize.value=20*pr*Math.max(.65,Math.min(1,width/1280));$('divider').style.transform=`translateX(-50%) skewX(${-Math.atan(.114*width/height)*180/Math.PI}deg)`;}
new ResizeObserver(resize).observe(stage);resize();
let dragging=false;
function drag(e){const r=stage.getBoundingClientRect(),y=(e.clientY-r.top)/height;setSplit((e.clientX-r.left)/width-.114*(.5-y));}
$('divider').addEventListener('pointerdown',e=>{dragging=true;state.auto=false;$('divider').setPointerCapture(e.pointerId);drag(e);});
$('divider').addEventListener('pointermove',e=>{if(dragging)drag(e);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('divider').addEventListener(event,()=>dragging=false);
$('divider').addEventListener('dblclick',()=>{state.auto=true;phase=Math.asin(THREE.MathUtils.clamp((state.split-.50)/.24,-1,1));});
$('divider').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();state.auto=false;setSplit(e.key==='Home'?-.06:e.key==='End'?1.06:state.split+(e.key==='ArrowRight'?1:-1)*.02);}if(e.key==='Enter'){state.auto=true;phase=Math.asin(THREE.MathUtils.clamp((state.split-.50)/.24,-1,1));}});
window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();state.playing=!state.playing;}if(e.key.toLowerCase()==='r'){rayTime.value=0;seedPhotons();state.auto=!reduced;state.playing=!reduced;phase=-.702;setSplit(.345);}});
let previous=performance.now(),phase=-.702;
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-previous)/1000,.05);previous=now;
 if(state.playing){rayTime.value+=dt;if(state.auto){phase+=dt*.075;setSplit(.50+.24*Math.sin(phase));}}
 updateLightPulses();
 renderer.setRenderTarget(blueTarget);renderer.render(structure,camera);renderer.setRenderTarget(null);renderer.render(composite,ortho);
}
setSplit(state.split);
function reveal(){$('loading').classList.add('done');$('loading').setAttribute('aria-hidden','true');}
if(BAKE){
 setSplit(1.06);
 while(!stage.clientWidth)await new Promise(done=>setTimeout(done,100));// A hidden page can start with no size.
 resize();
 const tracer=createTracer(renderer,camera,photoScene);
 const show=()=>{darkroom.develop(tracer.target.texture);renderer.setRenderTarget(null);renderer.render(composite,ortho);};
 // Message ports aren't throttled the way timers are when the page is in the background.
 const port=new MessageChannel(),nextTask=()=>new Promise(done=>{port.port1.onmessage=done;port.port2.postMessage(0);});
 tracer.tiles.set(1,1);
 const started=performance.now();let shown=0;
 const step=async()=>{
  tracer.renderSample();const status=window.bakeStatus={samples:tracer.samples,seconds:(performance.now()-started)/1000,width:tracer.target.width};
  // Wait for the GPU, so samples never queue up faster than they finish.
  const gl=renderer.getContext(),fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  while(gl.clientWaitSync(fence,gl.SYNC_FLUSH_COMMANDS_BIT,0)===gl.TIMEOUT_EXPIRED)await nextTask();
  gl.deleteSync(fence);
  if(tracer.samples>=shown*1.15+1){darkroom.resize(tracer.target.width,tracer.target.height);show();shown=tracer.samples;reveal();}
  if(tracer.samples<BAKE_SAMPLES){nextTask().then(step);return;}
  show();
  if(query.has('save')){
   const {width:w,height:h}=tracer.target,pixels=new Float32Array(w*h*4);renderer.readRenderTargetPixels(tracer.target,0,0,w,h,pixels);
   const half=new Uint16Array(pixels.length+2);half[0]=w;half[1]=h;for(let i=0;i<pixels.length;i++)half[i+2]=THREE.DataUtils.toHalfFloat(Math.min(pixels[i],60000));
   status.saved=(await fetch('./assets/photo.bin',{method:'PUT',body:half})).status;
  }
  status.done=true;
 };
 step();
}else{
 // The stored photo: a width and height, then linear half-float RGBA.
 const header=new Uint16Array(assets.photo,0,2),[photoWidth,photoHeight]=header;
 const photo=new THREE.DataTexture(new Uint16Array(assets.photo,4),photoWidth,photoHeight,THREE.RGBAFormat,THREE.HalfFloatType);photo.minFilter=photo.magFilter=THREE.LinearFilter;photo.needsUpdate=true;
 darkroom.resize(photoWidth,photoHeight);darkroom.develop(photo);
 requestAnimationFrame(animate);reveal();
}
