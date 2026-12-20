import {fabricFinish} from './textiles.js';
import {surface,living,portrait} from './portrait.js';
import * as T from 'three';
import { starboardShades } from './shell.js';
import { rowShader } from './rows.js';
import {indirectGLSL} from './indirect.js';
import {tissueMark} from '../render/scatter.js';

// The hero shadow map resolves the hands, seat edges and loose hair. On
// long sight lines solve the pressure pane intersection in aircraft space
// for every row. Fade out the expensive caster result inside its border.
// This affects only the solar source, so the incident flash is independent.
const apertures=`
float cabinTransmission(vec3 viewPt,vec3 viewRay,float closeShadow){
  vec3 p=(cabView*vec4(viewPt,1.)).xyz;
  float along=abs(p.z+6.53);
  float fade=smoothstep(1.57,2.386,along);
  if(fade<=.001)return closeShadow;
  vec3 L=mat3(cabView)*viewRay;
  float distanceToSide=(p.x+1.864)/max(.166,-L.x);
  vec3 hit=p+L*distanceToSide;
  // Clip the ray to the same rounded aperture as the pressure liner.
  vec2 pane=vec2(mod(hit.z+6.4+.3205,.641)-.3205,hit.y-.65);
  vec2 uv=abs(pane)/vec2(.181,.226);
  float width=.05+.086*distanceToSide;
  float cover=pow(uv.x,2.8)+pow(uv.y,2.8);
  float beam=1.-smoothstep(1.-width,1.+width,cover);
  // Seat backs and heads intercept an increasing solid angle across
  // the row. Leave only a sliver of the beam at the opposite windows.
  float clear=mix(.14,1.,smoothstep(.36,.855,p.y));
  float pass=.095+.927*exp(-.93*max(.0,distanceToSide-.277))*(.26+.74*clear);
  return mix(closeShadow,beam*pass,fade);
}`;
const lightProgram=T.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= ([^;\n]*getShadow\( directionalShadowMap[^;\n]*);/,
  'directLight.color *= cabinTransmission(-vViewPosition,directLight.direction,($1));'
);

