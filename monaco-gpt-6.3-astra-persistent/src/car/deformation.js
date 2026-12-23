import * as T from 'three';

// The same deformation is used in beauty and depth passes. Indices 1–5 are
// wing elements, 10–13 are rotating wheels and 20–23 are suspension corners.
export const movement=/*glsl*/`
  attribute float motion;
  uniform vec4 aeroProfile;
  uniform vec4 carCondition,carDamage,carRoll,carRadius,carCamber,carSteer,carTravel;
  varying float vFracture;
  mat2 spinPlane(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  vec3 deformCar(vec3 p) {
    vFracture=-1.;
    if(motion>0.5&&motion<5.5){
      float outboard=abs(p.x);
      if(motion<3.5){
        float side=p.x*carDamage.y;
        float split=.814-.501*smoothstep(.3,.97,carDamage.x);
        if(carDamage.x>.3)vFracture=side-split+.023*sin(p.z*217.)+.008*cos(p.y*129.);
        float crush=smoothstep(.04,.53,carDamage.x)*smoothstep(.31,.83,side);
        p.y+=crush*(.08+sin(p.z*27.)*.022);
        p.z+=crush*.097;
        p.x-=carDamage.y*crush*.021;
        if(motion>1.5){
          float f=clamp((outboard-.119)/.673,0.,1.);
          vec2 pivot=vec2(motion<2.5?.121:.166,motion<2.5?-2.627:-2.496);
          pivot+=vec2(.029*f*f+.042*pow(max(sin(3.14159*f),0.),2.),.18*outboard+.068*sin(3.14159*f));
          p.yz=pivot+spinPlane(carCondition.w*.25)*(p.yz-pivot);
        }
        float tip=smoothstep(.24,.83,outboard)*aeroProfile.w;
        p.y+=tip*.017;
        p.z+=tip*.033;
      }else{
        float f=outboard/.532;
        vec2 pivot=vec2(motion<4.5?.836:.919,motion<4.5?2.102:2.243);
        pivot+=vec2(.066*f*f,.033*(1.-f));
        p.yz=pivot+spinPlane(carCondition.w*.39)*(p.yz-pivot);
      }
    }else if(motion>=9.5&&motion<13.5){
      int i=int(motion+.5)-10;
      mat2 rot=spinPlane(carRoll[i]);
      mat2 cam=spinPlane(carCamber[i]);
      // Compress the patch in the non-rotating wheel frame, then transform
      // back so the tire and lettering still spin around the actual axle.
      p.yz=rot*p.yz;
      p.xy=cam*p.xy;
      float r=carRadius[i];
      float squeeze=max(0.,.355-r);
      float radial=length(p.yz);
      float wall=smoothstep(.221,.303,radial);
      float hit=1.-smoothstep(-r+.0001,-r+.096,p.y);
      p.x+=sign(p.x)*wall*hit*(.004+.19*squeeze);
      p.y=max(-r,p.y+.20*squeeze*hit*wall);
      p.xy=transpose(cam)*p.xy;
      p.yz=transpose(rot)*p.yz;
    }else if(motion>19.5&&motion<23.5){
      int i=int(motion+.5)-20;
      float side=mod(float(i),2.)>.5?1.:-1.;
      vec2 center=vec2(side*(i<2?.81:.7775),i<2?-1.7:1.7);
      float a=clamp((abs(p.x)-.18)/.425,0.,1.);
      p.xz=mix(p.xz,center+spinPlane(carSteer[i])*(p.xz-center),a);
      p.y+=a*carTravel[i];
    }else if(motion>29.5){
      // Continuous local deformations keep vents, markings and layered
      // carbon details attached when one team's body differs from another.
      float x=abs(p.x), y=p.y, z=p.z;
      float nose=smoothstep(-2.77,-2.42,z)*(1.-smoothstep(-1.87,-.89,z))*aeroProfile.x;
      p.x*=1.+.138*nose;
      p.y+=nose*(.018+.006*y);
      float side=smoothstep(.282,.574,x)*(1.-smoothstep(.787,.919,x));
      side*=smoothstep(-.642,-.373,z)*(1.-smoothstep(.74,1.425,z));
      side*=smoothstep(.122,.23,y)*(1.-smoothstep(.56,.608,y))*aeroProfile.y;
      p.x+=side*sign(p.x)*(.046-.187*(y-.28));
      p.y+=side*(.022-.058*(x-.487));
      float intake=smoothstep(.571,.861,y)*(1.-smoothstep(.935,1.056,y));
      intake*=(1.-smoothstep(.145,.234,x))*smoothstep(.26,.31,z)*(1.-smoothstep(.53,1.23,z));
      p.x*=1.+.21*intake*aeroProfile.z;
      p.y+=.017*intake*aeroProfile.z;
    }
    return p;
  }
`;

export function depthMaterial(vars){
  const mat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  mat.customProgramCacheKey=()=>'monaco-car-depth-2';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,vars);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\n'+movement+'\nattribute vec4 surface; varying float vPrintSlot;')
      .replace('#include <begin_vertex>','vec3 transformed=deformCar(position);vPrintSlot=surface.w;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float vFracture,vPrintSlot;')
      .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vFracture>0.||vPrintSlot>.5)discard;');
  };
  return mat;
}
