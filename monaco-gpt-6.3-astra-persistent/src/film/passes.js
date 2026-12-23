import {motionField,reconstruction} from './shutter.js'
export const vertex=`
varying vec2 p;
void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const basis=`
varying vec2 p;
uniform vec2 pixel,rayScale;
uniform vec2 clips;
uniform sampler2D colorMap, depthMap;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float viewZ(vec2 q){
 float d=texture2D(depthMap,q).r;
 return clips.x/(1.-d+clips.y*d);
}
vec3 pointAt(vec2 q){return vec3((q*2.-1.)*rayScale,-1.)*viewZ(q);}
float hash21(vec2 u){return fract(52.98201*fract(dot(u,vec2(.06711056,.00583715))));}
`
// One half-resolution gather produces local ambient occlusion and the input
// for the lens scatter filter. Use the less discontinuous depth derivative on
// each axis to avoid painting an outline around the halo or fences.
export const evaluate=basis+`
vec3 edge(vec2 d,vec3 c){
 vec3 a=pointAt(p+d)-c,b=c-pointAt(p-d);
 return abs(a.z)<abs(b.z)?a:b;
}
void main(){
 vec3 light=texture2D(colorMap,p).rgb;
 float lum=max(luma(light),max(light.r,light.b)*.72);
 vec3 brights=min(light,vec3(21.))*smoothstep(.52,1.73,lum);
 vec3 c=pointAt(p);
 float occ=0.;
 if(-c.z<920.){
   vec3 a=edge(vec2(pixel.x*1.66,0.),c),b=edge(vec2(0.,pixel.y*1.66),c);
   vec3 n=normalize(cross(a,b));
   float span=clamp(.094-c.z*.115,.065,6.3);
   float radius=clamp(span/(-2.*c.z*rayScale.y*pixel.y),6.,86.);
   float spin=6.2831853*hash21(gl_FragCoord.xy);
   vec2 dir=vec2(cos(spin),sin(spin));
   const mat2 sweep=mat2(-.73737,.67549,-.67549,-.73737);
   for(int k=0;k<14;k++){
    float r=float(k)/13.;
    vec3 d=pointAt(p+pixel*dir*(2.+radius*r*r))-c;
    float sq=max(dot(d,d),.000000045);
    float lean=max(0.,dot(d,n)*inversesqrt(sq)-.066);
    occ+=lean*max(0.,1.-sq/(span*span));
    dir=sweep*dir;
   }
   occ*=.137;
 }
 gl_FragColor=vec4(brights,1.-clamp(occ,0.,.72));
}`
export const scatter=`
varying vec2 p;
uniform sampler2D field;
uniform vec2 delta;
void main(){
 vec3 a=texture2D(field,p).rgb*.19648;
 a+=(texture2D(field,p+1.4117*delta).rgb+texture2D(field,p-1.4117*delta).rgb)*.29691;
 a+=(texture2D(field,p+3.2941*delta).rgb+texture2D(field,p-3.2941*delta).rgb)*.09447;
 a+=(texture2D(field,p+5.1765*delta).rgb+texture2D(field,p-5.1765*delta).rgb)*.01038;
 gl_FragColor=vec4(a,1.);
}`
export const resolve=reconstruction(basis)
export const image=basis+motionField+`
uniform sampler2D diffuseField,bloom,noiseMap,visorImage;
uniform vec4 optics,film,settings,air;
uniform vec2 exhaustScale;
uniform float frameClock;
uniform float agx;
uniform vec3 sunEye;
uniform float daylight;

