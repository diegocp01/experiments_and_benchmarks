import {paint} from './geometry.js'

// The white safety spiral and the shaft share one angular exposure. Integrate
// coverage across the shutter interval so the marking never aliases to a
// static white ring when the camera and rotor momentarily synchronise.
export function spinnerPaint(shutter){
  const mat=paint(0x212329,.276,.353)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.turn=shutter
    shader.vertexShader='varying vec2 rotorPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nrotorPoint=position.xy;')
    shader.fragmentShader='uniform float turn; varying vec2 rotorPoint;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`#include <map_fragment>
        float r=length(rotorPoint);
        float u=(r-.023)/.184;
        float angle=atan(rotorPoint.x,rotorPoint.y);
        float theta=angle-2.14-6.235*u;
        float d=abs(atan(sin(theta),cos(theta)));
        float halfWidth=.661-.501*u;
        float blur=max(turn*.5,min(.29,.51*fwidth(d))+.005);
        float span=max(0.,min(d+blur,halfWidth)-max(d-blur,-halfWidth));
        float paint=span/(2.*blur);
        paint*=1.-smoothstep(.202,.209,r);
        paint=mix(1.,paint,smoothstep(.012,.022,r));
        float radialWidth=max(fwidth(r)*.55,.00017);
        float seat=1.-smoothstep(.00024,.00113+radialWidth,abs(r-.192));
        float trim=1.-smoothstep(.0002,.00079+radialWidth,abs(r-.193));
        float radial=(.038*cos(700.*r)+.019*sin(1510.*r))*(1.-smoothstep(.0009,.0037,radialWidth));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.824,.835,.819),paint);
        diffuseColor.rgb*=1.+radial-.191*seat;
        diffuseColor.rgb+=vec3(.014,.016,.018)*trim;
        // An alternating guide race and captive bolts turn at shaft speed.
        float hub=smoothstep(.211,.213,r);
        if(r>.21){
          float edge=smoothstep(.213,.217,r)*(1.-smoothstep(.222,.224,r))
                      +smoothstep(.247,.251,r);
          float exposure=max(.001,9.*turn);
          float slot=cos(18.*angle)*sin(exposure)/exposure;
          float bolt=smoothstep(.229,.232,r)*(1.-smoothstep(.238,.24,r));
          float land=.79-.26*slot+bolt*(.72+.7*slot);
          vec3 metal=vec3(.088,.098,.12)*land+edge*vec3(.279,.289,.287);
          diffuseColor.rgb=mix(diffuseColor.rgb,metal,hub);
        }
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor+=.095*paint+.14*seat-.046*hub+radial*.54;`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor+=.424*hub-.16*paint;`)
  }
  mat.customProgramCacheKey=()=> 'fan-spinner-v2'
  return mat
}

// Long exposure of a swept fan. The broad blade faces are visible throughout
// the shutter interval. Their polished leading edges reflect a narrower
// interval of the passing sky, and carry a much shorter moving highlight.
export function rotorPaint(mat,shutter,phase){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.turn=shutter
    shader.uniforms.shaftPhase=phase
    shader.vertexShader='varying vec3 fanEye;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`#include <project_vertex>
      fanEye=(vec4(-mvPosition.xyz,0.)*modelViewMatrix).xyz;`)
    shader.fragmentShader='varying vec3 fanEye; uniform float turn,shaftPhase;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`#include <map_fragment>
      float bladeCoverage,bladeTip,bladeFace,root,wear,polish;
      {
        float r=vMapUv.x;
        float t=6.2831853*vMapUv.y;
        float a=t+shaftPhase-.27*r*r+.05*sin(PI*r);
        // The leading and trailing edges on a 29 cm deep blade project to
        // different radii. Their apparent overlap changes around the disc.
        vec3 eye=normalize(fanEye);
        float tangent=dot(eye.xy,vec2(cos(t),-sin(t)));
        float pitch=.51-.26*r+.29*tangent/((.222+.74*r)*max(.235,-eye.z));
        bladeCoverage=smoothstep(.022,.355,abs(pitch));
        float phase=18.*a;
        float w=max(.0001,9.*turn);
        // Broad irregularities move around the hub independently of
        // the stationary reflections. The layers blend away with RPM.
        wear=.116*cos(a+.32*r)+.064*cos(3.*a-.44*r)+.035*cos(7.*a)*exp2(-.077*w);
        float resolve=1.-smoothstep(1.04,3.75,fwidth(phase));
        // A swept specular line is only resolved if fewer than a
        // blade passes the shutter. Integrate two harmonics of its
        // rounded profile, leaving a softly polished ring at high N1.
        float response=sin(w)/w;
        float second=response*cos(w);
        float crest=phase+.19;
        float band=.25+.4244*cos(crest)*response+.25*cos(2.*crest)*second;
        float low=exp2(-.092*pow2(w));
        float faceAngle=phase-.73*clamp(pitch*5.,-1.,1.)-.211*r;
        float face=cos(faceAngle);
        bladeFace=resolve*face*(.81*response+.19*low);
        bladeTip=mix(.25,max(0.,band),resolve);
        float edge=smoothstep(.036,.056,r)*(1.-smoothstep(.067,.096,r));
        float leading=smoothstep(.692,.872,r)*(1.-smoothstep(.887,.919,r));
        polish=.814+1.4*sampledDiffuseColor.r+.255*leading+.37*edge;
        root=smoothstep(.014,.155,r)*(1.-smoothstep(.883,.998,r));
        diffuseColor.rgb*=1.+wear+.526*bladeFace;
        diffuseColor.rgb+=vec3(.097,.116,.147)*bladeTip;
        diffuseColor.rgb*=(.319+.681*bladeCoverage)*(.48+.52*root);
      }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.122*bladeTip+.088*(1.-root)-.055*bladeFace-.118*(polish-1.),.223,.69);`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        float occlusion=(.158+.842*bladeCoverage)*(.179+.821*root);
        reflectedLight.indirectSpecular*=occlusion*polish*(.69+.465*bladeFace+.66*bladeTip+.393*wear);
        reflectedLight.indirectDiffuse*=.47+.53*root;`)
  }
  mat.customProgramCacheKey=()=> 'integrated-fan-v3'
  return mat
}
