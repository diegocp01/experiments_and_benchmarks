import { caustic, runoff } from './detail.js';
import { strakeWear, coat, rollers, bubbles, canopyLight } from './detail.js';
import { keyLight } from './sky-key.js';
import lowSky from '../assets/light/qwantani-log.jpg';
import { ceiling } from './dive.js';
import { refineSea, entryVertex, entryFoam } from './entry.js';
import { boundary, incident, kelvin, sampling, openWater, createWake } from './wake.js';
import hemisphere from '../assets/light/kloofendal-log.jpg';
import * as T from 'three';
import { windOcean, spectralCoordinates } from './spectrum.js';

// Ship-centred coordinates. The water surface moves past the hull in +Z.
// Bake periodic wave spectra and foam filaments once. Their
// mip chains keep the long views quiet without losing detail near the hull.
const sunDir = keyLight.value.clone();
// Solar elevation measured from the upper-hemisphere HDR texture.
const amberDir = new T.Vector3(-0.555, 0.106, 0.825).normalize();
const tau = Math.PI * 2;

function bake(renderer, width, height, fragmentShader, uniforms = {}, type = T.UnsignedByteType) {
  const target = new T.WebGLRenderTarget(width, height, {
    type,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    wrapS: T.RepeatWrapping,
    wrapT: T.RepeatWrapping,
  });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 v;\n' + fragmentShader,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  scene.add(mesh);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(prev);
  mesh.geometry.dispose();
  mesh.material.dispose();
  return target;
}

const random = /* glsl */ `
  vec2 hash(vec2 p) {
    vec3 p3 = fract(p.xyx * vec3(.1031,.1030,.0973));
    p3 += dot(p3,p3.yzx+33.33);
    return fract((p3.xx+p3.yz)*p3.zy);
  }
  float field(vec2 uv,float scale) {
    vec2 p=floor(uv*scale),f=fract(uv*scale);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(mod(p,scale)).x,hash(mod(p+vec2(1,0),scale)).x,f.x),
      mix(hash(mod(p+vec2(0,1),scale)).x,hash(mod(p+1.,scale)).x,f.x),f.y);
  }
  float fbm(vec2 p){
    return .40*field(p,5.)+.25*field(p,10.)+.16*field(p,20.)+
           .10*field(p,40.)+.06*field(p,80.)+.03*field(p,160.);
  }
`;

const foamBake =
  random +
  /* glsl */ `
  void main(){
    vec2 warp=vec2(fbm(v),fbm(v+vec2(.16,.51))) - .5;
    vec2 q=v+warp*.084;
    vec2 p=floor(q*22.), f=fract(q*22.);
    float r=4.,s=4.;
    for(int a=-1;a<2;++a)for(int b=-1;b<2;++b){
      vec2 d=vec2(float(a),float(b));
      vec2 offset=d+hash(mod(p+d,22.))-f;
      float t=dot(offset,offset);
      s=min(s,max(t,r));
      r=min(r,t);
    }
    gl_FragColor=vec4(warp+.5,clamp((sqrt(s)-sqrt(r))*1.2,0.,1.),fbm(q+vec2(.32,.19)));
  }
`;

const wavesBake = /* glsl */ `
  uniform vec4 modes[64];
  void main(){
    vec2 slope=vec2(0.);
    float h=0.;
    for(int i=0;i<64;i++){
      vec4 k=modes[i];
      float f=6.2831853*dot(k.xy,v)+k.z;
      slope+=normalize(k.xy)*(cos(f)+.21*cos(f*2.))*k.w;
      h+=sin(f)*k.w/length(k.xy);
    }
    gl_FragColor=vec4(slope*.72+.5,h*1.85+.5,1.);
  }
`;

// The upper hemisphere is encoded in log2 radiance. Kloofendal's sun
// occupies u=.595, elevation 47.9 degrees. Rotate the optical axis and
// the directional light together. The high-res sky, water and PMREM all
// sample this same dome. No panorama of land or water is rendered.
const atmosphere = /* glsl */ `
  uniform float night;
  uniform vec3 sun;
  uniform float time;
  uniform sampler2D weather;
  uniform float lateSun;
  const float TAU_SKY=6.283185307;
  vec3 domeLight(vec3 d, float lod){
    float azimuth=atan(d.z,d.x+.000001)-atan(sun.z,sun.x);
    vec2 uv=vec2(mix(.59497,.59985,lateSun)+azimuth/TAU_SKY,asin(clamp(d.y,0.,1.))*4./TAU_SKY);
    vec3 packedSky=textureLod(weather,uv,lod).rgb;
    vec3 radiance=max(vec3(.001), exp2(packedSky*12.75-6.)-.001);
    float mu=max(0.,dot(d,sun));
    float e=max(0.,d.y);
    vec3 veil=vec3(.77,.845,.912) + vec3(.78,.62,.51)*pow(mu,6.);
    vec3 clear=mix(veil*vec3(.87,.946,1.04),radiance*vec3(1.54,1.81,2.14),.982-.76*exp(-e*30.));
    if(lateSun>.5){
      vec3 amber=vec3(.82,.56,.35)+vec3(2.31,1.04,.284)*pow(mu,24.);
      clear=mix(amber*.61,radiance*vec3(.62,.46,.372),.995-.55*exp(-e*58.));
    }
    vec3 dark=mix(vec3(.019,.035,.061),vec3(.0016,.0031,.0097),1.-exp(-e*9.));
    dark+=vec3(.009,.017,.038)*min(1.5,radiance.r);
    return mix(clear, dark, night);
  }
  vec3 air(vec3 d){
    return domeLight(d,5.);
  }
`;

const sky =
  atmosphere +
  random +
  /* glsl */ `
  varying vec3 direction;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main(){
    #include <logdepthbuf_fragment>
    vec3 d=normalize(direction);
    vec3 col=domeLight(d,.08);
    float mu=clamp(dot(sun,d),0.,1.);
    float sunDist=distance(d,sun);
    float disc=1.-smoothstep(.0043,.00585,sunDist);
    col+=mix(mix(vec3(1.,.96,.9),vec3(1.,.54,.2),lateSun),vec3(.55,.71,1.),night)*
      (disc*mix(30.,2.,night)+mix(.84,.14,night)*pow(mu,590.));
    if(night>.02 && d.y>.02){
      vec2 xy=vec2(atan(d.x,d.z)/6.2831853,d.y*.18)*730.;
      vec2 rn=hash(floor(xy));
      float r=length(fract(xy)-.2-.6*rn);
      col+=night*step(.973,rn.y)*exp(-r*r*181.)*rn.x*rn.x*.8*smoothstep(.035,.45,d.y)*(1.-smoothstep(.94,.99,d.y));
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Continuous daylight probe from the measured sky. Direct light carries
// the sun in the BRDF, so limit the solar disk in the indirect probe.
function lightProbe(renderer, weather, low = false) {
  const ibl = bake(
    renderer,
    1024,
    512,
    atmosphere +
      `
    void main() {
      float az=(v.x-.5)*6.2831853, e=(v.y-.5)*3.14159265;
      vec3 d=vec3(cos(az)*cos(e),sin(e),sin(az)*cos(e));
      vec3 col=min(domeLight(d,2.),vec3(6.));
      vec3 ocean=mix(vec3(.022,.057,.074),vec3(.33,.41,.49),pow(1.-abs(d.y),4.));
      gl_FragColor=vec4(mix(ocean,col,smoothstep(-.026,.013,d.y)),1.);
    }`,
    {
      weather: { value: weather },
      night: { value: 0 },
      lateSun: { value: +low },
      sun: { value: low ? amberDir : sunDir },
    },
    renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
  );
  ibl.texture.mapping = T.EquirectangularReflectionMapping;
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromEquirectangular(ibl.texture);
  generator.dispose();
  ibl.dispose();
  return environment.texture;
}

const hull =
  boundary +
  sampling +
  spectralCoordinates +
  /*glsl*/ `
 uniform sampler2D rollers;
 // Run-up on the flared plates. Evaluate in both the water and steel
 // shaders to keep the narrow breaking line bonded to the moving wave.
 float runup(vec2 p,float elevation) {
    if(p.y< -166. || p.y> -98. || abs(p.x)>26. || speed<.05)return 0.;
    float z=p.y-stem(elevation);
    float dist=abs(p.x)-hullSection(p.y,elevation).x;
    float flow=smoothstep(-1.,1.2,z)*exp(-.048*max(z,0.))*min(1.45,pow(speed/12.346,2.));
    vec2 along=vec2(dist*.24,(p.y-travel*.76)*.127+.033*p.x);
    float curl=textureLod(rollers,along,5.).r;
    float contact=exp(-max(dist,0.)*2.8);
    float fold=bump((dist-.52-.083*z+.38*(curl-.32))/.59);
    return flow*(contact*(.456+.355*curl)+fold*(.065+.246*curl));
 }
