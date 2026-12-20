import * as T from 'three';
import {cabinOffset} from '../stations.js';

// The lens stands at the midpoint of the eyes. A person at that position
// blocks the sun even where their upper body is outside the view frustum.
// A second material writes depth in the light pass only.
export function observer(plane){
  const group=new T.Group();
  group.name='Observer · light occluder';
  plane.add(group);
  const dark=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false});
  const geo=new T.SphereGeometry(1,24,16);
  function proxy(w,h,d){
    const m=new T.Mesh(geo,dark);
    m.castShadow=true;
    m.scale.set(w,h,d);
    group.add(m);
    return m;
  }
  const head=proxy(.081,.116,.102),neck=proxy(.071,.117,.071),nose=proxy(.017,.028,.028);
  const shoulders=proxy(.219,.137,.118),chest=proxy(.182,.244,.133);
  const eye=new T.Vector3(),aim=eye.clone(),look=new T.Quaternion();
  const base=new T.Vector3(),tip=base.clone(),up=T.Object3D.DEFAULT_UP;
  return function update(cam,view){
    const cabin=view==='passenger';
    group.visible=cabin||view==='cockpit';
    if(!group.visible)return;
    plane.worldToLocal(eye.copy(cam.position));
    look.copy(plane.quaternion).invert().multiply(cam.quaternion);
    aim.set(0,0,-1).applyQuaternion(look);
    head.position.copy(eye).addScaledVector(aim,-.087);
    head.position.y-=.012;
    head.quaternion.copy(look);
    if(cabin)head.position.x=Math.max(-1.692,head.position.x);
    nose.position.set(0,-.012,-.095).applyQuaternion(look).add(head.position);
    nose.quaternion.copy(look);
    if(cabin)base.set(-1.513,.528,-6.376+cabinOffset);
    else base.set(-.518,.593,-12.925);
    // Lean from the waist when looking past the row behind us.
    tip.copy(head.position);tip.y-=.129;
    shoulders.position.copy(base).lerp(tip,cabin?.611:.17);
    neck.position.copy(shoulders.position).lerp(head.position,.5);
    neck.scale.y=.035+head.position.distanceTo(shoulders.position)*.5;
    neck.quaternion.setFromUnitVectors(up,aim.subVectors(head.position,shoulders.position).normalize());
    chest.position.copy(base).lerp(shoulders.position,.54);
    chest.position.y-=.162;
    shoulders.visible=chest.visible=cabin;
  };
}
