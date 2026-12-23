// Match the sampled panorama to a hit on a local street canyon. The ray
// keeps the world direction over the skyline, while nearby walls and trees
// slide around the nose in the correct direction during a steering input.
import {ATLAS,PROBES,probeIndex,circuitProbeGLSL} from './atlas.js';
import {sample,L} from '../track.js';

const origins=Array.from({length:PROBES},(_,i)=>sample(i*L/PROBES));
export function locateProbes(vars,station,position){
  const t=probeIndex(station),i=Math.floor(t);
  for(let j=0;j<2;j++){
    const p=origins[(i+j)%PROBES];
    const a=j?vars.toSecondProbe:vars.toFirstProbe;
    a.value.set(position.x-p.x,position.y-p.y-ATLAS.eye,position.z-p.z,j?t-i:i);
  }
}

export const varnish=/*glsl*/`
  ${circuitProbeGLSL}
  uniform vec4 toFirstProbe,toSecondProbe;
  uniform float carReflect;
  vec3 carRadiance(vec3 worldRay,vec3 p,float rough){
    vec3 local=carBasis*worldRay;
    float roof=mix(22.,4.24,carPlace.y);
    float terrace=mix(10.4,6.65,carPlace.y);
    float ground=1.-smoothstep(-.79,-.05,local.y);
    float d=min(41.,min(roof/max(.001,local.y),terrace/max(.001,abs(local.x))));
    float shelter=1.-smoothstep(.18,.67,local.y);
    float parallax=mix(mix(.14,.973,shelter),1.,carPlace.y);
    vec3 target=worldRay*d+p*parallax;
    float level=circuitProbeLod(rough);
    float id=toFirstProbe.w;
    vec3 left=normalize(target+toFirstProbe.xyz*parallax);
    vec3 right=normalize(target+toSecondProbe.xyz*parallax);
    vec3 field=mix(circuitProbe(left,id,level),circuitProbe(right,id+1.,level),smoothstep(0.,1.,toSecondProbe.w));
    vec3 road=vec3(.119,.113,.104)*mix(1.,.253,carPlace.y);
    return mix(field,road,ground*.943);
  }
`;

export const finishRadiance=/*glsl*/`
  float coat=float(kind>1.5&&kind<2.5);
  float weave=float(kind>.5&&kind<1.5);
  float tyre=float(kind>2.5&&kind<3.5);
  float visor=float(kind>5.5&&kind<6.5);
  float film=float(vSurface.w>.5&&vSurface.w<26.&&vSurface.x<.47);
  float fresnelCos=max(0.,dot(normal,normalize(vViewPosition)));
  float fifth=pow(1.-fresnelCos,5.);
  if(carReflect>.001&&(weave+coat+tyre+visor+film+metalnessFactor)>.42){
    vec3 viewDir=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    vec3 p=(cameraPosition-carOrigin)-viewDir*length(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(normalize(-vViewPosition),normal),viewMatrix);
    float polish=clamp(coat+film+visor,0.,1.);
    float rough=clamp(roughnessFactor-(.04*polish+.072*weave),.11,.66);
    vec3 environment=carRadiance(ray,p,rough);
    float shadow=1.-.47*smoothstep(.26,.81,roughnessFactor);
    float glaze=(.039+.506*fifth)*(.91+.14*weave);
    float lacquer=max(polish,weave*.815);
    float luminance=dot(environment,vec3(.2126,.7152,.0722));
    float overhead=smoothstep(.26,.72,ray.y);
    float horizon=smoothstep(-.035,.087,ray.y)*(1.-overhead);
    environment=mix(vec3(luminance),environment,.82-.267*lacquer);
    environment*=mix(1.,.51,overhead*(1.-carPlace.y)*lacquer);
    environment*=mix(.321,1.887,smoothstep(.097,.535,luminance));
    environment*=1.+.44*horizon*polish;
    float amount=(.71+.26*lacquer)*carReflect;
    radiance=mix(radiance,environment*shadow,amount);
    // A thin neutral lacquer layer sits above the colored base coat.
    totalEmissiveRadiance+=environment*shadow*glaze*lacquer*carReflect*(.91-.29*overhead);
  }
`;
