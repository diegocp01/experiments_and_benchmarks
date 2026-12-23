import * as T from 'three';
import {sample} from '../track.js';
import {hubs} from './wheels.js';
import {clamp} from './geometry.js';

const point=new T.Vector3(),axis=new T.Vector3();
const road={},query={};
let contactMaterial;
function makeContact(){
  // Ambient occlusion is anchored to the floor and tire footprints. The
  // renderer supplies a separate directional shadow for the entire car.
  const size=256,h=640,im=new Uint8Array(size*h*4);
  for(let row=0;row<h;row++)for(let col=0;col<size;col++){
    const px=(col+.5)/size-.5;
    let a;
    if(row<512){
      const x=px*2.92,z=((row+.5)/512-.5)*6.37-.17;
      const falloff=(w,l,cz,soft,alpha)=>{
        const dx=Math.max(0,Math.abs(x)-w),dz=Math.max(0,Math.abs(z-cz)-l);
        return alpha*Math.exp(-(dx*dx+dz*dz)/(soft*soft));
      };
      a=Math.max(falloff(.69,1.03,.18,.32,.86),falloff(.17,2.02,-.12,.27,.78),
        falloff(.68,.136,-2.41,.211,.63),falloff(.349,.205,1.88,.33,.68));
    }else{
      const x=px*2,z=(row-576)/64;
      a=.93*Math.exp(-2.6*(Math.pow(x*1.42,4)+z*z))+.14*Math.exp(-2*(x*x+z*z));
      a*=clamp((1-Math.max(Math.abs(x),Math.abs(z)))*4.5);
    }
    const i=(row*size+col)*4;
    im[i]=4;im[i+1]=5;im[i+2]=9;im[i+3]=Math.round(255*clamp(a*.92));
  }
  const tex=new T.DataTexture(im,size,h);tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,toneMapped:false});
}

// Project a nearby point to the same road ribbon as the physics. One
// Newton refinement handles the inside/outside radius at the Fairmont.
// Input and result stay in vehicle space. This also prevents a planar decal
// cutting into the asphalt on the uphill and at the swimming pool kerbs.
function surfaceHeight(root,x,z,s,kerb=false){
  if(!Number.isFinite(s))return 0;
  point.set(x,0,z).applyQuaternion(root.quaternion).add(root.position);
  let delta=0,d=0,p=road;
  for(let n=0;n<3;n++){
    const dx=point.x-p.x,dz=point.z-p.z;
    d=dx*p.rx+dz*p.rz;
    const ds=(dx*p.tx+dz*p.tz)/Math.max(.45,1-p.k*d);
    if(Math.abs(ds)<.0001)break;
    delta+=ds;p=sample(s+delta,query);
  }
  const curb=kerb&&p.kerb===Math.sign(d)?clamp((Math.abs(d)-p.half+.93)/.93)*.077:0;
  return clamp((p.y+p.bank*d-point.y+curb)/Math.max(.6,axis.y),-.133,.15);
}

export function contact(root){
  const geo=new T.BufferGeometry(),index=[],uv=[],xyz=[];
  const W=5,H=11;
  for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
    xyz.push((i/W-.5)*2.92,.014,(j/H-.5)*6.37-.17);
    uv.push(i/W,j/H*.798);
    const k=j*(W+1)+i;
    if(i<W&&j<H)index.push(k,k+1,k+W+1,k+1,k+W+2,k+W+1);
  }
  const wheelStart=xyz.length/3;
  for(const [x,,z] of hubs){
    const k=xyz.length/3;
    index.push(k,k+1,k+2,k+1,k+3,k+2);
    for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      xyz.push(x+(i-.5)*.79,.02,z+(j-.5)*.86);
      uv.push(i,.805+j*.188);
    }
  }
  const pos=new T.Float32BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  const obj=new T.Mesh(geo,contactMaterial??=makeContact());
  obj.name='Contact patches';obj.renderOrder=-4;root.add(obj);
  const heights=new Float32Array(4);
  function update(c,distance){
    obj.visible=distance<240;
    const precise=distance<76||!Number.isFinite(c.s);
    if(!obj.visible){heights.fill(0);return heights;}
    axis.set(0,1,0).applyQuaternion(root.quaternion);
    if(precise){
      if(Number.isFinite(c.s))sample(c.s,road);
      for(let i=0;i<wheelStart;i++){
        pos.setY(i,.019+surfaceHeight(root,pos.getX(i),pos.getZ(i),c.s,true));
      }
    }else for(let i=0;i<wheelStart;i++)pos.setY(i,.028);
    for(let k=0;k<4;k++){
      const [x,,z]=hubs[k];
      heights[k]=precise?surfaceHeight(root,x,z,c.s):0;
      // Rendered curbs have a sloping face above the suspension model's
      // compliant bump height. Keep the center patch on that painted ramp
      // without counting the curb twice or cancelling a puncture.
      if(precise&&road.kerb){
        const curb=surfaceHeight(root,x,z,c.s,true)-heights[k];
        if(curb>0){
          const w=c.wheels?.[k],bump=Math.max(0,(w?.ground||0)+(w?.puncture?.061:0));
          heights[k]+=Math.max(0,curb+.011-bump);
        }
      }
      const a=c.wheels?.[k]?.steer??(k<2?c.steer||0:0),sn=Math.sin(a),cs=Math.cos(a);
      for(let j=0;j<4;j++){
        const n=wheelStart+k*4+j;
        const w=(j%2-.5)*(k<2?.761:.908),l=((j>>1)-.5)*.94;
        const ix=x+w*cs-l*sn,iz=z+l*cs+w*sn;
        pos.setXYZ(n,ix,.021+(precise?surfaceHeight(root,ix,iz,c.s,true):.009),iz);
      }
    }
    pos.needsUpdate=true;
    return heights;
  }
  return {obj,update,heights};
}
