import * as T from 'three';

// Shared linear data, not photographic color. Keeping the URLs at the
// browser entry point lets the geometry generators also run under Node.
export const caustic = { value: null },
  polish = { value: null };
export const flutter = { value: null },
  runoff = { value: null },
  windLoad = { value: 0 };
export const canopyLight = {
  canopySky: { value: null },
  skyRay: { value: new T.Vector3() },
  skyNight: { value: 0 },
  skyLow: { value: 0 },
};
export const epoxy = { value: null },
  touchdown = { value: null },
  cotton = { value: null },
  strakeWear = { value: null },
  lacquer = { value: null };
export const visage = { value: null },
  dermis = { value: null },
  coat = { value: null },
  pressure = { value: null };
export async function pressureAtlas(data) {
  let bytes;
  if (globalThis.DecompressionStream) {
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(reader).arrayBuffer());
    if (bytes.length !== 640 * 3456) throw Error('Missing sea trial');
  } else bytes = new Uint8Array(640 * 3456).fill(128);
  const map = new T.DataTexture(bytes, 640, 3456, T.RedFormat);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  pressure.value = map;
}
export const wear = { value: null },
  rollers = { value: null },
  bubbles = { value: null },
  watchClock = { value: 0 };
export async function readField(uniform, url) {
  const tex = new T.Texture();
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = T.NoColorSpace;
  const picture = new Image();
  picture.src = url;
  await picture.decode();
  tex.image = picture;
  tex.needsUpdate = true;
  uniform.value = tex;
}

// Project the same weathering in bind space for both jacket and head.
export const surfaceGLSL = /*glsl*/ `
 uniform sampler2D serviceWear;
 float wear3(vec3 p,vec3 weights) {
    return dot(weights,vec3(texture2D(serviceWear,p.zy).r,texture2D(serviceWear,p.xz).r,texture2D(serviceWear,p.xy).r));
 }
`;

