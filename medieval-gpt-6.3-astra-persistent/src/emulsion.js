// The optical stage works in scene-linear light. The shoulder, colour
// response and grain must be evaluated once, after the shutter has closed.
export const optics=`
uniform sampler2D volume,heat;
uniform float fogOn,focusD,coc,reciprocal;
uniform highp sampler2DArray relief;
uniform vec4 lens;
float blurRadius(float d){
 return clamp((1./focusD-1./max(d,.12))*coc/px.y,-.0134/px.y,.0169/px.y);
}
void main(){
 float haze=fogOn>.5?texture(heat,v).r:0.;
 vec2 uvHot=v;
 if(haze>.014){
  vec2 st=(v-.5)*vec2(px.y/px.x,1.);
  vec2 r=texture(relief,vec3(st*vec2(5.21,3.16)-time*vec2(.0375,.575),9.)).rg-.5;
  vec2 s=texture(relief,vec3(st*vec2(11.6,7.3)-time*vec2(.1125,1.2875)+.175*r,9.)).rg-.5;
  uvHot+=vec2(px.x/px.y,.631)*(.00482*haze)*(r+.644*s);
 }
 vec3 c=texture(source,uvHot).rgb;
 float dist=lens.z/(lens.w-texture(depth,v).r);
 float defocus=blurRadius(dist);
 // Fire and its background have different depths. Retain structure in
 // the flame if the camera is focused on the plane of the rising gas.
 float fire=smoothstep(.73,2.86,c.r-c.b)*smoothstep(1.7,8.,focusD);
 float radius=abs(defocus)*(1.-.774*fire);
 if(radius>.55){
  float theta=6.2831853*fract(noisePhase+hash(floor(gl_FragCoord.xy))*.81);
  vec2 ray=vec2(cos(theta),sin(theta));
  float weight=1.;
  vec3 sum=c;
  for(int i=0;i<BOKEH;i++){
   ray=mat2(-.737369,.67549,-.67549,-.737369)*ray;
   float r=radius*sqrt((float(i)+.471)/float(BOKEH));
   vec2 q=uvHot+px*(ray*r);
   float other=lens.z/(lens.w-texture(depth,q).r);
   float otherBlur=blurRadius(other);
   // Reject in-focus silhouettes in a background blur. Keep the soft
   // edge of out-of-focus foregrounds where they cover the focal plane.
   float w=1.;
   if(defocus>0.){
    w=smoothstep(-.47,.59,otherBlur-r+.37);
    w*=smoothstep(-.017*dist,.001,other-dist+.02*dist);
    if(otherBlur>radius*.68)w=max(w,.869);
   }else{
    w=.34+.66*(1.-smoothstep(.061,.592,other/dist-1.));
   }
   vec3 sampleCol=texture(source,q).rgb;
   sum+=w*sampleCol;weight+=w;
  }
  c=mix(c,sum/weight,smoothstep(.55,1.481,radius));
 }
 if(fogOn>.5){
  vec2 stepUV=.572/vec2(textureSize(volume,0));
  vec4 fog=texture(volume,v+stepUV)+texture(volume,v-stepUV);
  stepUV.x=-stepUV.x;
  fog+=texture(volume,v+stepUV)+texture(volume,v-stepUV);
  fog*=.25;
  c=c*(1.-fog.a)+fog.rgb;
 }
 outColor=vec4(clamp(c,vec3(0.),vec3(36.))*reciprocal,reciprocal);
}`;

export const grade=`
uniform sampler2D bloom,halation;
uniform float exposure;
vec3 shoulder(vec3 x){
 x=max(x,vec3(0.));
 return (x*(2.486*x+.021))/(x*(2.43*x+.581)+.136);
}
vec3 stock(vec3 c){
 const vec3 Y=vec3(.235,.677,.088);
 float lum=dot(c,Y);
 // Dark blue shadows and a restrained amber midtone. The slight cross
 // response at high exposure rolls candle cores towards pale straw.
 float dark=1.-smoothstep(.017,.29,lum);
 float glowing=smoothstep(.371,3.04,c.r-c.b);
 vec3 balance=mix(vec3(.967,1.015,1.031),vec3(.909,1.014,1.084),dark);
 c*=balance;
 float satBase=.878-.097*dark;
 c=mix(vec3(dot(c,Y)),c,mix(satBase,.963,glowing));
 c+=max(c.r-2.47,0.)*vec3(.009,.028,.043);
 vec3 positive=shoulder(max(c-.00277,vec3(0.)));
 float value=dot(positive,Y);
 positive=mix(vec3(value),positive,1.037+.026*dark);
 positive=pow(max(positive,vec3(.0)),vec3(.466,.464,.462));
 return positive*vec3(.991,.993,.989)+vec3(.009,.011,.012);
}
void main(){
 vec2 off=v-.5;
 float d=dot(off,off);
 // Minute lateral colour towards the edge of the glass.
 vec2 split=off*d*.00193;
 vec3 c=texture(source,v).rgb;
 c.rb=vec2(texture(source,v+split).r,texture(source,v-split).b);
 vec3 glow=texture(bloom,v).rgb;
 vec3 diffusion=texture(halation,v).rgb;
 c+=glow*vec3(.108,.103,.105);
 c+=vec3(.0219,.0042,.0005)*max(0.,diffusion.r-.03);
 c*=exposure*(1.-.463*d-.58*d*d);
 vec3 colour=stock(c);
 float y=dot(colour,vec3(.232,.671,.097));
 float seq=mod(floor(time*24.),1920.);
 float grain=hash(gl_FragCoord.xy+vec2(seq,seq*23.873))+hash(gl_FragCoord.yx+31.27+seq*7.96)-1.;
 colour+=grain*(.008+.013*sqrt(max(.0,4.*y*(1.-y))));
 outColor=vec4(colour,1.);
}`;