// All distances in the light transfer approximation are in aircraft space.
// A warm narrow cove bounces into the ceiling. Windows act as broad, diffuse
// side lights. Direct sunlight and the failure flash stay in the live light rig.
const transfer=`
  vec3 cabinP=(cabView*vec4(-vViewPosition,1.)).xyz;
  vec3 cabinN=mat3(cabView)*normal;
  float wall=abs(cabinP.x),zWindow=mod(cabinP.z+6.4+.3205,.641)-.3205;
  float zSeat=mod(cabinP.z+6.292+.396,.792)-.396;
  float hSeat=clamp(.525+.6*(cabinP.y+.08),.23,1.);
  float cushion=1.-.32*(1.-smoothstep(.0,.16,abs(zSeat-.09)))*(1.-smoothstep(.7,.89,cabinP.y));
  float heightFade=hSeat*cushion;
  vec3 port=vec3(-1.86,.654,-zWindow)-vec3(cabinP.xy,0.);
  vec3 starboard=vec3(1.86,.654,-zWindow)-vec3(cabinP.xy,0.);
  float portLight=(.33+.67*max(dot(cabinN,normalize(port)),0.))/(1.+dot(port,port)*2.3);
  float rightLight=(.18+.82*max(dot(cabinN,normalize(starboard)),0.))/(1.+dot(starboard,starboard)*2.9);
  float coveDist=length(vec2(wall-.51,cabinP.y-1.65));
  float cove=1./(1.+110.*coveDist*coveDist);
  float valance=1./(1.+96.*pow(abs(wall-.65),2.)+159.*pow(abs(cabinP.y-1.034),2.));
  float bounce=.12/(1.+20.*pow(abs(wall-1.55),2.)+85.*pow(abs(cabinP.y-1.055),2.));
  float ceiling=1.-smoothstep(.0,.3,abs(cabinP.y-1.68));
  float overhead=smoothstep(.956,1.047,cabinP.y);
  float valanceHeight=smoothstep(.922,1.05,cabinP.y)*(1.-smoothstep(1.286,1.51,cabinP.y));
  float bins=valanceHeight*smoothstep(.32,.578,wall);
  float bayCentre=mod(cabinP.z+6.4+.3205,1.282)-.641;
  float seamShadow=1.-smoothstep(.0,.038,.641-abs(bayCentre));
  float gutter=1.-smoothstep(0.,.069,abs(cabinP.y-1.061));
  float occlusion=1.-.24*bins-.18*overhead-.051*seamShadow*bins-.141*gutter;
  heightFade*=occlusion;
  vec3 transmitted=vec3(0.);
  if(cabinP.x>.13) {
    // Match each diffuse area source to the actual lowered shade. Fade
    // smoothly toward the adjacent source rather than stepping at the seam.
    const float levels[11]=float[11](${starboardShades.map(a=>a.toFixed(3)).join(',')});
    float cell=(cabinP.z+6.4)/.641;
    int slot=int(mod(floor(cell+.5),11.));
    float shade=levels[slot];
    float edgeBlend=1.-smoothstep(.12,.32,abs(zWindow));
    float closed=smoothstep(.868-.434*shade-.064,.868-.434*shade+.096,cabinP.y);
    float cutoff=shade*.62+.38*closed;
    float windowFalloff=1.-smoothstep(.16,.99,1.78-cabinP.x);
    float shadow=1.-smoothstep(.0,.21,abs(zSeat+.108));
    shadow*=1.-smoothstep(.657,.98,cabinP.y);
    float recess=smoothstep(1.37,1.78,cabinP.x);
    float overhang=smoothstep(.808,1.04,cabinP.y)*(1.-smoothstep(1.046,1.1,cabinP.y));
    float lightPatch=.18+edgeBlend*(.82-.78*cutoff);
    float fold=clamp(1.-recess*(.47*shadow+.35*overhang+.29*(1.-lightPatch)),.42,1.);
    heightFade*=fold;
    rightLight*=1.-edgeBlend*cutoff*.92;
    transmitted=vec3(.203,.255,.327)*windowFalloff*lightPatch*(1.-.75*overhang);
    transmitted*=1.-smoothstep(.87,1.155,cabinP.y);
    transmitted+=vec3(.215,.14,.085)*recess*(1.-smoothstep(.004,.055,abs(cabinP.y-1.009)));
  }
  reflectedLight.indirectDiffuse*=vec3(.80,.715,.626)*heightFade;
  reflectedLight.indirectSpecular*=vec3(.65,.55,.485)*heightFade;
  vec3 areaRadiance=vec3(.41,.261,.168)*portLight+vec3(.158,.163,.209)*rightLight+transmitted;
  areaRadiance+=vec3(1.,.565,.241)*(cove*1.63+bounce*2.27+.025+ceiling*.118+.389*valance);
  // Light off the port-side reveal reaches the aisle and the seat shoulders.
  // Large, soft skylight from the other side lifts the profiles against it.
  float forwardPatch=.41+.59*(1.-smoothstep(.0,.3,abs(zWindow-.011)));
  float rimSource=max(0.,dot(cabinN,vec3(.898,.393,.184)));
  float chairTop=smoothstep(.54,.775,cabinP.y)*(1.-smoothstep(.924,1.038,cabinP.y));
  float portFalloff=1./(1.+.74*pow(abs(1.64+cabinP.x),2.));
  areaRadiance+=vec3(.167,.098,.052)*forwardPatch*portFalloff*(.22+.78*chairTop);
  areaRadiance+=vec3(.261,.202,.166)*rimSource*chairTop*(.46+.54*forwardPatch);
  areaRadiance+=vec3(.097,.071,.041)*chairTop*max(0.,cabinN.y);
  float halo=1./(1.+618.*pow(abs(wall-.61),2.)+1438.*pow(abs(cabinP.y-1.075),2.));
  areaRadiance+=vec3(.468,.262,.102)*halo*(1.-.56*seamShadow);
  // Recessed reading lamps above the book and the opposite aisle seat.
  float lampDrop=clamp(1.03-cabinP.y,.0,.95);
  vec2 lampOffset=cabinP.x<0.?vec2(-1.126,-5.70):vec2(.876,-6.497);
  lampOffset+=vec2(cabinP.x<0.?-.52:-.41,-.29)*lampDrop;
  float lightPool=(1.-smoothstep(.046,.061+.36*lampDrop,length(cabinP.xz-lampOffset)))*smoothstep(.02,.24,lampDrop);
  areaRadiance+=vec3(.294,.227,.151)*lightPool*(.21+.79*max(.0,dot(cabinN,vec3(.436,.871,.231))));
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*areaRadiance*heightFade;
  // A small specular catch from the linear ceiling lamps.
  vec3 localR=mat3(cabView)*reflect(-normalize(vViewPosition),normal);
  vec2 toStrip=vec2(sign(cabinP.x)*.5-cabinP.x,1.64-cabinP.y);
  float stripReflect=pow(max(0.,dot(normalize(localR.xy),normalize(toStrip))),64.);
  reflectedLight.indirectSpecular+=vec3(.048,.031,.017)*stripReflect*(1.-roughnessFactor)*heightFade;
`;

