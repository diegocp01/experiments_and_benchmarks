import * as T from 'three';
import { makeBook, makePhone } from './props.js';
import { thumbMotion } from './thumbs.js';

const V=T.Vector3,Q=T.Quaternion;
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);

// Two-link solve in upper spine space. The elbow pole starts from the
// passenger's fitted pose. No wrist or fingertip follows the camera.
export function arm(joints,bones,sign) {
  const suffix=sign<0?'.L':'.R';
  const point=k=>new V().fromArray(joints[k+suffix]);
  const shoulder=point('upperarm'),elbow=point('lowerarm'),wrist=point('hand');
  const upper0=elbow.clone().sub(shoulder),lower0=wrist.clone().sub(elbow);
  const l1=upper0.length(),l2=lower0.length();
  upper0.normalize();lower0.normalize();
  const axis=new V(),pole=new V(),upper=new V(),lower=new V();
  const forearmQ=new Q();
  const b1=bones['upperarm'+suffix],b2=bones['lowerarm'+suffix],b3=bones['hand'+suffix],thumb=bones['thumb'+suffix];
  function solve(target,rotation) {
    axis.copy(target).sub(shoulder);
    const r=T.MathUtils.clamp(axis.length(),Math.abs(l1-l2)+.0003,l1+l2-.0003);
    axis.normalize();
    pole.copy(upper0).addScaledVector(axis,-axis.dot(upper0)).normalize();
    const run=(l1*l1-l2*l2+r*r)/(2*r);
    const rise=Math.sqrt(Math.max(0,l1*l1-run*run));
    upper.copy(axis).multiplyScalar(run).addScaledVector(pole,rise);
    lower.copy(axis).multiplyScalar(r).sub(upper).normalize();
    b1.quaternion.setFromUnitVectors(upper0,upper.normalize());
    forearmQ.setFromUnitVectors(lower0,lower);
    b2.quaternion.copy(b1.quaternion).invert().multiply(forearmQ);
    b3.quaternion.copy(forearmQ).invert().multiply(rotation);
  }
  return {sign,wrist,thumb,solve};
}

export function armMotion(meta,bones,index) {
  const joints=meta.joints,phone=meta.pose==='phone',reading=meta.pose==='book';
  const prop=phone?makePhone(index):reading?makeBook(index):null;
  const back=new V().fromArray(joints.back),arms=[arm(joints,bones,-1),arm(joints,bones,1)];
  const typing=meta.press?.map(geometry=>thumbMotion(geometry,bones));
  const anchor=new V(),offset=new V(),target=new V(),relative=new V();
  const orientation=new Q(),grip=new Q(),rest=new Q(),invBack=new Q(),angles=new T.Euler();
  if(prop) {
    bones.back.add(prop.root);
    anchor.copy(prop.root.position);
    rest.copy(prop.root.quaternion);
    prop.root.position.sub(back);
  }
  // Pull the right hand of the aisle passenger up to the padded rest, or
  // the left hand for the starboard centre group. Others hold still.
  const grab=({1:1,3:-1,7:-1,10:-1})[index];
  const wiggle=new Q(.8775,-.103,-.2284,.4089).normalize();
  const finger=new V().fromArray(meta.touch||[0,0,0]);
  const hinge=new V().fromArray(joints.eyes).sub(new V().fromArray(joints.head));
  hinge.add(new V(.071,.013,-.027));
  const anchorPoint=new V(),tip=new V(),headQ=new Q();
  return (t,after,startle,impact,breathe,fidget,glance,hunch,touch,adjust)=>{
    if(prop) {
      const move=phone?1:.55;
      const shift=.004*fidget+.003*breathe;
      offset.set(move*(.006*fidget+.019*impact),move*(shift+.009*glance-.044*hunch),move*(.008*glance+.007*impact+.028*hunch));
      const lift=index===0?1-.48*hunch:0;
      offset.y+=lift*(.053+.006*Math.sin(.67*t));
      orientation.setFromEuler(angles.set(.021*breathe-.056*glance+.088*impact-.034*hunch-.106*lift,.026*fidget-.076*lift,.017*fidget+.047*impact));
      prop.root.quaternion.copy(orientation).multiply(rest);
      prop.root.position.copy(anchor).add(offset).sub(back);
      const input=prop.update(t);
      for(const {wrist,sign,solve,thumb} of arms) {
        target.copy(wrist).sub(anchor).applyQuaternion(orientation).add(anchor).add(offset);
        if(reading) {
          // Release the side being lifted just before it rises. The free
          // thumb on the other side catches the page as it settles.
          const d=t-(index===2?7.8:13.09);
          const lift=sign===1?smooth(-.65,-.39,d)-smooth(-.16,.09,d):
            smooth(.035,.176,d)-smooth(.391,.64,d);
          target.x+=sign*.045*lift;
          target.y+=.005*lift;
          target.z+=.003*lift;
          thumb.rotation.set(.036*lift,sign*.086*lift,0);
        } else if(typing) {
          const side=sign<0?0:1;
          typing[side](input.targets[side]);
        } else {
          const pulse=sign<0?input.left:input.right;
          thumb.rotation.set(.018-.068*pulse,-sign*.035*pulse,sign*.046*pulse);
        }
        solve(target,orientation);
      }
      return prop.root;
    }
    const reach=smooth(.087,.64,after);
    invBack.copy(bones.back.quaternion).invert();
    for(const {wrist,sign,solve,thumb} of arms) {
      // Anchor resting hands in the seat frame, independent of breathing.
      relative.copy(wrist);
      if(sign===grab) {
        target.set(sign*.256,.274,-.186);
        relative.lerp(target,reach);
        relative.y+=.056*Math.sin(reach*Math.PI);
        grip.setFromEuler(angles.set(.124*reach,-sign*.46*reach,-sign*.05*reach));
      } else if(sign===1&&touch>0) {
        // Keep the index fingertip at the right hinge as the head turns.
        // Arc outside the chin, avoiding a straight line through the chest.
        headQ.copy(bones.neck.quaternion).multiply(bones.head.quaternion);
        tip.copy(hinge);tip.y+=.0035*adjust;tip.z+=.0021*adjust;
        tip.addScaledVector(anchorPoint.copy(finger).applyQuaternion(wiggle),-1).applyQuaternion(headQ);
        anchorPoint.copy(bones.head.position).applyQuaternion(bones.neck.quaternion)
          .add(bones.neck.position).add(tip).applyQuaternion(bones.back.quaternion).add(back);
        relative.lerp(anchorPoint,touch);
        relative.x+=.068*Math.sin(touch*Math.PI);
        relative.z-=.118*Math.sin(touch*Math.PI);
        grip.identity().slerp(orientation.copy(bones.back.quaternion).multiply(headQ).multiply(wiggle),touch);
      } else {
        relative.y+=.0016*(1+breathe)+.03*startle;
        relative.z+=.002*fidget+.04*startle;
        grip.setFromEuler(angles.set(.024*breathe+.068*startle,.024*fidget,0));
      }
      thumb.rotation.set(.018*breathe,sign*.069*startle,0);
      target.copy(relative).sub(back).applyQuaternion(invBack).add(back);
      solve(target,grip.premultiply(invBack));
    }
  };
}
