// Persistent one-pixel extinguished flag. Only wet cells or recorded water
// contact at the burner can put it out; a dry raised solid is not water.
export const FIRE_CONTACT=`
uniform sampler2D uPrev,uState,uBed,uContact;
uniform vec4 uFire; // world x, z, burner height, burner half-width
uniform vec2 uWorld;
void main(){
 float extinguished=texture2D(uPrev,vec2(.5)).r;
 ivec2 size=textureSize(uState,0);
 vec2 center=vec2(uFire.x+uWorld.x*.5,uWorld.y*.5-uFire.y)/uWorld;
 vec2 extent=vec2(uFire.w)/uWorld;
 ivec2 lo=clamp(ivec2(floor((center-extent)*vec2(size))),ivec2(0),size-1);
 ivec2 hi=clamp(ivec2(floor((center+extent)*vec2(size))),ivec2(0),size-1);
 for(int y=lo.y;y<=hi.y;y++)for(int x=lo.x;x<=hi.x;x++){
  ivec2 cell=ivec2(x,y);
  float depth=texelFetch(uState,cell,0).r;
  float height=depth+texelFetch(uBed,cell,0).r;
  vec4 contact=texelFetch(uContact,cell,0);
  if((depth>.012&&height>=uFire.z)||(contact.g>.05&&contact.a>=uFire.z))extinguished=1.;
 }
 gl_FragColor=vec4(extinguished,0.,0.,1.);
}`;
