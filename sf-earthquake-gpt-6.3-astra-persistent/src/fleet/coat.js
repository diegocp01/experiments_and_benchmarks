import * as T from 'three';
import { VEHICLE_SPECS } from './specs.js';
import {indicator,lightbar,barPower,brakeSwitch} from './lamps.js';

// A PMREM captures the indirect light of the whole strait. For nearby clear
// coats we add the changing parallax of the road, cables and closest vehicles.
// Distances and headings come from traffic, not from the driver's camera.
const N=7;
export function coatInputs(scene){
  const points=()=>Array.from({length:N},()=>new T.Vector4(0,-5000,0,-999));
  const origin=points(),shape=points(),colour=points(),lamps=points(),nearest=Array(N);
  const dist=new Float64Array(N);
  const sun=new T.Vector3(.851,.142,-.94).normalize();
  const light=scene?.children.find(o=>o.isDirectionalLight);
  const uniforms={fleetOrigin:{value:origin},fleetShape:{value:shape},fleetColour:{value:colour},fleetLamps:{value:lamps},
    fleetSun:{value:sun}};
  function update({player,traffic,camera,time}){
    if(light)sun.copy(light.position).sub(light.target.position).normalize();
    dist.fill(625);nearest.fill(null);
    const {x,y,z}=camera.position;
    function insert(a){
      if(!a||a.offstage||a.wet||!VEHICLE_SPECS[a.kind])return;
      const d=(a.x-x)**2+(a.y-y)**2+(a.z-z)**2;
      if(d>=dist[N-1])return;
      let i=N-1;
      while(i>0&&d<dist[i-1]){
        dist[i]=dist[i-1];nearest[i]=nearest[i-1];i--;
      }
      dist[i]=d;nearest[i]=a;
    }
    insert(player);
    for(const a of traffic)insert(a);
    for(let i=0;i<N;i++){
      const a=nearest[i];
      if(!a){origin[i].w=-999;continue}
      const {w,h,l}=VEHICLE_SPECS[a.kind];
      const c=tint.setHex(a.color??0x85837e);
      const front=a.crushF||0,back=a.crushB||0,shift=.5*(front-back);
      const cy=Math.cos(a.yaw||0),sy=Math.sin(a.yaw||0);
      origin[i].set(a.x+shift*sy,a.y+h*.541,a.z+shift*cy,Number(a.id)||0);
      shape[i].set(w*.491,h*.446,(l-front-back)*.493,cy);
      colour[i].set(c.r,c.g,c.b,sy);
      const bar=lightbar(a,time);
      lamps[i].set(brakeSwitch(a),indicator(a,time),Math.sign(bar)*barPower(bar),1-(a.damage||0)*.73);
    }
  }
  const tint=new T.Color();
  return {uniforms,update};
}

