import * as T from 'three';

// The hand pose in the baked mesh and the moving handset share this frame.
// Work in display coordinates, with +Z coming out of the glass.
const V=T.Vector3,Q=T.Quaternion;
const bind=new V(0,.37,-.424);
const screen=new Q().setFromAxisAngle(new V(1,0,0),-.56);
const inverse=screen.clone().invert();

export function fitThumbs(meta,pos,skinIndex,skinWeight) {
  const names=Object.keys(meta.joints).filter(name=>name!=='eyes');
  meta.press=[];
  for(const sign of [-1,1]) {
    const suffix=sign<0?'.L':'.R';
    const pivot=new V().fromArray(meta.joints['thumb'+suffix]).sub(bind).applyQuaternion(inverse);
    const hinge=new V(.035*sign,-.048,.017);
    const tip=new V(.010*sign,-.032,.015);
    const thumb=names.indexOf('thumb'+suffix),pad=names.length;
    names.push('pad'+suffix);
    meta.joints['pad'+suffix]=hinge.clone().applyQuaternion(screen).add(bind).toArray();
    const samples=[];
    for(let i=0;i<pos.length/3;i++) {
      if(skinIndex[i*4]!==thumb)continue;
      const point=new V().fromArray(pos,i*3).multiplyScalar(1/32000).sub(bind).applyQuaternion(inverse);
      // Ease the bend across the actual knuckle, keeping the other joint's
      // influence intact at the base where the thumb meets the palm.
      const blend=1-T.MathUtils.smoothstep(sign*point.x,.024,.044);
      const influence=Math.round(skinWeight[i*4]*blend);
      skinWeight[i*4]-=influence;
      skinIndex[i*4+2]=pad;
      skinWeight[i*4+2]=influence;
      if(influence===255)samples.push(point.sub(hinge));
    }
    meta.press.push({pivot,hinge,tip,suffix,sign,samples});
  }
}

export function thumbMotion({pivot,hinge,tip,suffix,sign,samples},bones) {
  const base=bones['thumb'+suffix],pad=bones['pad'+suffix];
  const rest=base.position.clone(),slip=new V(),last=new V();
  const first=hinge.clone().sub(pivot),second=tip.clone().sub(hinge);
  const a=first.length(),b=second.length();
  first.normalize();second.normalize();
  const reach=new V(),fold=new V(),toHinge=new V(),toTip=new V(),joint=new V();
  const proximal=new Q(),distal=new Q();
  function solve(point) {
    reach.copy(point).sub(pivot);
    const d=reach.length();
    // A slight roll of the thumb base buys the final few millimetres of
    // reach to the centre of the keyboard without straightening the joint.
    const movement=T.MathUtils.clamp(d-a-b+.003,-.002,.008);
    const r=T.MathUtils.clamp(d-movement,Math.abs(a-b)+.0001,a+b-.0001);
    reach.normalize();
    slip.copy(reach).multiplyScalar(movement);
    const along=(a*a-b*b+r*r)/(2*r);
    const rise=Math.sqrt(Math.max(0,a*a-along*along));
    fold.set(-.19*sign,-.91,.87);
    fold.addScaledVector(reach,-fold.dot(reach)).normalize();
    toHinge.copy(reach).multiplyScalar(along).addScaledVector(fold,rise);
    joint.copy(pivot).add(slip).add(toHinge);
    toTip.copy(reach).multiplyScalar(r).sub(toHinge);
    proximal.setFromUnitVectors(first,toHinge.normalize());
    distal.setFromUnitVectors(second,toTip.normalize());
  }
  const desired=new V(),contact=new V(),point=new V();
  return target=>{
    if(target.equals(last))return;
    last.copy(target);
    desired.copy(target);desired.z+=.0085;
    // The pad rolls on contact. Locate the supporting patch on the
    // articulated fingertip instead of driving the nail into the screen.
    for(let k=0;k<4;k++) {
      solve(desired);
      let low=Infinity,mass=0;
      contact.set(0,0,0);
      for(const sample of samples) {
        point.copy(sample).applyQuaternion(distal).add(joint);
        low=Math.min(low,point.z);
        const w=Math.exp((target.z-point.z)*1100);
        mass+=w;
        contact.addScaledVector(point,w);
      }
      contact.multiplyScalar(1/mass);
      desired.x+=.83*(target.x-contact.x);
      desired.y+=.83*(target.y-contact.y);
      desired.z+=target.z-low;
      desired.x=sign*Math.max(.0031,sign*desired.x);
    }
    base.position.copy(rest).add(slip.applyQuaternion(screen));
    base.quaternion.copy(screen).multiply(proximal).multiply(inverse);
    pad.quaternion.copy(proximal).invert().multiply(distal).premultiply(screen).multiply(inverse);
  };
}
