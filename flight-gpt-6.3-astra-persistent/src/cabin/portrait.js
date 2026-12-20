import * as T from 'three';

// Follicles are fixed in rest-space millimetres on an unwrapped jaw.
// The larger silhouette whiskers use actual triangles. Here an analytic
// footprint keeps subpixel shafts from flashing on and off during a turn.
const stubble=`
  vec3 follicle(vec2 cell) {
    vec3 seed=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    return fract((seed.xxy+seed.yxx)*seed.zyx);
  }
  float beardCoverage(vec2 chart,float slope,float span,float pixel) {
    vec2 origin=floor(chart),local=fract(chart);
    float total=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) {
      vec2 offset=vec2(float(i),float(j));
      vec3 strand=follicle(origin+offset);
      vec2 p=local-offset-strand.xy;
      vec2 dir=normalize(vec2(slope+.97*(strand.z-.5),-1.));
      float halfLength=span*(.351+.427*strand.y);
      float along=clamp(dot(dir,p),-halfLength,halfLength);
      vec2 edge=p-dir*along;
      float taper=1.-.41*along/halfLength;
      float radius=(.043+.032*strand.x)*taper;
      float cone=sqrt(radius*radius+.223*pixel*pixel);
      total+=exp(-dot(edge,edge)/(cone*cone))*radius/cone;
    }
    return mix(min(1.,total),.121*span,smoothstep(.68,1.5,pixel));
  }
`;

