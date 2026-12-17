import * as T from '../vendor/three.module.min.js';

// World-space sky also renders into the mirrored camera. The cloud layers
// travel at different wind speeds, each completing a seamless noise tile.
const vertexShader=`
out vec3 ray;
void main(){
 vec3 v=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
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
float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yxz+33.33);return fract((v.x+v.y)*v.z);}
vec4 cloud(vec2 p){return texture(relief,vec3(p,9.));}
float field(vec2 p,vec2 wind){
 vec4 w=cloud(p*.413+wind);
 vec2 q=p+.105*(w.rg-.5);
 vec4 b=cloud(q+wind);
 vec4 c=cloud(q*2.29-wind+vec2(.17,.41));
 vec4 e=cloud(q*6.34+wind);
 return clamp(.5+.74*(b.b-.5)+.33*(c.b-.5)+.17*(e.b-.5)+.096*(w.a-.5),0.,1.);
}
void main(){
 vec3 v=normalize(ray);
 float h=max(v.y,0.),a=atan(v.z,v.x),align=dot(v,sun);
 float d=length(v-sun);
 float ground=exp(-7.3*h);
 vec3 gradient=mix(vec3(.0034,.007,.017),vec3(.029,.062,.116),exp(-1.47*h));
 vec3 horizon=mix(vec3(.084,.116,.158),vec3(.164,.153,.135),.5+.5*sin(a*5.+.3));
 float t=.21*sin(time*.0785398);
 vec2 uv=(v.xz*1.27+eye.xz*.000463)/(h+.173);
 vec2 wind=vec2(-t,0.);
 vec2 p=uv*.161;
 vec2 toward=normalize(sun.xz/(sun.y+.173)-v.xz/(h+.173)+.0001);
 float lower=field(p,wind);
 float upper=field(uv*.057+vec2(.25,.81),wind);
 float ahead=field(p+toward*.012,wind);
 float edge=clamp((lower-ahead)*3.2,-.27,.63);
 float glow=exp(-d*5.86);
 float cover=smoothstep(.389,.604,1.11*lower-.11*upper-.19*exp(-12.*d));
 float farCloud=smoothstep(.382,.639,upper);
 vec3 moon=vec3(.652,.787,.988);
 vec3 sky=gradient+moon*(.0034/(d*d+.023)+.24*glow);
 vec2 stars=vec2(a*121.,v.y*413.);
 vec2 id=floor(stars);
 float dust=smoothstep(.979,1.,hash(id))*(1.-smoothstep(.024,.186,length(fract(stars)-.5)));
 sky+=dust*.491*moon*smoothstep(.07,.34,h);
 // The darker seas and fine, bright crater rims are sampled on the lunar disc.
 vec3 right=normalize(cross(vec3(0.,1.,0.),sun));
 vec2 surface=vec2(dot(v,right),dot(v,cross(sun,right)))/.0331;
 float R=length(surface);
 if(d<.036){
  vec4 maria=cloud(.223*surface+.3);
  float rough=cloud(surface*.74).b;
  float side=sqrt(max(0.,1.-R*R));
  float phase=smoothstep(-.24,.681,.771*side+.48*surface.x+.293*surface.y);
  float relief=.69+.23*side+.21*rough-.56*smoothstep(.53,.68,maria.b+rough*.049);
  vec3 disc=moon*(.171+2.33*relief*phase);
  sky=mix(sky,disc,1.-smoothstep(.953,1.045,R));
 }
 vec3 rim=moon*(.241+2.61*glow)*(.24+1.1*edge);
 vec3 veil=mix(vec3(.016,.027,.052),vec3(.04,.083,.148),farCloud);
 sky=mix(sky,veil+moon*glow*.41,farCloud*.49);
 vec3 body=(vec3(.007,.015,.031)*(.32+.62*upper)+rim*(1.-cover*.82));
 body+=moon*glow*.136;
 sky=mix(sky,max(vec3(.004,.008,.014),body),cover*.968);
 sky+=moon*glow*.087;
 vec3 storm=vec3(.413,.645,1.)*flash*mix(.28,1.19,1.-cover*.83);
 sky+=storm;
 sky=mix(sky,horizon+.56*storm,ground*.91);
 sky=mix(sky,horizon*.37,smoothstep(.015,.137,-v.y));
 outColor=vec4(sky,1.);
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
