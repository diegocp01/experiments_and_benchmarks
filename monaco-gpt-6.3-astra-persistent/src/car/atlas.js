// The equirectangular panoramas use projected world directions, not UVs
// anchored to a car. A single shared texture keeps this affordable on mobile.
import * as T from 'three';
import {assetURL} from '../assets.js';
import {L} from '../track.js';

export const ATLAS={columns:16,rows:16,width:192,height:96,border:4,eye:1.113};
export const PROBES=ATLAS.columns*ATLAS.rows;
export const probeIndex=s=>((s%L+L)%L)*PROBES/L;
let atlas;
export function getCircuitAtlas(){
  if(!atlas){
    atlas=new T.TextureLoader().load(assetURL('assets/car/circuit.webp'));
    atlas.name='Monaco • 256 radiance probes';
    atlas.flipY=false;
    // Each texel stores sqrt(radiance / (1 + radiance)), not sRGB.
    atlas.colorSpace=T.NoColorSpace;
    atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter;
    atlas.generateMipmaps=true;
  }
  return atlas;
}

export const circuitProbeGLSL=/* glsl */`
  #ifndef MONACO_CIRCUIT_RADIANCE
  #define MONACO_CIRCUIT_RADIANCE
  uniform sampler2D circuitAtlas;
  vec3 circuitProbe(vec3 unitRay,float tileIndex,float lod){
    vec2 st=vec2(.5+atan(unitRay.z,unitRay.x)*.1591549431,.5-asin(clamp(unitRay.y,-1.,1.))*.3183098862);
    st=(vec2(${ATLAS.border}.)+st*vec2(${ATLAS.width-2*ATLAS.border}.,${ATLAS.height-2*ATLAS.border}.))/vec2(${ATLAS.width}.,${ATLAS.height}.);
    vec2 tile=vec2(mod(tileIndex,${ATLAS.columns}.),mod(floor(tileIndex/${ATLAS.columns}.),${ATLAS.rows}.));
    vec3 e=textureLod(circuitAtlas,(tile+st)/vec2(${ATLAS.columns}.,${ATLAS.rows}.),lod).rgb;
    vec3 r=e*e;
    return r/max(vec3(.043),vec3(1.)-r);
  }
  float circuitProbeLod(float roughness){
    return clamp(log2(max(1.,32.*roughness*roughness)),0.,2.);
  }
  vec3 circuitRadiance(vec3 worldRay,float stationMetres,float roughness){
    float t=fract(stationMetres/${Number(L).toFixed(6)})*${PROBES}.;
    float i=floor(t),lod=circuitProbeLod(roughness);
    vec3 ray=normalize(worldRay);
    return mix(circuitProbe(ray,i,lod),circuitProbe(ray,i+1.,lod),smoothstep(0.,1.,t-i));
  }
  #endif
`;
