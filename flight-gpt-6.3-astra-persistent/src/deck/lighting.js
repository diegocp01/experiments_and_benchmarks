import {caution} from './signals.js';
import * as T from 'three';
import {sunDir} from '../util.js';

// The four probe channels store integrated sky, warm side illumination,
// flight display bounce and short-range visibility. Sample off the surface
// in the direction of its normal to keep opposite sides of a panel distinct.
const preamble=`
uniform highp sampler3D deckVolume;
uniform vec3 eyeLocal;
uniform mat3 viewToRoom;
uniform vec3 windowSun;
uniform float bounceGain;
uniform float failurePulse;
uniform float sunlit;
float paneEdge(vec2 st,float spread){
  vec2 v=1.-smoothstep(vec2(1.-spread),vec2(1.+spread),abs(st));
  return v.x*v.y;
}
float sideLight(vec3 p,vec3 ray,float rough){
  float t=(-1.191-p.x)/min(-.025,ray.x);
  vec3 q=p+t*ray;
  return smoothstep(.02,.55,-ray.x)*smoothstep(-.05,.16,t)*paneEdge((q.yz-vec2(.045,-.243))/vec2(.355,.804),rough);
}
float forwardLight(vec3 p,vec3 ray,float rough){
  float t=(-1.17-p.z)/min(-.03,ray.z);
  vec3 q=p+t*ray;
  vec2 windowUV=vec2(abs(q.x)-.463,q.y-.08)/vec2(.41,.33);
  return smoothstep(.017,.58,-ray.z)*smoothstep(-.09,.13,t)*paneEdge(windowUV,rough);
}
`;
const shaded=`
vec3 pDeck=eyeLocal-viewToRoom*vViewPosition;
vec3 nd=normalize(viewToRoom*normal);
vec3 eyeDeck=normalize(eyeLocal-pDeck);
vec3 reflectDeck=reflect(-eyeDeck,nd);
vec3 voxel=(pDeck+nd*.031+vec3(1.68,1.344,1.596))/vec3(3.36,2.1,3.444);
vec4 lightField=texture(deckVolume,voxel);
lightField*=lightField;
float openness=.17+.83*smoothstep(.095,.886,lightField.a);
float skyEnergy=smoothstep(.014,.42,lightField.r);
float left=smoothstep(.018,.41,lightField.g);
float screenEnergy=smoothstep(.021,.72,lightField.b);
vec3 incidentSky=vec3(.727,.927,1.18)*
       (.273+.75*skyEnergy+.379*screenEnergy+.24*openness);
incidentSky+=vec3(1.,.648,.38)*(.284+left*1.45)*(.72+.28*max(0.,-nd.x))*(.62+.38*sunlit);
incidentSky*=openness;
reflectedLight.indirectDiffuse*=mix(vec3(1.),incidentSky,bounceGain);
reflectedLight.indirectSpecular*=mix(1.,(.221+.684*skyEnergy)*openness,bounceGain);
float rimLight=pow(1.-max(.0,dot(eyeDeck,nd)),4.);
float spread=.082+roughnessFactor*1.13;
float windshield=forwardLight(pDeck,reflectDeck,spread);
float window=sideLight(pDeck,reflectDeck,spread);
float glancing=pow(max(.0,dot(reflectDeck,windowSun)),mix(86.,3.7,roughnessFactor));
float ember=(.062+.65*rimLight)*(.27+.73*left)*(.39+.61*openness);
float gloss=1.-roughnessFactor;
vec3 reflections=vec3(1.,.462,.174)*window*(.54+gloss*2.3+glancing*.67)*ember;
reflections+=vec3(.472,.553,.684)*windshield*ember*(.19+gloss*1.3);
reflections+=vec3(1.,.519,.211)*glancing*window*gloss*.22;
vec3 localBounce=diffuseColor.rgb*(vec3(.027,.048,.089)*screenEnergy+vec3(.093,.059,.025)*left);
// Broad golden reflection from the nearby sunlit window sill.
vec3 toPillar=normalize(vec3(-1.19,.072,-.442)-pDeck);
vec3 halfSide=normalize(eyeDeck+toPillar);
float sideSpec=pow(max(.0,dot(halfSide,nd)),mix(11.,122.,gloss));
reflections+=vec3(.416,.197,.066)*sideSpec*left*(.38+1.61*gloss);
float sideReach=smoothstep(.686,1.009,-pDeck.x)*smoothstep(.68,.99,nd.y)*rimLight;
sideReach*=smoothstep(.062,.0071+0.082,abs(pDeck.z+.941))*.17+.42;
sideReach*=.325+.81*max(.0,nd.x);
sideReach+=.32*exp(-abs(pDeck.z+.788)*29.)*left*rimLight;
reflections+=vec3(.457,.226,.086)*sideReach;
// The brightest band of the side window grazes the edge of the pad.
vec3 toSide=normalize(vec3(-1.2,.174,-.339)-pDeck);
float edge=pow(1.-clamp(dot(eyeDeck,nd),.0,1.),1.8);
float contact=max(.0,dot(nd,normalize(vec3(-.86,.47,.38))));
float exposure=left*openness*(.36+.64*sunlit);
float worn=(.26+1.412*gloss)*openness;
vec3 amber=vec3(1.,.389,.106);
float beam=0.;
#if NUM_DIR_LIGHTS > 0
  // The directional sun is the final direct light in the Three.js
  // lighting loop. Its colour already includes the cockpit shadow map.
  beam=smoothstep(.134,2.279,directLight.color.r);
#endif
float gleam=pow(max(0.,dot(normalize(eyeDeck+toSide),nd)),13.+64.*gloss);
reflections+=amber*gleam*(.067+gloss*.497)*(.12+.88*exposure);
float top=smoothstep(.605,.981,-pDeck.x)*smoothstep(-.371,-.222,pDeck.y)*(1.-smoothstep(-.19,-.154,pDeck.y));
vec2 sidePop=pDeck.xz-vec2(-1.102,-.838);
sidePop-=.42*(eyeLocal.xz+vec2(.48,-.09))+.274*(windowSun.xz-vec2(-.99,.145));
sidePop.y+=.21*sidePop.x;
sidePop*=vec2(6.4,11.1);
float roll=1./(1.+dot(sidePop,sidePop));
float sheen=1.;
#ifdef USE_NORMALMAP
  vec2 variance=texture2D(normalMap,vNormalMapUv).rg-vec2(.474,.497);
  sheen=clamp(.825+11.31*variance.x-7.96*variance.y,.207,2.24);
  #ifdef SIDE_WELT
    float speck=texture2D(shoulderMap,shoulderUv).r;
    sheen*=clamp(1.+(speck-.717)*4.1,.33,1.63);
  #endif
#endif
float wash=(.19+.81*beam)*smoothstep(-.07,.184,nd.y)*(.37+.63*left);
reflections+=amber*(top*edge*worn*(.21+roll*3.48)*wash*(.245+1.72*contact)*sheen);
reflectedLight.indirectDiffuse+=diffuseColor.rgb*amber*.76*exposure*contact;
// A local light reflected from the pilot side on the stems and caps
// of the thrust levers, and the front edge of the control column.
float low=smoothstep(-.92,-.521,pDeck.y)*(1.-smoothstep(-.463,-.289,pDeck.y));
float skyEdge=smoothstep(.034,.47,-nd.x)*(.24+.76*max(.0,nd.y))*skyEnergy;
float kicker=pow(max(.0,dot(nd,normalize(vec3(-.832,.53,.159)))),5.8);
float shine=pow(max(.0,dot(reflectDeck,normalize(vec3(-.721,.617,-.358)))),13.);
reflections+=amber*low*(kicker*(.047+.373*skyEdge)+.175*shine)*(.34+.66*sunlit)*worn;
// Warm lamps rake the switches beneath the coaming. Reflect their two
// separate colours in the brightwork of the warning frame and yoke.
vec3 lamp=vec3(.632*sign(pDeck.x),-.312,-.804)-pDeck;
float range2=dot(lamp,lamp);
if(range2<.46){
  vec3 L=normalize(lamp+vec3(.0,.0,.003));
  float tint=clamp(.5-lamp.x*19.,.0,1.);
  vec3 filament=mix(vec3(1.,.104,.016),vec3(1.,.469,.042),tint);
  float spill=1./(1.+range2*315.);
  float bevel=.28+.72*max(.0,dot(nd,L));
  float shine=pow(max(0.,dot(normalize(eyeDeck+L),nd)),8.+59.*gloss);
  float lens=pow(max(.0,dot(reflectDeck,L)),16.);
  float flicker=failurePulse*.52*spill*(1.-smoothstep(.19,.46,range2));
  reflectedLight.indirectDiffuse+=filament*flicker*(2.52*bevel*diffuseColor.rgb+.016);
  reflections+=filament*flicker*(.157+2.19*shine+1.7*lens)*(.52+.71*gloss);
}
reflectedLight.indirectSpecular+=bounceGain*(reflections*(.49+.51*sunlit)+localBounce)*openness;

`;

