import {reliefShader} from './pressing.js'
// Share the scene's existing orthophotos, cloud transmittance and wave texture.
// The near-ground approximation costs one planar intersection per qualifying
// fragment, without building a second set of probes or rendering a scene pass.
export function surfaceLighting(){
  const uniforms={
    fieldPhoto:{value:null},bayPhoto:{value:null},cloudCover:{value:null},
    swellPhoto:{value:null},illumination:{value:[0,1,0]},surfaceTime:{value:0},
    overBay:{value:false}
  }
  function environment(terrain,weather){
    if(!terrain?.fieldT||!terrain?.nearT||!weather?.waveTex||!weather?.shadowTex)return
    Object.assign(uniforms,{
      fieldPhoto:terrain.fieldT,bayPhoto:terrain.nearT,cloudCover:weather.shadowTex,
      swellPhoto:weather.waveTex,illumination:weather.lightDir,surfaceTime:weather.time
    })
    uniforms.overBay.value=true
  }
  return {uniforms,environment}
}

const bayDeclarations=/* glsl */`
uniform sampler2D fieldPhoto;
uniform sampler2D bayPhoto;
uniform sampler2D cloudCover;
uniform sampler2D swellPhoto;
uniform vec3 illumination;
uniform float surfaceTime;
uniform bool overBay;
float textureWeight(vec2 p){
  vec2 edge=abs(p-.5);
  return 1.-smoothstep(.453,.5,max(edge.x,edge.y));
}
`
const baySample=/* glsl */`
#if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
{
  vec3 dir=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);
  float cone=max(material.roughness*material.roughness*.69,
    .65*max(length(dFdx(dir)),length(dFdy(dir))));
  if(overBay && dir.y<-.012){
    vec3 start=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    float distanceToSurface=max(start.y,0.)/(-dir.y);
    vec2 p=start.xz+dir.xz*distanceToSurface;
    vec2 uv=(p+vec2(12288.,4096.))/16384.;
    vec2 apron=(p+vec2(2432.,4096.))/4608.;
    float lod=log2(max(distanceToSurface*cone,.5));
    vec3 base=textureLod(bayPhoto,uv,lod-2.).rgb;
    float airfield=textureWeight(apron);
    if(airfield>.001)base=mix(base,textureLod(fieldPhoto,apron,lod-.585).rgb,airfield);
    vec2 shadow=(p+illumination.xz*1840./illumination.y+surfaceTime*vec2(.9,-5.7))/16400.;
    float sun=1.-.79*textureLod(cloudCover,shadow,max(1.55,lod-3.)).r;
    vec3 ground=base*(vec3(.252,.276,.32)+sun*vec3(.412,.224,.119))*.847;
    // The bay is distinctly greener than the airport pavement in the NAIP
    // mosaic. Fade this estimate over shoals and mixed shoreline texels.
    float water=smoothstep(.017,.056,base.g-base.r)*(1.-smoothstep(.19,.31,base.g));
    if(water>.001){
      vec2 wind=vec2(.6,.8)*surfaceTime;
      vec2 sampleUV=(p+wind*3.15)*.00072;
      vec2 slope=(textureLod(swellPhoto,sampleUV,lod-.5).rg-.5)*.207;
      vec3 reflected=reflect(dir,normalize(vec3(slope.x,1.,slope.y)));
      float nl=clamp(dot(reflected,illumination),0.,1.);
      float spread=.014+min(.1,cone);
      float glint=exp((nl-1.)/spread)*.028/spread;
      float horizon=pow(1.+dir.y,4.);
      vec3 sea=mix(vec3(.021,.057,.075),vec3(.182,.154,.142),horizon);
      ground=mix(ground,sea+vec3(1.,.408,.127)*glint*(.6+.4*sun),water);
    }
    float weight=textureWeight(uv)*smoothstep(.01,.16,-dir.y)*exp(-.000091*distanceToSurface);
    radiance=mix(radiance,ground*envMapIntensity,weight*.87);
  }
}
#endif
`