export const clearcoatPars=/* glsl */`
uniform vec3 fleetSun;
#ifdef FLEET_DETAIL
uniform vec4 fleetOrigin[${N}];
uniform vec4 fleetShape[${N}];
uniform vec4 fleetColour[${N}];
uniform vec4 fleetLamps[${N}];
#endif
float stripeAA(float dist,float halfWidth,float blur){
  return 1.-smoothstep(max(0.,halfWidth-blur),halfWidth+blur,abs(dist));
}
vec3 trafficRay(vec3 P,vec3 D,vec3 env,float bodyHeight,float id,float rough){
  float warm=dot(D,fleetSun);
  float sun=max(warm,0.);
  float facingWest=pow(sun,9.);
  vec3 skylight=mix(vec3(.878,.714,.627),vec3(.182,.367,.619),smoothstep(.031,.567,D.y));
  skylight+=vec3(1.,.48,.171)*(.612*facingWest+1.95*pow(sun,44.));
  env=mix(env,skylight,.433*smoothstep(-.046,.13,D.y));
  float side=step(0.,D.x)*2.-1.;
  float t=(side*9.485-P.x)/((abs(D.x)+.00012)*side);
  float deck=P.y-bodyHeight;
  float yAt=bodyHeight+t*D.y;
  float zAt=P.z+t*D.z;
  float blur=clamp(.028+rough*.068*t,.052,.27);
  vec3 orange=mix(vec3(.248,.037,.010),vec3(.613,.087,.017),facingWest);
  if(t>.0&&t<127.){
    float pitch=.000038*clamp(-P.z-640.,-983.,983.);
    yAt-=pitch*(zAt-P.z);
    float slot=mod(zAt+.953,1.905)-.953;
    float fence=max(stripeAA(yAt-1.092,.077,blur),stripeAA(yAt-.343,.131,blur));
    fence=max(fence,.762*stripeAA(yAt-.755,.028,blur*.48));
    fence=max(fence,stripeAA(slot,.052,blur*.7)*(1.-smoothstep(1.06,1.29,yAt))*smoothstep(.152,.318,yAt));
    env=mix(env,orange*1.418,fence*(.97-smoothstep(34.,129.,t)*.89));
    float picket=stripeAA(mod(zAt+.089,.178)-.089,.014,.027+blur*.218);
    picket*=smoothstep(.202,.376,yAt)*(1.-smoothstep(1.046,1.14,yAt));
    env=mix(env,orange,picket*(.751-.67*smoothstep(2.,28.,t)));
    float stayed=(side*11.663-P.x)/((abs(D.x)+.00012)*side);
    float iz=P.z+stayed*D.z;
    float iy=P.y+stayed*D.y;
    float line=mod(iz+7.61905,15.2381)-7.61905;
    float strand=83.4+141.4*pow(abs(iz+640.)/640.,2.);
    float post=stripeAA(line,.108,blur*1.42)*smoothstep(1.,2.,yAt)*(1.-smoothstep(strand-.91,strand+.91,iy));
    float cable=stripeAA(iy-strand,.502,blur*4.);
    env=mix(env,orange,max(post,cable)*.728);
    float tower=min(abs(iz),abs(iz+1280.));
    float towerMask=stripeAA(tower,5.54,blur*3.)*(1.-smoothstep(204.,233.,iy))*smoothstep(.041,.127,D.y);
    env=mix(env,orange*(.418+.424*pow(abs(cos(iz*2.78)),4.)),.719*towerMask);
  }
  if(D.y<-.011){
    float d=bodyHeight/-D.y;
    float x=P.x+d*D.x;
    float z=P.z+d*D.z;
    float mark=stripeAA(mod(x+1.58,3.16)-1.58,.065,.067+rough*.373);
    float roadline=mark*(1.-smoothstep(2.,2.406,abs(mod(z+7.62,15.238)-7.62)));
    vec3 road=mix(vec3(.067,.056,.052),vec3(.123,.092,.069),facingWest)+vec3(.204,.178,.142)*roadline;
    env=mix(env,road,.633*smoothstep(.014,.061,-D.y)*(1.-smoothstep(9.2,10.9,abs(x))));
  }
  #ifdef FLEET_DETAIL
  float best=32.;
  if(bodyHeight<2.25&&abs(D.y)<.85){
    for(int i=0;i<${N};i++){
      vec4 center=fleetOrigin[i];
      if(center.w< -500.||abs(center.w-id)<.5)continue;
      vec4 size=fleetShape[i],dye=fleetColour[i];
      mat2 heading=mat2(size.w,dye.w,-dye.w,size.w);
      vec3 offset=P-center.xyz;
      offset.xz=heading*offset.xz;
      vec3 dir=D;dir.xz=heading*dir.xz;
      vec3 invDir=1./(dir+vec3(.00001));
      vec3 mid=-offset*invDir,halfSide=size.xyz*abs(invDir);
      vec3 nearT=mid-halfSide,farT=mid+halfSide;
      float enter=max(max(nearT.x,nearT.y),nearT.z);
      float exitT=min(min(farT.x,farT.y),farT.z);
      if(enter>.013&&enter<best&&exitT>enter){
        vec3 f=(offset+dir*enter)/size.xyz;
        float canopy=smoothstep(.124,.202,f.y)*(1.-smoothstep(.578,.943,abs(f.z)));
        float taper=.94-.209*max(0.,f.y);
        float inside=(1.-smoothstep(taper-.078,taper+.176,abs(f.x)*abs(f.z)))*smoothstep(.028,.764,exitT-enter);
        inside*=1.-smoothstep(.53,.925,abs(f.z))*smoothstep(.133,.692,f.y);
        if(inside<.021)continue;
        best=enter;
        vec3 base=dye.rgb*(.417+.283*f.y);
        base+=vec3(.083,.068,.057)*stripeAA(f.y,.06,.13);
        base=mix(base,vec3(.013,.024,.031),canopy*.916);
        if(abs(f.x)>.917){
          vec3 endPanel=base;
          // A reflected side window is itself transparent. Its outline,
          // black pillars and polished beltline move with the other car.
          float belt=.152+.021*f.z;
          float roof=.898-.043*f.z*f.z;
          float front=-.591+.418*(f.y-belt);
          float rear=.827-.138*(f.y-belt);
          float edge=min(min(f.z-front,rear-f.z),min(f.y-belt,roof-f.y));
          float glass=smoothstep(.007,.037,edge);
          float wipe=smoothstep(.121,.377,f.y);
          float pillar=stripeAA(f.z-.072-.096*(f.y-belt),.032,.019);
          pillar=max(pillar,stripeAA(f.z-.451,.021,.014));
          float trim=stripeAA(edge,.006,.026);
          vec3 pane=mix(vec3(.018,.033,.043),env,.156+.227*wipe);
          base=mix(base,pane,glass*(1.-pillar));
          float chrome=stripeAA(f.y-belt,.008,.021);
          float shine=stripeAA(f.y+.068,.014,.033);
          base+=vec3(.351,.294,.251)*(trim+chrome)+vec3(.281,.102,.036)*shine;
          // A moving sun glint from the bright side of that car returns
          // along the second specular path through the side glass.
          float backSun=dot(D,normalize(vec3(-fleetSun.x,fleetSun.y,fleetSun.z)));
          float kick=pow(max(.0,backSun),33.);
          base+=vec3(2.81,1.413,.433)*kick*(.113+chrome+trim+shine+glass*.213);
          base=mix(endPanel,base,smoothstep(.917,.998,abs(f.x)));
        }
        base*=.32+.68*smoothstep(-.927,-.386,f.y);
        float spread=min(.192,.058+enter*rough*.043);
        float fx=abs(f.x);
        vec4 lens=fleetLamps[i];
        if(f.z>.953){
          float mask=stripeAA(fx-.671,.197,spread)*stripeAA(f.y+.047,.043,spread);
          base+=vec3(1.,.034,.008)*mask*(.397+2.976*lens.x)*lens.w;
        }
        if(f.z<-.953){
          float mask=stripeAA(fx-.723,.158,spread)*stripeAA(f.y+.163,.061,spread);
          base+=vec3(1.142,.909,.691)*mask*lens.w;
        }
        if(abs(lens.y)>.5&&(lens.y*f.x>.0||lens.y>1.5)){
          float amber=stripeAA(fx-.826,.138,spread)*stripeAA(f.y+.088,.044,spread);
          base+=vec3(3.409,.758,.017)*amber*smoothstep(.63,.978,abs(f.z))*lens.w;
        }
        if(abs(lens.z)>.001){
          float bar=stripeAA(f.x-sign(lens.z)*.294,.316,spread)*stripeAA(f.y-.944,.147,spread);
          base+=(lens.z>0.?vec3(.017,.207,1.):vec3(1.,.037,.008))*bar*abs(lens.z)*6.17;
        }
        env=mix(env,base,.879*inside*(1.-smoothstep(9.,32.,enter)));
      }
    }
  }
  #endif
  return env;
}
`;