export function deckLighting(root){
  const u={deckVolume:{value:null},eyeLocal:{value:new T.Vector3()},viewToRoom:{value:new T.Matrix3()},
    windowSun:{value:new T.Vector3()},bounceGain:{value:1},failurePulse:{value:0},sunlit:{value:1}};
  const ready=fetch('./deck/irradiance.bin.gz').then(async response=>{
    const source=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const texture=new T.Data3DTexture(new Uint8Array(source),120,75,123);
    texture.minFilter=texture.magFilter=T.LinearFilter;
    texture.format=T.RGBAFormat;texture.type=T.UnsignedByteType;
    texture.unpackAlignment=1;texture.needsUpdate=true;
    u.deckVolume.value=texture;
  });
  const applied=new Set();
  root.traverse(m=>{
    const material=m.material;
    if(!material?.isMeshStandardMaterial||applied.has(material))return;
    const prepare=material.onBeforeCompile;
    const key=material.customProgramCacheKey()+' / deck irradiance 1';
    material.onBeforeCompile=(shader,renderer)=>{
      prepare.call(material,shader,renderer);
      Object.assign(shader.uniforms,u);
      shader.fragmentShader=preamble+shader.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+shaded);
    };
    material.customProgramCacheKey=()=>key;
    applied.add(material);
  });
  const inv=new T.Matrix4(),local=new T.Matrix4();
  return {ready,u,update(s,cam){
    root.updateWorldMatrix(true,false);
    inv.copy(root.matrixWorld).invert();
    u.eyeLocal.value.copy(cam.position).applyMatrix4(inv);
    u.viewToRoom.value.setFromMatrix4(local.multiplyMatrices(inv,cam.matrixWorld));
    u.windowSun.value.copy(sunDir).transformDirection(inv);
    u.failurePulse.value=caution(s);
  }};
}
