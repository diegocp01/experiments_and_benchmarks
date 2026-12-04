// Height validity is separate from the dry collider height. Extend far enough
// for a central derivative plus the interpolated normal/geometry band.
export const DISPLAY_HEIGHT=`uniform sampler2D uState,uBed;varying vec2 vUv;
void main(){
 ivec2 size=textureSize(uState,0),c=ivec2(gl_FragCoord.xy);
 vec4 centre=texelFetch(uState,c,0);float bed=texelFetch(uBed,c,0).x;
 float sum=0.,weight=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  ivec2 q=clamp(c+ivec2(i,j),ivec2(0),size-1);
  float h=texelFetch(uState,q,0).x,b=texelFetch(uBed,q,0).x;
  float w=(2.-abs(float(i)))*(2.-abs(float(j)));
  if(h>.012){sum+=(h+b)*w;weight+=w;}
 }
 if(weight==0.){
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
   ivec2 q=clamp(c+ivec2(i,j),ivec2(0),size-1);
   float h=texelFetch(uState,q,0).x,b=texelFetch(uBed,q,0).x;
   if(h>.012){sum+=h+b;weight+=1.;}
  }
 }
 gl_FragColor=vec4(weight>0.?sum/weight:bed+centre.x,centre.x,bed,weight>0.?1.:0.);
}`;

// A breaking front in the depth-averaged solver is a one-cell step, a sheer wall of
// water. A real bore's face is a tumbling turbulent roller about as wide as it is
// tall. Blur the surface only where the water is breaking, over the roller's width.
// Output: blurred height, blurred breaking intensity. The solver's state is untouched.
export const DISPLAY_BLUR=(axis,fromRoller)=>`uniform sampler2D uSource${fromRoller?',uRoller':''};uniform float uStep;varying vec2 vUv;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),hi=textureSize(uSource,0)-ivec2(1),dir=ivec2(${axis?'0,1':'1,0'});
 int stepCells=int(uStep);
 float eta=0.,roller=0.,weight=0.,total=0.;
 for(int i=-8;i<=8;i++){
  ivec2 q=clamp(c+dir*i*stepCells,ivec2(0),hi);vec4 s=texelFetch(uSource,q,0);
  float w=exp(-float(i*i)/22.);total+=w;
  ${fromRoller?'if(s.a>.5){eta+=s.x*w;weight+=w;}roller+=texelFetch(uRoller,q,0).r*w;':'eta+=s.x*w;weight+=w;roller+=s.y*w;'}
 }
 gl_FragColor=vec4(weight>0.?eta/weight:texelFetch(uSource,c,0).x,roller/total,0.,1.);
}`;

export const DISPLAY_COMPOSE=`uniform sampler2D uBase,uBlur,uRipple;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec4 base=texelFetch(uBase,c,0),blur=texelFetch(uBlur,c,0);
 float height=mix(base.x,blur.x,min(blur.y*2.2,1.))+texelFetch(uRipple,c,0).x;
 gl_FragColor=vec4(height,base.y,base.z,base.a);
}`;

// The roller's top is thrown forward over its own toe. Moving the crest shoulder
// downhill along the surface makes the face lean and, on big fronts, overhang.
// Output: world x and z displacement. Zero normal to the cut faces, so the surface
// still meets them.
export const DISPLAY_LEAN=`uniform sampler2D uBlur,uBase;uniform vec2 uCell;uniform float uStep;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),hi=textureSize(uBlur,0)-ivec2(1),s=ivec2(uStep);
 vec4 m=texelFetch(uBlur,c,0);
 float e=texelFetch(uBlur,min(c+ivec2(s.x,0),hi),0).x,w=texelFetch(uBlur,max(c-ivec2(s.x,0),ivec2(0)),0).x;
 float n=texelFetch(uBlur,min(c+ivec2(0,s.y),hi),0).x,o=texelFetch(uBlur,max(c-ivec2(0,s.y),ivec2(0)),0).x;
 vec2 spacing=uCell*uStep,grad=vec2(e-w,n-o)/(2.*spacing);
 float curve=(e+w-2.*m.x)/(spacing.x*spacing.x)+(n+o-2.*m.x)/(spacing.y*spacing.y);
 float depth=texelFetch(uBase,c,0).y;
 vec2 lean=.085*max(-curve,0.)*(-grad/(length(grad)+.3))*min(m.y*2.4,1.)*smoothstep(.04,.3,depth);
 float amount=length(lean);if(amount>.75)lean*=.75/amount;
 vec2 edge=smoothstep(vec2(0.),vec2(10.),min(vec2(c),vec2(hi-c)));
 // Texture v runs opposite to world z.
 gl_FragColor=vec4(lean.x*edge.x,-lean.y*edge.y,0.,1.);
}`;

export const DISPLAY_NORMAL=`uniform sampler2D uDisplay,uDisplacement;uniform vec2 uCell;varying vec2 vUv;
float derivative(vec4 a,vec4 c,vec4 b,float dx){
 if(a.a>.5&&b.a>.5)return (b.x-a.x)/(2.*dx);
 if(b.a>.5)return (b.x-c.x)/dx;
 if(a.a>.5)return (c.x-a.x)/dx;
 return 0.;
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),sz=textureSize(uDisplay,0),ex=ivec2(1,0),ey=ivec2(0,1);
 vec4 m=texelFetch(uDisplay,c,0);
 vec4 e=texelFetch(uDisplay,min(c+ex,sz-1),0),w=texelFetch(uDisplay,max(c-ex,ivec2(0)),0);
 vec4 n=texelFetch(uDisplay,min(c+ey,sz-1),0),s=texelFetch(uDisplay,max(c-ey,ivec2(0)),0);
 vec2 t=1./vec2(sz);
 vec2 dx=(texture2D(uDisplacement,vUv+vec2(t.x,0.)).xy-texture2D(uDisplacement,vUv-vec2(t.x,0.)).xy)/(2.*uCell.x);
 vec2 dv=(texture2D(uDisplacement,vUv+vec2(0.,t.y)).xy-texture2D(uDisplacement,vUv-vec2(0.,t.y)).xy)/(2.*uCell.y);
 // Tangents of the displaced surface along world x and world z (texture v reversed).
 vec3 alongX=vec3(1.+dx.x,derivative(w,m,e,uCell.x),dx.y),alongZ=vec3(-dv.x,-derivative(s,m,n,uCell.y),1.-dv.y);
 vec3 normal=m.a>.5?normalize(cross(alongZ,alongX)):vec3(0.,1.,0.);
 gl_FragColor=vec4(normal,m.a);
}`;
