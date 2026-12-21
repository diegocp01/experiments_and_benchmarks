import * as T from 'three'
export function lightProbe({scene,renderer,car},fleet){
 // Record the bridge at driver height in linear HDR once. GGX prefiltering
 // supplies the sunset, orange truss and blue water to each coat of paint.
 const generator=new T.PMREMGenerator(renderer)
 const target=new T.WebGLCubeRenderTarget(192,{type:T.HalfFloatType,generateMipmaps:false})
 const cube=new T.CubeCamera(.45,24000,target)
 cube.position.copy(car.position);cube.position.y+=1.74
 const showCar=car.visible,showFleet=fleet.group.visible
 car.visible=fleet.group.visible=false
 let sh=renderer.shadowMap.enabled
 renderer.shadowMap.enabled=false
 cube.update(renderer,scene)
 const environment=generator.fromCubemap(target.texture)
 scene.environment=environment.texture
 renderer.shadowMap.enabled=sh
 car.visible=showCar;fleet.group.visible=showFleet
 target.dispose();generator.dispose()
 return environment
}

const lensVertex=`
 varying vec2 uv0;
 void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const reducer=`
varying vec2 uv0;
uniform vec2 d;
uniform sampler2D image;
uniform float first;
void main(){
 // Overlapping footprints avoid temporal strobing on distant headlamps.
 vec3 a=texture2D(image,uv0+d*vec2(1.,1.)).rgb;
 vec3 b=texture2D(image,uv0+d*vec2(-1.,1.)).rgb;
 vec3 c=texture2D(image,uv0+d*vec2(-1.,-1.)).rgb;
 vec3 e=texture2D(image,uv0+d*vec2(1.,-1.)).rgb;
 vec3 m=texture2D(image,uv0).rgb;
 vec3 total=(a+b+c+e+4.*m)*.125;
 if(first>.5){
   float peak=max(max(total.r,total.g),total.b);
   total*=smoothstep(.62,2.08,peak);
 }
 gl_FragColor=vec4(min(total,vec3(21.)),1.);
}
`
const compose=`
varying vec2 uv0;
uniform sampler2D source;
uniform sampler2D depthMap;
uniform sampler2D scatter1;
uniform sampler2D scatter2;
uniform sampler2D scatter3;
uniform sampler2D scatter4;
uniform sampler2D scatter5;
uniform vec2 stepUV;
uniform vec3 sunXY;
uniform float seconds;
uniform float heightPerZ;
uniform float aspect;
uniform vec2 clipZ;
uniform float inside;
uniform float exposure;
uniform float air;
uniform float quality;
uniform float blackout;
uniform float underwater;
uniform float focus;
uniform float grade;
uniform vec2 motion;
float dz(vec2 uv){
 float d=texture2D(depthMap,uv).x;
 return clipZ.x/(1.-d*clipZ.y);
}
float grain(vec2 p){
 return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
float ambient(vec2 uv,float z,float r){
 // View-space horizon approximation. Opposite samples cancel first-order
 // slopes so flat ground and the windshield don't shade themselves.
 float radius=clamp(z*.151,.037,1.38);
 vec2 units=stepUV*clamp(radius/(z*heightPerZ),2.,32.);
 const mat2 rot=mat2(-.73737,.67549,-.67549,-.73737);
 vec2 dir=vec2(cos(r*3.141593),sin(r*3.141593));
 float acc=0.,weight=0.;
 for(int i=0;i<6;i++){
   dir=rot*dir;float t=(float(i)+1.)/6.;
   vec2 delta=dir*(.09+t*t*.95)*units;
   float a=z-dz(uv+delta),b=z-dz(uv-delta);
   float span=max(.003,z*heightPerZ*length(delta/stepUV));
   float shell=max(radius*1.9,span*2.3);
   vec2 d=vec2(a,b);
   vec2 range=1.-smoothstep(vec2(shell*.36),vec2(shell),abs(d));
   vec2 h=clamp(d/sqrt(vec2(span*span)+d*d),vec2(-1.),vec2(1.));
   float f=max(0.,dot(h,range)-.075);
   acc+=min(.944,f);weight+=1.;
 }
 return 1.-clamp(acc/weight*.97,0.,.54)*(1.-smoothstep(27.,65.,z));
}
vec3 rolloff(vec3 x){
 // A soft shoulder for the ocean glint and a lifted, cool black point.
 const mat3 inputMatrix=mat3(
   vec3(.59719,.076,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777));
 const mat3 outputMatrix=mat3(
   vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));
 vec3 v=max(vec3(0.),inputMatrix*x);
 vec3 a=v*(v+.0245786)-.000090537;
 vec3 b=v*(.983729*v+.432951)+.238081;
 vec3 outC=max(vec3(.0),outputMatrix*(a/b));
 vec3 soft=v/(.67+v);
 outC=mix(outC,soft,.115);
 float grey=dot(outC,vec3(.238,.681,.081));
 outC=mix(vec3(grey),outC,.968);
 outC=pow(max(vec3(0.),outC),vec3(.976,.991,1.023));
 return outC+vec3(.00136,.00179,.0028)*(1.-smoothstep(.0,.21,grey));
}
float sunResponse(vec2 uv){
 vec3 g=texture2D(scatter1,clamp(uv,vec2(.002),vec2(.998))).rgb;
 return smoothstep(1.51,5.65,g.r);
}
void main(){
 vec2 center=uv0-.5;
 float rad2=dot(center,center);
 vec2 lens=vec2(aspect,1.);
 vec2 uv=uv0;
 vec2 dp=stepUV;
 float depth=dz(uv);
 vec3 color=texture2D(source,uv).rgb;
 float rng=(grain(gl_FragCoord.xy)-.5)*.41;
 if(quality>.5){
    float blur=.46+.43*inside*(1.-smoothstep(.25,1.3,depth));
    vec2 ax=stepUV*vec2(blur,blur*.45);
    vec2 ay=stepUV*vec2(-blur*.45,blur);
    vec3 aa=(texture2D(source,uv-ax).rgb+texture2D(source,uv+ax).rgb+texture2D(source,uv-ay).rgb+texture2D(source,uv+ay).rgb)*.25;
    color=mix(color,aa,.35);
    if(depth<70.)color*=ambient(uv,depth,rng);
 }
 vec3 s1=texture2D(scatter1,uv).rgb;
 vec3 s2=texture2D(scatter2,uv).rgb;
 vec3 s3=texture2D(scatter3,uv).rgb;
 vec3 s4=texture2D(scatter4,uv).rgb;
 vec3 s5=texture2D(scatter5,uv).rgb;
 vec3 scatter=s1*.019+s2*.029+s3*.038+s4*.064+s5*.082;
 vec2 fromSun=(uv-sunXY.xy)*lens;
 float dist=length(fromSun);
 float sight=0.;
 if(sunXY.z>0. && sunXY.x>-.055 && sunXY.y>-.055 && sunXY.x<1.055 && sunXY.y<1.055){
   vec2 o=vec2(.003/maxlength,.002);
   sight=(sunResponse(sunXY.xy)*2.+sunResponse(sunXY.xy+o)+sunResponse(sunXY.xy-o))*.25;
 }
 float glare=exp(-dist*4.9)*.154+exp(-dist*13.)*.36+exp(-dist*48.)*.82;
 float radial=atan(fromSun.x,fromSun.y);
 glare+=.108*pow(max(0.,cos(radial*8.+.13)),35.)*exp(-dist*21.);
 glare+=.034*exp(-abs(fromSun.y)*260.)*exp(-abs(fromSun.x)*4.);
 vec3 flares=vec3(1.,.552,.213)*(glare*(.64+.31*inside)+.006*inside)*sight;
 color=color*(1.-.079*air)+scatter*vec3(1.19,.945,.821)*air+flares*air;
 color+=vec3(.0027,.00135,.00051)*inside*sight;
 float vignette=1.-.39*rad2-.288*rad2*rad2;
 color*=exposure*vignette;
 if(underwater>.0001){
   vec3 path=exp(-vec3(.716,.228,.169)*min(51.,depth));
   float waft=.927+.052*cos(seconds*2.67+17.*uv.x+cos(uv.y*27.+seconds*.8)*1.7);
   vec3 absorbed=color*path*vec3(.21,.54,.561)+vec3(.008,.067,.086)*(.43+uv.y*uv.y)*waft;
   color=mix(color,absorbed,underwater);
 }
 color*=vec3(1.022,1.,.977);
 vec3 graded=rolloff(color);
 if(grade>.0){
   // Preserve luminous surfaces while cooling the toe slightly. The same
   // curve is used for the interior and through the rear mirror.
   float l=dot(graded,vec3(.245,.674,.081));
   vec3 printColor=mix(vec3(l),graded,1.102);
   printColor=pow(max(printColor,vec3(0.)),vec3(1.076,1.084,1.095));
   printColor*=1.0+.125*(1.-smoothstep(.18,.98,l));
   printColor+=vec3(.0007,.00085,.00155)*(1.-smoothstep(.0,.032,l));
   graded=mix(graded,printColor,grade);
 }
 float noise=(grain(gl_FragCoord.xy+vec2(floor(seconds*24.)*.7,1.31))-.5);
 graded+=noise*.011*(.19+sqrt(max(0.,graded.r)));
 gl_FragColor=vec4(clamp(graded*blackout,vec3(.0),vec3(1.)),1.);
 #include <colorspace_fragment>
}
`.replace('maxlength','max(1.,aspect)')
export function photography(renderer,scene,camera,sun,opts){
 const supported=renderer.extensions.has('EXT_color_buffer_float')
 let on=supported&&!opts.has('raw')
 const pass=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2)),eye=new T.Camera()
 quad.frustumCulled=false;pass.add(quad)
 const shader=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:lensVertex,fragmentShader,
 uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}])),depthWrite:false,depthTest:false,toneMapped:false})
 const color=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:4})
 const small=Array.from({length:5},()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
 let reduce=shader(reducer,{image:null,d:new T.Vector2(),first:0})
 let combine=shader(compose,{source:color.texture,depthMap:color.depthTexture,
 scatter1:small[0].texture,scatter2:small[1].texture,scatter3:small[2].texture,scatter4:small[3].texture,scatter5:small[4].texture,
 stepUV:new T.Vector2(),sunXY:new T.Vector3(),seconds:0,heightPerZ:0,aspect:1,clipZ:new T.Vector2(),inside:1,exposure:1,quality:1,underwater:0,blackout:1,air:1,focus:1,grade:1,motion:new T.Vector2()})
 let size=new T.Vector2(),sunUV=new T.Vector3(),dv=new T.Vector3()
 let enabled=on,exposure=1.64
 function render(state){
 if(!enabled||state.quality===0){renderer.render(scene,camera);return}
 renderer.getDrawingBufferSize(size)
 let w=size.x,h=size.y
 let samples=state.quality>1?4:0
 if(color.width!==w||color.height!==h||color.samples!==samples){
 if(color.samples!==samples)color.dispose()
 color.samples=samples;color.setSize(w,h)
 let k=1
 for(let target of small){k*=2;target.setSize(Math.max(1,Math.ceil(w/k)),Math.max(1,Math.ceil(h/k)))}
 }
 renderer.setRenderTarget(color)
 renderer.render(scene,camera)
 quad.material=reduce
 let current=color
 for(let i=0;i<5;i++){
 let target=small[i],u=reduce.uniforms
 u.first.value=i===0?1:0;u.image.value=current.texture
 u.d.value.set((i===0?.83:1.42)/current.width,(i===0?.83:1.42)/current.height)
 renderer.setRenderTarget(target);renderer.render(pass,eye)
 current=target
 }
 quad.material=combine
 const u=combine.uniforms
 let dz=dv.copy(sun).normalize().transformDirection(camera.matrixWorldInverse)
 sunUV.copy(sun).add(camera.position).project(camera)
 u.sunXY.value.set(sunUV.x*.5+.5,sunUV.y*.5+.5,-dz.z)
 u.stepUV.value.set(1/w,1/h);u.aspect.value=w/h;u.seconds.value=state.time
 u.clipZ.value.set(camera.near,1.-camera.near/camera.far)
 u.heightPerZ.value=2*Math.tan(camera.fov*.00872664626)/h
 u.quality.value=state.quality
 u.underwater.value=T.MathUtils.smoothstep(-camera.position.y,-.27,.95)
 u.inside.value=+(state.view==='driver')
 const target=1.48+.23*u.inside.value+.21*Math.max(0.,dz.z)-.135*Math.pow(Math.max(0.,-dz.z),6)
 exposure+=(target-exposure)*(1-Math.exp(-state.dt*2.3))
 u.exposure.value=exposure
 renderer.setRenderTarget(null)
 renderer.render(pass,eye)
 }
 return {render,get enabled(){return enabled},set enabled(v){enabled=on&&v},uniforms:combine.uniforms}
}
