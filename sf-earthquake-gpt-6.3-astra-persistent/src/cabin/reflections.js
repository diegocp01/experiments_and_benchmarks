// Window solids in the suspended chassis. Sampling the lobe against these
// broad lights breaks up the outdoor probe inside the car. Smooth trim catches
// a narrow moving glint, exposed leather a broad sky reflection.
export const highlights=`
float aperture(vec2 d,vec2 halfSize,float blur){
  vec2 v=1.-smoothstep(halfSize-vec2(blur*.6),halfSize+vec2(blur),abs(d));
  return v.x*v.y;
}
vec3 glazing(vec3 p,vec3 r,float rough,out float open){
  float width=.008+.44*rough*rough+min(.28,.44*length(fwidth(r)));
  vec3 color=vec3(.0);
  open=0.;
  float t=(-1.172+.82*(p.y-1.054)-p.z)/min(-.0001,r.z-.82*r.y);
  vec3 front=p+t*r;
  float a=aperture(front.xy-vec2(0.,1.405),vec2(.831,.328),width)*step(.0,t);
  color+=a*mix(vec3(.29,.365,.482),vec3(1.12,.718,.379),smoothstep(-.1,.62,front.x));
  open+=a;
  float s=(.852-sign(r.x)*p.x)/max(.0001,abs(r.x));
  vec3 side=p+s*r;
  float b=aperture(side.zy-vec2(-.169,1.37),vec2(.512,.287),width)
    +aperture(side.zy-vec2(.849,1.379),vec2(.396,.294),width)
    +aperture(side.zy-vec2(1.696,1.393),vec2(.254,.276),width);
  b*=step(.0,s);
  color+=b*(r.x>.0?vec3(.922,.588,.324):vec3(.277,.339,.472));
  open+=b;
  float u=(1.76-p.y)/max(.0001,r.y);
  vec3 roof=p+u*r;
  float c=aperture(roof.xz-vec2(0.,.475),vec2(.612,.856),width)*step(.0,u);
  color+=c*vec3(.228,.31,.457);
  open+=c;
  return color;
}
`;