export function headMaterial(shader, shell, lead = new T.Vector2()) {
  shader.uniforms.eyeLead = { value: lead };
  shader.uniforms.serviceWear = wear;
  shader.uniforms.watchTime = watchClock;
  shader.uniforms.deckWind = windLoad;
  shader.uniforms.portraitAtlas = visage;
  shader.uniforms.skinAtlas = dermis;
  shader.uniforms.faceNight = canopyLight.skyNight;
  const attributes =
    (shell ? '' : 'varying vec2 faceCoord; varying vec4 organ; varying vec3 glance;\n') +
    'centroid varying vec3 headPos; centroid varying vec3 headNormal;\n';
  shader.vertexShader =
    attributes +
    (shell
      ? ''
      : 'uniform vec2 eyeLead; uniform float watchTime,deckWind; attribute vec2 eyelid; attribute vec3 anatomy;\n') +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
     #include <begin_vertex>
     headPos=position;
     headNormal=normal;
     ${
       shell
         ? ''
         : `
       // Stable identity in a moving frame. The two eyes share a target.
       faceCoord=uv;
       float phase=anatomy.z;
       #ifdef USE_INSTANCING
         phase=fract(float(gl_InstanceID)*.572+phase);
       #endif
       float t=watchTime+phase*17.+1.13;
       // Each blink closes faster than it opens. Occasionally blink twice.
       float span=3.61+.93*phase;
       float cycle=floor(t/span);
       float trigger=fract(sin(cycle*13.67+phase*4.78)*281.735);
       float dtBlink=mod(t,span)-span*(.23+.51*trigger);
       if(trigger>.76 && dtBlink>.18)dtBlink-=.292;
       float blink=smoothstep(-.059,.0,dtBlink)*(1.-smoothstep(.018,.146,dtBlink));
       float gust=deckWind*smoothstep(.42,1.,sin(2.03*t+1.16*cos(t*1.61)));
       float brace=gust*(.62+.38*sin(6.31*t));
       float scan=t*(.74+.19*phase)+.13*sin(1.57*t);
       float key=floor(scan);
       vec2 gaze=mix(sin(key*vec2(73.2,16.3)),sin((key+1.)*vec2(73.2,16.3)),smoothstep(.0,.083,fract(scan)));
       glance=vec3(clamp(eyeLead+gaze*vec2(1.56,.84),vec2(-4.,-1.87),vec2(4.,1.87))+vec2(.12*sin(11.*t),.06*cos(8.*t)),blink);
       organ=vec4(anatomy,phase);
       float squint=.024+.123*brace+.037*sin(2.71*t+.6)+.067*max(0.,glance.y);
       transformed.yz+=eyelid*mix(max(0.,squint),1.,blink);

       if(anatomy.x==1.){
         vec2 p=position.xy*1000.;
         vec2 muscle=(abs(p)-vec2(26.,125.))*vec2(.042,.131);
         float lift=.00131*glance.y+.00074*sin(t*2.+sign(p.x)*.4)-blink*.0011;
         transformed.y+=lift*exp(-dot(muscle,muscle))*smoothstep(.047,.072,-position.z);
         vec2 q=(p-vec2(21.,38.))*vec2(.052,.093);
         vec2 m=(p-vec2(-20.,38.))*vec2(.053,.11);
         float pinch=.00152*sin(1.72*t+.38*cos(t*3.61));
         transformed.y+=pinch*(exp(-dot(q,q))+.61*exp(-dot(m,m)));
         vec2 cheek=(abs(p)-vec2(37.,88.))*vec2(.050,.081);
         float tension=exp(-dot(cheek,cheek))*smoothstep(.04,.065,-position.z);
         transformed.y+=.00147*tension*(brace+.49*blink);
         transformed.z-=.00086*tension*brace;
         float breath=sin(t*1.66+.52*sin(.975*t));
         vec2 nostril=(abs(p)-vec2(13.,66.))*vec2(.111,.126);
         transformed.x+=sign(p.x)*.00059*breath*exp(-dot(nostril,nostril))*smoothstep(.051,.084,-position.z);
         float jaw=(1.-smoothstep(20.,40.,p.y))*smoothstep(.037,.075,-position.z);
         transformed.y-=jaw*(.00092+.0009*cos(t*1.54+.91*sin(t*1.77)));
       }
     `
     }
   `,
    );
  shader.fragmentShader =
    attributes +
    surfaceGLSL +
    (shell ? '' : 'uniform sampler2D portraitAtlas;uniform sampler2D skinAtlas;uniform float faceNight;\n') +
    shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
   #include <normal_fragment_maps>
   vec3 wt=headNormal*headNormal;wt*=wt;wt/=max(.0001,dot(vec3(1.),wt));
   float f=1.-smoothstep(1.9,6.,vViewPosition.z);
   float worn=wear3(headPos*2.73,wt);
   float fine=wear3(headPos*6.91+.18,wt);
   float patina=wear3(headPos*.728,wt);
   float h=(fine-.48)*.000122;
   ${
     shell
       ? `
     float fleck=smoothstep(.72,.93,worn*.63+fine*.26+patina*.18);
     float salt=(worn-.48)*.302+(patina-.48)*.33;
     diffuseColor.rgb*=1.+f*(salt-.36*fleck);
     roughnessFactor=clamp(roughnessFactor+f*(salt+.39*fleck+.051),.23,.82);
     h+=.00017*fleck;
   `
       : `
     vec2 mm=headPos.xy*1000.;
     float x=abs(mm.x),y=mm.y;
     vec2 skinUV=vec2(mm.x,mm.y+.24*headPos.z*1000.)*.0125+organ.w*vec2(.53,1.07);
     vec3 skinField=texture2D(skinAtlas,skinUV).rgb;
     float pores=skinField.r-.49, tone=skinField.g-.5;
     float jaw=(1.-smoothstep(15.,26.,y-x*.61))*smoothstep(-5.,8.,y);
     float lip=exp(-abs(y-37.)*.255)*exp(-x*x*.00143);
     float beard=clamp(jaw+.67*exp(-abs(y-49.)*.19)*exp(-x*x*.0017)-lip,0.,1.);
     float stubble=beard*skinField.b*(.9+.65*organ.w);
     float epidermis=f*(1.-step(.5,abs(organ.x-1.)))*smoothstep(.015,.052,-headPos.z);
     vec3 surface=texture2D(portraitAtlas,faceCoord).rgb;
     if(faceCoord.x>0.){
       vec3 meanSkin=organ.y==1.?vec3(.355,.228,.18):vec3(.83,.64,.537);
       vec3 chroma=clamp(surface/meanSkin,.1,1.6);
       float chartFade=smoothstep(9.,55.,y+max(0.,-headPos.z*1100.));
       diffuseColor.rgb*=mix(vec3(1.),pow(chroma,vec3(1.87)),chartFade);
       float arch=121.6+4.3*sin(.086*(x-10.))-.025*(x-30.)+1.2*(organ.z-.5);
       // Follicles curve toward the temples. Filter the strands once they
       // are smaller than a pixel so the hair doesn't shimmer in motion.
       float fibrePos=y-arch+(.6-.017*x)*(30.-x)*.17;
       float frequency=13.*fibrePos-4.3*x+4.*tone;
       float strand=.5+.5*sin(frequency)*exp(-.17*fwidth(frequency));
       float brow=(1.-smoothstep(1.3,4.9,abs(y-arch+pores*4.)))*smoothstep(9.,16.,x)*(1.-smoothstep(45.,55.,x))*smoothstep(.046,.073,-headPos.z);
       diffuseColor.rgb*=1.-brow*clamp(.51+.48*strand+pores,.18,.97);
       float upperLid=(1.-smoothstep(0.,1.38,abs(y-115.15+.021*(x-30.)*(x-30.))));
       diffuseColor.rgb*=1.-upperLid*.53*(1.-smoothstep(9.,15.,abs(x-30.)))*smoothstep(.055,.066,-headPos.z);
     }
     diffuseColor.rgb*=1.+epidermis*(.28*pores-.82*stubble-.14*beard+vec3(.23,.36,.44)*tone);
     diffuseColor.rgb+=vec3(.043,.013,.008)*epidermis*(.54+.46*max(0.,dot(normal,normalize(vViewPosition))));
     roughnessFactor=mix(roughnessFactor,clamp(.52+.31*pores-.146*lip,.32,.79),epidermis);
     h=mix(h*.5,.000135*pores-.000041*stubble,epidermis);
     if(organ.x>1.5 && organ.x<2.5) {
       vec2 eye=vec2(mm.x-organ.y,y-110.91)-glance.xy;
       float r=length(eye), theta=atan(eye.y,eye.x);
       float fibre=.18*sin(47.*theta+2.*r)+.15*cos(97.*theta+r)+.22*sin(theta*31.-.3*r);
       vec3 iris=mix(vec3(.102,.041,.016),vec3(.071,.117,.108),smoothstep(.59,.90,organ.z));
       iris *= (1.+fibre+.42*exp(-abs(r-3.4)*2.))*(1.-.77*smoothstep(4.5,5.87,r));
       vec3 sclera=vec3(.442,.354,.312)*(1.-.66*smoothstep(5.,13.5,abs(mm.x-organ.y)));
       diffuseColor.rgb=mix(iris,sclera,smoothstep(5.38,5.88,r));
       diffuseColor.rgb*=1.13-.36*smoothstep(112.,115.,y);
       diffuseColor.rgb=mix(vec3(.006,.004,.003),diffuseColor.rgb,smoothstep(2.2,2.64,r));
       float glint=length(eye-vec2(-1.85,.56));
       totalEmissiveRadiance+=vec3(.7,.84,1.)*(1.-smoothstep(.2,.91,glint))*(1.-glance.z)*(1.-.956*faceNight);
       totalEmissiveRadiance+=vec3(.042,.055,.07)*exp(-abs(eye.y-1.12)*.69)*(1.-smoothstep(3.,6.,r))*(1.-glance.z)*(1.-.956*faceNight);
       diffuseColor.rgb*=1.-.42*smoothstep(112.2,114.5,y);
       totalEmissiveRadiance+=diffuseColor.rgb*.096*(1.-.97*faceNight);
       roughnessFactor=.192;
       h=0.;
     }
   `
   }
   vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);
   vec3 c=cross(b,normal),d=cross(normal,a);
   float denom=dot(c,a);
   vec3 relief=sign(denom)*(dFdx(h)*c+dFdy(h)*d)/max(1.e-11,abs(denom));
   normal=normalize(normal-f*clamp(relief,-.19,.19));
 `,
    );
}
