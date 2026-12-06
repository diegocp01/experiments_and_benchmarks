import * as T from 'three'
import { trainHead } from './trains.js'

const shading = /* glsl */ `
varying vec3 location;
uniform sampler2D noiseField;
uniform vec3 head;
float grain(vec2 p){return texture2D(noiseField,(p+.5)/256.).r;}
float strata(vec2 p) {
  return grain(p)*.45 + grain(p*2.4)*.29 + grain(p*5.3)*.16 + grain(p*13.)*.1;
}
float sqrN(float a){return a*a;}
vec3 mineral(vec2 p){
  float g=strata(p*vec2(.67,1.3));
  float band=p.y+.7*grain(p*.19)+.33*g;
  float f=grain(vec2(0.,band*3.1));
  float shale=grain(vec2(p.x*.83,band*24.));
  float grainy=grain(p*39.);
  float crack=1.-smoothstep(.001,.022,abs(g-.4));
  vec3 stone=mix(vec3(.08,.076,.071),vec3(.23,.116,.063),.85*f);
  float fleck=smoothstep(.66,.81,strata(p*8.));
  stone*=.45+shale*.9+grainy*.4;
  stone*=mix(.73,1.25,smoothstep(.48,.57,g));
  return stone*(.44+1.17*f)*(1.-crack*.53)+vec3(.22,.185,.14)*fleck;
}
vec3 fixture(vec3 N,vec3 V,vec3 L,vec3 albedo,vec3 F,float r){
  float cosine=max(0.,dot(N,L));
  float power=2./(.012+r*r*r*r);
  float spec=pow(max(0., dot(N,normalize(L+V))),power)*(.07*power+.35);
  return albedo*(cosine*.84+.16)+F*spec*cosine;
}
vec3 night(vec3 p,vec3 N,vec3 color,float r,float metal) {
  vec3 V=normalize(cameraPosition-p);
  float grazing=pow(1.-max(0.,dot(N,V)),4.);
  vec3 R=reflect(-V,N);
  vec3 F=mix(mix(vec3(.038),color,metal),vec3(1.),grazing*(1.-.75*r));
  vec3 base=color*(1.-.82*metal);
  vec3 moon=normalize(vec3(1.2,1.95,-.64));
  vec3 sky=vec3(.121,.179,.308);
  vec3 result=(base+F*(.54+.37*R.y)) * sky * (.68+.32*N.y);
  result+=fixture(N,V,moon,base,F,r)*vec3(.18,.28,.48);
  vec3 utility = p.y < -11.5 ? vec3(-10.95,-14.81,16.39) : vec3(23.2*sign(p.x),-6.5,2.3*sign(p.z));
  vec3 delta=utility-p;
  vec3 amber=(base+F)*(.19+max(dot(normalize(delta),N),0.))*vec3(3.1,1.24,.37)/(.76+dot(delta,delta));
  #ifdef STONE
    return result*.76 + base*vec3(.112,.082,.076) + amber*.7;
  #endif
  if(p.y>-.16) {
    float lampX=sign(p.x)*(abs(p.x)<10.?5.3:14.7);
    vec3 lamp=vec3(lampX,5.5,sign(p.z)*3.5)-p;
    float weight=33./(dot(lamp,lamp)+3.)*smoothstep(-.3,2.,lamp.y);
    result+=fixture(N,V,normalize(lamp),base,F,r)*weight*vec3(1.8,.86,.32);
    float shop=1./(1.+.21*sqrN(p.z+6.)+.25*sqrN(p.y-1.4));
    result+=(base+F*.64)*shop*vec3(1.55,.65,.265);
    float flood=1./(1.+.056*sqrN(p.y-2.8)+.21*sqrN(p.z+7.));
    result+=base*flood*vec3(.42,.225,.115);
    // The terrace and storefronts reflect across glossy bodywork.
    float edge=exp(-sqrN((R.y-.18)/(.036+.25*r)));
    result+=F*(1.-r)*edge*mix(vec3(.8,1.,1.5),vec3(2.,1.,.4),smoothstep(-.8,.45,-R.z));
    return result;
  }
  bool hall=p.y>=-5.18;
  bool lower=p.y<-11.78;
  float u=lower?p.z:p.x;
  float lateral=lower?p.x:(p.z>=0.?p.z:-p.z-2.75);
  float ceiling=hall?-1.16:(lower?-12.02:-6.12);
  float strip=lower?18.3:(hall?9.55:12.2);
  float xdist=mod(u+2.9,5.8)-2.9;
  vec3 D=vec3(-xdist, max(.26,ceiling-p.y), (strip-lateral)*(p.z<0.?-1.:1.));
  if(lower)D=vec3(strip-lateral,D.y,-xdist);
  float reach=1./(1.+.05*sqrN(lateral-strip));
  if(hall && p.z<3. && p.z>-11.)reach=.32;
  if(lower && p.x<14.9)reach=p.x>5.&&p.z>13.?.85:.12;
  reach*=smoothstep(-.84,.45,ceiling-p.y);
  vec3 light=hall?vec3(.95,1.34,1.53):vec3(.69,1.18,1.57);
  if(hall) {
    vec3 K=vec3(clamp(p.x,17.65,20.65),-2.78,9.85)-p;
    float warmth=smoothstep(-.05,.45,K.y)/(1.+.32*dot(K,K));
    light=mix(light,vec3(2.31,1.09,.36),warmth);
    amber+=warmth*(base+F)*vec3(.95,.39,.09);
  }
  float ripple=.62+.34*cos(u*1.08331);
  float tunnels=lower?1.-smoothstep(13.,18.,abs(u+.5)):1.-smoothstep(18.,23.6,abs(u));
  if(!hall)reach*=.18+.82*tunnels;
  else reach*=.36+.64*tunnels;
  result=result*.44+amber;
  result+=light*reach*((base+F*.75)*.27+fixture(N,V,normalize(D),base,F,r)*ripple*1.07);
  result+=F*reach*(1.-r)*light*exp(-sqrN((R.y-.41)/(.05+.23*r)));
  if(!hall){
    float distanceAhead=lower?u-head.z:(p.z>0.?u-head.x:head.y-u);
    float w=lateral-(lower?21.25:9.75);
    float h=p.y-(lower?-15.5:-9.9);
    float cone=1.1+.25*max(0.,distanceAhead);
    float beam=smoothstep(-.8,.6,distanceAhead)*exp(-.65*(w*w+h*h)/(cone*cone))/(1.+.045*sqrN(distanceAhead));
    result+=(base+F)*vec3(4.,3.89,3.38)*beam*(1.-smoothstep(7.,10.,distanceAhead));
  }
  return result;
}
`

