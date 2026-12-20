import * as T from 'three';
import { Parts } from './meshes.js';

const taper=(.036-.025)/.089, inside=.02462, level=.058, radius=inside+taper*level;
const ring=64;

function tumbler(parent){
  const crystal=new T.MeshStandardMaterial({color:0xe5e9eb,transparent:true,opacity:.19,roughness:.18,metalness:.19,depthWrite:false,side:T.DoubleSide});
  crystal.userData.optic='cup';
  const glass=new T.Mesh(new T.CylinderGeometry(.036,.025,.089,ring,1,true),crystal);
  glass.position.y=.0445;parent.add(glass);
  const detail=new Parts();
  const clear=new T.MeshStandardMaterial({roughness:.26,metalness:.31,vertexColors:true});
  detail.face(clear,new T.TorusGeometry(.036,.00085,7,ring),0xe3dbd1,0,.089,0,Math.PI/2);
  detail.face(clear,new T.TorusGeometry(.025,.00057,6,ring),0xbba894,0,.00058,0,Math.PI/2);
  detail.add(parent,null,false,'Rolled cup edge and foot');
}

// Each moving vertex on the meniscus stays on the tapered interior of the
// glass. The free surface lies in a plane with no preferred slosh direction.
function rim(geometry){
  const pos=geometry.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  const base=pos.array.slice();
  const radial=Float32Array.from({length:pos.count},(_,i)=>Math.hypot(base[3*i],base[3*i+1]));
  return (zx,zy,rad)=>{
    for(let j=0;j<pos.count;j++)if(radial[j]>.005){
      const x=base[j*3],y=base[j*3+1],t=(x*zx+y*zy)/radial[j];
      // Project the radial vector into the horizontal plane and solve
      // rho = r0 + taper * y for the intersection with the sloped plane.
      const r=rad/(Math.sqrt(1-t*t)-taper*t);
      const stretch=(r+radial[j]-radius)/radial[j];
      pos.setXY(j,x*stretch,y*stretch);
    }
    pos.needsUpdate=true;
  };
}

export function teaService(root,m,table){
  const holder=new T.Group();holder.name='Tea';
  holder.position.set(table.x,table.y,table.z);
  root.add(holder);
  tumbler(holder);
  const tea=new T.Mesh(new T.CylinderGeometry(radius,inside+.002*taper,.056,ring,2,true),new T.MeshStandardMaterial({color:0x843919,roughness:.21,metalness:.09,side:T.DoubleSide}));
  tea.material.userData.optic='tea';
  tea.name='Tea body';tea.position.y=.03;tea.castShadow=true;holder.add(tea);
  const liquid=new T.Mesh(new T.CircleGeometry(radius+.00005,ring),new T.MeshStandardMaterial({color:0x572011,roughness:.09,metalness:.05}));
  liquid.material.userData.optic='liquid';
  liquid.material.userData.clock={value:0};
  liquid.name='Free surface';liquid.rotation.x=-Math.PI/2;liquid.position.y=level;holder.add(liquid);
  const edge=new T.Mesh(new T.TorusGeometry(radius-.00038,.000487,6,ring),new T.MeshStandardMaterial({color:0xad672a,roughness:.17,metalness:.11}));
  edge.position.z=.0001;liquid.add(edge);
  const glints=new Parts();
  const rimSeeds=[[2.02,14],[2.44,6],[.64,3],[4.82,9]];
  for(const [start,count] of rimSeeds)for(let i=0;i<count;i++) {
    const a=start+i*.041,r=radius-.00134-.00058*Math.sin(i*21.72);
    glints.face(m.mould,new T.TorusGeometry(.000416+.00028*Math.cos(i*2.18),.000124,4,8),0xe1bb86,r*Math.cos(a),r*Math.sin(a),.00039);
  }
  const [bubbles]=glints.add(liquid,null,false,'Tea bubbles');
  const skin=[liquid,edge,bubbles].map(mesh=>rim(mesh.geometry));
  const axis=new T.Vector3(0,0,1),slope=new T.Vector3();
  const pos=tea.geometry.attributes.position;
  const units=new Float32Array((ring+1)*2);
  for(let k=0;k<=ring;k++){
    units[2*k]=pos.getX(k)/radius;
    units[2*k+1]=pos.getZ(k)/radius;
  }
  pos.setUsage(T.DynamicDrawUsage);
  return s=>{
    const t=s.t,hit=Math.max(0,t-18);
    const jolt=Math.sin(hit*32)*Math.exp(-hit*2.8);
    const lag=Math.sin(hit*19)*Math.exp(-hit*1.86);
    const g=T.MathUtils.clamp((s.gLoad??1)-1,-1.8,2.7);
    table.update(s,hit);
    liquid.material.userData.clock.value=t;
    const bx=.027*Math.sin(t*5.6)+.064*g+.16*jolt+.076*lag;
    const bz=.012*Math.cos(t*4.9)+.026*Math.sin(t*3.5)+.194*jolt-.093*lag;
    // Second-order fill correction for the widening sidewall.
    const y=level-.5*taper*radius*(bx*bx+bz*bz),r=inside+taper*y;
    liquid.position.y=y;
    const q=liquid.quaternion.setFromUnitVectors(axis,slope.set(-bx,1,-bz).normalize());
    for(let k=0;k<=ring;k++) {
      const x=units[k*2],z=units[k*2+1],tilt=bx*x+bz*z,side=r/(1-taper*tilt);
      pos.setXYZ(k,x*side,y-.03+tilt*side,z*side);
    }
    pos.needsUpdate=true;
    const a=2*(q.x*q.y+q.w*q.z),b=1-2*(q.x*q.x+q.z*q.z);
    for(const update of skin)update(a,b,r);
    const rock=.026*jolt+.011*lag;
    holder.rotation.z=rock;
    holder.position.x=table.x+.0087*(1-Math.exp(-hit*12))-.0019*lag;
    holder.position.y=table.y+Math.abs(rock)*.025;
    holder.position.z=table.z-.00155*jolt;
  };
}