vec3 exposeFrame(vec3 c){
 // Restrained blue fill from the sky in shade and a warmer highlight roll-off.
 float light=luma(c);
 float low=1.-smoothstep(.01,.31,light);
 c*=vec3(1.018,.999,.986)+vec3(-.041,.004,.083)*low;
 c=mix(vec3(light),c,.921+.046*smoothstep(.11,.67,light));
 vec3 graded=mix(ACESFilmicToneMapping(c),AgXToneMapping(c*1.42),agx);
 graded=mix(vec3(.0027,.0039,.0061),graded,.982);
 graded=mix(graded,graded*graded*(3.-2.*graded),.124);
 return graded;
}
vec2 velocity(vec3 eye,vec2 uv){
 vec4 q=projectPrevious(eye);
 vec2 d=(q.xy/max(.001,q.w)*.5+.5-uv)*optics.x;
 float amount=length(d/pixel);
 return d*min(1.,optics.w/max(amount,.01));
}
vec3 integrate(vec2 uv,vec3 point,float mask,float sharpness,float noise){
 vec3 central=texture2D(colorMap,uv).rgb;
 vec2 speed=velocity(point,uv);
 float amt=length(speed/pixel);
 // Thin-lens close focus roll-off. In photo inspection, pulling focus or
 // zooming suppresses the falloff so details near the face remain legible.
 float blur=abs(1./max(.014,-point.z)-1./max(.05,optics.y))*optics.z;
 blur=min(blur,film.z);
 if(mask>.8&&-point.z<2.95)amt*=.14;
 vec3 c=central;
 if(amt>.64){
   vec3 acc=vec3(0.);float total=0.;
   for(int k=0;k<9;k++){
    float t=(float(k)+noise-4.5)/9.;
    vec2 q=uv+speed*t;
    float z=viewZ(q);
    float w=.16+.84*smoothstep(.32,.87,z/max(.008,-point.z));
    acc+=texture2D(colorMap,q).rgb*w;
    total+=w;
   }
   c=mix(c,acc/max(.01,total),smoothstep(.6,1.72,amt));
 }else if(blur>.43){
   float a=noise*6.28;
   vec2 q=vec2(sin(a),cos(a));
   vec3 acc=central;
   for(int k=0;k<7;k++){
    q=mat2(-.73737,.67549,-.67549,-.73737)*q;
    acc+=texture2D(colorMap,uv+pixel*q*(.3+.1*float(k))*blur).rgb;
   }
   c=mix(c,acc*.125,smoothstep(.41,.93,blur));
 }else if(sharpness>.001){
   vec3 aa=texture2D(colorMap,uv+vec2(pixel.x,0.)).rgb+texture2D(colorMap,uv+vec2(0.,pixel.y)).rgb
          +texture2D(colorMap,uv-vec2(pixel.x,0.)).rgb+texture2D(colorMap,uv-vec2(0.,pixel.y)).rgb;
   c=max(c*.69,c+(4.*central-aa)*sharpness);
 }
 return c;
}
void main(){
 vec2 r=p*2.-1.;
 float radius=dot(r,r);
 float grain=hash21(gl_FragCoord.xy+floor(frameClock*55.)*.179);
 float helmet=film.x;
 float flash=film.y;
 vec2 uv=p+r*(radius-1.986)*(.0016+.0033*helmet);
 vec2 jet=(uv-air.xy)/max(vec2(.0001),exhaustScale);
 float heat=air.z*max(.0,1.-dot(jet,jet));
 if(heat>.001&&viewZ(uv)>air.w){
   vec2 shake=texture2D(noiseMap,uv*vec2(1.18,.72)+vec2(.11,-.89)*frameClock).gb-.5;
   uv+=shake*heat*.0125;
 }
 vec3 eyePoint=pointAt(uv);
 vec3 c=integrate(uv,eyePoint,helmet,settings.z,grain);
 vec3 light=texture2D(bloom,uv).rgb;
 vec2 cell=pixel*2.712;
 float v=texture2D(diffuseField,uv).a*.236;
 v+=(texture2D(diffuseField,uv+cell).a+texture2D(diffuseField,uv-cell).a+
     texture2D(diffuseField,uv+vec2(-cell.x,cell.y)).a+texture2D(diffuseField,uv-vec2(-cell.x,cell.y)).a)*.191;
 c*=mix(1.,v,settings.x);
 c+=light*settings.y*vec3(1.07,1.,.94);
 // Near the water the buildings, grandstand and mountains are separated
 // by sunlit air. Integrate over actual ray length, leaving the cockpit,
 // indoor surfaces and the already lit sky alone.
 float metres=length(eyePoint);
 vec3 ray=eyePoint/max(.001,metres);
 float forwardLight=max(dot(ray,sunEye),0.);
 float coastal=daylight*(1.-smoothstep(1100.,2400.,metres));
 float horizon=1.-smoothstep(.04,.48,abs(dot(ray,upEye)));
 float wash=(1.-exp2(-max(0.,metres-4.)*.0036))*coastal;
 float phase=forwardLight*forwardLight;
 phase*=phase;
 vec3 haze=mix(vec3(.265,.389,.588),vec3(.832,.68,.472),phase);
 c=mix(c,haze,wash*(.071+.037*horizon+.083*phase));
 c+=light*coastal*vec3(.05,.028,.012);
 // The lower half of the curved polycarbonate catches a faint inverted
 // reflection of the steering display. Fine pits brighten in direct glare.
 if(helmet>.001){
   float edge=pow(abs(r.y-.033),3.)*.65+.35*radius*radius;
   float band=abs(r.y-.075*r.x*r.x);
   float lip=smoothstep(.86,1.16,band+.135*r.x*r.x);
   vec3 pits=texture2D(noiseMap,uv*vec2(4.4,2.48)).rgb;
   float dirt=smoothstep(.86,.96,pits.x)*max(.0,radius-.24);
   vec2 q=vec2(.5-.66*r.x,.08+(.88-r.y)*.59);
   vec3 ghost=texture2D(bloom,q).rgb;
   vec3 mic=c*vec3(.974,.985,.968)*(1.-.12*edge-.46*lip);
   mic+=vec3(.019,.037,.052)*edge*.31+ghost*edge*.029;
   mic+=min(.15,.037+.215*luma(light))*dirt;
   c=mix(c,mic,helmet);
 }
 // Continue the live reflection across the thickness of the shield. The
 // 101 degree probe is at the driver's brow. Match its ray to the eye
 // and let the curvature unwind as the focus travels into the cockpit.
 if(settings.w>.0001){
   float k=smoothstep(22.863,23.108,frameClock);
   float inset=pow(sin(k*3.14159),2.);
   float bend=(1.-k)*(.215+.046*radius);
   vec2 d=r*rayScale*vec2(.20608,.41216);
   vec2 refracted=vec2(.5)+d*(1.+bend*radius)+vec2(.031,-.113)*(1.-k);
   vec3 transmitted=texture2D(visorImage,clamp(refracted,vec2(.001),vec2(.999))).rgb;
   transmitted*=mix(vec3(.56,.69,.85),vec3(.94,.969,1.),k);
   vec3 split=texture2D(visorImage,vec2(1.-refracted.x,refracted.y+.012)).rgb;
   transmitted+=vec3(.041,.092,.114)*split*(1.-k);
   transmitted*=1.-inset*(.37+.56*smoothstep(.39,1.1,abs(r.y)+.23*abs(r.x)));
   float boundary=settings.w*2.247-length(r*vec2(.83,1.26));
   float cover=frameClock<23.05?smoothstep(.018,.421,boundary):smoothstep(.0,.941,settings.w);
   transmitted+=vec3(.32,.275,.134)*exp(-91.*(boundary-.17)*(boundary-.17))*(1.-k);
   c=mix(c,transmitted,cover);
 }
 c*=max(.66,1.-.083*radius-.037*radius*radius);
 c*=1.+flash;
 c=exposeFrame(max(c,vec3(.0)));
 c=mix(c*vec3(.58,.69,.77),c,1.-settings.w*.46);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 float noise=(grain-.5)*(.020-.011*clamp(luma(c),0.,1.));
 gl_FragColor.rgb+=noise*film.w;
}`
