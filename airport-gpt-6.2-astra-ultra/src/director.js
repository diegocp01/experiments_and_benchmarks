import * as THREE from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';
import {clamp,smooth} from './kit.js';

export const shots=[
  ['overview','Airfield overview','Runway 09 / 27  ·  Terminal A',19],
  ['runway','Runway tracking','Active runway 09',26],
  ['apron','At the gate','Terminal A  ·  Aircraft turnaround',22],
  ['concourse','Inside the terminal','Departures  ·  Security and boarding',20],
  ['baggage','Below the terminal','Baggage handling  ·  Sortation hall',20],
  ['tower','Tower watch','Air traffic control  ·  Approach radar',18],
];
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const corners=[];
for(const x of [-250,250])for(const z of [-105,105])for(const y of [-18,3])corners.push(V(x,y,z));
corners.push(V(117,47,27));
export function createDirector(camera,canvas,onChange) {
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.105;controls.rotateSpeed=.58;controls.zoomSpeed=.94;controls.panSpeed=.68;
  controls.minDistance=8;controls.maxDistance=1520;controls.minPolarAngle=.12;controls.maxPolarAngle=Math.PI*.526;
  controls.zoomToCursor=true;
  const pos=V(0,0,0),target=V(0,0,0),up=V(0,1,0);
  let index=0,automatic=true,manual=false,interacting=false,elapsed=0,flight=null,gate=0,skipTransition=true,lastDetail='';
  let idleUntil=0,transition=0,startPolar=0,startAz=0,startRadius=0;
  const startLook=V(0,0,0),sphere=new THREE.Spherical(),desiredSphere=new THREE.Spherical();
  function announce(detail) {
    const s=shots[index],d=detail||s[2];
    if(lastDetail!==d){lastDetail=d;onChange(index,d,automatic,manual);}
  }
  function focus(i,world,immediate=false){
    index=(i+shots.length)%shots.length;elapsed=0;manual=false;flight=null;
    const f=world?.flights || [];
    if(index===1) {
      // Prefer an aircraft about to move down the runway over one finishing its taxi.
      const score=f=>{
        const p=f.progress*240;
        if(p>235||!f.visible||Math.abs(f.position.x)>315)return -10;
        if(p>202)return 9;if(p<26)return 8;if(p>192)return 6;if(p<48)return 4;return 0;
      };
      flight=f.reduce((best,o)=>!best||score(o)>score(best)?o:best,null);
    }
    if(index===2) {
      const dock=world?.gates?.findIndex(o=>o.service>.2||o.bridge>.7);
      gate=dock>=0?dock:(f.find(s=>s.phase==='Docking')?.gate||2)-1;
    }
    if(!immediate){
      sphere.setFromVector3(camera.position.clone().sub(controls.target));
      startPolar=sphere.phi;startAz=sphere.theta;startRadius=sphere.radius;startLook.copy(controls.target);
      transition=1;
    }else transition=0;
    skipTransition=immediate;lastDetail='';announce();
  }
  function input(){manual=true;idleUntil=performance.now()+7000;transition=0;lastDetail='';onChange(index,shots[index][2],automatic,true);}
  controls.addEventListener('start',()=>{interacting=true;input()});
  controls.addEventListener('end',()=>{interacting=false;idleUntil=performance.now()+7000});
  function toggle(){automatic=!automatic;if(automatic && manual)idleUntil=performance.now();onChange(index,lastDetail||shots[index][2],automatic,manual);}
  function desired(world){
    const slow=Math.sin(elapsed*.053),w=camera.aspect;
    if(index===0){
      const wide=V(.60+slow*.12,.68+.035*slow,1).normalize();
      const dir=V(1.0,1.36,.20+slow*.05).normalize().lerp(wide,smooth(.68,1.4,w)).normalize();
      const right=new THREE.Vector3().crossVectors(up,dir).normalize(),vertical=new THREE.Vector3().crossVectors(dir,right);
      target.set(0,-1,0);
      const tilt=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
      let dist=0;
      for(const p of corners){const d=p.clone().sub(target);dist=Math.max(dist,d.dot(dir)+Math.abs(d.dot(right))/(tilt*w*(w<.85?.94:.935)),d.dot(dir)+Math.abs(d.dot(vertical))/(tilt*.77));}
      // Center the projected silhouette in a three-quarter perspective view.
      let left=1,rightMost=-1,top=-1,bottom=1;
      for(const p of corners){const d=p.clone().sub(target),z=dist-d.dot(dir),px=d.dot(right)/(z*tilt*w),py=d.dot(vertical)/(z*tilt);
        left=Math.min(left,px);rightMost=Math.max(rightMost,px);top=Math.max(top,py);bottom=Math.min(bottom,py);}
      target.addScaledVector(right,(left+rightMost)*.5*dist*tilt*w).addScaledVector(vertical,(top+bottom)*.5*dist*tilt);
      pos.copy(target).addScaledVector(dir,dist*(w>=1.15?.854:.94));
      return;
    }
    const portrait=w<1?1/Math.max(.58,w):1;
    let offset;
    if(index===1){
      if(!flight||Math.abs(flight.position.x)>270||!flight.visible)flight=world.focusFlight;
      if(!flight){target.set(-55,2,-64);}else target.copy(flight.position).add(V(0,2,0));
      offset=V(-38+slow*7,24,-69);
      if(flight)announce(flight.id+'  ·  '+flight.phase);
    } else if(index===2){
      const x=[-80,-17,46][gate];target.set(x+2,3.2,13);offset=V(-37+slow*4,21.5,-46);
      const f=world.flights?.[gate];if(f)announce('Gate A'+(gate+1)+'  ·  '+f.airline+' '+f.id);
    }else if(index===3){target.set(-22+slow*10,5.2,62);offset=V(21,12.5,60);}
    else if(index===4){target.set(-16+slow*14,-7.6,90);offset=V(20+slow*4,14.8,40.5);}
    else {target.set(128,20,25);offset=V(63+slow*12,34,89);}
    pos.copy(target).addScaledVector(offset,portrait);
  }
  function update(dt,world,paused){
    if(manual){
      controls.update();
      if(automatic&&!interacting&&performance.now()>idleUntil)focus(index,world);
      else return;
    }
    if(!paused&&automatic)elapsed+=dt;
    if(automatic&&(elapsed>=shots[index][3]||(index===1&&elapsed>6&&flight&&Math.abs(flight.position.x)>277))){
      const order=[0,2,1,3,4,5];focus(order[(order.indexOf(index)+1)%order.length],world);
    }
    desired(world);
    if(transition>0) {
      transition=Math.max(0,transition-dt*.41);
      const u=smooth(0,1,1-transition);
      desiredSphere.setFromVector3(pos.clone().sub(target));
      let da=desiredSphere.theta-startAz;da=Math.atan2(Math.sin(da),Math.cos(da));
      sphere.set(startRadius+(desiredSphere.radius-startRadius)*u,startPolar+(desiredSphere.phi-startPolar)*u,startAz+da*u);
      // Pass above the apron on large moves to avoid cutting through architecture.
      const span=startLook.distanceTo(target),lift=Math.min(62,span*.21)*Math.sin(Math.PI*u);
      controls.target.lerpVectors(startLook,target,u);
      camera.position.setFromSpherical(sphere).add(controls.target);camera.position.y+=lift;
    }else if(skipTransition){controls.target.copy(target);camera.position.copy(pos);skipTransition=false;}
    else {
      const a=1-Math.exp(-Math.min(dt,.25)*3.7);
      controls.target.lerp(target,a);camera.position.lerp(pos,a);
    }
    controls.update();
  }
  return {update,focus,toggle,controls,get index(){return index},get auto(){return automatic},get manual(){return manual}};
}
