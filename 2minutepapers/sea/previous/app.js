import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (id) => document.getElementById(id);
const host = $('canvas-wrap');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing = !reducedMotion, simTime = 0, lastTime = 0;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (error) {
  $('loading').hidden = true;
  $('error').hidden = false;
  $('error').textContent = 'This scene needs WebGL. Open it in a browser with hardware acceleration enabled.';
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
host.appendChild(renderer.domElement);
renderer.domElement.setAttribute('aria-label', 'Animated ocean waves surrounding a rocky coastline, staircase, and pillars. Drag to rotate and scroll to zoom.');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d6dad2');
scene.fog = new THREE.Fog('#d6dad2', 50, 115);
const camera = new THREE.PerspectiveCamera(34, 1, .1, 150);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = .06;
controls.minDistance = 13;
controls.maxDistance = 46;
controls.minPolarAngle = .15;
controls.maxPolarAngle = Math.PI * .48;
controls.enablePan = false;
controls.autoRotateSpeed = .5;
function resetCamera() {
  const mobile = host.clientWidth < 650;
  camera.position.set(17, 15.5, 23).multiplyScalar(mobile ? 1.45 : .80);
  controls.target.set(0, .3, -.2);
  controls.update();
}
scene.add(new THREE.HemisphereLight('#f5faf1', '#5c6553', 2.3));
const sun = new THREE.DirectionalLight('#fff3d7', 3.4);
sun.position.set(-7, 17, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -14;
sun.shadow.camera.right = sun.shadow.camera.top = 14;
sun.shadow.normalBias = .035;
sun.shadow.bias = -.00015;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#c6ccbf', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -2.06;
ground.receiveShadow = true;
scene.add(ground);

// Seeded randomness makes the coast reproducible on every reload.
let seed = 49217;
function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
function noise(x, z) { return Math.sin(x * 2.1 + Math.sin(z * 3.7)) * .52 + Math.sin(z * 5.1 + x * 3.3) * .26 + Math.sin(x * 11.7 - z * 8.3) * .12; }
function landHeight(x, z) {
  const coast = -1.55 + Math.sin(x * .64) * .43;
  const shore = THREE.MathUtils.smoothstep(coast - z, -.9, .8);
  return -1.63 + shore * (2.45 + Math.max(0, -z - 2) * .08) + noise(x, z) * .055;
}
const strata = new THREE.ShaderMaterial({
  uniforms: {},
  vertexShader: `varying vec3 p; varying vec3 n; void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 p;varying vec3 n;float hash(vec3 q){return fract(sin(dot(q,vec3(17.1,59.4,15.3)))*43758.5453);}void main(){float grain=hash(floor(p*65.));float bands=sin(p.y*34.+sin(p.x*2.+p.z)*.7);vec3 col=mix(vec3(.39,.34,.25),vec3(.65,.60,.46),.55+bands*.1+grain*.2);col*=.7+.3*max(dot(n,normalize(vec3(-1.,2.,1.))),0.);gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>\n#include <colorspace_fragment>}`
});
const base = new THREE.Mesh(new THREE.BoxGeometry(14, .4, 10), strata);
base.position.y = -1.82;
base.castShadow = true; base.receiveShadow = true; scene.add(base);
const landGeo = new THREE.PlaneGeometry(14, 10, 140, 100);
landGeo.rotateX(-Math.PI / 2);
const landPos = landGeo.attributes.position;
const landColors = [];
for (let i = 0; i < landPos.count; i++) {
  const x = landPos.getX(i), z = landPos.getZ(i);
  landPos.setY(i, landHeight(x, z));
  const c = new THREE.Color('#b4ad91');
  c.multiplyScalar(.91 + noise(x * 3, z * 3) * .12 + random() * .13);
  landColors.push(c.r, c.g, c.b);
}
landGeo.setAttribute('color', new THREE.Float32BufferAttribute(landColors, 3));
landGeo.computeVertexNormals();
const land = new THREE.Mesh(landGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 }));
land.receiveShadow = true; scene.add(land);
// Close the cutaway shoreline around the slab.
const edgeVertices = [];
for (let side = 0; side < 4; side++) {
  for (let i = 0; i < 160; i++) {
    const point = (u) => side === 0 ? [-7 + 14 * u, -5] : side === 1 ? [7, -5 + 10 * u] : side === 2 ? [7 - 14 * u, 5] : [-7, 5 - 10 * u];
    const [x,z] = point(i/160), [xx,zz] = point((i+1)/160);
    edgeVertices.push(x,-1.65,z,xx,-1.65,zz,xx,landHeight(xx,zz),zz,x,-1.65,z,xx,landHeight(xx,zz),zz,x,landHeight(x,z),z);
  }
}
const edgeGeo = new THREE.BufferGeometry();edgeGeo.setAttribute('position',new THREE.Float32BufferAttribute(edgeVertices,3));edgeGeo.computeVertexNormals();
const edge = new THREE.Mesh(edgeGeo,strata); scene.add(edge);