export function illuminate({ scene, updates }) {
  let seed = 37829
  const data = new Uint8Array(256 * 256)
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const noise = new T.DataTexture(data, 256, 256, T.RedFormat)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.magFilter = T.LinearFilter
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const head = new T.Vector3()
  updates.push((t) => head.set(trainHead(t, 0), trainHead(t, 1), trainHead(t, 2)))
  const visited = new Set()
  scene.add(new T.HemisphereLight(0xffeedf, 0xa9bbdf, 1.7))
  scene.traverse((o) => {
    const m = o.material
    if (!m?.isMeshStandardMaterial || visited.has(m)) return
    visited.add(m)
    const { finish, packed } = m.userData
    const before = m.onBeforeCompile.bind(m)
    const key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + 'night' + (finish || '') + !!packed
    m.onBeforeCompile = (s, renderer) => {
      before(s, renderer)
      s.uniforms.head = { value: head }
      s.uniforms.noiseField = { value: noise }
      const vary = packed ? 'varying vec2 surface; varying vec3 emit;\n' : ''
      s.vertexShader =
        'varying vec3 location;\n' +
        vary +
        (packed ? 'attribute vec2 finish; attribute vec3 radiance;\n' : '') +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
          #include <project_vertex>
          vec4 localPos=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            localPos=instanceMatrix*localPos;
          #endif
          location=(modelMatrix*localPos).xyz;
          ${packed ? 'surface=finish; emit=radiance;' : ''}
        `
        )
      s.fragmentShader =
        vary +
        (finish ? '#define ' + finish + '\n' : '') +
        shading +
        s.fragmentShader.replace(
          /#include <lights_physical_fragment>[\s\S]*?#include <opaque_fragment>/,
          `
          vec3 N=inverseTransformDirection(normal,viewMatrix);
          vec2 st=abs(N.y)>.65?location.xz:(abs(N.z)>.55?location.xy:location.zy);
          #ifdef STONE
            diffuseColor.rgb=mineral(st);
          #endif
          #ifdef CONCRETE
            diffuseColor.rgb*=.38+.9*strata(st*1.23)+.35*grain(st*60.);
          #endif
          #ifdef TILE
            vec2 uvTile=st*vec2(1.35,1.35);
            if(abs(N.y)<.5){
              uvTile=st*vec2(3.25,6.5);
              uvTile.x+=.5*mod(floor(uvTile.y),2.);
            }
            vec2 seams=abs(fract(uvTile+.5)-.5);
            vec2 aa=abs(fwidth(uvTile))+.001;
            vec2 line=clamp((.016-seams)/aa+.5,0.,1.)*min(vec2(1.),.037/aa);
            diffuseColor.rgb*=(.88+.16*grain(floor(uvTile))+.09*grain(st*35.))*(1.-max(line.x,line.y)*.62);
          #endif
          ${packed ? 'roughnessFactor=surface.x; metalnessFactor=surface.y; totalEmissiveRadiance=emit;' : ''}
          vec3 outgoingLight=night(location,N,diffuseColor.rgb,roughnessFactor,metalnessFactor)+totalEmissiveRadiance;
          #include <opaque_fragment>
        `
        )
    }
  })
}
