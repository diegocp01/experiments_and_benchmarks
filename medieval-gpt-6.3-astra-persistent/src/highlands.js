import * as T from '../vendor/three.module.min.js';
import {shared} from './shading.js';
import {country} from './valley.js';
import {hypot,abs,fbm,mix,smooth,unit} from './math.js';

// A continuous ring of folded peaks. Subdivide a coarse height lattice, then
// incise small ravines on the steep faces. The near seam uses the valley rim's
// actual azimuths (the original river valley is not circular).
export function highlands(w,scene,u){
 const dirs=w.bank.map(([x,y,z])=>unit([x,0,z]));
 const n=dirs.length,step=5,rows=168,cols=17*step;
 const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,vertexShader,fragmentShader,side:T.DoubleSide});
 const idx=[];
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const k=i*(rows+1)+j;
  idx.push(k,k+1,k+rows+2,k,k+rows+2,k+rows+1);
 }
 const index=new T.Uint16BufferAttribute(idx,1);
 const coarse=dirs.map(([x,y,z])=>Array.from({length:rows/2+1},(_,j)=>{
  let r=311.85+j*14.86;
  return country(r*x,r*z);
 }));
 for(let start=0;start<n;start+=17){
  let data=new Float32Array((cols+1)*(rows+1)*3),at=0;
  for(let i=0;i<=cols;i++){
   const a=(start+Math.floor(i/step))%n,b=(a+1)%n,k=(i%step)/step;
   const x=mix(dirs[a][0],dirs[b][0],k),z=mix(dirs[a][2],dirs[b][2],k);
   for(let j=0;j<=rows;j++){
    const r=311.85+j*7.43,X=x*r,Z=z*r;
    const h=j>>1,f=h+(j%2),sample=i=>(coarse[i][h]+coarse[i][f])*.5;
    let Y=mix(sample(a),sample(b),k);
    let mask=smooth(321,652,r);
    let groove=fbm(X*.023,Z*.027,273,4),rib=fbm(.077*X,.069*Z,470,2);
    Y+=mask*(7-26*abs(groove+.37*rib)+8*rib-Y*.107);
    data[at++]=X;data[at++]=mix(Y,-36,smooth(1220,1545,r));data[at++]=Z;
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(data,3));geo.setIndex(index);
  geo.computeVertexNormals();geo.computeBoundingSphere();
  scene.add(new T.Mesh(geo,mat));
 }
}
const vertexShader=`
out vec3 point,axis;
void main(){
 point=position;axis=normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const fragmentShader=shared+`
uniform vec3 sun;
in vec3 point,axis;
out vec4 frag;
void main(){
 vec3 p=point;
 float d=length(p-eye);
 vec3 v=(p-eye)/d;
 vec3 N=normalize(axis);
 vec2 st=vec2(atan(p.z,p.x)*165.,p.y)+p.xz*.059;
 vec4 fault=cloud(p.xz*.00214);
 vec4 rock=cloud((st+fault.rg*15.)*vec2(.024,.0071));
 vec4 cracks=cloud(st*.059+fault.ga);
 float erosion=(rock.g+rock.b-1.)*.45+(cracks.b-.5)*.41;
 N=normalize(N+vec3(erosion,.35*(cracks.a-.5),rock.b-.5));
 float snow=smoothstep(88.,168.,p.y+101.*(fault.r-.5)+89.*erosion);
 float cap=smoothstep(.31,.79,N.y+.24*erosion);
 float ice=snow*(.068+.932*cap)*(.76+.43*rock.b);
 float key=sat(dot(N,sun)+erosion*.4)*(.19+.81*smoothstep(.31,.68,fault.b));
 float light=.036+.09*N.y+.51*key;
 vec3 source=mix(vec3(.053,.072,.088)*(.83+erosion),vec3(.369,.439,.574),ice);
 source*=light+flash*.8;
 float facing=pow(sat(dot(v,sun)),8.);
 vec3 air=vec3(.054,.092,.144)+vec3(.039,.066,.079)*facing;
 float h=exp(-max(0.,p.y-13.)*.021);
 float mist=1.-exp(-d*(.00106+h*.0024));
 float t=time*.0125;
 float stream=cloud(vec2(st.x*.004-t,st.y*.016)+fault.rb*.117).b;
 float scud=smoothstep(.399,.79,stream+.19*erosion)*exp(-abs(p.y-83.)*.018);
 vec3 col=mix(source,air+flashColor*flash*.56,mist);
 col+=vec3(.043,.055,.069)*(scud+.42*h);
 frag=vec4(mix(haze(source,p),col,smoothstep(319.,500.,length(p.xz))),1.);
}`;