export const clearcoatLighting=/* glsl */`
#ifdef FLEET_RIG
// Keep the hue and texture at a hot highlight. A white rectangle sliding
// over the nose is especially distracting beside the passenger mirror.
vec3 direct=reflectedLight.directSpecular;
float peak=max(direct.r,max(direct.g,direct.b));
outgoingLight+=direct*(1./(1.+peak*.287)-1.);
#ifdef FLEET_DETAIL
if(key>=50.&&key<=55.){
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  float cool=max(0.,dot(N,normalize(vec3(-.862,.427,-.276))));
  float warm=max(0.,dot(N,normalize(vec3(.239,.153,-.885))));
  // Low sun and diffuse ambient light enter from opposite windows.
  // Retain the nose, brow and cheek shadows in the broad cabin bounce.
  float upper=smoothstep(1.03,1.362,vLocal.y);
  if(key==50.){
    vec3 bounce=vec3(.087,.098,.114)*cool+vec3(.266,.173,.089)*warm;
    outgoingLight+=albedo*bounce*(.68+.32*upper);
    outgoingLight+=vec3(.014,.005,.001)*pow(warm,5.);
  }else if(key==52.||key==53.){
    float sweep=1.-smoothstep(.139,.534,abs(uvCar.y-.483));
    outgoingLight+=albedo*(.149*cool+.195*warm)+vec3(.021,.010,.004)*sweep*warm;
  }else if(key==54.||key==55.){
    outgoingLight+=albedo*(.082*cool+.116*warm)*upper;
  }
}
#endif
if(key==1.||key==5.||key==24.||key==45.||key==47.||key==48.||key==3.||key==4.||key==16.||key==10.||key==37.||key==38.||key==30.||key==32.){
  vec3 V=normalize(vViewPosition);
  vec3 D=inverseTransformDirection(reflect(-V,normal),viewMatrix);
  vec3 world=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;
  float fresnel=pow(clamp(1.-abs(dot(normal,V)),0.,1.),3.);
  bool windowLayer=key==5.||key==24.||key==45.||key==47.||key==48.;
  float rgh=windowLayer?.063:.103+age*.067;
  if(glassBreak>.001){
    vec3 axis=vec3(flake-.5,fract(flake*9.81)-.5,fract(flake*7.35)-.5);
    D=normalize(D+.427*axis*glassBreak);
    rgh=mix(rgh,.064,glassBreak);
  }
  vec3 radiance=vec3(.289,.317,.351);
  #ifdef ENVMAP_TYPE_CUBE_UV
    radiance=textureCubeUV(envMap,envMapRotation*D,rgh).rgb*envMapIntensity;
  #endif
  radiance=trafficRay(world,D,radiance,vLocal.y,seed,rgh);
  radiance*=vec3(1.093,.977,.912);
  float weight=.173+.591*fresnel;
  if(windowLayer){
    #ifdef FLEET_WINDOW
      weight=(key==45.?.243:.263)+.546*fresnel;
      if(key==45.){
        float tinted=.77+.23*smoothstep(.025,.32,abs(uvCar.y-.47));
        radiance*=vec3(.716,.784,.838)*tinted;
        outgoingLight*=.841;
      }
      bool family=vFlags.x>3.5;
      float density=key==5.?.391:key==45.?.847:key==47.?(family?.338:.396):family?.421:.51;
      if(seed<.5){
        density+=key==5.?.086+.125*smoothstep(.427,1.,uvCar.y):.073;
        outgoingLight*=vec3(.589,.654,.724);
      }
      if(key==47.||key==48.){
        float front=key==47.?1.:0.;
        float edge=min(min(uvCar.x,1.-uvCar.x),min(uvCar.y,1.-uvCar.y));
        float seal=1.-smoothstep(.004,.026,edge);
        float visor=smoothstep(.438,1.,uvCar.y);
        vec3 green=vec3(.569,.856,1.018);
        outgoingLight*=green*(.579+.148*front);
        radiance*=green*(.961+.297*front)*(1.-.543*visor);
        density+=.087*visor+.193*seal;
        weight=.392+.087*front+.36*fresnel;
        #ifdef FLEET_DETAIL
          vec2 uv=vLocal.zy;
          float dust=scratchNoise(uv*vec2(13.1,36.42));
          float grit=surfaceNoise(floor(uv*569.87));
          float fade=1.-smoothstep(.0012,.008,length(fwidth(uv)));
          float staining=(.719+.77*dust)*(.0021+.006*seal);
          radiance+=vec3(staining*(.83+grit*fade));
        #endif
      }
      diffuseColor.a=clamp(density+.341*fresnel+.299*glassBreak+.531*fouling,.218,.959);
      weight=clamp(weight+glassBreak*(.148+.239*flake),0.,.857);
    #else
      weight=.103+.366*fresnel;
    #endif
  }
  if(key==4.||key==16.)weight=.441+.338*fresnel;
  if(key==10.)weight=.092+.284*fresnel;
  weight*=1.-.233*(1.-smoothstep(.14,.698,vLocal.y))*age;
  weight*=1.-.73*fouling;
  outgoingLight=mix(outgoingLight,radiance,weight*(1.-.193*damage));
  // Grazing reflection along polished fender edges. Use lighting direction
  // from the scene so the glint moves across the panel as the car turns.
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  float skySide=smoothstep(.019,.81,dot(N,fleetSun));
  float grazing=1.-smoothstep(.083,.676,abs(dot(V,normal)));
  float aboveRoad=smoothstep(.288,.66,vLocal.y);
  float sunView=clamp(dot(D,fleetSun),.0,1.);
  float soft=.314*skySide*grazing*grazing;
  float hot=1.169*pow(sunView,52.);
  float metalTrim=key==4.||key==16.?1.39:1.;
  outgoingLight+=vec3(1.,.604,.277)*(soft+hot)*aboveRoad*metalTrim*(1.-.51*damage)*(1.-.67*fouling);
}
#endif
`;
