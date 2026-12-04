// Height validity is separate from the dry collider height. Extend far enough
// for a central derivative plus the interpolated normal/geometry band.
export const DISPLAY_HEIGHT=`uniform sampler2D uState,uBed,uRipple;varying vec2 vUv;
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
 gl_FragColor=vec4((weight>0.?sum/weight:bed+centre.x)+texture2D(uRipple,vUv).x,centre.x,bed,weight>0.?1.:0.);
}`;
export const DISPLAY_NORMAL=`uniform sampler2D uDisplay;uniform vec2 uCell;varying vec2 vUv;
float derivative(vec4 a,vec4 c,vec4 b,float dx){
 if(a.a>.5&&b.a>.5)return (b.x-a.x)/(2.*dx);
 if(b.a>.5)return (b.x-c.x)/dx;
 if(a.a>.5)return (c.x-a.x)/dx;
 return 0.;
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),sz=textureSize(uDisplay,0);
 vec4 m=texelFetch(uDisplay,c,0);
 vec4 e=texelFetch(uDisplay,min(c+ivec2(1,0),sz-1),0),w=texelFetch(uDisplay,max(c-ivec2(1,0),ivec2(0)),0);
 vec4 n=texelFetch(uDisplay,min(c+ivec2(0,1),sz-1),0),s=texelFetch(uDisplay,max(c-ivec2(0,1),ivec2(0)),0);
 vec3 normal=m.a>.5?normalize(vec3(-derivative(w,m,e,uCell.x),1.,derivative(s,m,n,uCell.y))):vec3(0.,1.,0.);
 gl_FragColor=vec4(normal,m.a);
}`;