const moulding=`
  #ifdef USE_ROUGHNESSMAP
    // Molded thermoplastic has a tiny, matte stipple. The same wear map
    // dulls the specular response and picks up fibres in the recesses.
    diffuseColor.rgb *= .724 + .304 * texelRoughness.g;
  #endif
`;
// Small transparent tumbler. The meniscus and its moving window reflection
// share the liquid's actual normal as the aircraft changes acceleration.
const serving={
  spectacles:`
    // Ray from the curved lens to the window bay or the overhead strip.
    // The view-dependent coating is weak head-on and bright at grazing.
    float angle=clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.);
    float travel=(1.855-sign(localR.x)*cabinP.x)/max(abs(localR.x),.03);
    vec2 atWall=cabinP.yz+localR.yz*travel;
    vec2 offset=vec2(atWall.x-.654,mod(atWall.y+6.4+.3205,.641)-.3205);
    float border=length(max(abs(offset)-vec2(.146,.105),.0));
    float pane=(1.-smoothstep(.026,.117,border))*(1.-smoothstep(1.8,4.2,travel));
    float toLight=(1.06-cabinP.y)/max(.026,localR.y);
    float band=abs(abs(cabinP.x+toLight*localR.x)-.624);
    float glow=(1.-smoothstep(.012,.061,band))*smoothstep(.027,.12,localR.y);
    float coating=.035+.42*pow(angle,3.4);
    diffuseColor.a=.053+coating+.055*pane+.108*glow;
    reflectedLight.directDiffuse*=.059;
    reflectedLight.indirectDiffuse*=.13;
    reflectedLight.indirectSpecular+=vec3(.042,.081,.107)*(.68+angle)+vec3(.316,.398,.533)*pane+vec3(.71,.48,.30)*glow;
  `,
  cup:`
    float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
    float groove=1.-smoothstep(.0,.00044,abs(mod(cupP.y+.001,.004)-.002));
    groove*=1.-smoothstep(.018,.025,abs(cupP.y+.011));
    float sheen=pow(max(0.,dot(normalize(localR.xz),normalize(port.xz))),34.);
    float lamp=pow(max(0.,dot(normalize(localR.xy),normalize(toStrip))),43.);
    diffuseColor.a=.086+.25*pow(grazing,2.)+.124*groove+.29*sheen;
    reflectedLight.indirectSpecular+=vec3(1.,.888,.698)*(sheen*.89+lamp*.44+groove*.142);
  `,
  tea:`
    float thin=1.-abs(dot(normal,normalize(vViewPosition)));
    float nearTop=smoothstep(-.025,.023,cupP.y);
    reflectedLight.indirectDiffuse+=vec3(.125,.031,.005)*nearTop*(.41+.59*thin);
  `,
  liquid:`
    float r=length(cupP.xy)/.0323;
    float meniscus=smoothstep(.86,.992,r);
    vec2 waves=vec2(sin(294.*r*.0323-4.7*teaClock),sin(420.*cupP.y+4.17*teaClock));
    vec3 slope=localR+vec3(-cupP.x,0.,cupP.y)*meniscus*12.+.005*vec3(waves.x,0.,waves.y);
    float spec=dot(normalize(slope),normalize(port));
    float frame=1.-smoothstep(.181,.429,length(normalize(slope)-normalize(port)));
    float golden=smoothstep(.04,1.,r)*smoothstep(-.029,.023,cupP.x);
    reflectedLight.indirectSpecular+=vec3(.26,.066,.013)*golden+.052*vec3(.592,.655,.753)*(1.-r);
    reflectedLight.indirectSpecular+=vec3(.73,.657,.542)*(frame+.24*pow(max(0.,spec),112.));
    reflectedLight.indirectSpecular+=vec3(.243,.192,.121)*meniscus*(.57+.43*localR.y);
    // Project the ray into the underside of the service unit. The bright
    // strip bends at the meniscus and moves with the two sloshing axes.
    vec2 hit=cabinP.xz+slope.xz*(1.034-cabinP.y)/max(.081,slope.y);
    float bar=1.-smoothstep(.005,.023,abs(hit.x+1.525));
    float trim=1.-smoothstep(.004,.018,abs(abs(hit.y+6.538)-.105));
    float panel=1.-smoothstep(.098,.116,abs(hit.y+6.538));
    float grille=1.-smoothstep(.018,.029,length(hit-vec2(-1.126,-6.576)));
    float cool=.028*(1.-panel)+.009*panel*(1.-grille);
    reflectedLight.indirectSpecular+=vec3(.55,.68,.85)*cool+vec3(.44,.33,.218)*bar+vec3(.046,.040,.032)*trim;
  `
};

