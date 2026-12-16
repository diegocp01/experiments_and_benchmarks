// Bucket hat in the near crowd. Follow the head exactly while seated, then
// conserve the wearer's velocity and resolve motion relative to the local air.
import {Vector3,Quaternion} from 'three';
import {windAt,propagation} from './response.js';
import {seconds,Hz} from './flight.js';
import {smooth,clamp} from './math.js';
const yAxis=new Vector3(0,1,0),center=new Vector3(0,1.71,-.039);
const v=()=>new Vector3(),q=()=>new Quaternion();
// Thickness of the tilted hat along a vertical line. Use the actual ellipse
// of the brim and both edges of the tapered crown for contact.
function support(rot,r){
  const line=yAxis.clone().applyQuaternion(rot.clone().invert());
  return r*Math.max(.073*line.y+Math.hypot(.148*line.x,.174*line.z)+.013*Math.abs(line.y),
   -.08*line.y+Math.hypot(.084*line.x,.104*line.z),
    .026*line.y+Math.hypot(.104*line.x,.125*line.z));
}
export function looseHat({bones,frame},site,pose){
  const dt=1/Hz,scale=frame.scale.x,air=.5*1.19;
  const mass=.073,area=.068*scale*scale,brimLift=.408,grip=1.47;
  const head=bones[2],hat=bones[18];
  const rel=v(),normal=v(),a=v(),w=v(),velocity=v(),spin=v(),pos=v();
  const quaternion=q(),delta=q(),inv=frame.quaternion.clone().invert();
  const launch=t=>{
    pose(t,t);
    pos.copy(center).applyQuaternion(head.quaternion).add(head.position)
       .multiplyScalar(scale).applyQuaternion(frame.quaternion).add(frame.position);
    quaternion.copy(frame.quaternion).multiply(head.quaternion);
    return pos;
  };
  let k=0;
  for(;k<Hz*seconds;k++) {
    windAt(k*dt,site,w);
    if(air*area*brimLift*(w.x*w.x+w.z*w.z)>grip+mass*9.80665)break;
  }
  if(k>=Hz*seconds)return;
  const release=k*dt;
  velocity.copy(launch(release-dt)).negate();
  velocity.add(launch(release)).multiplyScalar(Hz);
  normal.copy(yAxis).applyQuaternion(quaternion);
  velocity.addScaledVector(normal,.46);
  const path=[];
  let floor=0,landed=0;
  for(;k<=Hz*seconds;k++){
    const t=k*dt,u=t-release,clear=support(quaternion,scale);
    if(pos.y<=clear){
      if(!landed)landed=t;
      pos.y=clear;
      if(velocity.y<0)velocity.y*=-.22;
      spin.multiplyScalar(.84);
      floor=clamp(floor+.096);
    }
    path.push({p:pos.clone(),r:quaternion.clone(),clear});
    windAt(t,propagation(pos.x,pos.y,pos.z),w);
    rel.subVectors(w,velocity);
    const speed=rel.length();
    normal.copy(yAxis).applyQuaternion(quaternion);
    const flat=Math.abs(normal.dot(rel))/Math.max(.1,speed);
    const free=smooth(.014,.203,u);
    const pressure=air*area*speed*speed/mass;
    // Broadside drag and a short lift pulse while the brim is still cupped.
    // The tumbling shell quickly presents a different surface to the wind.
    const cd=(.243+.635*flat)*(.42+.58*free);
    a.copy(rel).multiplyScalar(pressure*cd/Math.max(.1,speed));
    const lift=(.461+.067*Math.sin(22*u))*smooth(.251,.05,u);
    a.y+=pressure*lift-9.80665;
    a.addScaledVector(normal,.086*Math.sin(23*u)*free*pressure);
    spin.x+=dt*(1.33*rel.z*Math.abs(rel.z)*.34+6.1*Math.sin(32*u)-2.21*spin.x);
    spin.y+=dt*(.29*rel.x*rel.z-1.04*spin.y);
    spin.z+=dt*(.279*speed*speed*free+8.5*Math.cos(23*u)-1.62*spin.z);
    if(landed){
      const age=t-landed;
      const grip=1-Math.exp(-dt*(4+22*floor));
      velocity.x*=1-grip;velocity.z*=1-grip;
      a.x*=1-floor;a.z*=1-floor;
      spin.multiplyScalar(1-grip);
      // Static friction stops sub-millimetre rocking once the remaining
      // lateral drag can no longer overcome contact with the verge.
      if(floor===1&&velocity.lengthSq()<.0025&&spin.lengthSq()<.034&&pressure*cd<4.15){
        normal.copy(yAxis).applyQuaternion(quaternion);
        delta.setFromUnitVectors(normal,yAxis.clone().multiplyScalar(normal.y>=0?1:-1));
        quaternion.premultiply(delta).normalize();
        pos.y=support(quaternion,scale);
        const rest={p:pos.clone(),r:quaternion.clone(),clear:pos.y};
        while(++k<=Hz*seconds)path.push(rest);
        break;
      }
      normal.copy(yAxis).applyQuaternion(quaternion);
      const face=yAxis.clone().multiplyScalar(normal.y>=0?1:-1);
      delta.setFromUnitVectors(normal,face).multiply(quaternion);
      quaternion.slerp(delta,smooth(.0,.21,age)*.22);
    }
    velocity.addScaledVector(a,dt);
    pos.addScaledVector(velocity,dt);
    const mag=spin.length();
    if(mag>.00001)quaternion.premultiply(delta.setFromAxisAngle(a.copy(spin).normalize(),mag*dt)).normalize();
  }
  const sample=(t,p=pos,r=quaternion)=>{
    const f=clamp((t-release)*Hz,0,path.length-1);
    const j=Math.min(Math.floor(f),path.length-2),u=f-j;
    p.lerpVectors(path[j].p,path[j+1].p,u);
    r.slerpQuaternions(path[j].r,path[j+1].r,u);
  };
  function update(t){
    sample(t);
    hat.quaternion.copy(inv).multiply(quaternion);
    hat.position.copy(pos).sub(frame.position).applyQuaternion(inv).multiplyScalar(1/scale)
       .sub(a.copy(center).applyQuaternion(hat.quaternion));
  }
  return {release,landed,update,path,sample};
}
