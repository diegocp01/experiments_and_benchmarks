import * as THREE from 'three';

// Wind chop too small for any solver grid. One spectrum tile is drawn at four
// scales, each moving at the phase speed of its own wavelength, so short waves
// lag behind long ones. It sets the sparkle of the sun and bends light into caustics.
export const CHOP_LAYERS=[
 {size:13.7,slope:.05,offset:[.13,.71],velocity:[1.9,.38]},
 {size:5.3,slope:.082,offset:[.57,.29],velocity:[1.25,-.42]},
 {size:2.03,slope:.075,offset:[.81,.47],velocity:[.8,.3]},
 {size:.79,slope:.052,offset:[.31,.93],velocity:[.5,-.24]},
];
const layerUv=(i,where)=>`(${where}-uChopPhase[${i}])/${CHOP_LAYERS[i].size.toFixed(3)}+vec2(${CHOP_LAYERS[i].offset.map(v=>v.toFixed(2)).join(',')})`;
const layerValue=(i,sample)=>`{vec3 t=${sample};sum+=vec3(t.xy*${CHOP_LAYERS[i].slope.toFixed(3)},t.z*${(CHOP_LAYERS[i].slope*CHOP_LAYERS[i].size).toFixed(4)});}`;
// xy: world slope. z: height. The fragment version keeps its mip footprint a little
// sharper than the pixel so the finest wavelets still flash in the sun.
export const CHOP_GLSL=`
uniform sampler2D uChop;uniform vec2 uChopPhase[4];
vec3 chopFine(vec2 xz){vec3 sum=vec3(0.);
 ${CHOP_LAYERS.map((_,i)=>layerValue(i,`texture2D(uChop,${layerUv(i,'xz')},-.75).xyz`)).join('\n ')}
 return sum;}
vec3 chopCoarse(vec2 xz){vec3 sum=vec3(0.);
 ${CHOP_LAYERS.slice(0,3).map((_,i)=>layerValue(i,`textureLod(uChop,${layerUv(i,'xz')},${i?'1.':'2.'}).xyz`)).join('\n ')}
 return sum;}
`;

const SPECTRUM_WAVES=140;
// The waves that make the caustic web: lengths whose focal distance suits this depth,
// from every direction, each running at its true deep-water speed so the web boils
// the way real sea light does. Shorter wavelets overshoot the bed and only blur it.
const CAUSTIC_WAVES=(()=>{
 let seed=9127;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const waves=[],count=30;
 for(let i=0;i<count;i++){
  const length=.6+Math.pow(random(),1.3)*1.8,k=2*Math.PI/length,angle=random()*Math.PI*2;
  waves.push(new THREE.Vector4(k*Math.cos(angle),k*Math.sin(angle),.082*Math.sqrt(2/count)*(.7+.6*random()),random()*Math.PI*2));
 }
 return waves;
})();
function buildSpectrum(){
 // Integer wavevectors tile exactly. Waves mostly run onshore, with a wide spread.
 let seed=4177;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const waves=[];let variance=0;
 while(waves.length<SPECTRUM_WAVES){
  const k=3+Math.pow(random(),2.2)*62,angle=(random()-.5)*2*Math.PI;
  if(random()>Math.pow(Math.cos(angle/2),4)+.08)continue;
  const n=Math.round(k*Math.cos(angle)),m=Math.round(k*Math.sin(angle)),size=Math.hypot(n,m);
  if(size<2)continue;
  const slope=Math.pow(size,-.85);
  waves.push(new THREE.Vector4(n,m,slope,random()*Math.PI*2));variance+=.5*slope*slope;
 }
 return {waves,scale:1/Math.sqrt(variance)};
}
const CHOP_SYNTH=`
uniform vec4 uWaves[${SPECTRUM_WAVES}];uniform float uScale;varying vec2 vUv;
void main(){
 vec2 slope=vec2(0.);float height=0.;
 for(int i=0;i<${SPECTRUM_WAVES};i++){
  vec4 w=uWaves[i];float size=length(w.xy),phase=6.2831853*dot(w.xy,vUv)+w.w;
  // Slopes are stored in tile units; the matching height integrates each one.
  slope+=w.z*w.xy/size*cos(phase);height+=w.z/size*sin(phase)/6.2831853;
 }
 gl_FragColor=vec4(slope*uScale,height*uScale,1.);
}`;

// The network foam drifts toward as it ages: bubbles gather along cell walls,
// which is what makes real foam into lace. RG: direction up the distance field,
// B: distance to the nearest wall, A: fine bubble speckle.
const FOAM_WEB=`
varying vec2 vUv;
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 cells(vec2 uv,float n){
 vec2 p=uv*n,i=floor(p),f=p-i;float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 o=vec2(x,y),c=o+hash2(mod(i+o,n)+n)-f;float d=dot(c,c);
  if(d<a){b=a;a=d;}else if(d<b)b=d;
 }
 return sqrt(vec2(a,b));
}
const float TAU=6.2831853;
float field(vec2 uv){
 vec2 warp=.018*vec2(sin(TAU*(3.*uv.y+2.*uv.x))+.5*sin(TAU*(7.*uv.x-4.*uv.y)),sin(TAU*(3.*uv.x-uv.y))+.5*sin(TAU*(5.*uv.y+6.*uv.x)));
 vec2 a=cells(uv+warp,17.),b=cells(uv+warp*.6,47.);
 return min(a.y-a.x,(b.y-b.x)+.09);
}
void main(){
 float e=1./1024.,c=field(vUv);
 vec2 g=vec2(field(vUv+vec2(e,0.))-field(vUv-vec2(e,0.)),field(vUv+vec2(0.,e))-field(vUv-vec2(0.,e)))/(2.*e);
 vec2 s=cells(vUv,160.);
 gl_FragColor=vec4(g/(length(g)+1.),c,s.y-s.x);
}`;