export const surface=`
  // Packed atlas quadrants identify skin, jacket, hair cards and corneas.
  // Shading follows the model as the head turns and the character blinks.
  bool face=vMapUv.x<.5&&vMapUv.y>.5;
  bool locks=vMapUv.x>.875&&vMapUv.x<.93&&vMapUv.y<.125;
  bool hair=(vMapUv.x<.5&&vMapUv.y<=.5)||locks;
  bool eye=vMapUv.x>.5&&vMapUv.x<.75&&vMapUv.y>.25&&vMapUv.y<.5;
  float texel=length(fwidth(vMapUv));
  float pixelMM=sqrt(length(dFdx(anatomy.xyz))*length(dFdy(anatomy.xyz)));
  float fleck=fract(52.982*fract(dot(floor(vMapUv*6741.),vec2(.06711,.00584))))-.5;
  fleck*=1.-smoothstep(.43,2.6,texel*5360.);
  float thinSkin=0.;
  float eyelid=1.;
  float tearFilm=0.;
  float oil=0.;
  if(face) {
    // Rest-space distances in mm. Colour and the small folds travel with
    // the surface through each expression, including the blink.
    vec3 p=anatomy.xyz;
    float x=abs(p.x),y=p.y;
    float dx=x-eyeHalf;
    float front=(1.-smoothstep(5.,37.,p.z))*smoothstep(-132.,-100.,y);
    float lip=smoothstep(.0,.98,irisUV.x);
    float lid=smoothstep(.0,.92,irisUV.y);
    float socket=exp(-.0033*dx*dx-.0085*y*y)*front;
    float cheek=exp(-.00161*dx*dx-.00153*(y+28.)*(y+28.))*front;
    float nose=exp(-.0038*x*x-.0021*(y+35.)*(y+35.))*front;
    thinSkin=min(1.,front*(lip+.47*lid)+.67*socket+.81*nose+.28*cheek);
    oil=front*(.14+.53*nose+.26*cheek+.24*smoothstep(11.,41.,y));
    roughnessFactor=.565+.086*fleck-.17*lip-.21*lid-.093*oil;
    vec3 dermis=diffuseColor.rgb;
    float luminance=dot(dermis,vec3(.254,.609,.137));
    dermis=mix(vec3(luminance),dermis,.938);
    dermis*=vec3(.929,.931,.957)*(1.+.079*fleck);
    dermis*=mix(vec3(1.),vec3(.907,.718,.784),lip*.65+lid*.43);
    if(tileSize>1280.) {
      #ifndef CREW_MEMBER
        dermis*=vec3(.906,.915,.941);
        dermis*=1.-.17*lip;
      #endif
    }
    dermis*=vec3(1.)+vec3(.081,-.037,-.024)*(cheek+.76*nose);
    dermis*=vec3(1.)-vec3(.071,.137,.086)*socket;
    if(front>.001) {
      // Lower lid edge, tear trough, and the fan of two shallow creases
      // running away from each outer canthus. Soften as they go subpixel.
      float fade=front*(1.-smoothstep(.0011,.0043,texel));
      float crease=y+8.4-.015*dx*dx-.066*dx;
      float fold=exp(-.52*crease*crease-.0052*dx*dx);
      float edge=exp(-.91*(crease-1.33)*(crease-1.33)-.0058*dx*dx);
      float smile=.51*activation.w+.49*activation.z;
      float side=exp(-.017*(dx-16.)*(dx-16.));
      float line=y+.21*(dx-11.)+1.6;
      float line2=line+.31*(dx-11.)+1.7;
      fold+=side*(.46+.61*smile)*(exp(-.74*line*line)+.68*exp(-1.05*line2*line2));
      float brow=sin(1.45*y+.042*p.x+.0018*x*x+.39*sin(.31*p.x));
      float forehead=exp(-.011*(y-36.)*(y-36.)-.00068*x*x);
      fold+=forehead*(.21+.94*activation.y+.41*activation.z)*brow;
      float furrow=x-4.18-.16*(y-19.)+.53*sin(y*.36);
      fold+=activation.z*exp(-.54*furrow*furrow-.012*(y-19.)*(y-19.));
      dermis*=1.+fade*(.061*edge-.114*fold);
      float philtrum=x-4.4+.084*(y+61.);
      dermis*=1.+front*.059*exp(-.39*philtrum*philtrum-.028*(y+57.)*(y+57.));
    }
    if(tileSize>1280.&&y<2.&&y>-130.&&p.z<61.) {
      float cheekLine=-89.+48.*smoothstep(19.,57.,x)+.361*max(0.,p.z);
      float jaw=(1.-smoothstep(cheekLine-4.,cheekLine+6.,y))*smoothstep(-130.,-109.,y);
      jaw*=1.-smoothstep(29.,56.,p.z);
      float stashY=y+.011*x*x;
      float stache=smoothstep(-67.,-62.,stashY)*(1.-smoothstep(-55.,-49.,stashY));
      stache*=(1.-smoothstep(20.,29.,x))*(1.-smoothstep(-16.,-7.,p.z));
      stache*=.84+.16*smoothstep(1.,7.,x);
      float side=smoothstep(48.,64.,x)*(1.-smoothstep(38.,58.,p.z));
      side*=smoothstep(-74.,-33.,y)*(1.-smoothstep(-14.,1.,y));
      float density=max(side,max(jaw,stache))*(1.-smoothstep(.026,.49,lip));
      if(density>.002) {
        float arc=atan(p.x,max(8.,44.-p.z))*65.;
        float under=1.-smoothstep(-118.,-90.,y);
        vec2 chart=vec2(arc,y-.63*p.z*under);
        float comb=sign(p.x)*(.18+.31*stache-.42*side)+.19*sin(.139*arc+.08*y);
        #ifdef CREW_MEMBER
          float growth=.48;
          density*=.56;
        #else
          float growth=1.17;
        #endif
        float coverage=beardCoverage(chart*1.13,comb,growth,pixelMM*1.13);
        dermis*=1.-density*vec3(.296,.246,.201);
        dermis=mix(dermis,vec3(.029,.019,.013),density*coverage*.93);
        oil*=1.-.51*density;
        roughnessFactor+=density*(.058+.079*coverage);
      }
    }
    // Chromatic variation across the nose, lips, chin and upper lid.
    float flush=exp(-.0019*pow(abs(x-42.),2.)-.0038*pow(abs(y+23.),2.));
    float red=flush+lip*.63+nose*.53+.38*socket;
    dermis*=vec3(1.)+vec3(.044,-.062,-.058)*front*red;
    float trough=exp(-dx*dx*.00216-.031*pow(abs(y+11.-dx*.134),2.));
    float beard=(1.-smoothstep(-96.,-42.,y))*smoothstep(-134.,-110.,y);
    dermis*=1.-front*(vec3(.084,.106,.051)*trough+vec3(.118,.081,.034)*beard);
    dermis*=1.-lip*vec3(.088,.225,.166);
    diffuseColor.rgb=dermis;
  } else if(eye) {
    // The iris rotates. Occlusion stays attached to the almond-shaped
    // opening between the lids. Treat both eyes in outward-positive mm.
    vec2 p=anatomy.xy;
    float upper=3.98+.069*p.x-.025*p.x*p.x-8.54*activation.x+.65*activation.y-.6*activation.z;
    float lower=-4.29+.042*p.x+.019*p.x*p.x+.56*activation.x+.57*activation.w;
    float upperLight=smoothstep(-.98,3.82,upper-p.y);
    float lowerLight=smoothstep(-.69,1.9,p.y-lower);
    float canthus=smoothstep(6.4,12.5,abs(p.x));
    eyelid=(.226+.774*upperLight)*(.52+.48*lowerLight)*(1.-.34*canthus);
    tearFilm=(1.-smoothstep(.07,.85,abs(p.y-lower-.14)))*(.55+.45*canthus);
    // Fine radial fibres, translucent outer rim and a recessed dark pupil.
    float r=length(irisUV);
    float pupil=.316+.088*activation.y+.036*activation.z;
    #ifdef CREW_MEMBER
      pupil+=.061;
    #endif
    float a=atan(irisUV.y,irisUV.x);
    a+=.009*sin(16.*r+.34)+.018*sin(25.*a+5.*r)+.017*cos(3.*a+8.*r);
    float pattern=.967+sin(127.*a+4.*r)*.084+cos(81.*a)*.092+sin(202.*a+8.*r)*.057;
    pattern+=.097*sin(21.*a-3.*r)+.16*cos(49.*a+4.*r);
    vec3 iris=irisTone*pattern*(.72+.37*smoothstep(.24,.72,r));
    iris*=mix(vec3(1.29,1.03,.76),vec3(.81,.95,.99),smoothstep(.38,.79,r));
    float line=abs(r-.61+.075*sin(a*12.+.8)+.043*cos(43.*a+2.*r));
    iris*=1.-smoothstep(.78,1.01,r)*.727;
    iris*=1.-.23*exp(-142.*line*line);
    iris*=.93-.22*irisUV.y;
    iris=mix(vec3(.0032,.0026,.0024),iris,smoothstep(pupil-.02,pupil+.028,r));
    float side=smoothstep(.95,2.54,r);
    float edge=smoothstep(5.,11.1,abs(p.x));
    // Sclera receives a warmer reflection at the inner corner.
    // Its veins fade into the wet tear film before becoming subpixel.
    float lidRadius=smoothstep(1.02,1.39,r);
    float vein=abs(sin(19.*a+5.*r+sin(6.24*a+9.*r)));
    float thinVein=1.-smoothstep(.031,.11+fwidth(vein),vein);
    vec3 white=mix(vec3(.318,.29,.29),vec3(.202,.14,.116),canthus);
    white*=1.-.21*side-.17*edge;
    white*=1.-lidRadius*thinVein*vec3(.027,.142,.128);
    diffuseColor.rgb=mix(iris,white,smoothstep(.93,1.108,r));
    roughnessFactor=.128;
  } else if(hair) {
    roughnessFactor=.527+.065*fleck;
    diffuseColor.rgb*=hairTone*(.90+.19*fleck);
  } else {
    roughnessFactor=.81+.12*fleck;
    diffuseColor.rgb*=1.+.1*fleck;
    if(vMapUv.x>.5&&vMapUv.y>.5)diffuseColor.rgb*=jacketTone;
  }
`;
export const living=`
  if(face) {
    // Low-frequency warm scattering on contours facing the window.
    vec3 view=mat3(cabView)*normalize(vViewPosition);
    float wrap=clamp((dot(cabinN,normalize(port))+.45)*.68,0.,1.);
    float edge=pow(1.-clamp(dot(cabinN,view),0.,1.),3.);
    float through=thinSkin*(.23+.56*wrap+.43*edge);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*(wrap*.065+edge*.085+through*.161)*vec3(1.,.45,.326);
    reflectedLight.indirectDiffuse+=vec3(.014,.027,.054)*anatomy.w;
    reflectedLight.indirectSpecular+=vec3(.077,.051,.046)*irisUV.y*max(.0,cabinN.y);
    reflectedLight.indirectSpecular+=vec3(.052,.027,.019)*irisUV.x*max(.0,cabinN.y)*portLight;
    // Wide, low-strength sheen on forehead and cheek, with the pore
    // normal map breaking up the reflection of the nearby glass.
    vec3 halfLight=normalize(view+normalize(port+vec3(.0,.127,.016)));
    float sheen=pow(max(0.,dot(cabinN,halfLight)),29.);
    reflectedLight.indirectSpecular+=vec3(.049,.045,.044)*oil*(.84*edge+sheen)*(.52+portLight);
    reflectedLight.directDiffuse*=vec3(.74,.78,.835);
    #ifndef CREW_MEMBER
      float near=smoothstep(.24,.94,-cabinP.x);
      // Skin exposed to the low sun retains detail across the forehead
      // and cheek. The cool window edge and warm underside read separately.
      reflectedLight.directDiffuse*=1.-near*.19;
      reflectedLight.directSpecular*=.68-.19*near;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.119,.092,.075)*rimSource*chairTop;
      reflectedLight.indirectSpecular+=vec3(.034,.021,.013)*edge*chairTop*rimSource;
    #endif
    // Skin sheen and colour absorb light differently from each of
    // the three broad light sources. The same local zones are used for
    // both high resolution faces, oriented with the rest-space anatomy.
    if(tileSize>1280.) {
      vec3 q=anatomy.xyz;
      float faceMask=(1.-smoothstep(6.,43.,q.z))*smoothstep(-136.,-98.,q.y)*(1.-smoothstep(79.,101.,q.y));
      vec2 socketPos=vec2(abs(q.x)-eyeHalf,q.y);
      float eyeShade=exp(-dot(socketPos*vec2(.00225,.0046),socketPos));
      float bridge=exp(-q.x*q.x*.0037-.00112*pow(abs(q.y+29.),2.));
      float pores=.0;
      #ifdef USE_NORMALMAP
        pores=texture2D(normalMap,vNormalMapUv).b;
      #endif
      float specularity=clamp(.23+.584*oil+.619*irisUV.x+.27*bridge+.57*pores-.29*eyeShade,.16,1.07);
      float scrim=smoothstep(.02,.43,abs(dot(view,cabinN)));
      vec3 source=normalize(port+vec3(.0,.071,.03));
      float highlight=pow(max(.0,dot(cabinN,normalize(view+source))),62.);
      float lobe=pow(max(.0,dot(cabinN,normalize(view+source))),15.);
      vec3 halfSky=normalize(view+normalize(vec3(.47,.56,-.642)));
      float brow=pow(max(.0,dot(cabinN,halfSky)),44.);
      vec3 film=vec3(.081,.077,.078)*highlight+vec3(.048,.042,.041)*lobe;
      film+=vec3(.028,.043,.064)*brow;
      film*=specularity*(1.-.69*eyeShade)*(.53+.47*scrim);
      float grazing=pow(max(0.,1.-abs(dot(view,cabinN))),3.8);
      film+=vec3(.17,.097,.058)*grazing*max(.0,dot(source,cabinN)+.13)*specularity;
      // The deepest skin folds and the soft shadow beneath the nose
      // receive substantially less of the overhead strip.
      float noseShadow=exp(-q.x*q.x*.0078-.022*pow(abs(q.y+48.),2.));
      float nostril=exp(-.035*pow(abs(abs(q.x)-7.),2.)-.087*pow(abs(q.y+45.),2.));
      float underBrow=exp(-socketPos.x*socketPos.x*.00241-.014*pow(abs(q.y-3.),2.));
      float beardZone=(1.-smoothstep(-93.,-48.,q.y))*smoothstep(-130.,-94.,q.y);
      float fold=underBrow*.22+noseShadow*.29+nostril*.22+.13*eyeShade+.064*beardZone;
      vec3 tint=vec3(1.-fold*faceMask);
      #ifndef CREW_MEMBER
        tint*=vec3(.785,.873,.939);
        reflectedLight.directSpecular*=.723;
        reflectedLight.indirectSpecular*=.695;
        film*=.853;
      #else
        tint*=vec3(1.03,1.056,1.092);
        film*=.419;
      #endif
      reflectedLight.directDiffuse*=tint;
      reflectedLight.indirectDiffuse*=tint;
      reflectedLight.indirectSpecular+=film*faceMask;
    }
  }
  if(eye) {
    #ifdef CREW_MEMBER
      // The captain's side glass puts the sun close to the viewing axis.
      // Tame the tiny direct lobe so the pupil stays visible under it.
      reflectedLight.directSpecular*=.024;
      reflectedLight.indirectSpecular*=.21;
      reflectedLight.directDiffuse*=.653;
      reflectedLight.indirectDiffuse*=.78;
    #endif
    reflectedLight.directDiffuse*=.51*eyelid;
    reflectedLight.indirectDiffuse*=eyelid;
    // The fitted iris is recessed. A second spherical normal rotating on
    // the eye bone keeps its wet corneal reflection in front of the pupil.
    vec3 viewer=mat3(cabView)*normalize(vViewPosition);
    vec3 cornea=mat3(cabView)*normalize(eyeVector);
    vec3 centre=normalize(port+vec3(0.,.102,.042));
    vec3 reflection=reflect(-viewer,cornea);
    float highlight=pow(max(0.,dot(normalize(viewer+centre),cornea)),327.);
    float fill=pow(max(0.,dot(normalize(viewer+vec3(-.58,.512,-.603)),cornea)),439.);
    float strip=pow(max(0.,dot(normalize(reflection.xy),normalize(toStrip))),146.);
    // A broad second reflection of the curved window remains within the
    // corneal bulge when the spherical highlight slips under the eyelid.
    vec2 spot=(irisUV-vec2(-.32+.094*reflection.x,.21+.055*reflection.y))*vec2(1.09,1.18);
    vec2 glint=spot*vec2(1.28,.73);
    glint+=vec2(.2*glint.y,.054);
    float catchLight=.081*exp(-6.5*dot(spot,spot))+.83*exp(-191.*dot(glint,glint));
    catchLight+=1.52*exp(-423.*dot(spot-vec2(-.049,-.082),spot-vec2(-.049,-.082)));
    catchLight+=.37*exp(-318.*dot(spot-.131,spot-.131));
    reflectedLight.indirectSpecular+=vec3(.075,.063,.053)*tearFilm;
    #ifdef CREW_MEMBER
      reflectedLight.indirectSpecular+=vec3(.116,.109,.104)*highlight*highlight+.081*fill;
      reflectedLight.indirectSpecular+=vec3(.844,.827,.818)*pow(catchLight,1.48);
    #else
      float coverage=1.-.82*smoothstep(.78,2.44,length(vViewPosition));
      reflectedLight.directSpecular*=.011*coverage;
      reflectedLight.indirectSpecular*=.172;
      reflectedLight.indirectSpecular+=coverage*(vec3(.093,.089,.083)*highlight+vec3(.049,.057,.063)*fill+vec3(.059,.048,.037)*strip);
      reflectedLight.indirectSpecular+=coverage*vec3(.329,.325,.316)*catchLight;
    #endif
    reflectedLight.indirectSpecular*=.35+.65*eyelid;
  }
  #ifdef CREW_MEMBER
    if(face) {
      reflectedLight.directSpecular*=.74;
      reflectedLight.indirectSpecular*=.76;
      reflectedLight.directDiffuse*=vec3(.885,.998,1.09);
    }
  #endif
  if(hair) {
    float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);
    float crown=smoothstep(.53,.81,cabinP.y)*max(.0,.55+.45*cabinN.y);
    #ifdef CREW_MEMBER
      crown=smoothstep(.024,.14,cabinP.y)*max(.0,.44+.31*cabinN.y);
    #endif
    reflectedLight.directDiffuse*=vec3(.69,.713,.747);
    // Raked light picks out the strands where their surface normals
    // turn across the crown. The warm strip follows the turning head.
    float sheen=pow(max(.0,dot(cabinN,normalize(vec3(-.78,.18,-.22)+mat3(cabView)*normalize(vViewPosition)))),17.);
    reflectedLight.indirectSpecular+=vec3(.215,.102,.057)*rim*crown*(.19+1.34*portLight)*(1.+.36*fleck);
    reflectedLight.indirectSpecular+=vec3(.064,.037,.019)*sheen*portLight*crown;
    #ifndef CREW_MEMBER
      reflectedLight.directSpecular*=.39;
      reflectedLight.directDiffuse*=.79;
      float opposing=.24+.76*rimSource;
      float sunEdge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.7);
      reflectedLight.indirectSpecular+=vec3(.257,.147,.073)*opposing*crown*sunEdge*(1.+.36*fleck);
    #else
      // Very short hair scatters the glass highlight over many fibres.
      // Keep the scalp beneath it in shadow at grazing angles.
      reflectedLight.directSpecular*=.22;
      reflectedLight.indirectSpecular*=.47;
    #endif
    if(locks) {
      reflectedLight.directSpecular*=.64;
      reflectedLight.indirectSpecular*=.84;
      #ifndef CREW_MEMBER
        if(tileSize>1280.) {
          reflectedLight.directDiffuse*=vec3(.67,.83,.94);
          reflectedLight.indirectDiffuse*=vec3(.722,.85,.96);
        }
      #endif
    }
  }
  if(headset>.5&&(face||hair)) {
    // The oval ear seals and spring strap travel with the cranium.
    // Keep soft contact shadows at the temples and under both earcups.
    #ifdef CREW_MEMBER
      vec2 offset=anatomy.yz-vec2(-26.65,89.36);
    #else
      vec2 offset=anatomy.yz-vec2(-29.,84.69);
    #endif
    float ear=smoothstep(43.,64.,abs(anatomy.x));
    float cushion=ear*(1.-smoothstep(.89,1.39,length((offset+vec2(.11*offset.y,0.))/vec2(56.,44.))));
    float strap=(1.-smoothstep(9.,36.,abs(offset.y)))*smoothstep(36.,79.,offset.x);
    float under=max(.61*cushion,.447*strap);
    reflectedLight.directDiffuse*=1.-under;
    reflectedLight.indirectDiffuse*=1.-under;
    reflectedLight.indirectSpecular*=1.-under;
    reflectedLight.directSpecular*=1.-under;
  }
`;