// Transform the low-frequency slopes in the microfinish texture into the
// local surface basis. Derivatives account for moving flaps and wing flex.
const rolling=/* glsl */`
#ifdef USE_ROUGHNESSMAP
#ifdef ROLLED_METAL
vec3 grainDirection;
#endif
{
  vec3 uEdge=cross(dFdy(-vViewPosition),normal);
  vec3 vEdge=cross(normal,dFdx(-vViewPosition));
  vec2 dx=dFdx(vRoughnessMapUv),dy=dFdy(vRoughnessMapUv);
  vec3 T=dx.x*uEdge+dy.x*vEdge;
  vec3 B=dx.y*uEdge+dy.y*vEdge;
  vec2 slope=(texelRoughness.rb-.502)*surfaceSlope;
  float invScale=inversesqrt(max(1e-24,max(dot(T,T),dot(B,B))));
  normal=normalize(normal+(slope.x*T+slope.y*B)*invScale);
  #ifdef ROLLED_METAL
    grainDirection=normalize(B-normal*dot(normal,B));
  #endif
}
#endif
`
// A second anisotropic GGX lobe follows the brushing direction around the
// lip or across each slat. Three's directional light already contains the
// actual shadow at this fragment when lights_fragment_begin returns.
const grazing=/* glsl */`
#if NUM_DIR_LIGHTS > 0 && defined(ROLLED_METAL)
{
  vec3 V=geometryViewDir,L=directLight.direction,N=geometryNormal;
  vec3 H=normalize(V+L),T=grainDirection,B=cross(N,T);
  float nv=max(.001,dot(N,V)),nl=max(0.,dot(N,L));
  float nh=max(0.,dot(N,H)),vh=clamp(dot(V,H),0.,1.);
  vec2 alpha=vec2(.414,.115)*(.711+material.roughness*1.71);
  vec3 q=vec3(dot(T,H)/alpha.x,dot(B,H)/alpha.y,nh);
  float d=1./max(.0001,PI*alpha.x*alpha.y*pow2(dot(q,q)));
  float visibility=.5/max(.001,nl*length(vec3(alpha*vec2(dot(T,V),dot(B,V)),nv))
    +nv*length(vec3(alpha*vec2(dot(T,L),dot(B,L)),nl)));
  vec3 F=F_Schlick(material.specularColor,material.specularF90,vh);
  vec3 oxide=vec3(1.,.821,.615);
  reflectedLight.directSpecular+=directLight.color*oxide*F*(nl*d*visibility*secondLobe);
  #ifdef ROLLED_LIP
    // The polished rim also catches a long, soft band of the bright
    // aureole around the sun. Distribute it along the tooling marks.
    // The sky is an area source and remains visible across the terminator.
    if(overBay){
      vec2 sampleUV=(cameraPosition.xz+illumination.xz*(1840.-cameraPosition.y)
          /illumination.y+surfaceTime*vec2(.9,-5.7))/16400.;
      float transmission=1.-.79*textureLod(cloudCover,sampleUV,1.55).r;
      float width=clamp(.456+2.6*material.roughness,.769,1.42);
      float response=exp(-pow2(dot(T,H)/.99)-pow2(dot(B,H)/(.466*width)));
      float fine=exp(-pow2(dot(B,H)/(.12*width)));
      float polish=clamp(texelRoughness.a,.13,.9);
      float visible=smoothstep(-.505,.091,dot(N,L))*
                    smoothstep(.041,.79,dot(reflect(-V,N),L));
      // The inner step of the inlet hides much of the sky.
      visible*=(.095+.905*smoothstep(.214,.44,vMapUv.x))*smoothstep(-.06,.207,nv);
      reflectedLight.indirectSpecular+=directionalLights[0].color*vec3(1.,.592,.29)*
          F*(response*visible*transmission*(.923+fine*(1.51+1.47*polish))/width);
    }
  #endif
}
#endif
`
export function finishShader(shader,light,strength,brush=0,lip=false){
  shader.uniforms.surfaceSlope={value:strength}
  Object.assign(shader.uniforms,light.uniforms)
  if(brush>0){
    shader.uniforms.secondLobe={value:brush}
    shader.fragmentShader='#define ROLLED_METAL\nuniform float secondLobe;\n'+shader.fragmentShader
      .replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n'+grazing)
    if(lip){
      nacelleSpace(shader)
      shader.fragmentShader='#define ROLLED_LIP\n'+shader.fragmentShader
        .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+inletReflection)
    }
  }
  shader.fragmentShader=bayDeclarations+'uniform float surfaceSlope;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+rolling)
    .replace('#include <lights_fragment_maps>',`
      // Keep a defined reflection of the sky in the outer polished finish.
      // The broader direct-light lobe still accounts for substrate scatter.
      float substrate=material.roughness;
      material.roughness=max(.081,substrate*.656);
      #include <lights_fragment_maps>
      material.roughness=substrate;
      `+baySample)
}
export function coatedMetal(material,light,strength=.055,brush=0,lip=false){
  material.onBeforeCompile=shader=>{
    finishShader(shader,light,strength,brush,lip)
    reliefShader(shader,material.userData.gauge)
  }
  material.customProgramCacheKey=()=>lip?'airframe-lip':brush>0?'airframe-brushed':material.userData.gauge?'airframe-stamped':'airframe-metal'
  return material
}

