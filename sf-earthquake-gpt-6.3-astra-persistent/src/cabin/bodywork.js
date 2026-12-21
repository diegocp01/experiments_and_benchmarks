// Dent coordinates are in player body space. The same impact location drives
// the buckling bonnet, transferred glass stress and deflected wing mirrors.
import {clamp,ease} from './shapes.js';

export function contacts(p){
  if(p.dents?.length)return p.dents;
  if(!(p.damage>.014)||!(p.lastHit>=0))return [];
  return [{x:p.hitX||0,y:p.hitY||.68,z:p.hitZ||0,power:clamp(p.damage*1.89)}];
}
export function deformedGlass(p,s){
  let strike=null,peak=0;
  for(const d of contacts(p)){
    const u=s*d.x;
    if(u<.63||d.z<-.97||d.z>1.95)continue;
    const power=clamp((d.power||0)*ease(.63,.93,u)*(.54+.46*ease(.62,1.18,d.y||0)));
    if(power>.29&&power>peak){
      peak=power;strike={power,z:d.z,y:clamp((d.y||0)+.15,1.105,1.62)};
    }
  }
  return strike;
}
export function foldedWing(p,s){
  let peak=0;
  for(const d of contacts(p)){
    const height=.48+.52*ease(.48,1.16,d.y||0);
    const distance=Math.abs(d.z+.728);
    const hit=(d.power||0)*height*ease(.655,.95,s*d.x)*ease(1.03,.137,distance);
    peak=Math.max(peak,hit);
  }
  return clamp(peak);
}

export function hoodDeformation(m,count){
  const geo=m.geometry,pos=geo.attributes.position,finish=geo.attributes.finish;
  const base=pos.array.subarray(0,count*3).slice();
  let previous='';
  function update(p){
    const hits=contacts(p).filter(a=>a.z<-.87);
    const allowance=p.crushF||0;
    const key=(allowance?allowance+';':'')+hits.map(h=>h.x+'/'+h.z+'/'+h.power).join(';');
    if(key===previous)return;
    previous=key;
    for(let i=0;i<count;i++){
      const x=base[3*i],y=base[3*i+1],z=base[3*i+2];
      let dx=0,dy=0,dz=0,stress=0;
      for(const h of hits){
        const u=x-h.x,v=z-h.z;
        const depth=clamp(h.power||0,.03,1);
        const d=Math.hypot(u*1.15,v*.90),limit=.56+.59*depth;
        const cover=ease(limit,.0,d)*ease(-1.04,-1.35,z);
        const warp=(Math.sin(23*x+4*z)-.55*Math.cos(13*z-8*x))*.022;
        const phase=d+warp;
        const crush=-.175*Math.exp(-Math.pow(phase/(.129+depth*.043),2));
        const raised=.192*Math.exp(-Math.pow((phase-.302)/.118,2));
        const ripple=Math.cos(phase*41)*.034+Math.sin(15*v+44*u)*.007;
        dy+=depth*cover*(crush+raised+ripple);
        dx-=depth*cover*clamp(h.x,-1,1)*.094;
        dz+=depth*cover*(.235-.069*Math.cos(phase*14));
        stress+=depth*cover*(.27+2.65*Math.abs(crush)+3.1*raised);
      }
      dz=clamp(dz,-.133,.275);
      if(allowance>0){
        const fore=ease(.971,.039,2.46+z);
        dz=Math.max(dz,allowance*fore);
        stress+=allowance*.86*fore;
      }
      finish.setW(i,1-clamp(stress));
      pos.setXYZ(i,x+clamp(dx,-.141,.141),y+clamp(dy,-.224,.211),z+dz);
    }
    finish.needsUpdate=true;pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
  }
  return update;
}