`;

const waterVertex =
  hull +
  incident +
  kelvin +
  entryVertex +
  /*glsl*/ `
  varying vec3 world;
  varying vec3 slope;
  varying vec2 waterCoord;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){
    vec3 surface=openGrid(position);
    float nearEntry=entry.w>.01 ? 1.-smoothstep(42.,164.,length(surface.xz-entry.xy)) : 0.;
    vec3 delta,deriv;
    incidentSea(surface.xz,delta,deriv);
    float fade=max(nearEntry,1.-smoothstep(475.,1520.,length(surface.xz)));
    // Dampen wave orbital motion normal to the steel. Pressure waves are
    // evaluated in the ship frame so the crest never detaches from the bow.
    if(abs(surface.x)<43.&&abs(surface.z)<174.){
      float edge=edgeOfHull(surface.xz,delta.y);
      delta.xz*=.055+.945*smoothstep(.1,8.,edge);
    }
    waterCoord=surface.xz-vec2(0.,travel);
    #ifdef WIND_SEA
    // The mesh resolves large wind waves. Ripples smaller than the local
    // mesh spacing contribute only to the surface normal in the fragment.
    vec4 broad=surfaceWave(waterCoord);
    delta.y+=broad.b*max(nearEntry,1.-smoothstep(170.,442.,length(surface.xz)));
    #endif
    world=surface+delta*fade;
    slope=deriv*fade*max(nearEntry,1.-smoothstep(230.,530.,length(surface.xz)));
    if(nearEntry>0.){
       vec3 q=entryWave(world.xz);
       world.y+=q.x;slope.xy+=q.yz;
    }
    vec2 p=world.xz;
    if(abs(p.x)<80.&&p.y>-178.&&p.y<254.){
      vec2 e=vec2(.245,0.);
      float h=waterState(p).r;
      float height=world.y+h;
      float ledge=runup(p,height);
      world.y=height+ledge;
      if(ledge>.0001){
        vec2 d=vec2(.082,0.);
        slope.xy+=vec2(runup(p+d,height)-runup(p-d,height),runup(p+d.yx,height)-runup(p-d.yx,height))/.164;
      }
      slope.xy+=vec2(waterState(p+e).r-waterState(p-e).r,waterState(p+e.yx).r-waterState(p-e.yx).r)/(.49);
      slope.z+=.08*h;
    }
    if(abs(p.x)<610. && p.y>stem(0.) && p.y<1660.){
      vec3 system=train(p.x,p.y-stem(0.),speed)+.69*train(abs(p.x)-10.5,p.y-stern(0.),speed)*vec3(1.,sign(p.x),1.);
      system*=1.-smoothstep(610.,1600.,length(p));
      world.y+=system.x;
      slope.xy+=system.yz;
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    #include <logdepthbuf_vertex>
  }
`;

const waterFragment =
  hull +
  atmosphere +
  /* glsl */ `
  varying vec3 world;
  varying vec3 slope;
  varying vec2 waterCoord;
  uniform sampler2D waves;
  uniform sampler2D foam;
  uniform sampler2D whitewater,bubbles;
  uniform vec4 entry;
  uniform highp sampler2DShadow shipShadow;
  uniform mat4 toSun;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  float footprint(vec2 p) {
    return max(abs(p.x)-beam(p.y),max(stem(0.)-p.y,p.y-stern(0.)));
  }
  float visibility(vec3 pos, float fallback) {
    vec3 c=(toSun*vec4(pos,1.)).xyz;
    float frame=max(abs(c.x-.5),abs(c.y-.5));
    if(frame>.498||c.z<=0.||c.z>=1.)return fallback;
    c.z-=.00031;
    vec3 h=vec3(.00064,.00023,0.);
    float light=texture(shipShadow,c)*.32;
    light+=.17*(texture(shipShadow,c+h)+texture(shipShadow,c-h));
    h=vec3(h.y,-h.x,0.);
    light+=.17*(texture(shipShadow,c+h)+texture(shipShadow,c-h));
    return mix(light,fallback,smoothstep(.45,.498,frame));
  }
  void main(){
    #include <logdepthbuf_fragment>
    vec2 p=world.xz;
    float x=abs(p.x),z=p.y;
    vec3 eye=cameraPosition-world;
    float dist=length(eye);
    vec3 V=eye/dist;
    vec2 drift=p-vec2(0.,travel);
    vec2 adv=drift-vec2(1.46,.84)*time;
    vec2 distortion=texture2D(foam,(drift+vec2(-1.,-.5)*time)/730.).xy-.5;
    float compression=0.;
    float sharpness=0.;
    #ifdef WIND_SEA
    vec2 sampleCoord=waterCoord;
    vec4 n1=texture2D(swellBand,windUV(sampleCoord,kWind.x),-.36);
    vec4 n2=texture2D(chopBand,windUV(sampleCoord+distortion*7.,kWind.y),-.32);
    vec4 n3=texture2D(rippleBand,windUV(sampleCoord+distortion*1.62,kWind.z),-.24);
    vec2 gradient=slope.xy+n1.xy+n2.xy+n3.xy;
    // A cross-sea breaks up the repetition of the Fourier patch in long views.
    vec2 windCross=mat2(.713,.701,-.701,.713)*sampleCoord;
    vec2 rolls=texture2D(swellBand,windUV(windCross*.577+distortion*23.,kWind.x)).rg;
    gradient+=mat2(.713,-.701,.701,.713)*rolls*.53*smoothstep(88.,370.,dist);
    compression=.62*slope.z+n1.a+.55*n2.a+.13*n3.a;
    sharpness=n3.w;
    #else
    vec4 n1=texture2D(waves,(adv+distortion*8.25)/74.);
    vec4 n2=texture2D(waves,(drift+vec2(.82,-.28)*time+distortion*4.)/31.);
    vec4 n3=texture2D(waves,(drift+vec2(-.26,.34)*time)/10.1);
    vec2 detail=(n1.xy-.5)*.55+(n2.xy-.5)*.45+(n3.xy-.5)*.38;
    if(dist<420.)detail+=(texture2D(waves,(drift+time*vec2(.08,-.14))/2.94).xy-.5)*
      .29*(1.-smoothstep(80.,420.,dist));
    // Larger scales preserve a broken surface all the way to the horizon.
    vec4 longChop=texture2D(waves,mat2(.78,.62,-.62,.78)*(drift-time*vec2(1.7,.3)+distortion*32.)/235.);
    vec4 crosses=texture2D(waves,(drift+time*vec2(1.,.5)+distortion*57.)/316.);
    vec2 gradient=slope.xy+detail+(longChop.xy-.5)*(.2+.10*smoothstep(270.,590.,dist));
    gradient+=(crosses.xy-.5)*(.12+.11*smoothstep(230.,490.,dist));
    compression=slope.z+(n1.z-.5)*1.42;
    #endif
    vec3 N=normalize(vec3(-gradient.x,1.,-gradient.y));
    vec3 R=reflect(-V,N);
    ${ceiling}
    R.y=abs(R.y);
    float nv=clamp(dot(N,V),0.,1.);
    float rough=(.38+.62*smoothstep(.02,.46,V.y))*(1.-.37*smoothstep(570.,1620.,dist));
    float fresnel=.023+.905*rough*pow(1.-nv,4.8);
    float diff=max(dot(sun,N),0.);
    float nh=max(dot(normalize(sun+V),N),0.);
    float forward=pow(max(0.,dot(-V,sun)),2.);
    float crest=clamp(.37+slope.z*.94+compression*1.46,0.,1.);
    float cloudShadow=texture2D(foam,(drift+time*vec2(-3.,2.))*.00052).r;
    float light=.48+.56*smoothstep(.29,.607,cloudShadow);
    float shade=1.;
    vec3 reflected=air(R)*mix(vec3(.58,.78,.93),vec3(.95,.92,.99),lateSun);
    if(x<170. && abs(z)<260.){
      // Sample the ship's real directional depth map. The section proxy
      // remains available when shadows are focused on an individual pilot.
      vec2 projected=p+sun.xz*20./sun.y;
      float ao=exp(-max(0.,footprint(p))*.11);
      float cover=visibility(world,smoothstep(-6.,1.,footprint(projected)-8.));
      shade=(.34+.66*cover)*(1.-.44*ao);
      // Sample across heights to soften the rough specular response.
      vec3 B=mix(R,vec3(-V.x,V.y,-V.z),.19);
      vec2 bounce=B.xz/max(B.y,.09);
      float wall=.4*(1.-smoothstep(-3.,10.,footprint(p+bounce*4.)));
      wall+=.36*(1.-smoothstep(-4.,14.,footprint(p+bounce*10.)));
      wall+=.24*(1.-smoothstep(-6.,18.,footprint(p+bounce*17.)));
      vec3 hullBounce=mix(vec3(.063,.088,.119),vec3(.002,.004,.007),night);
      reflected=mix(reflected,hullBounce*(.71+.24*B.y+.33*cover),wall);
      light*=shade;
    }
    vec3 deep=vec3(.003,.032,.067)*(.31+.7*diff);
    deep+=vec3(.002,.058,.069)*crest*crest*(.37+1.24*forward);
    deep*=mix(vec3(.95,1.14,1.16),vec3(.73,.54,.65),lateSun);
    deep*=light*mix(vec3(1.),vec3(.15,.18,.24),night);
    vec3 col=mix(deep,reflected,fresnel);
    float spec=pow(nh,2200.)*31.+pow(nh,180.)*.388+pow(nh,42.)*.052;
    if(lateSun>.5){
      float glint=max(0.,dot(R,sun));
      spec=pow(glint,1440.)*18.+pow(glint,190.)*.93+pow(glint,29.)*.16;
    }
    col+=light*spec*mix(mix(vec3(1.,.926,.794),vec3(1.,.43,.119),lateSun),vec3(.038,.063,.11),night);

    vec4 m=texture2D(foam,adv/65.);
    vec4 g=texture2D(foam,drift/18.1+m.xy*.075);
    float breaking=compression+.13*(g.r-.5)+.16*(m.a-.5)+sharpness*.11;
    float froth=smoothstep(.361,.566,breaking)*(.42+.69*g.a);
    float aeration=0.,foamLight=1.;
    #ifdef WIND_SEA
    vec4 fleck=texture2D(foam,waterCoord*.39+(g.xy-.5)*.36+time*vec2(.17,-.059));
    vec2 scar=texture2D(whitewater,windUV(waterCoord+(g.xy-.5)*2.3+(fleck.xy-.5)*1.57,kWind.x)).rg;
    float streakMask=clamp(.48+(m.r-.5)*1.7+(g.a-.5)*1.32+sharpness+(fleck.r-.5)*1.8,0.,1.);
    froth+=smoothstep(.12,.7,scar.r+.15*scar.g)*streakMask*streakMask*.73;
    aeration=scar.g*streakMask*.082;
    #endif
    if(x<450. && z>stem(0.)-8. && z<1710.) {
      float run=max(z-stem(0.),0.);
      float trail=max(0.,z-stern(0.));
      float amp=clamp(speed/12.346,0.,1.4);
      float begin=smoothstep(stem(0.)-2.9,stem(0.)+.5,z);
      float over=smoothstep(stern(0.)-1.,stern(0.)+3.3,z);
      float inner=edgeOfHull(p,world.y);
      vec4 state=waterState(p);
      vec2 eddy=(m.xy-.5)*9.+(g.xy-.5)*3.5;
      float contact=exp(-max(0.,inner)*2.07)*begin;
      float cone=x-run*.35355339+eddy.x;
      float wing=bump(cone/(1.79+run*.016))*exp(-run*.0068)*begin;
      float shoulder=exp(-abs(inner)*.23-run*.012)*begin;
      float border=x-.35355339*trail-11.25+eddy.y;
      float wash=over*(bump(border/(2.35+trail*.028))*exp(-trail*.014)+
         .68*bump((x+eddy.x*1.74)/(10.9+.068*trail))*exp(-.0036*trail));
      // Keep fine bubbles moving with the wider transported concentrations.
      vec2 slip=vec2(clamp(p.x,-1.,1.),1.)*(.37*eddy.yx+.14*eddy.xy)*(.36+state.a);
      float jet=over*(1.-smoothstep(11.,21.+.055*trail,x));
      vec2 churn=drift;
      churn.x+=(.95*sin(.31*drift.y+.39*p.x)+.21*eddy.x);
      vec2 foamUV=mix(drift,churn,jet)+slip;
      vec4 lace=texture2D(foam,vec2(foamUV.x,foamUV.y*.63)/8.8+eddy*.037);
      vec4 suds=texture2D(foam,foamUV/2.5+eddy*.067+lace.xy*.172);
      vec4 speck=texture2D(foam,foamUV/.53+lace.xy*.27);
      vec4 streakNoise=texture2D(foam,vec2(foamUV.x*.171,foamUV.y*.032)+.14*lace.xy);
      float cores=bump((x-3.6-.012*trail+eddy.y*.49)/(1.48+.027*trail))+
                  bump((x-9.42-.062*trail+eddy.x*.58)/(1.44+.029*trail));
      float pressure=jet*amp*exp(-trail*.028);
      float streak=(m.a-.5)*1.28+(g.r-.5)*1.1+(g.a-.5)*1.38+
        (lace.a-.5)*1.29+(suds.r-.5)*1.1+(speck.a-.5)*.68;
      float cobweb=1.-smoothstep(.020,.237,.56*lace.b+.32*suds.b+.12*speck.b);
      float aftLoad=mix(amp,pastThrust(trail),smoothstep(5.,36.,trail));
      float tail=aftLoad*wash*(.16+1.07*smoothstep(13.,112.,trail))+amp*(.62*wing+.43*shoulder);
      foamLight=.57+.24*lace.r+.13*suds.a+.31*speck.r+.11*cobweb;
      float jetFoam=pressure*(cores-.38)*.61;
      float rush=clamp(state.b*.79+.57*tail+state.a*.14+.29*amp*contact+jetFoam,0.,1.6);
      float wisps=(streakNoise.a-.5)*2.25+(streakNoise.r-.5)*1.21;
      float cluster=clamp(.5+streak*.87+.235*cobweb+wisps*(.14+.43*jet),0.,1.45);
      aeration=clamp(aeration+state.g*.67+tail*(.48+streak*.38)+.18*contact*amp+jetFoam*.57,0.,1.);
      froth+=smoothstep(.146,1.13,rush*cluster+.18*rush+.15*state.a)*(.68+.41*speck.r)
          +rush*(.056+.39*cobweb)+contact*(.03+.39*amp);
      // Stretch the entrained air along the shell streamline. Two
      // concentrations separate young breaking crests from dilute foam.
      float surf=amp*exp(-.014*run)*exp(-.24*max(0.,inner))*begin;
      if(surf>.01||rush>.035){
        // Bend fine foam around the flared sections in the local flow.
        float sideFlow=exp(-.16*max(inner,0.))*begin*(1.-over);
        float stationOffset=beam(p.y);
        vec2 flowUV=vec2(x-mix(.159*min(run,30.),stationOffset,.46*sideFlow),drift.y+.16*run);
        flowUV+=sideFlow*vec2(.33*state.r+.16*speck.y,.37*state.a);
        flowUV+=.68*(g.xy-.5)+.182*(lace.xy-.5);
        float trailFoam=texture2D(rollers,flowUV*vec2(.14,.068)).r;
        float breakingFoam=texture2D(rollers,flowUV*.402+vec2(.073*time,-.074*time)+.041*lace.xy).r;
        // Two turbulent scales of stretched air pockets. Reuse the same
        // lookup as the smallest bubbles to stay within mobile sampler limits.
        vec3 cell=texture2D(bubbles,flowUV*.99+.028*speck.xy).rgb;
        vec3 frothSheet=texture2D(bubbles,flowUV*vec2(.293,.174)+.055*lace.rg+vec2(.037,-.086)*time).rgb;
        float fizz=cell.r;
        float threads=clamp(.83*trailFoam+.58*breakingFoam+.59*(fizz-.45),0.,1.);
        float layer=smoothstep(.15,.77,threads);
        float density=clamp(surf+state.b*.75+jetFoam*.56,0.,1.);
        froth=mix(froth,clamp(froth,0.,1.)*(.27+.77*layer)+.38*surf*layer+.20*state.b, density);
        float holes=clamp((.53*frothSheet.g+.47*cell.g)-.332,-.33,.67);
        float laceFine=.64*(cell.b-.57)+.54*(frothSheet.b-.57);
        float aerated=density*(1.-smoothstep(45.,156.,dist));
        froth=clamp(froth*(1.+aerated*(.69*holes+.42*laceFine))+.13*aerated*holes,0.,1.42);
        foamLight*=mix(1.,.43+.56*layer+.53*fizz,density)*(1.+aerated*(.87*laceFine+.32*holes));
        col+=vec3(.025,.057,.066)*aerated*max(0.,.5-frothSheet.g)*(1.-night);
        aeration=clamp(aeration+.31*surf*(1.-layer),0.,1.);
        // A blue-green transmission band below the broken crest.
        col+=vec3(.005,.115,.096)*(1.-night)*surf*(1.-layer)*(.54+1.2*forward);
      }
      // A darker fillet of water directly against the hull.
      col*=1.-.27*exp(-max(0.,inner)*2.8);
    }
    ${entryFoam}
    vec3 milk=mix(vec3(.024,.247,.258),vec3(.004,.019,.038),night);
    col=mix(col,milk*shade,.69*aeration);
    vec3 foamColor=mix(vec3(1.03,1.26,1.32),vec3(.064,.092,.153),night)
      *(.52+.86*diff+g.a*.22)*(.32+.68*light);
    foamColor*=mix(vec3(1.),vec3(.87,.649,.55),lateSun);
    col=mix(col,foamColor*foamLight,min(1.,froth));
    if(night>.01 && x<280. && abs(z)<450. && R.y>.04){
      // At grazing angles some of the edge lamps reflect off wave facets.
      vec2 hit=p+R.xz*(19.75-world.y)/R.y;
      float rail=beam(hit.y)+9.-5.*smoothstep(90.,156.,hit.y);
      float dx=abs(hit.x)-rail;
      float dz=hit.y-162.;
      float lamp=bump(dx/3.2)*bump((mod(hit.y,4.6)-2.3)/1.35)
           *(1.-smoothstep(142.,161.,abs(hit.y)));
      float aftRed=bump(dz/2.8)*(1.-smoothstep(11.,16.,abs(hit.x)));
      float visibility=night*(.014+.29*fresnel)*smoothstep(.04,.22,R.y);
      col+=visibility*(lamp*vec3(.07,.42,.98)+aftRed*vec3(.94,.092,.047));
    }
    float haze=1.-exp(-max(0.,dist-44.)*.000079);
    vec3 hazeSky=domeLight(normalize(vec3(-V.x,.001,-V.z)),5.);
    col=mix(col,hazeSky,haze);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Metric grid with tighter spacing next to the waterline. Beyond the
// moving swells a coarse outer ring carries the ocean to the horizon.
function waterGrid() {
  const nx = 704,
    nz = 1024 + 324;
  const geometry = new T.PlaneGeometry(2, 2, nx, nz);
  geometry.rotateX(-Math.PI / 2);
  const verts = geometry.attributes.position;
  function axis(a, span) {
    const d = Math.abs(a);
    const u = span === 130 ? 52 * d + 92 * d ** 4 + 460 * d ** 9 : 255 * d + 170 * d ** 8;
    return Math.sign(a) * (u + 30400 * d ** 40);
  }
  // Add 324 rows only at the stem. Keep the long-range wake and the
  // separate impact patch's first 108 rows at their original positions.
  const stations = Array.from({ length: 1025 }, (_, j) => axis(j / 512 - 1, 238));
  const low = stations.findIndex((z) => z >= -167),
    high = stations.findIndex((z) => z >= -136);
  for (let j = 0; j <= nz; j++) {
    const z =
      j < low
        ? stations[j]
        : j > high + 324
          ? stations[j - 324]
          : T.MathUtils.lerp(stations[low], stations[high], (j - low) / (high - low + 324));
    for (let i = 0; i <= nx; i++) verts.setXYZ(j * (nx + 1) + i, axis((i * 2) / nx - 1, 130), 0, z);
  }
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  return geometry;
}

// Spray leaves the measured hull on crest arrival. Its initial velocity
// resolves the ship's advance along and across each local section tangent.
function bowSpray(uniforms, rand, renderer) {
  const geometry = new T.BufferGeometry();
  const seeds = new Float32Array(219000 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  for (let i = 192000 * 3; i < seeds.length; i += 3) seeds[i] += 1;
  geometry.setAttribute('position', new T.BufferAttribute(seeds, 3));
  // Keep one RGBA record per emission on the GPU. Rasterise only newborn
  // points into their own texels, preserving the previous launch conditions
  // of every other point as the sea and throttle change beneath them.
  const persistent = renderer.extensions.has('EXT_color_buffer_float');
  const records = persistent
    ? new T.WebGLRenderTarget(512, 428, {
        type: T.FloatType,
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter,
        depthBuffer: false,
        generateMipmaps: false,
      })
    : null;
  const defines = uniforms.swellBand.value ? { WIND_SEA: 1 } : {};
  const emission =
    hull +
    incident +
    /*glsl*/ `
    ivec2 address(){return ivec2(gl_VertexID%512,gl_VertexID/512);}
    float ageSeconds(float lifetime){return fract(time/lifetime+position.z)*lifetime;}
    vec4 liftOff(float t,float dz,float z0,float z,float s,float seed,float jitter,bool aft){
      float pulse=.56+.24*sin(dz*.57-5.9*(time-t)+s*1.33)+.2*cos(.81*dz-3.3*(time-t)+s);
      float ratio=speed/12.346;
      float boost=exp(-.039*dz);
      float peak=boost*(1.68+.86*pulse)*ratio*ratio;
      float radius=exactBeam(z0,peak,hullSection(z0,peak).x);
      vec2 loc=vec2(s*(radius+.065+seed*(.57+1.07*boost)),z);
      if(aft)loc.x=s*(mix(3.66,9.65,step(.5,seed))+3.85*(jitter-.5));
      vec3 offset,grad;
      incidentSea(loc,offset,grad);
      float pressure=waterState(loc).r;
      float start=offset.y+pressure;
      #ifdef WIND_SEA
        start+=surfaceWave(loc-vec2(0.,travel)).b;
      #endif
      pulse=clamp(pulse+.21*offset.y+.74*grad.z,.08,1.12);
      if(!aft){
        start+=runup(loc,start)+.15*max(0.,peak-pressure);
        loc.x=s*max(abs(loc.x),hullSection(loc.y,start).x+.024+seed*.17);
      }
      return vec4(loc.x,start,pulse,speed);
    }
  `;
  const seedPoint = /*glsl*/ `
    bool aft=position.x>1.;
    float s=sign(fract(position.x)-.5);
    float q=abs(fract(position.x)-.5)*2.;
    float dz=pow(q,1.78)*65.;
    float z0=stem(0.)+.05+dz;
    float originZ=aft?stern(0.)+.39+q*q*21.:z0;
    float seed=fract(position.z*19.616+position.y*2.47);
    float jitter=fract(position.z*76.383+position.x*519.621);
  `;
  const sample = 'liftOff(t,dz,z0,originZ,s,seed,jitter,aft)';
  const step = { value: 2 };
  let previous = -Infinity,
    previousScale;
  const scene = new T.Scene(),
    eye = new T.Camera();
  if (records) {
    const writer = new T.Points(
      geometry,
      new T.ShaderMaterial({
        uniforms: { ...uniforms, stepSeconds: step },
        defines,
        depthTest: false,
        depthWrite: false,
        blending: T.NoBlending,
        toneMapped: false,
        vertexShader:
          emission +
          /*glsl*/ `
       uniform float stepSeconds;
       varying vec4 record;
       void main(){
         float t=ageSeconds(.88+.53*position.y);
         gl_PointSize=1.;
         if(t>=stepSeconds){gl_Position=vec4(2.,2.,2.,1.);return;}
         ${seedPoint}
         record=${sample};
         vec2 uv=(vec2(address())+.5)/vec2(512.,428.);
         gl_Position=vec4(2.*uv-1.,0.,1.);
       }`,
        fragmentShader: 'varying vec4 record; void main(){gl_FragColor=record;}',
      }),
    );
    writer.frustumCulled = false;
    scene.add(writer);
  }
  function emit() {
    if (!records) return;
    const now = uniforms.time.value,
      scale = uniforms.lengthScale.value;
    if (previous === now && previousScale === scale) return;
    step.value = now < previous || previousScale !== scale ? 2 : now - previous;
    previous = now;
    previousScale = scale;
    const dest = renderer.getRenderTarget(),
      clear = renderer.autoClear;
    try {
      geometry.setDrawRange(0, seeds.length / 3);
      renderer.autoClear = false;
      renderer.setRenderTarget(records);
      renderer.render(scene, eye);
    } finally {
      renderer.setRenderTarget(dest);
      renderer.autoClear = clear;
    }
  }
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, birth: { value: records?.texture } },
    defines,
    transparent: true,
    depthWrite: false,
    vertexShader:
      emission +
      /*glsl*/ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float viewport;
      uniform highp sampler2D birth;
      varying vec4 particle;
      varying vec2 streakAxis;
      void main(){
        ${seedPoint}
        float lifetime=.88+.53*position.y;
        float t=ageSeconds(lifetime);
        float age=t/lifetime;
        vec4 born=${persistent ? 'texelFetch(birth,address(),0)' : sample};
        float launchSpeed=born.w;
        float v=launchSpeed/12.346;
        float pulse=born.z;
        float start=born.y;
        vec2 loc=vec2(born.x,originZ);
        float angle=atan(max(0.,hullSection(z0,0.).y));
        float normal=launchSpeed*sin(angle);
        float tangential=launchSpeed*cos(angle);
        float boost=aft?exp(-q*q*1.71):exp(-.039*dz);
        float vy=normal*(.48+1.31*pulse)*(.56+position.y*.71)*(.32+.68*boost);
        float vx=tangential*sin(angle)+normal*(.23+position.z*.86);
        float vz=tangential*cos(angle)*(.82+.33*seed);
        if(aft){
          vy=v*(.77+2.56*pulse)*(.72+position.y*.44);
          vx=launchSpeed*(.29-jitter*.44);
          vz=launchSpeed*(1.07+.36*position.z);
        }
        float mist=step(.895,fract(seed*7.61+jitter));
        float spit=(1.-mist)*step(.57,seed);
        // Exponential wind relaxation integrated over the particle lifetime.
        // Fine droplets follow the relative wind. Dense clumps retain their
        // launch momentum longer and fall back near the shell.
        float drag=mix(mix(.94+.53*jitter,.39,spit),3.85,mist);
        float relax=exp(-drag*t),flight=(1.-relax)/drag;
        vec3 air=vec3(1.67+.67*sin(1.33*(time-t)+.16*loc.y),.27*mist,launchSpeed+2.46);
        vec3 terminal=air-vec3(0.,9.81/drag,0.);
        vec3 impulse=vec3(s*vx,vy,vz)-terminal;
        vec3 particlePos=vec3(loc.x,start,loc.y)+terminal*t+impulse*flight;
        float x=particlePos.x,y=particlePos.y,z=particlePos.z;
        // Fade the returning toe of the sheet into the actual moving water.
        float freeboard=1.;
        if(t>.047&&y<4.6){
          vec3 delta,slope;
          incidentSea(particlePos.xz,delta,slope);
          float local=delta.y+waterState(particlePos.xz).r;
          #ifdef WIND_SEA
            local+=surfaceWave(particlePos.xz-vec2(0.,travel)).b;
          #endif
          local+=runup(particlePos.xz,local);
          freeboard=smoothstep(-.07,.055,y-local);
        }
        vec3 velocity=mat3(viewMatrix)*(terminal+impulse*relax);
        streakAxis=velocity.xy*vec2(1.,-1.)/max(.01,length(velocity.xy));
        float drop=.005+.021*jitter*jitter;
        float diameter=mix(drop,.024+.073*jitter,spit);
        float d=mix(diameter+length(velocity.xy)*.0054,.32+.66*position.y+.38*t,mist);
        gl_Position=projectionMatrix*viewMatrix*vec4(x,y,z,1.);
        float px=d*projectionMatrix[1][1]*viewport*.5/max(.2,gl_Position.w);
        gl_PointSize=clamp(px,1.,91.);
        float strength=mix(.67,.31,spit);
        strength=mix(strength,.014,mist);
        particle.x=freeboard*clamp(v*v,0.,1.2)*min(1.,px)*smoothstep(.0,.038,age)*(1.-smoothstep(.47,.98,age))
          *strength*(.39+1.07*pulse)*(.11+.89*boost)*min(1.,92./max(px,1.));
        particle.y=mist;
        particle.z=jitter;
        particle.w=clamp(d/diameter,1.,6.);
        if(particle.x<.001||y< -1.8)gl_Position=vec4(2.,2.,2.,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /*glsl*/ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float night,lateSun;
      uniform sampler2D bubbles;
      varying vec4 particle;
      varying vec2 streakAxis;
      uniform sampler2D foam;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=gl_PointCoord*2.-1.;
        // A droplet streaks along its projected velocity. Mist stays diffuse.
        vec2 side=vec2(-streakAxis.y,streakAxis.x);
        p+=side*dot(side,p)*(particle.w-1.)*(1.-particle.y);
        vec4 floc=texture2D(foam,p*.18+particle.z*vec2(3.16,4.62));
        p+=.53*(floc.xy-.5);
        float falloff=max(0.,1.-dot(p,p));
        falloff*=falloff*clamp(1.+(floc.a-.5)*5.+(floc.r-.5)*2.,.12,2.);
        vec3 col=mix(vec3(.78,1.01,1.12),vec3(.042,.065,.11),night);
        float grains=texture2D(bubbles,p*.094+particle.z*3.47).r;
        col*=mix(vec3(1.),vec3(1.47,1.02,.69),lateSun);
        gl_FragColor=vec4(col*(.82+.36*particle.z),min(1.,particle.x*falloff*(.39+grains*1.26)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const spray = new T.Points(geometry, material);
  spray.name = 'Stem and shoulder spray';
  spray.frustumCulled = false;
  spray.renderOrder = 5;
  spray.onBeforeRender = () => {
    uniforms.viewport.value = renderer.domElement.height;
    geometry.setDrawRange(0, uniforms.speed.value > 0.25 ? seeds.length / 3 : 0);
  };
  spray.userData.emit = emit;
  return spray;
}

// Store a water film on each side of the hull in ship coordinates.
// R is residual wetting, G is draining water. A change of hull resets both.
function plateFilm(renderer, uniforms) {
  const scene = new T.Scene(),
    eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const targets = [0, 1].map(() => new T.WebGLRenderTarget(2048, 192, { depthBuffer: false }));
  uniforms.filmHistory = { value: null };
  const dt = { value: 0 },
    init = { value: true };
  const shader = new T.ShaderMaterial({
    uniforms: { ...uniforms, filmStep: dt, resetFilm: init, drainage: runoff, reflectedSun: caustic },
    defines: uniforms.swellBand.value ? { WIND_SEA: 1 } : {},
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:
      hull +
      incident +
      /*glsl*/ `
     uniform sampler2D filmHistory;
     uniform highp sampler3D drainage,reflectedSun;
     uniform vec3 sun;
     uniform float filmStep;
     uniform bool resetFilm;
     varying vec2 st;
     void main(){
       float local=fract(st.y*2.);
       float side=st.y>.5?-1.:1.;
       float z=(st.x*324.-162.)*lengthScale;
       float y=local*8.-1.5;
       vec2 p=vec2(side*hullSection(z,y).x,z);
       vec3 movement,grad;
       incidentSea(p,movement,grad);
       vec4 state=waterState(p);
       float h=movement.y+state.r;
       #ifdef WIND_SEA
         h+=surfaceWave(p-vec2(0.,travel)).b;
       #endif
       h+=runup(p,h);
       float cover=1.-smoothstep(-.04,.22+.52*state.b,y-h);
       float lanes=texture(drainage,vec3(z*.127+side*.42,y*.149,time*.31)).r;
       vec2 above=st+vec2(.00029*(lanes-.5),min((1.-local)*.46,filmStep*(.013+.052*lanes)));
       float prior=resetFilm?0.:texture2D(filmHistory,st).r;
       float sheet=resetFilm?0.:texture2D(filmHistory,above).g;
       float next=max(cover, sheet*exp(-filmStep*(.95-.51*lanes))-.013*filmStep);
       float damp=max(max(cover,.71*next),prior-filmStep*(.114+.112*(1.-lanes)));
       // Variations of reflected solar irradiance use the spare alpha
       // channel so the steel material stays within 16 texture units.
       float alt=clamp((y-.54*h)/8.,.013,.98);
       float streak=texture(reflectedSun,vec3((z-.38*travel)*.083333,alt,time/3.2)).r;
       float incidence=smoothstep(-.2,.46,side*sun.x);
       float value=(.13+.87*incidence)*streak;
       gl_FragColor=vec4(damp,next,lanes,value);
     }`,
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
  let last = -1,
    oldHull = null,
    index = 0;
  return (t, ship) => {
    init.value = ship !== oldHull || last < 0 || t < last;
    if (!init.value && t - last < 1 / 30) return;
    dt.value = init.value ? 0 : Math.min(0.25, t - last);
    const prev = renderer.getRenderTarget();
    index = 1 - index;
    renderer.setRenderTarget(targets[index]);
    renderer.render(scene, eye);
    renderer.setRenderTarget(prev);
    uniforms.filmHistory.value = targets[index].texture;
    last = t;
    oldHull = ship;
  };
}

function wetShell(material, uniforms) {
  if (material.userData.waterBound) return;
  material.userData.waterBound = true;
  if (uniforms.swellBand.value) material.defines.WIND_SEA = 1;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms.outerCoat = coat;
    shader.uniforms.steelOxide = strakeWear;
    shader.uniforms.shellShade = { value: material.userData.occlusion || null };
    shader.vertexShader =
      'varying vec3 shellPos; attribute vec2 strake; varying vec2 course;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      course=strake;
      shellPos=(modelMatrix*vec4(position,1.)).xyz;`,
      );
    shader.fragmentShader =
      hull +
      incident +
      '\nuniform sampler2D outerCoat,shellShade,steelOxide,filmHistory; varying vec3 shellPos; varying vec2 course;\nuniform sampler2D foam;\nuniform bool modelOnly;\nuniform float night;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float wet=0.;
      float waterBounce=0.;
      float below=smoothstep(.56,1.92,-shellPos.y);
      float weld=0.;
      // Vertical streaks stay on their plates as the swell runs up and recedes.
      // Wrap the forefoot with arc length instead of stretching the ship map.
      vec2 steelUV=vec2(.95*shellPos.z+.43*abs(shellPos.x),mix(shellPos.y,course.y,below));
      float closeSteel=1.-smoothstep(22.,92.,length(vViewPosition));
      vec3 filmCoat=texture2D(outerCoat,steelUV*vec2(.19,.102)+.45*sign(shellPos.x)).rgb;
      vec3 oxide=texture2D(outerCoat,steelUV*vec2(.028,.041)+filmCoat.r*.007).rgb;
      vec3 paintGrain=texture2D(outerCoat,steelUV*.95).rgb;
      float exposed=closeSteel*(1.-below);
      float decay=smoothstep(.56,.84,.48*oxide.g+.39*filmCoat.g+.34*filmCoat.b);
      float tideEdge=exp(-.26*abs(shellPos.y-1.55));
      float plateNoise=(filmCoat.r-.49)*.31+(oxide.g-.48)*.33+.267*(paintGrain.r-.5);
      diffuseColor.rgb*=1.+exposed*(plateNoise-.26*decay-.34*filmCoat.b*tideEdge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.184,.076,.032),decay*exposed*(.097+.28*tideEdge));
      float steelHeight=exposed*((paintGrain.r-.5)*.00056-.00095*filmCoat.b-.00066*decay);
      
      // Runoff originates at the plate seams and travels down the hull.
      // Use longitudinal UVs on the flared bow so the trails stay vertical.
      vec2 sheet=vec2(steelUV.x,shellPos.y);
      vec3 runOff=texture2D(steelOxide,sheet/vec2(6.,10.)+.039*oxide.rg).rgb;
      vec3 fineScale=texture2D(steelOxide,sheet/vec2(1.18,1.84)+.237).rgb;
      vec3 runoffWide=texture2D(steelOxide,sheet/vec2(21.2,18.6)+.26*sign(shellPos.x)).rgb;
      float jointDistance=abs(fract((shellPos.y+.19)/2.43+.5)-.5)*2.43;
      float nearWeld=exp(-jointDistance*9.);
      float lineFade=1.-smoothstep(.005,.065,length(fwidth(sheet)));
      float joint=exp(-jointDistance*75.)*lineFade;
      float chipping=smoothstep(.26,.83,.46*runOff.b+.47*fineScale.b+.39*decay+.18*nearWeld);
      float leach=clamp((runOff.g*.74+runoffWide.g*.48+fineScale.g*.27)*(.53+.57*tideEdge+.37*nearWeld),0.,1.);
      float staining=exposed*(.475*(runOff.r-.47)+.356*(fineScale.r-.47)+.44*(runoffWide.r-.47)-.27*leach-.23*joint-.099*nearWeld);
      diffuseColor.rgb*=max(.42,1.+staining);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.108,.048,.024),exposed*(.52*chipping+.18*leach));
      steelHeight+=exposed*(joint*.0021+.0012*(fineScale.r-.47)-.00133*chipping+.0014*(runOff.r-.47));
      if(below>.001){
        vec2 uv=course;
        uv.x+=floor(uv.y/2.43)*6.66;
        vec2 bay=vec2(12.92,2.43);
        vec2 cell=floor(uv/bay);
        float scatter=fract(52.982*fract(dot(cell,vec2(.36178,.48723))));
        vec2 ridge=abs(fract(uv/bay+.5)-.5)*bay;
        float distNearest=min(ridge.x,ridge.y);
        float dx=max(.001,length(fwidth(course)));
        vec4 stain=texture2D(foam,course*vec2(.0053,.016));
        vec4 trail=texture2D(foam,course*vec2(.021,.134)+stain.rb*.025);
        vec4 chip=texture2D(foam,course*vec2(.51,.736)+trail.rg*.082);
        float salt=smoothstep(.58,.87,.25*stain.g+.35*trail.a+.4*chip.r);
        float seam=1.-smoothstep(.0,.018+.44*dx,distNearest);
        weld=seam*min(1.,.027/dx)*(.78+.41*chip.r);
        float grind=1.-smoothstep(.0,.112+.26*dx,distNearest);
        float repair=grind*min(1.,.174/dx);
        // Subtle staggered butt welds. The old projected paint remains
        // visible above the boot topping, where it carries draft stencils.
        vec3 bottom=mix(vec3(.109,.0214,.0165),vec3(.229,.064,.037),stain.r);
        bottom*=.745+.28*trail.g+.087*scatter+.097*chip.g;
        bottom+=vec3(.043,.032,.021)*(salt+.44*repair);
        bottom*=1.-.36*weld;
        float edge=smoothstep(.89,1.18,-shellPos.y+.17*(chip.r-.5)+.13*(trail.a-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,bottom,below*edge);
        diffuseColor.rgb+=vec3(.036,.049,.033)*salt*(1.-smoothstep(.5,3.24,-shellPos.y));
      }
      if(!modelOnly && shellPos.y<9.8){
        vec3 movement,grad;
        incidentSea(shellPos.xz,movement,grad);
        vec4 state=waterState(shellPos.xz);
        float h=movement.y+state.r;
        vec2 waterXY=shellPos.xz-vec2(0.,travel);
        #ifdef WIND_SEA
          vec4 broad=surfaceWave(waterXY);
          h+=broad.b;
          grad.xy+=broad.xy;
        #endif
        h+=runup(shellPos.xz,h);
        float film=shellPos.y-h;
        float tide=.25+state.g*.55+state.b*.64;
        vec2 plate=vec2(shellPos.z+shellPos.x,shellPos.y);
        vec4 drips=texture2D(foam,plate*vec2(.26,.024)+vec2(0.,.027*time));
        float mark=clamp(1.-smoothstep(.0,tide+.44+.55*drips.x,film),0.,1.);
        wet=mark*(.78+.33*drips.g)*(1.-.73*below);
        float rivulets=texture2D(rollers,plate*vec2(.58,.068)+vec2(0.,time*.128)).r;
        vec2 plateST=vec2((shellPos.z/lengthScale+162.)/324.,.5*clamp((shellPos.y+1.5)/8.,.006,.994)+.5*step(0.,-shellPos.x));
        vec4 history=texture2D(filmHistory,plateST);
        float stream=.57*history.b+.43*rivulets;
        float linger=(1.-smoothstep(5.,6.4,shellPos.y))*max(history.r*(.44+.31*stream),history.g*(.74+.39*stream));
        wet=clamp(max(linger,wet+.43*rivulets*mark),0.,1.);
        steelHeight+=closeSteel*history.g*(stream-.48)*.00134;
        diffuseColor.rgb*=1.-(.27+.21*rivulets)*wet;
        float splashBand=1.-smoothstep(.0,.41+.63*rivulets,abs(film));
        diffuseColor.rgb+=vec3(.23,.34,.37)*splashBand*state.b*rivulets;
        diffuseColor.rgb+=vec3(.27,.38,.44)*(1.-smoothstep(-.065,.104,film-.35*(drips.r-.5)))*state.b;
        vec4 dance=texture2D(foam,waterXY*.068+grad.xy*.29+vec2(.031,.013)*film);
        waterBounce=(.21+state.g*.68)*(.24+1.37*dance.r*dance.a+2.22*history.a*history.a)*
          (1.-smoothstep(.2,9.,film))*(1.-night*.92);
      }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(mix(roughnessFactor+exposed*(plateNoise+.21*decay+.18*leach-.21*chipping+.24*(fineScale.r-.47)),.206,wet)-.09*below*weld,.16,.97);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          vec3 dxPlate=dFdx(-vViewPosition),dyPlate=dFdy(-vViewPosition);
          vec3 aPlate=cross(dyPlate,normal),bPlate=cross(normal,dxPlate);
          float jac=dot(aPlate,dxPlate);
          vec3 steelSlope=(aPlate*dFdx(steelHeight)+bPlate*dFdy(steelHeight))*sign(jac)/max(abs(jac),1.e-11);
          normal=normalize(normal-clamp(steelSlope,-.12,.12));
          `,
        )
        .replace(
          '#include <aomap_fragment>',
          `
          #include <aomap_fragment>
          vec2 plateUV=vec2((shellPos.z+176.)/344.,.5*clamp((shellPos.y+2.)/21.,.001,.999)+.5*step(0.,-shellPos.x));
          float shadeSide=texture2D(shellShade,plateUV).r*(255./127.)*smoothstep(-1.9,1.,shellPos.y);
          reflectedLight.indirectDiffuse*=1.-shadeSide*vec3(.94,.905,.87);
          reflectedLight.indirectSpecular*=1.-shadeSide*.76;
        `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          outgoingLight+=waterBounce*vec3(.019,.063,.065);
          #include <opaque_fragment>`,
        );
  };
  material.needsUpdate = true;
}

export function makeSea(scene, renderer) {
  let seed = 8465;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const modes = Array.from({ length: 64 }, (_, i) => {
    const k = 5 * Math.pow(22, i / 64);
    const angle = (rand() + rand() - 1) * 1.65 + 0.3;
    return new T.Vector4(
      Math.round(Math.cos(angle) * k),
      Math.round(Math.sin(angle) * k),
      tau * rand(),
      0.051 * (0.65 + 0.7 * rand()),
    );
  });
  const wind = windOcean(renderer);
  const waves = wind ? null : bake(renderer, 512, 512, wavesBake, { modes: { value: modes } });
  const foam = bake(renderer, 512, 512, foamBake);
  function loadDome(url, name) {
    const weather = new T.Texture();
    weather.name = name;
    weather.wrapS = T.RepeatWrapping;
    weather.colorSpace = T.NoColorSpace;
    const ready = new Promise((resolve, reject) => {
      // File URLs and HTTP use the same embedded JPEG.
      const image = new Image();
      image.onload = () => {
        weather.image = image;
        weather.needsUpdate = true;
        resolve();
      };
      image.onerror = reject;
      image.src = url;
    });
    return { weather, ready };
  }
  const day = loadDome(hemisphere, 'Kloofendal 48°'),
    sunset = loadDome(lowSky, 'Qwantani 6°');
  const lit = Promise.all([day.ready, sunset.ready]).then(() => {
    day.env = lightProbe(renderer, day.weather);
    scene.environment = day.env;
  });
  let low = false;

  const wake = createWake(renderer, foam.texture);
  const uniforms = {
    ...wake.params,
    time: { value: 0 },
    night: { value: 0 },
    sun: { value: sunDir },
    lateSun: { value: 0 },
    modelOnly: { value: false },
    viewport: { value: 900 },

    waves: { value: waves?.texture },
    swellBand: { value: wind?.output[0].texture },
    chopBand: { value: wind?.output[1].texture },
    rippleBand: { value: wind?.output[2].texture },
    rollers,
    bubbles,
    whitewater: wind?.white ?? { value: null },
    shipShadow: { value: null },
    toSun: { value: new T.Matrix4() },
    foam: { value: foam.texture },
    weather: { value: day.weather },
  };
  const updateFilm = plateFilm(renderer, uniforms);
  const ocean = new T.Mesh(
    waterGrid(),
    new T.ShaderMaterial({
      uniforms,
      defines: wind ? { WIND_SEA: 1 } : {},
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      side: T.DoubleSide,
    }),
  );
  ocean.name = 'North Atlantic swells';
  ocean.frustumCulled = false;
  ocean.renderOrder = 4;
  const dome = new T.Mesh(
    new T.SphereGeometry(32000, 32, 20),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      side: T.BackSide,
      vertexShader: `
      varying vec3 direction;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        #include <logdepthbuf_vertex>
      }`,
      fragmentShader: sky,
    }),
  );
  dome.name = 'Marine cloud layer';
  dome.frustumCulled = false;
  dome.renderOrder = 5;
  const sun = new T.DirectionalLight(0xffebcf, 3.2);
  sun.position.copy(sunDir).multiplyScalar(400);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -132, right: 132, top: 136, bottom: -136, near: 200, far: 600 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.092;
  sun.shadow.bias = -0.00019;
  sun.shadow.radius = 0.72;
  // Large coverage for peripheral casters and the sea even when the
  // high-density light camera is centred on a flight-deck detail.
  sun.name = 'Sun · detail';
  const survey = new T.DirectionalLight(0xffffff, 0);
  survey.name = 'Sun · whole ship';
  survey.position.copy(sun.position);
  survey.castShadow = true;
  survey.shadow = sun.shadow.clone();
  survey.shadow.mapSize.set(3072, 3072);
  survey.shadow.camera.zoom = 0.96;
  survey.shadow.camera.updateProjectionMatrix();
  survey.shadow.autoUpdate = false;
  survey.shadow.needsUpdate = true;
  ocean.onBeforeRender = () => {
    uniforms.shipShadow.value = survey.shadow.map?.depthTexture;
    uniforms.toSun.value.copy(survey.shadow.matrix);
  };
  const fill = new T.HemisphereLight(0xd8e6ff, 0x737e83, 0.8);
  const amber = new T.Color(0xffb572),
    sunsetFog = new T.Color(0xffc398);
  const directDay = new T.Color(0xffe7c5),
    directNight = new T.Color(0xa2c7ff);
  const fogDay = new T.Color(0xdde7ed),
    fogNight = new T.Color(0x132339);
  scene.fog = new T.Fog(fogDay, 360, 5100);
  const spray = bowSpray(uniforms, rand, renderer);
  scene.add(ocean, dome, sun, survey, fill, spray);
  const refine = refineSea(scene, ocean);
  function surfaceAt(x, z, ahead = 0, parameter) {
    const travel = uniforms.travel.value + uniforms.speed.value * ahead;
    return openWater(x, z, uniforms.time.value + ahead, travel, wind, parameter);
  }
  function update(t, night = 0, speed = 12.346, ship, op, golden = false) {
    refine(op);
    wind?.update(t);
    wake.update(t, speed, ship?.scale.z || 1);
    if (ship) wetShell(ship.userData.shellPaint, uniforms);
    uniforms.time.value = t;
    uniforms.night.value = night;
    uniforms.speed.value = speed;
    updateFilm(t, ship);
    spray.userData.emit();
    if (low !== golden) {
      low = golden;
      if (low && !sunset.env) sunset.env = lightProbe(renderer, sunset.weather, true);
      const source = low ? sunset : day;
      scene.environment = source.env;
      uniforms.weather.value = source.weather;
      uniforms.lateSun.value = Number(low);
      const dir = (uniforms.sun.value = low ? amberDir : sunDir);
      keyLight.value.copy(dir);
      survey.position.copy(dir).multiplyScalar(400);
      sun.position.copy(survey.position).add(sun.target.position);
      sun.shadow.radius = low ? 1.12 : 0.72;
      fill.color.setHex(low ? 0xbfcff8 : 0xd8e6ff);
      survey.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
    }
    canopyLight.canopySky.value = uniforms.weather.value;
    canopyLight.skyRay.value.copy(uniforms.sun.value);
    canopyLight.skyLow.value = +low;
    canopyLight.skyNight.value = night;
    scene.environmentIntensity = (low ? 0.81 : 0.575) * (1 - night) + 0.043 * night;
    sun.color.copy(low ? amber : directDay).lerp(directNight, night);
    sun.intensity = (low ? 4.9 : 4.47) * (1 - night) + 0.71 * night;
    fill.intensity = (low ? 0.49 : 0.57) * (1 - night) + 0.43 * night;
    scene.fog.color.copy(low ? sunsetFog : fogDay).lerp(fogNight, night);
  }
  update(0);
  return { update, surfaceAt, sun, survey, fill, ocean, dome, wake, wind, spray, ready: lit };
}