// The distant environment map cannot contain the nearby fuselage, pressure
// windows or wing. In the polished barrel, intersect the reflected view ray
// with those large local surfaces analytically. Work in nacelle coordinates
// for precision on a ten-kilometre approach. No extra scene pass required.
const varyings=/* glsl */`
varying vec3 vNacelleP;
varying vec3 vNacelleEye;
varying vec3 vNacelleX;
varying vec3 vNacelleY;
`
// The real sky probe lies outside the nacelle. On the return of the lip,
// test whether the reflected ray can clear the intake, will hit the liner,
// or reaches the fan. Local coordinates keep this stable near the runway.
const inletReflection=/* glsl */`
{
  vec3 eye=normalize(vNacelleEye);
  vec3 n=vec3(dot(normal,vNacelleX),dot(normal,vNacelleY),dot(normal,cross(vNacelleX,vNacelleY)));
  vec3 rd=reflect(-eye,n);
  float depth=max(.0,vNacelleP.z-.026);
  float forward=max(.0,-rd.z);
  // Evaluate signed distances in homogeneous coordinates to avoid
  // dividing by near-zero ray slopes at the edge of the opening.
  float clearance=1.035*forward-length(vNacelleP.xy*forward+rd.xy*depth);
  float cone=.026+(depth+.051)*(.146+1.35*pow2(material.roughness));
  float sky=smoothstep(-cone,cone,clearance);
  float blocked=(1.-smoothstep(.319,.423,vMapUv.x))*(1.-sky);
  float distanceToFan=.81-vNacelleP.z;
  vec2 rotor=vNacelleP.xy*rd.z+rd.xy*distanceToFan;
  float r=length(rotor);
  float z=max(0.,rd.z);
  float annulus=smoothstep(.179*z,.352*z+.08,r)
    *(1.-smoothstep(.73*z,.959*z+.09,r))*smoothstep(.012,.15,rd.z);
  vec3 wall=vec3(.047,.046,.05)*(.78+.63*pow2(1.-max(.0,rd.z)));
  vec3 blades=mix(vec3(.032,.029,.031),vec3(.132,.152,.193),
    smoothstep(-.3,.64,rotor.y));
  float incidence=clamp(dot(eye,n),.0,1.);
  vec3 F=F_Schlick(material.specularColor,material.specularF90,incidence);
  vec3 local=mix(wall,blades,annulus)*F;
  reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,local,.796*blocked);
  reflectedLight.indirectDiffuse*=1.-.38*blocked;
}
`

