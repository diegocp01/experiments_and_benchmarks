import * as T from '../vendor/three.module.min.js';
import {shared} from './shading.js';
import {country} from './valley.js';
import {mix,smooth,unit} from './math.js';
import {rangeAir} from './range-air.js';

// Radial clipmap. The metre-spaced samples near the skyline are reconstructed
// from an elevation survey. Interpolate the inner row *on* the coarse edges
// to keep the surface watertight against the irregular procedurally built rim.
export function highlands(w,scene,u,mobile,film){
 const data=u.upland.value,N=1536,L=N*N,metres=3456/N;
 if(data.length!==4*L)throw Error('Incomplete mountain field');
 const light=new Uint8Array(L*4),Y=new Float32Array(L);
 for(let i=0;i<L;i++)Y[i]=(data[i]*256+data[i+L])/192;
 // Store the direction of the local normal and separate direct and
 // ambient light occlusion. Overhanging rock is absent from a DEM.
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
  let i=x+y*N;
  const a=(Y[i-1]-Y[i+1])/(metres*2);
  const b=(Y[i-N]-Y[i+N])/(metres*2);
  const f=127/Math.sqrt(1.+a*a+b*b);
  light[i*4]=Math.round(128+a*f);light[i*4+1]=Math.round(128+b*f);
  light[i*4+2]=data[i+L*2];light[i*4+3]=data[i+L*3];
 }
 const ridge=new T.DataTexture(light,N,N,T.RGBAFormat);
 ridge.magFilter=T.LinearFilter;ridge.minFilter=T.LinearMipmapLinearFilter;
 ridge.generateMipmaps=true;ridge.needsUpdate=true;
 u.upland.value=null;
 function surface(x,z){
  const u=x/metres+N*.5-.5,v=z/metres+N*.5-.5;
  const i=Math.floor(u),j=Math.floor(v),k=j*N+i;
  return mix(mix(Y[k],Y[k+1],u-i),mix(Y[k+N],Y[k+N+1],u-i),v-j);
 }
 const dirs=w.bank.map(([x,y,z])=>unit([x,0,z]));
 const n=dirs.length,step=mobile?4:film?12:7,rows=mobile?122:film?324:196,cols=17*step;
 const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:{...u,ridge:{value:ridge}},vertexShader,fragmentShader,side:T.DoubleSide});
 const idx=[];
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const k=i*(rows+1)+j;
  idx.push(k,k+1,k+rows+2,k,k+rows+2,k+rows+1);
 }
 const index=(cols+1)*(rows+1)<=65535?new T.Uint16BufferAttribute(idx,1):new T.Uint32BufferAttribute(idx,1);
 const bank=dirs.map(([x,y,z])=>country(311.85*x,311.85*z));
 for(let start=0;start<n;start+=17){
  let field=new Float32Array((cols+1)*(rows+1)*3),at=0;
  for(let i=0;i<=cols;i++){
   const a=(start+Math.floor(i/step))%n,b=(a+1)%n,k=(i%step)/step;
   const x=mix(dirs[a][0],dirs[b][0],k),z=mix(dirs[a][2],dirs[b][2],k);
   const skirt=mix(bank[a],bank[b],k);
   for(let j=0;j<=rows;j++){
    const t=j/rows,r=311.85+1387.*(.457*t+.543*t*t);
    const X=x*r,Z=z*r;
    let h=surface(X,Z);
    if(j===0)h=skirt;
    else if(r<414)h=mix(mix(skirt,country(X,Z),smooth(311.85,350,r)),h,smooth(324,414,r));
    field[at++]=X;field[at++]=h-67*smooth(1610,1694,r);field[at++]=Z;
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(field,3));geo.setIndex(index);
  geo.computeBoundingSphere();scene.add(new T.Mesh(geo,mat));
 }
}
const vertexShader=`
out vec3 point;
void main(){
 point=position;
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const fragmentShader=shared+rangeAir+`
uniform vec3 sun;
uniform sampler2D ridge;
uniform highp sampler2DArray scanBase,scanNormal;
in vec3 point;
out vec4 frag;
void main(){
 vec3 p=point;
 float d=length(p-eye);
 vec3 v=(p-eye)/d;
 vec4 relief=texture(ridge,p.xz*(1./3456.)+.5);
 vec2 slope=(relief.xy*255.-128.)/127.;
 vec3 N=vec3(slope.x,sqrt(max(.001,1.-dot(slope,slope))),slope.y);
 vec3 w=pow(abs(N),vec3(3.7));
 w/=max(.001,w.x+w.y+w.z);
 vec3 q=p*vec3(.0193,.0227,.0197);
 vec4 x=texture(scanBase,vec3(q.zy,3.));
 vec4 y=texture(scanBase,vec3(q.xz,3.));
 vec4 z=texture(scanBase,vec3(q.xy,3.));
 vec4 rock=x*w.x+y*w.y+z*w.z;
 vec2 sx=texture(scanNormal,vec3(q.zy,3.)).xy-.5;
 vec2 sy=texture(scanNormal,vec3(q.xz,3.)).xy-.5;
 vec2 sz=texture(scanNormal,vec3(q.xy,3.)).xy-.5;
 vec3 M=normalize(N+1.93*(vec3(0.,sx.y,sx.x)*w.x+vec3(sy.x,0.,sy.y)*w.y+vec3(sz,0.)*w.z));
 vec4 fault=cloud(p.xz*.00174);
 vec4 stone=cloud(p.xz*.0093+p.yy*.00432);
 float vein=smoothstep(.43,.91,rock.a+.21*(stone.g-.5));
 float snowline=smoothstep(97.,173.,p.y+53.*(fault.r-.5)-36.*N.z+29.*(stone.r-.5));
 float snow=smoothstep(.443,.872,M.y*.69+N.y*.31+.26*(rock.a-.56)+.36*(stone.b-.5)+.143*relief.a);
 float ice=snowline*(snow*.87+.13*smoothstep(131.,177.,p.y));
 float sky=relief.a;
 float moon=relief.b*(.352+.648*smoothstep(.319,.741,fault.b));
 float nl=sat(dot(M,sun));
 float shade=(.073+.108*sky)*(.22+.78*sat(.34+.66*M.y));
 vec3 alb=vec3(.072,.083,.091)*(rock.rgb*1.349+.323)*(.65+.462*vein);
 vec3 direct=vec3(.46,.584,.656)*nl*moon;
 vec3 ambient=vec3(.527,.769,.917)*shade;
 vec3 basalt=mix(alb,vec3(.472,.573,.694)*(.73+.421*stone.b),ice);
 vec3 source=basalt*(ambient+direct+flashColor*flash*.94)*(.742+.31*sky);
 float facing=pow(sat(dot(v,sun)),6.);
 float h=exp(-max(0.,p.y-27.)*.023);
 vec3 air=vec3(.058,.093,.135)+vec3(.049,.079,.093)*facing;
 air+=vec3(.013,.021,.033)*h;
 float mist=1.-exp(-d*(.000721+h*.00213));
 vec3 col=mix(source,air+flashColor*flash*.44,mist);
 col=mix(haze(source,p),col,smoothstep(322.,461.,length(p.xz)));
 frag=vec4(mountainAir(col,v,d,sun),1.);
}`;