// A moving crew member samples the same fixed field as the deck panels.
// No human silhouette is baked into that field, so the pose is unrestricted.
const crewTransfer=`
  vec3 cabinP=(cabView*vec4(-vViewPosition,1.)).xyz;
  vec3 cabinN=normalize(mat3(cabView)*normal);
  vec3 port=vec3(-1.21,.106,-.406)-cabinP;
  vec2 toStrip=vec2(.48,.397)-cabinP.xy;
  float portLight=.65+.35*max(.0,-cabinN.x);
  vec4 probe=vec4(.43,.4,.14,.91);
  #ifdef DECK_VOLUME
    vec3 voxel=(cabinP+cabinN*.019+vec3(1.68,1.344,1.596))/vec3(3.36,2.1,3.444);
    probe=texture(deckVolume,voxel);
    probe*=probe;
  #endif
  float exposure=.26+.74*smoothstep(.074,.796,probe.a);
  float left=smoothstep(.021,.43,probe.g);
  float sky=smoothstep(.011,.42,probe.r);
  float screen=smoothstep(.019,.62,probe.b);
  vec3 skylight=vec3(.673,.818,1.)*(.51+.89*sky);
  vec3 lateral=vec3(1.,.655,.43)*(.24+left*1.21)*portLight;
  reflectedLight.indirectDiffuse*=exposure*(skylight+lateral+vec3(.126,.271,.317)*screen);
  reflectedLight.indirectSpecular*=exposure*(.31+.62*sky);
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*exposure*(vec3(.067,.108,.157)*screen+vec3(.064,.044,.029)*left);
`;

export function lightCabin(root,deck=null,volume=null) {
  const view={value:new T.Matrix4()},subsample={value:new T.Vector2(0,1)};
  const processed=new Set();
  root.traverse(object=>{
    const m=object.material;
    if(!m?.isMeshStandardMaterial||processed.has(m))return;
    processed.add(m);
    const person=!!object.isSkinnedMesh;
    const optic=m.userData.optic;
    m.envMapIntensity=.4;
    const mode=deck?(deck.u?.deckVolume?'deck-volume-':'deck-'):'';
    m.customProgramCacheKey=()=>mode+(person?'skin-light':m.userData.pivots?'rows-light':optic||'room-light');
    m.onBeforeCompile=shader=>{
      shader.uniforms.cabView=view;
      if(volume){
        shader.uniforms.cabinVolume=volume;
        shader.fragmentShader='uniform highp sampler3D cabinVolume;\n'+apertures+'\n'+
          shader.fragmentShader.replace('#include <lights_fragment_begin>',lightProgram);
      }
      if(deck)shader.fragmentShader='#define CREW_MEMBER\n'+shader.fragmentShader;
      if(deck?.u?.deckVolume) {
        shader.uniforms.deckVolume=deck.u.deckVolume;
        shader.fragmentShader='#define DECK_VOLUME\nuniform highp sampler3D deckVolume;\n'+shader.fragmentShader;
      }
      if(m.userData.pivots)rowShader(shader,m.userData.pivots);
      if(optic) {
        if(optic==='liquid')shader.uniforms.teaClock=m.userData.clock;
        shader.vertexShader='varying vec3 cupP;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\n cupP=position;');
        shader.fragmentShader='varying vec3 cupP; uniform float teaClock;\n'+shader.fragmentShader;
      }
      if(person){
        portrait(shader,m,deck,subsample);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+tissueMark);
      }
      shader.fragmentShader='uniform mat4 cabView;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(person?surface:moulding))
        .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+(deck?crewTransfer:transfer)+
          (volume?indirectGLSL:'')+(person?living+reflectedSkin:serving[optic]||''));
      if(!deck)fabricFinish(shader,m,person);
    };
  });
  return camera=>{
    if(!camera)return;
    subsample.value.set(camera.userData.lensPhase||0,camera.userData.samples||1);
    const room=deck?.room||root;
    room.updateWorldMatrix(true,false);
    view.value.copy(room.matrixWorld).invert().multiply(camera.matrixWorld);
  };
}

const reflectedSkin=`
  if(face){
    #ifdef CREW_MEMBER
      // A cool windscreen and the officer's light uniform give the cheeks
      // a second broad source, visible even inside the captain's shadow.
      float front=max(.0,dot(cabinN,vec3(-.416,.237,-.878)));
      float shoulder=max(.0,dot(cabinN,vec3(.133,-.978,-.158)));
      float collar=smoothstep(-.068,.046,cabinP.y);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*collar*(vec3(.164,.231,.318)*front+vec3(.157,.111,.078)*shoulder+.051);
      reflectedLight.indirectSpecular+=vec3(.009,.014,.024)*front*collar;
    #else
      // Attenuation through the two acrylic pressure panes and the
      // scratch guard. Keep the cool sky distinct from the warm beam.
      float closeLight=smoothstep(.353,.938,-cabinP.x);
      reflectedLight.directDiffuse*=mix(vec3(.917),vec3(.629,.672,.759),closeLight);
      reflectedLight.directSpecular*=mix(.812,.62,closeLight);
      float openSide=max(.0,dot(cabinN,vec3(.392,.584,-.711)));
      reflectedLight.indirectDiffuse+=vec3(.039,.067,.109)*openSide*diffuseColor.rgb;
    #endif
  }
`;
