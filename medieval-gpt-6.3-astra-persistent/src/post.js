import {scattering,cloudField} from './atmosphere.js';
import * as T from '../vendor/three.module.min.js';

const vertexShader=`
out vec2 v;
void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`;
const intro=`
precision highp sampler2DArray;
in vec2 v;
uniform vec2 px;
uniform sampler2D source,depth;
uniform float time,flash;
out vec4 outColor;
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p) {
 vec3 p3=fract(p.xyx*.1031);
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
`;
const ao=`
uniform vec4 lens;
vec3 unpack(vec2 st){
 // The AO buffer has a different resolution. Reconstruct each sample at
 // the centre of its actual depth pixel, including the centre sample.
 ivec2 size=textureSize(depth,0);
 ivec2 ij=clamp(ivec2(st*vec2(size)),ivec2(0),size-1);
 vec2 sampleUV=(vec2(ij)+.5)/vec2(size);
 float z=texelFetch(depth,ij,0).r;
 float d=lens.z/(lens.w-z);
 return vec3((sampleUV*2.-1.)*lens.xy*d,-d);
}
void main(){
 vec2 mid=(floor(v/px)+.5)*px;
 vec3 p=unpack(mid);
 if(p.z< -385.) {outColor=vec4(1.);return;}
 vec3 a=unpack(mid+vec2(px.x,0.))-p,b=p-unpack(mid-vec2(px.x,0.));
 vec3 c=unpack(mid+vec2(0.,px.y))-p,d=p-unpack(mid-vec2(0.,px.y));
 vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float s=0.,r=clamp(-p.z*.021,.079,2.87);
 float rad=clamp(r/(-p.z*lens.y*px.y*2.),5.,75.);
 float theta=hash(gl_FragCoord.xy)*6.283185;
 vec2 dir=vec2(cos(theta),sin(theta));
 for(int i=0;i<15;i++){
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  float f=(float(i)+.5)/15.;
  vec2 off=round(dir*(1.25+rad*f*f));
  vec3 dv=unpack(mid+off*px)-p;
  float q=dot(dv,dv)+.00003;
  float k=max(0.,(dot(dv,n)-.0028)*inversesqrt(q)-.067);
  s+=k*sat(1.-q/(r*r));
 }
 outColor=vec4(max(.29,1.-s*.209),0.,0.,1.);
}`;
// Multiply only the opaque surfaces by the contact term. Applying occlusion
// after particles would draw the edges of furniture through smoke and spray.
const bilateral=`
uniform vec4 lens;
void main(){
 float z=texture(depth,v).r;
 float ao=1.;
 if(z<.9999999){
  float div=(lens.w-z)*.037;
  ao=texture(source,v).r;float weight=1.;
  for(int i=0;i<8;i++){
   vec2 d=vec2((i%3)-1,(i/3)-1);
   if(i>=4)d=vec2(((i+1)%3)-1,((i+1)/3)-1);
   vec2 q=v+d*px*1.5;
   float w=sat(1.-abs(texture(depth,q).r-z)/div);
   ao+=texture(source,q).r*w;weight+=w;
  }
  ao/=weight;
 }
 // Preserve a second, readable copy of the opaque depth for transparent
 // volumes without sampling the depth attachment of the active framebuffer.
 float ticks=min(16777215.,floor(lens.z/(lens.w-z)*32768.+.5));
 vec3 metres=vec3(floor(ticks/65536.),mod(floor(ticks/256.),256.),mod(ticks,256.))/255.;
 outColor=vec4(ao*ao*.78+.22,metres);
}`;
const apply=`
uniform sampler2D media;
uniform float separated;
void main(){
 float occlusion=texture(source,v).r;
 vec4 cloud=separated>.5?texture(media,v):vec4(0.);
 // Premultiplied over, attenuating opaque surfaces only.
 outColor=vec4(cloud.rgb,1.-occlusion*(1.-cloud.a));
}`;
const down=`
uniform float first;
vec3 tap(vec2 p){
 vec3 q=texture(source,p).rgb;
 if(first>.5){
  float b=max(q.r,max(q.g,q.b));
  q*=smoothstep(.38,2.7,b);
  q=min(q,vec3(12.));
 }
 return q;
}
void main(){
 vec2 t=px*.65;
 vec3 sum=2.*tap(v)+tap(v+t)+tap(v-t)+tap(v+t*vec2(-1.,1.))+tap(v+t*vec2(1.,-1.));
 outColor=vec4(sum/6.,1.);
}`;
const up=`
uniform sampler2D smaller;
void main(){
 vec2 x=vec2(px.x,0.),y=vec2(0.,px.y);
 vec3 s=texture(smaller,v).rgb*4.;
 s+=(texture(smaller,v+x).rgb+texture(smaller,v-x).rgb+texture(smaller,v+y).rgb+texture(smaller,v-y).rgb)*2.;
 s+=texture(smaller,v-x-y).rgb+texture(smaller,v+x-y).rgb+texture(smaller,v-x+y).rgb+texture(smaller,v+x+y).rgb;
 outColor=vec4(texture(source,v).rgb+s*(.83/16.),1.);
}`;
const composite=`
uniform sampler2D ambient,bloom,volume,heat;
uniform float fogOn,focusD;
uniform highp sampler2DArray relief;
uniform vec4 lens;
uniform float exposure,shadowing;
vec3 filmic(vec3 c) {
 // Shoulder rolloff retains gold and blue in the light sources.
 c=max(vec3(0.),c-.002);
 vec3 f=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 float y=dot(f,vec3(.25,.64,.11));
 return mix(vec3(y),f,1.04);
}
void main(){
 // Refract only the air above exposed flames. Occlusion is evaluated
 // during the heat pass so it cannot warp a person in front of the fire.
 float haze=fogOn>.5?texture(heat,v).r:0.;
 vec2 uvHot=v;
 if(haze>.014){
  vec2 st=(v-.5)*vec2(px.y/px.x,1.);
  vec2 r=texture(relief,vec3(st*vec2(5.21,3.16)-time*vec2(.0375,.575),9.)).rg-.5;
  vec2 s=texture(relief,vec3(st*vec2(11.6,7.3)-time*vec2(.1125,1.2875)+.175*r,9.)).rg-.5;
  uvHot+=vec2(px.x/px.y,.631)*(.00482*haze)*(r+.644*s);
 }
 vec4 sourceCol=texture(source,uvHot);
 float z=texture(depth,v).r;
 float dist=lens.z/(lens.w-z);
 // A small, depth-dependent circle of confusion for close inspection.
 float radius=clamp(abs(dist-focusD)/max(dist,.3)*.0024/px.y,0.,3.7)*(1.-smoothstep(4.,21.,focusD));
 // The background depth seen through a flame can be hundreds of metres
 // behind it. Retain detail in the filaments at room and camp distances.
 radius*=1.-.798*smoothstep(.332,1.061,sourceCol.r-sourceCol.b)*smoothstep(3.,10.,focusD);
 if(radius>.59){
  vec4 outSum=sourceCol;
  vec2 ray=vec2(1.,0.);
  float weight=1.;
  for(int i=0;i<13;i++){
   ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
   vec2 uv=uvHot+ray*px*radius*sqrt((float(i)+.5)/13.);
   float dd=lens.z/(lens.w-texture(depth,uv).r);
   float ok=dist<focusD?1.:smoothstep(.12,.39,abs(dd-focusD)/max(dd,.1));
   outSum+=texture(source,uv)*ok;weight+=ok;
  }
  sourceCol=mix(sourceCol,outSum/weight,smoothstep(.59,1.79,radius)*.86);
 }
 vec2 st=v-.5;
 vec3 c=sourceCol.rgb;
 if(fogOn>.5){
  // Reconstruct the quarter-resolution scattering field locally. A
  // single lookup imprinted the ray jitter on bright smoke against sky.
  vec2 stepUV=.679/vec2(textureSize(volume,0));
  vec4 fog=texture(volume,v+stepUV)+texture(volume,v-stepUV);
  stepUV.x=-stepUV.x;
  fog+=texture(volume,v+stepUV)+texture(volume,v-stepUV);
  fog*=.25;
  c=c*(1.-fog.a)+fog.rgb;
 }
 c+=texture(bloom,v).rgb*.178;
 c*=exposure*(1.-.60*dot(st,st));
 float Y=dot(c,vec3(.232,.671,.097));
 // Preserve the chroma of a hot emitter through the film shoulder. Luma
 // mixed into the blue channel here otherwise turns every flame peach.
 c=mix(vec3(Y),c,mix(.793,.96,smoothstep(.312,1.36,c.r-c.b)));
 c=filmic(c);
 c=pow(max(c,vec3(.0)),vec3(1./2.2));
 c+=.017*(hash(gl_FragCoord.xy+floor(time*24.))-.5);
 outColor=vec4(c,1.);
}`;
const aa=`
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec3 c=texture(source,v).rgb;
 float m=luma(c);
 float a=luma(texture(source,v+vec2(-1.,-1.)*px).rgb);
 float b=luma(texture(source,v+vec2( 1.,-1.)*px).rgb);
 float d=luma(texture(source,v+vec2(-1.,1.)*px).rgb);
 float e=luma(texture(source,v+vec2( 1.,1.)*px).rgb);
 float lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e)));
 if(hi-lo<max(.045,hi*.13)){outColor=vec4(c,1.);return;}
 vec2 dir=vec2(-(a+b-d-e),a+d-b-e);
 float k=max((a+b+d+e)*.03,.008);
 dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+k),-5.,5.)*px;
 vec3 A=.5*(texture(source,v-dir*.167).rgb+texture(source,v+dir*.167).rgb);
 vec3 B=A*.5+.25*(texture(source,v-dir*.5).rgb+texture(source,v+dir*.5).rgb);
 float lum=luma(B);
 outColor=vec4(mix(c,lum<lo||lum>hi?A:B,.73),1.);
}`;
function target(type=T.HalfFloatType) {
 return new T.WebGLRenderTarget(2,2,{type,depthBuffer:false,magFilter:T.LinearFilter,minFilter:T.LinearFilter});
}
export function postProcess(renderer,u,hdr,options) {
 const type=hdr?T.HalfFloatType:T.UnsignedByteType;
 const U={...u,source:{value:null},depth:{value:null},ambient:{value:null},bloom:{value:null},smaller:{value:null},px:{value:new T.Vector2()},lens:{value:new T.Vector4()},first:{value:0},exposure:{value:1.05},shadowing:{value:1},cloudVolume:{value:cloudField()},volume:{value:null},toWorld:{value:new T.Matrix3()},lampTex:u.lightTable,fogOn:{value:1},focusD:{value:176}};
 const camera=new T.Camera(),screen=new T.Mesh(new T.PlaneGeometry(2,2)); screen.frustumCulled=false;
 const stages=[ao,down,up,composite,aa,scattering,bilateral,apply].map(f=>new T.ShaderMaterial({uniforms:U,vertexShader,fragmentShader:intro+f,depthTest:false,depthWrite:false,glslVersion:T.GLSL3}));
 Object.assign(stages[7],{transparent:true,premultipliedAlpha:true});
 let levels=5;
 const chain=Array.from({length:levels},()=>target(type)),merge=chain.slice(1).map(()=>target(type));
 const volume=target(type),media=target(type),heat=target(T.UnsignedByteType);
 U.heat={value:heat.texture};
 U.separated={value:0};U.media={value:media.texture};
 const mask=target(T.UnsignedByteType),ambient=target(T.UnsignedByteType),ldr=target(T.UnsignedByteType);
 u.opaqueDepth={value:mask.texture};
 u.softDepth={value:0};
 u.depthRatio={value:new T.Vector2(1,1)};
 function pass(i,src,dst,ref=src) {
  U.px.value.set(1/ref.width,1/ref.height);U.source.value=src.texture;
  screen.material=stages[i]; renderer.setRenderTarget(dst);renderer.render(screen,camera);
 }
 return {
  U,
  resize(w,h) {
   for(let i=0;i<levels;i++){
    let x=Math.max(1,w>>(i+1)),y=Math.max(1,h>>(i+1));
    chain[i].setSize(x,y); merge[i]?.setSize(x,y);
   }
   heat.setSize(Math.ceil(w*.23),Math.ceil(h*.23));
   volume.setSize(Math.ceil(w*.253),Math.ceil(h*.253));ambient.setSize(Math.ceil(w*.63),Math.ceil(h*.63));mask.setSize(w,h);ldr.setSize(w,h);
   // Match the full frame for offline capture. In real time the fog, smoke
   // and ray-marched fire share a reduced buffer, still clipped against the
   // actual depth at each sample. The rest of the image stays full size.
   const ratio=options.mobile?.54:Math.min(.76,Math.max(.596,Math.sqrt(1080000/(w*h))));
   const separate=options.realtime&&hdr&&(options.mobile||w*h>960000);
   if(separate)media.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));
   U.separated.value=separate?1:0;
  },
  draw(src,cam,quality,drawTranslucent){
   let k=Math.tan(cam.fov*Math.PI/360);
   U.lens.value.set(k*cam.aspect,k,cam.near*cam.far/(cam.far-cam.near),cam.far/(cam.far-cam.near));
   U.depth.value=src.depthTexture;
   U.shadowing.value=quality>0?1:0;
   U.toWorld.value.setFromMatrix4(cam.matrixWorld);
   U.fogOn.value=quality>0?1:0;
   if(quality>0)pass(5,src,volume);
   U.volume.value=volume.texture;
   const separate=U.separated.value>0&&quality>0;
   if(quality>0){
    pass(0,src,ambient);
    pass(6,ambient,mask,src);
    u.softDepth.value=1;
    u.depthRatio.value.set(src.width/heat.width,src.height/heat.height);
    drawTranslucent(heat,cam,3,true);
    u.depthRatio.value.set(1,1);
    if(separate){
     drawTranslucent(src,cam,2);
     u.depthRatio.value.set(src.width/media.width,src.height/media.height);
     drawTranslucent(media,cam,1,true);
     u.depthRatio.value.set(1,1);
    }
    renderer.autoClear=false;
    pass(7,mask,src);
    renderer.autoClear=true;
   }
   drawTranslucent(src,cam,separate?0:null);
   u.softDepth.value=0;
   for(let i=0;i<levels;i++){U.first.value=i===0?1:0;pass(1,i?chain[i-1]:src,chain[i])}
   let cur=chain[levels-1];
   for(let i=levels-2;i>=0;i--){U.smaller.value=cur.texture;pass(2,chain[i],merge[i],cur);cur=merge[i]}
   U.bloom.value=cur.texture;
   pass(3,src,ldr);pass(4,ldr,null);
  }
 };
}