const stoneMaterials = ['#9c9f90','#b1b2a3','#878f83','#bfc0b0','#a8ac9e'].map(color => new THREE.MeshStandardMaterial({color,roughness:.95,flatShading:true}));
const rockCenters = [];
function rock(x,y,z,sx,sy,sz,detail=2){
  const geo = new THREE.IcosahedronGeometry(1,detail);
  const pos = geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const vx=pos.getX(i),vy=pos.getY(i),vz=pos.getZ(i);
    const d=1+.12*Math.sin(vx*11+vz*7)*Math.cos(vy*9-vz*4)+.06*Math.sin(vz*21+vx*3);
    pos.setXYZ(i,vx*d,vy*d,vz*d);
  }
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,stoneMaterials[Math.floor(random()*stoneMaterials.length)]);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.rotation.set(random()*.6,random()*6,random()*.5);
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  return mesh;
}
for(let i=0;i<43;i++){
  const x=-6.7+random()*9.5,z=-1.8-random()*2.7;
  const size=.28+random()*.65;
  rock(x,landHeight(x,z)+size*.17,z,size*(1+random()*.4),size*(.65+random()*.6),size);
}
for(let i=0;i<21;i++){
  const x=-6.5+i*.44,z=-.85+Math.sin(x*.64)*.4+(random()-.5)*.65;
  const size=.25+random()*.4;
  rock(x,.25,z,size*1.4,size*.85,size);
  if(i%2===0) rockCenters.push(new THREE.Vector4(x,z,size,.0));
}
for(let i=0;i<135;i++){
  const x=-6.9+random()*13.7,z=-2.1-random()*2.8;
  const s=.025+random()*.09;
  rock(x,landHeight(x,z)+s*.25,z,s*1.3,s*.6,s,0);
}
// Pale concrete staircase follows a gently bending path up the headland.
const concrete=new THREE.MeshStandardMaterial({color:'#dcddd1',roughness:.82});
const darkConcrete=new THREE.MeshStandardMaterial({color:'#bbc1b4',roughness:.9});
function stairPath(t){return new THREE.Vector3(2.0+Math.sin(t*Math.PI*1.6)*.7,.67+t*1.66,-.85-t*4.05);}
const railL=[],railR=[];
for(let i=0;i<23;i++){
  const t=i/22,p=stairPath(t),next=stairPath(Math.min(1,t+.01)),prev=stairPath(Math.max(0,t-.01));
  const tangent=next.clone().sub(prev).normalize();
  const angle=Math.atan2(tangent.x,tangent.z);
  const height=Math.max(.15,p.y-.6);
  const step=new THREE.Mesh(new THREE.BoxGeometry(1.3,height,.22),concrete);
  step.position.set(p.x,p.y-height/2,p.z);step.rotation.y=angle;step.castShadow=true;step.receiveShadow=true;scene.add(step);
  const offset=new THREE.Vector3(tangent.z,0,-tangent.x).normalize().multiplyScalar(.7);
  railL.push(p.clone().add(offset).add(new THREE.Vector3(0,.28,0)));
  railR.push(p.clone().sub(offset).add(new THREE.Vector3(0,.28,0)));
}
for(const points of [railL,railR]){
  const rail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),80,.095,5,false),concrete);rail.castShadow=true;scene.add(rail);
  for(let i=0;i<points.length;i+=2){
    const p=points[i];const post=new THREE.Mesh(new THREE.BoxGeometry(.13,.38,.14),concrete);post.position.set(p.x,p.y-.18,p.z);scene.add(post);
  }
}
for(let i=0;i<7;i++){
  const z=2.4-i*.82, x=5.05;
  const h=1.26+(i%3)*.10;
  const post=new THREE.Mesh(new THREE.BoxGeometry(.37,h,.38),darkConcrete);
  post.position.set(x,.08+h*.5,z);post.castShadow=true;post.receiveShadow=true;scene.add(post);
  rockCenters.push(new THREE.Vector4(x,z,.27,0));
}
while(rockCenters.length<20) rockCenters.push(new THREE.Vector4(100,100,0,0));
const common = `
  uniform float uTime;uniform float uSwell;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  float wave(vec2 p){
    float t=uTime;float shore=1.-.45*(1.-smoothstep(-3.,-.3,p.y));
    float a=sin(p.y*2.5+p.x*.28+t*1.65);
    float b=sin(p.y*4.6-p.x*.5+t*2.2);
    float c=sin(p.x*3.5+p.y*1.7-t*1.15);
    return .17+uSwell*shore*(a*.23+b*.10+c*.055+sin(p.y*7.8+p.x*1.8+t*3.1)*.025);
  }
`;
const uniforms={uTime:{value:0},uSwell:{value:.8},uFoam:{value:1},uRocks:{value:rockCenters.slice(0,20)}};
const waterMaterial=new THREE.ShaderMaterial({
  uniforms,side:THREE.DoubleSide,
  vertexShader:common+`varying vec3 vPos;void main(){vec3 p=position;p.y=wave(p.xz);vPos=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:common+`
    uniform float uFoam;uniform vec4 uRocks[20];varying vec3 vPos;
    void main(){
      vec2 p=vPos.xz;float t=uTime;
      float fine=noise(p*28.+vec2(t*.3,-t*.65));
      float dx=(wave(p+vec2(.025,0.))-wave(p-vec2(.025,0.)))/.05;
      float dz=(wave(p+vec2(0.,.025))-wave(p-vec2(0.,.025)))/.05;
      vec3 normal=normalize(vec3(-dx+(fine-.5)*.1,1.,-dz));
      vec3 view=normalize(cameraPosition-vPos);
      float fresnel=pow(1.-max(dot(view,normal),0.),3.);
      float cloud=noise(p*.8+normal.xz*2.);
      vec3 deep=vec3(.035,.17,.18),shallow=vec3(.12,.33,.31),sky=vec3(.66,.75,.72);
      float coast=-1.55+sin(p.x*.64)*.43;
      float nearShore=1.-smoothstep(coast,coast+2.7,p.y);
      vec3 col=mix(deep,shallow,.3+nearShore*.55);
      col=mix(col,sky,fresnel*.7+smoothstep(-.15,.5,normal.z)*.22);
      float sun=pow(max(dot(reflect(-normalize(vec3(-.45,1.,.6)),normal),view),0.),110.);
      col+=vec3(.95,.9,.68)*sun*.8;
      float n=noise(p*5.+vec2(t*.18,-t*.42))*.55+noise(p*13.-t*.25)*.3+fine*.15;
      float crest=sin(p.y*2.5+p.x*.28+t*1.65);
      float ridge=smoothstep(.77,.99,crest)*smoothstep(.36,.66,n)*(.18+nearShore*.65)*smoothstep(.2,1.2,uSwell);
      float coastFoam=nearShore*smoothstep(.38,.66,n+sin(p.y*4.+t)*.10)*.83;
      float obstacle=0.;
      for(int i=0;i<20;i++){
        float d=length(p-uRocks[i].xy)-uRocks[i].z;
        float ring=1.-smoothstep(.04,.55,d);
        float wake=exp(-abs(p.x-uRocks[i].x)*6.)*exp(-abs(p.y-uRocks[i].y-.6)*1.8);
        obstacle=max(obstacle,(ring*.85+wake*.35)*smoothstep(.3,.64,n));
      }
      float foam=clamp(max(max(ridge,coastFoam),obstacle)*uFoam,0.,.96);
      col=mix(col,vec3(.83,.88,.81),foam);
      col+=fine*.016;
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const waterGeo=new THREE.PlaneGeometry(14,10,220,160);waterGeo.rotateX(-Math.PI/2);
const water=new THREE.Mesh(waterGeo,waterMaterial);scene.add(water);
// Vertical water faces share the exact wave equation, keeping the cutaway watertight.
const sidePos=[],sideUv=[];
for(let side=0;side<4;side++)for(let i=0;i<220;i++){
  const point=(u)=>side===0?[-7+14*u,5]:side===1?[7,5-10*u]:side===2?[7-14*u,-5]:[-7,-5+10*u];
  const a=point(i/220),b=point((i+1)/220);
  for(const [p,top] of [[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]]){sidePos.push(p[0],top?0:-1.62,p[1]);sideUv.push(0,top);}
}
const sideGeo=new THREE.BufferGeometry();sideGeo.setAttribute('position',new THREE.Float32BufferAttribute(sidePos,3));sideGeo.setAttribute('uv',new THREE.Float32BufferAttribute(sideUv,2));
const waterSide=new THREE.Mesh(sideGeo,new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,
  vertexShader:common+`varying vec3 p;varying float depth;void main(){p=position;if(uv.y>.5)p.y=wave(p.xz);depth=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:common+`varying vec3 p;varying float depth;void main(){vec3 col=mix(vec3(.026,.10,.115),vec3(.09,.27,.26),pow(depth,2.));col+=noise(p.xz*8.+p.y*2.)*.008;gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>\n#include <colorspace_fragment>}`
}));scene.add(waterSide);

function updatePlay(){ $('play').textContent=playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',playing?'Pause waves':'Play waves');$('play').title=playing?'Pause waves':'Play waves';$('motion-label').textContent=playing?'The tide is moving':'A moment of stillness'; }
$('play').addEventListener('click',()=>{playing=!playing;updatePlay();});
$('swell').addEventListener('input',()=>{uniforms.uSwell.value=Number($('swell').value)/100;$('swell-value').textContent=uniforms.uSwell.value.toFixed(2)+' m';});
$('speed').addEventListener('input',()=>{$('speed-value').textContent=(Number($('speed').value)/100).toFixed(2).replace(/0$/,'')+'×';});
$('foam').addEventListener('click',()=>{uniforms.uFoam.value=1-uniforms.uFoam.value;$('foam').setAttribute('aria-pressed',String(Boolean(uniforms.uFoam.value)));});
$('orbit').addEventListener('click',()=>{controls.autoRotate=!controls.autoRotate;$('orbit').setAttribute('aria-pressed',String(controls.autoRotate));});
$('reset').addEventListener('click',()=>{
  $('swell').value=80;$('speed').value=100;$('swell-value').textContent='0.80 m';$('speed-value').textContent='1.0×';
  uniforms.uSwell.value=.8;uniforms.uFoam.value=1;$('foam').setAttribute('aria-pressed','true');
  controls.autoRotate=false;$('orbit').setAttribute('aria-pressed','false');simTime=0;playing=!reducedMotion;updatePlay();resetCamera();
});
$('about-open').addEventListener('click',()=>$('about').showModal());
$('about-close').addEventListener('click',()=>$('about').close());
$('about').addEventListener('click',(e)=>{if(e.target===$('about')){const r=$('about').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('about').close();}});
function resize(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(host);resize();resetCamera();updatePlay();
document.addEventListener('visibilitychange',()=>{lastTime=0;});
renderer.domElement.addEventListener('webglcontextlost',(event)=>{event.preventDefault();$('error').hidden=false;$('error').textContent='The graphics connection was interrupted. Reload this page to restart the sea.';});
function animate(now){
  requestAnimationFrame(animate);
  const dt=lastTime?Math.min((now-lastTime)/1000,.05):0;lastTime=now;
  if(document.hidden)return;
  if(playing)simTime+=dt*Number($('speed').value)/100;
  uniforms.uTime.value=simTime;controls.update(dt);renderer.render(scene,camera);
}
requestAnimationFrame(animate);
$('loading').classList.add('done');