export function buildDetail({renderer,makeRT,pass,run}){
 const tileOptions={type:THREE.HalfFloatType,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,anisotropy:Math.min(8,renderer.capabilities.getMaxAnisotropy())};
 const chop=makeRT(1024,1024,tileOptions),web=makeRT(1024,1024,tileOptions);
 const {waves,scale}=buildSpectrum();
 run(pass(CHOP_SYNTH,{uWaves:{value:waves},uScale:{value:scale}}),chop);
 run(pass(FOAM_WEB,{}),web);
 const phase=CHOP_LAYERS.map(()=>new THREE.Vector2());
 return {chop:chop.texture,web:web.texture,phase,
  update(time){CHOP_LAYERS.forEach((layer,i)=>phase[i].set(layer.velocity[0]*time,layer.velocity[1]*time));}};
}

// Real caustics. Every point of the live water surface refracts a sun ray down to
// the bed; where the surface focuses rays, more surface area lands on the same spot
// of bed. Additive blending lets folded sheets of light sum into the bright web.
const CAUSTIC_VERT=`
uniform sampler2D uDisplay,uDisplayNormal;uniform vec3 uSun;uniform vec2 uWorld;varying vec2 vOld,vTexUv;varying float vDepth;
uniform vec4 uWaves[${CAUSTIC_WAVES.length}];uniform float uTime;
void main(){
 vec2 at=position.xy;vTexUv=at;
 vec4 d=textureLod(uDisplay,at,0.);vec3 n=textureLod(uDisplayNormal,at,0.).xyz;
 vec2 world=vec2((at.x-.5)*uWorld.x,(.5-at.y)*uWorld.y);
 vec2 chop=vec2(0.);
 for(int i=0;i<${CAUSTIC_WAVES.length};i++){vec4 w=uWaves[i];float k=length(w.xy);chop+=w.z*w.xy/k*cos(dot(w.xy,world)-sqrt(7.2*k)*uTime+w.w);}
 float depth=max(d.x-d.z,0.);vDepth=depth;
 vec3 calm=refract(-uSun,vec3(0.,1.,0.),.75),bent=refract(-uSun,normalize(n),.75),rippled=refract(-uSun,normalize(vec3(-chop.x,1.,-chop.y)),.75);
 vec2 straight=calm.xz/-calm.y;
 // The big waves bend light over the true depth. The ripples get one fixed throw instead,
 // which holds them at focus: the web stays crisp over any floor, deep or shallow, where
 // real ripples this gentle would only focus far below this little depth.
 vec2 hit=world+straight*depth+(bent.xz/max(-bent.y,.25)-straight)*depth*.8+(rippled.xz/max(-rippled.y,.25)-straight)*6.*smoothstep(0.,.3,depth);
 vOld=world;
 gl_Position=vec4(hit.x/uWorld.x*2.,-hit.y/uWorld.y*2.,0.,1.);
}`;
const CAUSTIC_FRAG=`
uniform sampler2D uFoamSplat;uniform float uTexelArea;varying vec2 vOld,vTexUv;varying float vDepth;
void main(){
 float area=abs(dFdx(vOld.x)*dFdy(vOld.y)-dFdx(vOld.y)*dFdy(vOld.x))/uTexelArea;
 // Foam on the surface shades the bed beneath it.
 float open=1.-.75*smoothstep(.2,.6,texture2D(uFoamSplat,vTexUv).r);
 gl_FragColor=vec4(min(area,6.)*open*smoothstep(0.,.05,vDepth),0.,0.,1.);
}`;
export function buildCaustics({renderer,Ns,Nw,L,W,shared}){
 const w=Ns*2,h=Nw*2,target=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
 const positions=new Float32Array(Ns*Nw*3),indices=new Uint32Array((Ns-1)*(Nw-1)*6);
 for(let j=0;j<Nw;j++)for(let i=0;i<Ns;i++){const k=3*(j*Ns+i);positions[k]=(i+.5)/Ns;positions[k+1]=(j+.5)/Nw;}
 for(let j=0,n=0;j<Nw-1;j++)for(let i=0;i<Ns-1;i++){const a=j*Ns+i,b=a+1,c=a+Ns,d=c+1;indices.set([a,b,d,a,d,c],n);n+=6;}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setIndex(new THREE.BufferAttribute(indices,1));
 const material=new THREE.ShaderMaterial({vertexShader:CAUSTIC_VERT,fragmentShader:CAUSTIC_FRAG,side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:true,
  blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,
  uniforms:{uDisplay:shared.uDisplay,uDisplayNormal:shared.uDisplayNormal,uSun:shared.uSun,uWorld:{value:new THREE.Vector2(L,W)},uWaves:{value:CAUSTIC_WAVES},uTime:shared.uTime,uFoamSplat:shared.uFoamSplat,uTexelArea:{value:L/w*W/h}}});
 const scene=new THREE.Scene(),mesh=new THREE.Mesh(geometry,material),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);mesh.frustumCulled=false;scene.add(mesh);
 return {texture:target.texture,render(){
  const clear=new THREE.Color();renderer.getClearColor(clear);const alpha=renderer.getClearAlpha();
  renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.clear();
  const auto=renderer.autoClear;renderer.autoClear=false;renderer.render(scene,camera);renderer.autoClear=auto;
  renderer.setClearColor(clear,alpha);
 }};
}