export function portrait(shader,m,deck,subsample) {
  shader.uniforms.coverageStep=subsample;
  shader.uniforms.headset={value:deck||m.userData.headset?1:0};
  shader.uniforms.irisTone={value:m.userData.iris};
  shader.uniforms.hairTone={value:new T.Vector3(...(m.userData.hair||[1,1,1]))};
  shader.uniforms.jacketTone={value:new T.Vector3(...(m.userData.jacket||[1,1,1]))};
  shader.uniforms.tileSize={value:m.userData.tile};
  shader.uniforms.hasPhone={value:+m.userData.phone};
  shader.uniforms.socketCentre={value:m.userData.eyeCentre};
  shader.uniforms.eyeHalf={value:m.userData.eyeCentre.x*1000};
  shader.uniforms.leftGaze={value:m.userData.left};
  shader.uniforms.rightGaze={value:m.userData.right};
  const signals='varying vec2 irisUV; varying vec3 eyeVector; varying vec4 anatomy,activation;\n';
  shader.vertexShader=signals+'attribute vec3 ocular; uniform float hasPhone; uniform vec4 leftGaze,rightGaze; uniform vec3 socketCentre;\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      #if MORPHTARGETS_COUNT == 4
        // The fourth shape of the glasses rig curls three fingers. The
        // palm leaves the trousers and the new folds shadow each other.
        if(ocular.z>0.&&skinIndex.x>=10.&&skinIndex.x<=11.) {
          vec2 xy=ocular.xy/511.;
          vec3 lifted=vec3(xy,1.-dot(abs(xy),vec2(1.)));
          if(lifted.z<0.)lifted.xy=(1.-abs(xy.yx))*(step(vec2(0.),xy)*2.-1.);
          float amount=smoothstep(.034,1.,morphTargetInfluences[3]);
          objectNormal=mix(objectNormal,normalize(lifted),amount);
          vColor.rgb=mix(vColor.rgb,vec3(ocular.z/255.),amount);
        }
      #endif`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      irisUV=ocular.xy/196.;
      #if MORPHTARGETS_COUNT == 4
        if(skinIndex.x>=10.&&skinIndex.x<=11.)irisUV=vec2(0.);
      #endif
      eyeVector=normalMatrix*mat3(skinMatrix)*ocular;
      anatomy.xyz=(position-vec3(0.,socketCentre.yz))*1000.;
      if(uv.x>.5&&uv.x<.75&&uv.y>.25&&uv.y<.5){
        vec4 q=position.x<0.?leftGaze:rightGaze;
        vec3 v=ocular/32.;
        anatomy.xyz=v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
        anatomy.x*=sign(position.x);
      }
      activation=vec4(0.);
      #ifdef USE_MORPHTARGETS
        activation.xy=vec2(morphTargetInfluences[0],morphTargetInfluences[1]);
        #if MORPHTARGETS_COUNT >= 3
          activation.w=morphTargetInfluences[2];
        #endif
        #if MORPHTARGETS_COUNT >= 7
          activation.z=morphTargetInfluences[3];
        #endif
      #endif
      vec3 toPhone=position-vec3(0.,.37,-.424);
      anatomy.w=hasPhone*(1.-smoothstep(.031,.114,length(toPhone)))*smoothstep(-.002,.014,dot(toPhone,vec3(0.,.531,.847)));`);
  shader.fragmentShader=signals+stubble+'uniform vec3 irisTone,hairTone,jacketTone; uniform float tileSize,eyeHalf,headset; uniform vec2 coverageStep;\n'+shader.fragmentShader
    .replace('#include <alphatest_fragment>',`
      // Distribute a strand's coverage among successive pixel samples.
      if(vMapUv.x>.96&&vMapUv.y<.125) {
        // Full whisker geometry is only needed on the silhouette.
        float sideView=abs(dot(normalize(vNormal),normalize(vViewPosition)));
        diffuseColor.a=1.-smoothstep(.03,.376,sideView);
        if(diffuseColor.a<.04)discard;
      } else if((vMapUv.y<.5&&vMapUv.x<.5)||(vMapUv.x>.875&&vMapUv.x<.93&&vMapUv.y<.125)) {
        diffuseColor.a=smoothstep(.042,.918,diffuseColor.a);
        if(diffuseColor.a<.015)discard;
      } else if(vMapUv.x>.5&&vMapUv.x<.75&&vMapUv.y<.25) {
        diffuseColor.a=.889*smoothstep(.109,.87,diffuseColor.a);
        if(diffuseColor.a<.064)discard;
      } else {
        #include <alphatest_fragment>
      }
      if(diffuseColor.a<.999){
        float random=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+coverageStep.x);
        diffuseColor.a=floor(diffuseColor.a*coverageStep.y+random)/coverageStep.y;
      }`)
    .replace('#include <normal_fragment_maps>',`
      #ifdef USE_NORMALMAP_TANGENTSPACE
        if(face) {
          vec3 surface=texture2D(normalMap,vNormalMapUv).rgb;
          roughnessFactor=clamp(roughnessFactor+(.39-surface.b)*.36,.39,.82);
          vec2 tilt=(2.*surface.xy-1.)*normalScale;
          if(tileSize>1280.) {
            // A second scale of normal and pigment detail lives in the
            // bottom right of the existing packed map. Filter on the
            // continuous coordinates, before wrapping into its tile.
            vec2 uv=vMapUv*43.41;
            vec2 span=vec2(.21875,.145833333);
            vec2 coord=vec2(.515625,.177083333)+fract(uv)*span;
            vec3 pores=textureGrad(normalMap,coord,dFdx(uv)*span,dFdy(uv)*span).rgb-.502;
            tilt+=pores.rg*(.68+.53*oil);
            diffuseColor.rgb*=1.+pores.b*vec3(.517,.618,.646);
            roughnessFactor=clamp(roughnessFactor-pores.b*.133,.365,.841);
          }
          normal=normalize(tbn*vec3(tilt,1.));
        } else if(${deck?'vMapUv.x>.5&&vMapUv.y>.5':'hair&&vMapUv.x<.5'}) {
          vec2 scalp=(vMapUv-1.25/tileSize)*vec2(tileSize,tileSize*(2./3.))/(tileSize-5.);
          #ifdef CREW_MEMBER
            scalp-=vec2(768.,512.)/1531.;
          #endif
          vec3 comb=texture2D(normalMap,scalp).rgb*2.-1.;
          normal=normalize(tbn*vec3(comb.xy*${deck?'1.16':'.61'},max(.5,comb.z)));
        }
      #endif`);
}