function nacelleSpace(shader){
  shader.vertexShader=varyings+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vNacelleP=position;
    vNacelleEye=(vec4(-mvPosition.xyz,0.)*modelViewMatrix).xyz;
    vNacelleX=modelViewMatrix[0].xyz;
    vNacelleY=modelViewMatrix[1].xyz;`)
  shader.fragmentShader=varyings+shader.fragmentShader
}

// A smooth anti-ice frame precedes the matte acoustic panels. The
// containment ring lies deeper inside the duct and receives less light.
export function acousticFinish(material){
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        float depth=vMapUv.x;
        float band=1.-smoothstep(.128,.149,depth)
          +smoothstep(.65,.67,depth)*(1.-smoothstep(.682,.726,depth));
        metalnessFactor+=.254*band;
        roughnessFactor*=1.-.295*band;`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        float opening=1.-smoothstep(.012,.921,depth);
        reflectedLight.indirectDiffuse*=.54+.46*opening;
        reflectedLight.indirectSpecular*=(.34+.69*opening)*(.63+.37*band);`)
    reliefShader(shader,.00118)
  }
  material.customProgramCacheKey=()=> 'inlet-liner'
  return material
}

const localReflection=/* glsl */`
{
  vec3 eye=normalize(vNacelleEye);
  vec3 n=vec3(dot(normal,vNacelleX),dot(normal,vNacelleY),dot(normal,cross(vNacelleX,vNacelleY)));
  vec3 rd=reflect(-eye,n);
  vec3 p=vNacelleP+engineStation;
  float spread=material.roughness;
  // Closest approach to the fuselage's longitudinal axis.
  float l=max(dot(rd.xy,rd.xy),.018);
  float along=-dot(p.xy,rd.xy)/l;
  vec3 closest=p+rd*along;
  float impact=length(closest.xy);
  // The footprint grows with the distance to the reflected surface.
  float feather=.084+min(5.9,max(along,0.))*spread*spread*1.62;
  float shell=(1.-smoothstep(1.975-feather,1.975+feather,impact))
       *smoothstep(.5,1.4,along)*(1.-smoothstep(12.,16.,abs(closest.z)));
  float nearT=max(0.,along-sqrt(max(0.,(3.900625-impact*impact)/l)));
  vec3 hit=p+rd*nearT;
  vec3 sideNormal=normalize(hit.x*vNacelleX+hit.y*vNacelleY+vec3(.00001));
  // Low frequencies survive in the reflections on this semi-gloss finish.
  vec3 sideLight=vec3(.162,.181,.218);
  vec3 upperLight=vec3(.197,.206,.254);
  #if NUM_DIR_LIGHTS > 0
    vec3 sun=directionalLights[0].direction;
    vec3 toSun=vec3(dot(sun,vNacelleX),dot(sun,vNacelleY),dot(sun,cross(vNacelleX,vNacelleY)));
    // The engine itself intercepts low light reaching the lower fuselage.
    float fraction=(engineStation.x-hit.x)*sign(toSun.x)/max(.001,abs(toSun.x));
    vec3 shade=hit-engineStation+fraction*toSun;
    float block=(1.-smoothstep(.88,1.41,abs(shade.y)))*
               (1.-smoothstep(1.31,1.99,abs(shade.z-1.53)))*step(0.,fraction);
    sideLight+=directionalLights[0].color*.281*max(0.,dot(sideNormal,sun))*(1.-.9*block);
    upperLight+=directionalLights[0].color*.286*max(0.,dot(vNacelleY,directionalLights[0].direction));
  #endif
  float port=(1.-smoothstep(.078,.24+spread,abs(hit.y-.65)))
    *(.58+.371*cos(9.80247*(hit.z+6.4)))*(1.-smoothstep(10.52,11.73,abs(hit.z)));
  sideLight*=1.-port*.83;
  // First-order intersection with the wing's dihedral plane, clipped to its
  // swept footprint. A near hit hides the more distant sky and fuselage.
  float slope=.0961*sign(p.x);
  float denom=rd.y-slope*rd.x;
  float tw=(-.8235+slope*p.x-p.y)/(sign(denom)*max(abs(denom),.0001)+.000001);
  vec3 w=p+rd*tw;
  // Only the wing on this side of the fuselage is visible. A ray
  // passing through the pressure hull cannot pick up the opposite wing.
  float across=w.x*sign(p.x);
  float eta=clamp((across-1.65)/15.4,0.,1.);
  float leading=-3.42+7.37*eta;
  float trailing=4.77+.79*eta-.54*sin(3.14159*eta);
  float wing=smoothstep(.07,1.,tw)*(1.-smoothstep(11.,15.,tw))
      *smoothstep(1.68,2.48,across)*(1.-smoothstep(16.3,17.2,across))
      *smoothstep(leading-feather,leading+feather,w.z)
      *(1.-smoothstep(trailing-feather,trailing+feather,w.z));
  wing*=1.-shell*smoothstep(nearT-.53,nearT+.42,tw);
  vec3 hullTint=sideLight*vec3(.929,.96,.972);
  vec3 wingTint=mix(upperLight*.821,vec3(.067,.085,.115),step(0.,denom));
  float facing=clamp(dot(eye,n),0.,1.);
  vec3 fresnel=F_Schlick(material.specularColor,material.specularF90,facing);
  vec3 env=reflectedLight.indirectSpecular;
  #if NUM_DIR_LIGHTS > 0
    // The reflected patch of warm sky is broader than the direct solar
    // disc. Attenuate it by cloud transmittance, roughness and local cover.
    vec3 sunRay=directionalLights[0].direction;
    float toward=dot(reflect(-geometryViewDir,geometryNormal),sunRay);
    if(overBay&&toward>.665){
      vec2 cloudUV=(cameraPosition.xz+illumination.xz*(1840.-cameraPosition.y)
          /illumination.y+surfaceTime*vec2(.9,-5.7))/16400.;
      float available=1.-.79*textureLod(cloudCover,cloudUV,1.55).r;
      float visible=smoothstep(-.18,.09,dot(geometryNormal,sunRay))
          *smoothstep(.665,.839,toward)*(1.-smoothstep(.29,.65,spread));
      float region=exp2((toward-1.)*29.)+.27*exp2((toward-1.)*10.);
      env+=directionalLights[0].color*vec3(1.,.574,.29)*fresnel*(available*visible*region*.815);
    }
  #endif
  env=mix(env,hullTint*fresnel,shell*.87);
  env=mix(env,wingTint*fresnel,wing*.86);
  #ifndef USE_COLOR
    // The shallow strake sits within centimetres of the glossy paint. Its
    // reflection must start at the riveted shoe even as the camera moves.
    // The torn panel and strake separate together in the engine failure.
    float side=-sign(engineStation.x);
    vec3 plateN=vec3(-.051*side,1.,0.);
    float throat=pow2(vNacelleP.z-.91);
    float baseRadius=1.234-throat*(.049+.00215*throat);
    float dh=dot(plateN,vNacelleP)-.375*baseRadius;
    float slopeN=dot(plateN,rd);
    float travel=-dh/(sign(slopeN)*max(.001,abs(slopeN))+.0001);
    vec3 plate=vNacelleP+travel*rd;
    float q=clamp((plate.z-.966)/.767,0.,1.);
    float extent=.252*(1.-pow2(pow2(1.-q)))*(1.-smoothstep(.945,1.015,q));
    float outer=pow2(plate.z-.91);
    float proj=side*plate.x-.90696*(1.234-outer*(.049+.00215*outer));
    float blur=.009+max(0.,travel)*spread*.629;
    float plateShadow=(1.-smoothstep(-blur,blur,abs(proj-.5*extent)-.5*extent))
        *(1.-smoothstep(.367,.397+blur,abs(plate.z-1.349)))
        *smoothstep(-.021,.007,travel)*(1.-smoothstep(.3,.48,travel));
    float mount=(1.-smoothstep(.035,.123,abs(dh)))*
        (1.-smoothstep(.35,.475,abs(vNacelleP.z-1.349)));
    vec3 reflection=mix(vec3(.182,.195,.223),vec3(.038,.052,.078),step(0.,slopeN));
    env=mix(env,fresnel*reflection,plateShadow*.977);
    reflectedLight.indirectDiffuse*=1.-.53*mount;
    env*=1.-.41*mount;
  #endif
  float rootAO=(1.-smoothstep(.085,.49,abs(vNacelleP.x)))
        *smoothstep(.58,1.52,vNacelleP.z)*smoothstep(.94,1.23,vNacelleP.y);
  #ifdef USE_COLOR
    // Carbonized composite loses its clearcoat where the laminate splits.
    env*=.18+.82*smoothstep(.112,.63,vColor.r);
  #endif
  reflectedLight.indirectSpecular=env*(1.-.68*rootAO);
  reflectedLight.indirectDiffuse*=1.-.48*rootAO;
}
`

export function reflectedShell(material,side,light){
  const mat=material.clone()
  mat.onBeforeCompile=shader=>{
    finishShader(shader,light,.053)
    shader.uniforms.engineStation={value:[side*5.9,-1.43,-5.1]}
    nacelleSpace(shader)
    shader.fragmentShader='uniform vec3 engineStation;\n'+shader.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        #ifdef USE_COLOR
          roughnessFactor+=.52*(1.-vColor.r);
        #endif
        #include <lights_physical_fragment>
        material.specularColor+=vec3(.011)*(1.-material.specularColor);
        #ifdef USE_COLOR
          material.specularColor*=.155+.845*vColor.r;
        #endif
      `)
      .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+localReflection)
    reliefShader(shader,material.userData.gauge)
  }
  mat.customProgramCacheKey=()=> 'nacelle-reflection-v3'
  return mat
}
