import * as T from '../vendor/three.module.min.js';
import {arc} from './score.js';
import {sin,cos,max,min,phase} from './math.js';
import {shared} from './shading.js';

// A strip follows each curved wake. The width is perpendicular to the
// sight line and the path, so turns remain continuous from every camera.
const vertex=`
uniform vec3 eye;
in vec4 tangentW;
in vec3 flame;
out vec3 coord;
void main(){
 vec3 axis=cross(eye-position,tangentW.xyz);
 vec3 P=position+axis*inversesqrt(dot(axis,axis)+.0001)*tangentW.w;
 coord=flame;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const fragment=shared+`
in vec3 coord;
out vec4 fragColor;
void main(){
 float a=coord.y;
 vec2 p=vec2(a*2.13-time*.6+coord.z,coord.x*.316+coord.z);
 vec4 f=cloud(p);
 float n=cloud(p*2.0+vec2(time*.3375,.34)).b;
 float m=cloud(p*4.0).b;
 float q=abs(coord.x+(f.x-.5)*(.243+.46*a)+(n-.5)*.14);
 float shape=(1.-q*1.72)-a*.69+(f.b-.5)*.53+(n-.5)*.336+(m-.5)*.191;
 float fade=pow(1.-a,1.831)*smoothstep(-.086,.676,shape)*(.74+.396*m);
 float core=smoothstep(.54,1.,shape)*exp(-a*3.38);
 vec3 c=mix(vec3(.622,.042,.002),vec3(2.314,.523,.017),smoothstep(-.077,.887,shape));
 c+=core*vec3(3.3,1.906,.39);
 if(fade<.001)discard;
 fragColor=vec4(c,fade*.321);
}`;
export function streaks(pipe){
 const n=42,total=2*(n+1)*14;
 const g=new T.BufferGeometry();
 const indices=[];
 const attribute=(name,k)=>{
  const a=new T.BufferAttribute(new Float32Array(k*total),k);
  a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a;
 };
 const centers=attribute('position',3),axis=attribute('tangentW',4),uvs=attribute('flame',3);
 for(let i=0;i<total;i+=2*(n+1)){
  for(let j=i;j<i+n*2;j+=2)indices.push(j,j+1,j+2,j+1,j+3,j+2);
 }
 g.setIndex(indices);
 const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,glslVersion:T.GLSL3,side:T.DoubleSide,
   transparent:true,depthWrite:false,forceSinglePass:true,blending:T.AdditiveBlending,uniforms:pipe.u});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=7.92;pipe.fx.add(mesh);
 let count=0;
 function draw(e,from,u,t){
  // Residual light fades from the point of contact outward. Steam and
  // drifting sparks outlast the luminous ribbon.
  const elapsed=max(0,u-e.flight);
  const length=e.water?.884:1.058;
  const fade=Math.max(0,1-elapsed/(e.water?.184:.370));
  if(fade===0)return;
  const lo=max(0,u-e.flight),hi=min(u,length);
  if(hi<=lo||count>=14)return;
  let i=count*2*(n+1);
  let dx=e.to[0]-from[0],dz=e.to[2]-from[2];
  let key=phase(t,73)+e.id*.439;
  for(let j=0;j<=n;j++) {
   let d=lo+(hi-lo)*j/n,k=d/length;
   let p=arc(e,from,u-d);
   const omega=key-42*k;
   p[0]+=d*.917+k*(.426*sin(omega)+.411*cos(omega*.51+key*.49));
   p[1]+=k*(.964+.432*sin(omega*.715+key*.285));
   p[2]+=.445*k*cos(omega);
   let dy=e.to[1]-from[1]+4.905*e.flight*(e.flight-2*(u-d));
   let width=(.658+.308*e.power)*(.8+.294*sin(omega))*(.779+.457*k)*fade;
   for(let s of [-1,1]){
    centers.setXYZ(i,...p);axis.setXYZW(i,dx,dy,dz,width*s);
    uvs.setXYZ(i,s,1-(1-k)*fade,e.id*.163);i++;
   }
  }
  count++;
 }
 return {draw,commit(){
  g.setDrawRange(0,count*n*6);
  for(const a of [centers,axis,uvs]){
   a.clearUpdateRanges();if(count)a.addUpdateRange(0,a.itemSize*count*2*(n+1));
   a.needsUpdate=true;
  }
  count=0;
 }};
}
