import * as T from 'three';
import {sunDir} from '../world/lighting.js';
import {classes} from './berths.js';

const {abs,min,max,sqrt}=Math;
const soft=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

// Half-metre texels in world X,Z. The direct shadow follows the sun's actual
// elevation. The second term is a tight penumbra at the hull/water interface.
// Coarse waves and per-vessel heave are much smaller than its falloff.
export function occlusion(boats){
  const W=2048,H=1536,mask=new Uint8Array(W*H);
  mask.fill(255);
  for(const b of boats){
    if(!b.quay&&!b.sideDock&&b.zone!=='Hercule'&&b.zone!=='Croisière')continue;
    const model=classes[b.type],L=b.length,B=b.beam;
    const h=model.liner?27:model.rig?B*.688:model.launch?B*.589:.174*L+1.326;
    const dx=-h*sunDir.x/sunDir.y,dz=-h*sunDir.z/sunDir.y;
    const sx=dx*b.nz-dz*b.nx,sz=dx*b.nx+dz*b.nz;
    const ex=(abs(b.nx)*L+abs(b.nz)*B)*.5+4;
    const ez=(abs(b.nz)*L+abs(b.nx)*B)*.5+4;
    const x0=max(1,Math.floor((b.x-ex+min(0,dx))*2)),x1=min(W-2,Math.ceil((b.x+ex+max(0,dx))*2));
    const z0=max(1,Math.floor((b.z-ez+min(0,dz)+288)*2)),z1=min(H-2,Math.ceil((b.z+ez+max(0,dz)+288)*2));
    const blur=min(4,.48+.171*B);
    for(let j=z0;j<=z1;j++){
      const z=(j+.5)*.5-288-b.z;
      for(let i=x0;i<=x1;i++){
        const x=(i+.5)*.5-b.x;
        const u=x*b.nz-z*b.nx,v=x*b.nx+z*b.nz;
        const t=max(0,min(1,.48+v/L));
        const width=B*.463*(1-t*t*t*t);
        const fx=max(0,abs(u)-width),fz=max(0,abs(v)-L*.481);
        const ambient=soft(sqrt(fx*fx+fz*fz)/(blur*1.45));
        let ds=4;
        for(let k=1;k<=3;k++){
          const dt=k/3;
          const ax=abs(u-sx*dt)-B*(.418-.059*dt),az=abs(v-sz*dt+.052*L)-L*(.386-dt*.107);
          ds=min(ds,max(ax,az));
        }
        const direct=.127+.873*soft((ds+blur)/max(1.1,blur*1.81));
        const off=j*W+i;
        mask[off]=min(mask[off],Math.round(255*min(ambient,direct)));
      }
    }
  }
  const texture=new T.DataTexture(mask,W,H,T.RedFormat);
  texture.name='Port Hercule • hull occlusion';
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}
