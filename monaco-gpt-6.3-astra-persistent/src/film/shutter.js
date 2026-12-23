// A rigid transform for each nearby chassis is held separately from the
// camera move. This prevents the car under the lens from inheriting the
// road's motion both during the fly-in and when attached to the helmet.
export const motionField=`
uniform mat4 lastEye,carToLast[5];
uniform vec4 centers[5],axes[5];
uniform vec3 upEye;
vec4 projectPrevious(vec3 eye) {
 vec4 q=lastEye*vec4(eye,1.);
 for(int j=0;j<5;j++){
  vec3 v=eye-centers[j].xyz;
  if(dot(v,v)<11.){
   float h=dot(upEye,v);
   float lengthwise=dot(v,axes[j].xyz);
   float side=dot(v,cross(axes[j].xyz,upEye));
   float body=max(abs(lengthwise+.15)*.374,max(abs(side)*1.02,abs(h-.011)*1.78));
   if(body<1.073){
     q=mix(carToLast[j]*vec4(eye,1.),q,smoothstep(.995,1.073,body));
     break;
   }
  }
 }
 return q;
}`
// A symmetric 8-point subpixel sequence with no net displacement.
export const subpixels=[
  [-3,1],[1,-5],[5,5],[-7,-3],[-1,7],[3,-1],[-5,-7],[7,3]
]
// Motion-compensated accumulation in a reversible luminance-compressed
// YCoCg space. History is limited by the current sample footprint and
// previous eye distance. This lets a racing car disocclude the road behind it.
export const reconstruction=basis=>basis+motionField+`
uniform sampler2D previous;
uniform float confidence;
vec3 yc(vec3 v){
 float y=dot(v,vec3(.25,.5,.25));
 return vec3(y,(v.r-v.b)*.5,v.g-y)/(1.+y);
}
vec3 hdr(vec3 c){
 float m=c.r-c.b;
 return max(vec3(0.),vec3(m+c.g,c.r+c.b,m-c.g)/max(.001,1.-c.r));
}
vec3 limitColor(vec3 v,vec3 lo,vec3 hi){
 vec3 center=(lo+hi)*.5;
 vec3 span=(hi-lo)*.5+.00051;
 vec3 rel=abs(v-center)/span;
 float k=max(max(rel.x,rel.y),rel.z);
 return center+(v-center)/max(1.,k);
}
// Collapsed, five-tap Catmull-Rom. A bilinear lookup on the diagonal
// would soften fine railings on every successive frame of a slow pan.
vec4 reproject(vec2 uv) {
 vec2 loc=uv/pixel;
 vec2 center=floor(loc-.5)+.5;
 vec2 t=loc-center;
 vec2 f1=1.+t*t*(-2.5+1.5*t);
 vec2 f2=t*(.5+t*(2.-1.5*t));
 vec2 a=-.5*t*(1.-t)*(1.-t);
 vec2 c=.5*t*t*(t-1.);
 vec2 b=f1+f2;
 vec2 mid=(center+f2/b)*pixel;
 vec2 left=(center-1.)*pixel,right=(center+2.)*pixel;
 vec4 core=texture2D(previous,mid);
 vec3 value=core.rgb*b.x*b.y;
 value+=texture2D(previous,vec2(left.x,mid.y)).rgb*(a.x*b.y);
 value+=texture2D(previous,vec2(right.x,mid.y)).rgb*(c.x*b.y);
 value+=texture2D(previous,vec2(mid.x,left.y)).rgb*(b.x*a.y);
 value+=texture2D(previous,vec2(mid.x,right.y)).rgb*(b.x*c.y);
 return vec4(max(vec3(.0),value/(b.x+b.y-b.x*b.y)),core.w);
}
void main(){
 vec3 center=texture2D(colorMap,p).rgb;
 float z=viewZ(p);
 vec4 worldOld=projectPrevious(vec3((2.*p-1.)*rayScale,-1.)*z);
 vec2 old=worldOld.xy/max(.0001,worldOld.w)*.5+.5;
 float edge=max(abs(old.x-.5),abs(old.y-.5));
 if(confidence<.01||worldOld.w<.001||edge>.49985){
   gl_FragColor=vec4(center,z);return;
 }
 vec4 history=reproject(old);
 vec3 current=yc(center);
 vec3 mean=current,sumSq=current*current,lo=current,hi=current;
 for(int i=0;i<9;i++){
   if(i==4)continue;
   vec2 delta=vec2(float(i%3)-1.,float(i/3)-1.);
   vec3 v=yc(texture2D(colorMap,p+delta*pixel).rgb);
   mean+=v;sumSq+=v*v;lo=min(lo,v);hi=max(hi,v);
 }
 mean*=.11111111;
 vec3 spread=sqrt(max(vec3(0.),sumSq*.11111111-mean*mean));
 float motion=length((old-p)/pixel);
 float rushing=smoothstep(.92,24.,motion);
 vec3 width=spread*(1.57-rushing*.62)+vec3(.004,.003,.003);
 vec3 recycle=yc(history.rgb);
 vec3 clip=limitColor(recycle,max(mean-width,lo-.002),min(mean+width,hi+.002));
 float delta=abs(current.x-clip.x)/(current.x+clip.x+.124);
 float refusal=smoothstep(.197,.62,delta)*.39;
 float occlusion=abs(worldOld.w-history.a)/max(.01,worldOld.w);
 float reject=smoothstep(.012,.12,occlusion);
 // Mixed coverage at a railing or a mast often has two very different
 // depth values. Only hard-reject it when the image is also in motion.
 float accept=1.-reject*mix(.09,1.,smoothstep(.51,5.3,motion));
 float weight=(.857-.393*rushing)*confidence*(1.-refusal)*accept;
 vec3 result=hdr(mix(current,clip,weight));
 gl_FragColor=vec4(result,z);
}`