export const interiorLight=`
  float lens=.278+.73*smoothstep(.39,1.32,vLocal.y);
  float ao=finishId==15.?1.:vFinish.w;
  vec3 smoothNormal=finishId==8.?normalize(mat3(carInverse)*inverseTransformDirection(nonPerturbedNormal,viewMatrix)):vec3(.0);
  float sunHit=cabShadow(vLocal,smoothNormal);
  // As the light runs tangent to a finger the depth plane becomes
  // singular. Fade the direct beam at the terminator. Light coming
  // through the thin tissue is accounted for by cabTissue below.
  if(finishId==8.)sunHit*=smoothstep(.015,.169,dot(smoothNormal,cabSunRay));
  // The last light in Three's direct-light loop is the scene sun. Reuse
  // its filtered shadow result for the warm secondary light in the cabin.
  float beam=1.;
  #if NUM_DIR_LIGHTS == 1 && defined(RE_Direct)
    beam=clamp(directLight.color.r/max(.01,directionalLights[0].color.r),.0,1.);
  #endif
  vec3 ray=normalize(vLocal-cabinEye);
  vec3 nObject=normalize(mat3(carInverse)*inverseTransformDirection(normal,viewMatrix));
  float facing=clamp(abs(dot(nObject,ray)),0.,1.);
  float rim=pow(1.-facing,3.);
  vec3 reflected=reflect(ray,nObject);
  vec4 transfer=transferredLight(vLocal,nObject);
  // The first angular moment points toward the open windows. Its dot with
  // the live solar direction warms the diffuse return from the sunlit side.
  float sunSide=clamp(dot(transfer.rgb,cabSunRay)*4.,-.65,.75);
  vec3 lightReturn=clamp(.49+1.15*transfer.a,.41,1.31)*
    (vec3(1.)+vec3(.27,.05,-.18)*sunSide+vec3(-.09,.014,.26)*transfer.g);
  float inside=smoothstep(-1.29,-1.01,vLocal.z)*(1.-smoothstep(.894,1.017,abs(vLocal.x)));
  lightReturn=mix(vec3(1.),lightReturn,inside*(finishId==8.?.52:1.));
  float leather=(finishId==1.||finishId==2.||finishId==10.||finishId==14.||finishId==50.)?1.:0.;
  lightReturn*=mix(vec3(1.),vec3(.624,.682,.769)+beam*vec3(.376,.318,.231),inside);
  lightReturn*=1.-leather*(.30+.07*(1.-sunHit));
  float open=0.;
  vec3 ambient=glazing(vLocal,reflected,material.roughness,open);
  float sky=.34+.66*max(.0,nObject.y);
  float west=clamp(.48+nObject.x*.53-nObject.z*.18,0.,1.);
  float low=1.-smoothstep(.65,1.09,vLocal.y);
  vec3 fill=mix(vec3(.191,.205,.241),vec3(.353,.259,.194),west);
  vec3 window=vec3(.849,.905,1.06)*sky;
  float sheen=clamp(1.-material.roughness,0.,1.);
  vec3 f0=mix(vec3(.042),diffuseColor.rgb,metalnessFactor);
  vec3 fresnel=mix(f0,vec3(1.),pow(1.-facing,5.));
  float specGain=.22+sheen*(.78+.72*metalnessFactor);
  vec3 lit=(fill+.23*window)*diffuseColor.rgb*lightReturn;
  vec3 gleam=ambient*specGain*fresnel*(.18+.82*sheen)*lightReturn;
  vec3 bounce=vec3(.789,.815,.891)*lens*ao*lightReturn;
  vec3 scattered=vec3(0.);
  if(finishId==3.){
    // Clear coat over the timber, with a soft stripe from the sky through
    // the opposite window and a dim pool from the amber door light-guide.
    float door=smoothstep(.74,.8,abs(vLocal.x));
    float lead=exp(-abs(vLocal.y-.951)*38.)*door;
    float hotspot=exp(-abs(vLocal.z+.404)*5.98)*lead;
    lit+=diffuseColor.rgb*vec3(1.25,.695,.311)*(lead+.78*hotspot);
    gleam+=ambient*(.033+.113*rim)*lightReturn;
    gleam+=vec3(.262,.118,.025)*hotspot*(.21+.45*rim);
  }
  if(finishId==8.){
    bounce*=.503;
    gleam*=.590;lit*=.393;
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.26,.18,.139)*rim*ao;
    vec3 tissue=normalize(vec3(.69,.66,.24));
    float fillSide=dot(tissue,nObject);
    float wrap=max(0.,(dot(nObject,cabSunRay)+.54)/1.54);
    float edge=1.-facing*facing;
    float translucency=pow(max(.0,dot(ray,normalize(cabSunRay-.43*nObject))),3.);
    float grazingLight=.25+.75*wrap;
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.75,.475,.204)*rim*sunHit*beam;
    reflectedLight.indirectDiffuse+=vec3(.125,.039,.009)*translucency*ao*edge*grazingLight;
    reflectedLight.indirectDiffuse+=vec3(.058,.024,.006)*ao*edge*wrap;
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.49,.31,.18)*wrap*ao*beam;
    reflectedLight.indirectDiffuse*=.743+.425*fillSide;
    float thickness=cabTissue(vLocal,sunHit);
    float softbox=pow(max(0.,dot(nObject,normalize(vec3(.93,-.17,.28)))),2.);
    // The diffuse sky aperture is much broader than the sun. Integrate
    // the warm side over a cosine lobe, with the centre moving relative
    // to the hands when the driver turns the steering wheel.
    vec3 warmWindow=vec3(-.147,1.716,-.332)-vLocal;
    float solidAngle=1./(1.+dot(warmWindow.xz,warmWindow.xz)*11.);
    float halo=pow(max(.0,dot(nObject,normalize(warmWindow))),7.)*solidAngle*solidAngle;
    float wrapEdge=smoothstep(-.24,.06,dot(nObject,cabSunRay))*(.27+.73*sunHit);
    scattered=beam*ao*(vec3(.277,.093,.024)*thickness*(.29+.71*edge)
      +vec3(.089,.042,.012)*softbox+vec3(.157,.092,.041)*halo
      +vec3(.065,.036,.015)*wrapEdge);
    // Skin oil catches a soft grazing reflection across the lit knuckles.
    float gloss=pow(max(0.,dot(reflected,cabSunRay)),9.);
    reflectedLight.directSpecular+=vec3(.106,.082,.051)*ao*gloss*beam;
  }
  if(finishId==48.){
    // Broad, brushed centre links reflect both the windshield and the
    // narrower skylight. The hinges keep their darker contact shadow.
    float glint=pow(max(0.,dot(reflected,cabSunRay)),7.);
    float recess=1.-smoothstep(.0337,.036,length(vTrim.xy));
    gleam+=beam*vec3(.97,.691,.361)*(.036*west+glint*.77);
    gleam*=.718-.476*recess;
    bounce*=.814-.55*recess;
  }
  if(finishId==49.){
    float velvet=pow(1.-facing,1.85);
    vec3 fibers=vec3(.054,.037,.023)*(.58+beam*.42)*velvet;
    gleam+=fibers*lightReturn+vec3(.083,.056,.029)*beam*sunHit*west*(.4+.6*velvet);
  }
  reflectedLight.indirectDiffuse*=bounce;
  reflectedLight.indirectSpecular*=mix(.17,.74,clamp(open,0.,1.))*bounce;
  reflectedLight.indirectDiffuse+=lit*ao*lens*(1.-metalnessFactor);
  reflectedLight.indirectSpecular+=gleam*ao*lens;
  reflectedLight.directDiffuse*=mix(.022,.89,sunHit);
  reflectedLight.directDiffuse+=scattered;
  reflectedLight.directSpecular*=sunHit;
  vec3 spec=reflectedLight.directSpecular;
  float peak=max(max(spec.r,spec.g),spec.b);
  float knee=finishId==15.?.74:finishId==9.?.82:finishId==5.?.312:finishId==48.?.39:
    (finishId==14.||finishId==50.)?1.58:.126;
  reflectedLight.directSpecular=spec*grille/(1.+knee*peak);
  reflectedLight.directDiffuse*=grille;
  reflectedLight.indirectSpecular*=grille;
  reflectedLight.indirectDiffuse*=grille;
`;
