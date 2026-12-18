import {rangeAir} from './range-air.js';
import * as T from '../vendor/three.module.min.js';

// World-space sky also renders into the mirrored camera. The cloud layers
// travel at different wind speeds, each completing a seamless noise tile.
const vertexShader=`
out vec3 ray;
void main(){
 vec3 v=vec3((position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.);
 ray=v*mat3(viewMatrix);
 gl_Position=vec4(position.xy,1.,1.);
}`;
const fragmentShader=`
uniform highp sampler2DArray relief;
uniform float time,flash;
uniform vec3 sun,eye;
in vec3 ray;
out vec4 outColor;
float sat(float x){return clamp(x,0.,1.);}
uniform sampler2D moon,highcloud,raincloud;
vec4 cloud(vec2 p){return texture(relief,vec3(p,9.));}
${rangeAir}
vec3 silver=vec3(.635,.807,.961);
vec3 skyGlow(vec3 v,float d,float terrain){
 // Match the measured azimuth of each luminous opening to the light
 // casting the shadows. Project onto two vaults at different elevations.
 float t=time*.07853981634;
 vec3 front=normalize(vec3(sun.x,0.,sun.z)),right=cross(front,vec3(0.,1.,0.));
 float az=atan(dot(v,right),dot(v,front))*.159154943;
 float el=atan(v.y,max(.001,length(v.xz)));
 vec2 wind=vec2(sin(t),cos(t));
 float alt=clamp(.63661977*atan(1.828*v.y,max(.001,length(v.xz))),.001,.999);
 vec2 upper=vec2(az+.59912,alt);
 upper+=vec2(.0056*wind.x,.009*wind.y)*smoothstep(.017,.54,d);
 float h=texture(highcloud,upper).r*8.-4.;
 float height=.63661977*atan(2.705*v.y,max(.001,length(v.xz)));
 vec2 lower=vec2(az+.6031,height)+vec2(.0145*sin(t-.161),.021*sin(t+.103));
 lower+=vec2(dot(eye,right),-eye.y)*.000025;
 float l=texture(raincloud,lower).r*8.-4.;
 // The upper layer contributes the broad luminous haze. Broken rain
 // clouds intercept a fraction of that light and scatter into the eye.
 float base=exp2(clamp(h*1.56,-3.,3.52));
 float coverage=smoothstep(-1.5,.91,l);
 float intensity=base*(.012+.043*coverage)+.0173*exp2(clamp(l*1.23,-2.,3.1));
 vec3 c=silver*intensity*mix(vec3(.677,.842,1.03),vec3(.98,.998,.97),sat(intensity*1.468));
 c+=vec3(.004,.009,.017)*(.81+.19*wind.y);
 c+=silver*(.011/(d*d+.051)+.025*exp(-d*21.))*(.21+.492*coverage);
 // Forward scattering brightens the edges of thin, backlit cloud.
 if(d<.32){
  vec2 uv=vec2(az*4.531,el*1.06)+vec2(.074*sin(t),.027*cos(t));
  vec4 brush=cloud(uv);
  float haze=cloud(uv*vec2(2.27,6.3)+.053*brush.rg).b;
  c+=silver*(.018/(.057+3.8*d)+.143*exp(-d*21.))*smoothstep(.18,.861,haze+.131*coverage)*(1.-smoothstep(.171,.32,d));
 }
 // Integrate the lunar limb over one sensor pixel. The atmosphere
 // around it already has its own extinction and scattering terms.
 float footprint=max(.002,length(vec2(dFdx(d),dFdy(d)))/.01441);
 if(d<.024){
  vec3 tangent=cross(sun,vec3(0.,1.,0.));
  vec3 r=normalize(tangent),u=cross(r,sun);
  vec2 xy=vec2(dot(v,r),dot(v,u))/.01441;
  xy=mat2(.9659,.2588,-.2588,.9659)*xy;
  float radius=length(xy);
  float z=sqrt(max(.00001,1.-radius*radius));
  vec2 lunar=vec2(atan(xy.x,z)*.15915494,asin(clamp(xy.y,-1.,1.))*.31830989);
  float lod=log2(203.718*footprint/max(.31,z));
  float maria=textureLod(moon,.5+lunar,clamp(lod,.0,6.)).r;
  float phase=smoothstep(-.08,.449,z*.79-.377*xy.x+.131*xy.y);
  float limb=mix(.68,1.,smoothstep(.0,.544,z));
  // The nearside basalt and highlands cluster at .50 and .77 in
  // the LROC colour map. Preserve this separation into the shoulder.
  float mineral=.144+.617*maria*maria+1.207*smoothstep(.476,.874,maria);
  vec2 hazeUV=vec2(az*9.13,el*3.51)+vec2(.642*sin(t),.095*sin(2.*t+.257));
  float rag=cloud(hazeUV+cloud(hazeUV*.413).rg*.039).b;
  float veil=smoothstep(.293,.713,rag+.086*(l-.7));
  float transmission=(.226+.769*coverage)*exp(-1.703*veil);
  vec3 disc=vec3(.958,.987,1.)*(.055+phase*mineral*limb);
  float edge=clamp(footprint*.65,.012,.529);
  float mask=1.-smoothstep(1.-edge,1.+edge,radius);
  c+=mask*transmission*(disc*1.611-c*.277);
 }
 // Slow, low wisps retain motion through the long lens even in the
 // direction of the moon. Cloud thickness determines the lightning flash.
 vec2 a=(v.xz+.00052*eye.xz)/(.195+max(0.,v.y));
 vec2 drift=vec2(-time*.0125,0.);
 vec4 curl=cloud(.12*a+drift);
 float deck=.61*cloud(.293*a+.09*curl.rg+drift).b+
  .26*cloud(.673*a+.13*curl.ga+drift*2.).b+.13*cloud(1.76*a+drift*5.).b;
 float shroud=smoothstep(.457,.736,deck)*smoothstep(-.015,.23,v.y);
 vec3 mist=vec3(.009,.017,.029)+silver*(.041+.058*coverage)*exp(-d*2.4);
 c=mix(c,mist,shroud*.611);
 float sheet=max(.06,.212+.35*coverage+.39*h+.22*deck);
 c+=vec3(.489,.732,1.)*flash*sheet;
 vec3 horizon=mix(vec3(.076,.111,.14),vec3(.098,.137,.169),sat(.5+v.x));
 c=mix(c,horizon+vec3(.23,.346,.57)*flash,terrain);
 return c;
}
void main(){
 vec3 v=normalize(ray);
 float d=length(v-sun);
 float ground=exp(-max(v.y,0.)*10.3);
 vec3 c=mountainAir(skyGlow(v,d,ground),v,2400.,sun);
 c*=1.-.714*smoothstep(.01,.18,-v.y);
 outColor=vec4(c,1.);
}`;
export function firmament(scene,u){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const mesh=new T.Mesh(geo,new T.ShaderMaterial({
  glslVersion:T.GLSL3,uniforms:u,vertexShader,fragmentShader,depthWrite:false
 }));
 mesh.frustumCulled=false;mesh.renderOrder=10;
 scene.add(mesh);
}
