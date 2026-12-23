import * as T from 'three';
import {instruments,mirrors,fitArms,steeringGeometry,gloveGeometry,sleeveGeometry,STEERING_Y} from './car/cockpit.js';
import {depthMaterial} from './car/deformation.js';
import {contact} from './car/contact.js';
import {makeRearLights} from './car/lamps.js';
import {makeProbe} from './car/reflection.js';
import {locateProbes} from './car/varnish.js';
import {GRID} from './car/teams.js';
import {clamp,TAU} from './car/geometry.js';
import {makeCarMaterial} from './car/materials.js';
import {fixedCar,activeWings} from './car/chassis.js';
import {wheel,suspension,hubs} from './car/wheels.js';
import {helmet,wheelControls} from './car/driver.js';
import {distant} from './car/distant.js';

// Geometry is built once per detail level, then shared by all 22 participants.
// The player's controls and individual display exist in the same cockpit used
// by the exterior cameras.
const templates=[];
const basis=new T.Matrix4();
const neck=new T.Vector3(0,.709,.112);
let distantTemplate;
function parts(q){
  if(!templates[q])templates[q]={
    chassis:fixedCar(q),wings:activeWings(q),driver:helmet(q),
    hands:q===3?steeringGeometry():wheelControls(q),
    gloves:q===3?[-1,1].map(gloveGeometry):null,
    sleeve:q===3?sleeveGeometry():null,
    suspension:suspension(q),tires:hubs.map((_,i)=>wheel(q,i))
  };
  return templates[q];
}

function mesh(name,geometry,material,parent,shadow=true){
  const obj=new T.Mesh(geometry,material);
  obj.name=name;obj.castShadow=shadow;obj.receiveShadow=true;
  parent.add(obj);
  return obj;
}

export function createCar({id=3,hero=id===3,number,mirrorTexture}={}){
  const entry=GRID[id]??GRID[3];
  const root=new T.Group();root.name=entry.team+' #'+(number??entry.number);
  const body=new T.Group();root.add(body);
  const holder=new T.Group();body.add(holder);
  holder.position.set(0,STEERING_Y,-.276);holder.rotation.x=-.33;
  const mat=makeCarMaterial(entry),vars=mat.userData.uniforms;
  let q=hero?3:1;
  const p=parts(q);
  const far=mesh('Distance model',distantTemplate??=distant(),mat,root,false);
  far.visible=false;
  const chassis=mesh('Survival cell',p.chassis,mat,body);
  const wings=mesh('Aero flaps',p.wings,mat,body);
  const arms=mesh('Suspension',p.suspension,mat,body,false);
  const headMaterial=hero?new T.MeshStandardMaterial({
    vertexColors:true,metalness:1,roughness:1,side:T.DoubleSide,
    transparent:true,depthWrite:true,forceSinglePass:true
  }):mat;
  if(hero){
    headMaterial.onBeforeCompile=mat.onBeforeCompile;
    headMaterial.customProgramCacheKey=mat.customProgramCacheKey;
  }
  const head=mesh('Driver helmet',p.driver,headMaterial,body);
  const captureReflections=hero?makeProbe(root,head,vars):undefined;
  const hands=mesh('Steering wheel',p.hands,mat,holder,false);
  const tyres=hubs.map(([x,y,z],i)=>{
    const m=mesh('Tire '+i,p.tires[i],mat,root);
    m.position.set(x,y,z);m.rotation.order='YZX';return m;
  });
  const depth=depthMaterial(vars);
  for(const obj of [chassis,wings,head,...tyres])obj.customDepthMaterial=depth;
  const footprint=contact(root);
  const lamps=makeRearLights(root);
  const eye=new T.Vector3(0,.805,.105);
  const dash=hero?instruments(holder,vars):null;
  const rearView=hero?mirrors(body,mat,mirrorTexture):null;
  const rig=hero?fitArms(body,holder,p,mat):null;
  let podiumRig=null;
  function switchLOD(next){
    if(q===next)return;
    q=next;
    far.visible=q===0;
    body.visible=q!==0;
    for(const m of tyres)m.visible=q!==0;
    if(!q)return;
    const p=parts(q);
    chassis.geometry=p.chassis;wings.geometry=p.wings;arms.geometry=p.suspension;
    head.geometry=p.driver;hands.geometry=p.hands;
    tyres.forEach((m,i)=>m.geometry=p.tires[i]);
  }
  function update(car,{time=0,distance=1,cockpit=false,celebrate=false,quality=1,helmetFade=0,tunnel=false}={}){
    const near=distance<(q>0?72:62);
    switchLOD(hero?(distance>105&&!cockpit?0:3):!near?0:distance<18&&quality>.7?2:1);
    body.position.y=car.ride??0;
    body.rotation.set(car.pitch??0,0,-(car.roll??0));
    eye.set(0,.805,.105).applyQuaternion(body.quaternion).add(body.position);
    const floor=footprint.update(car,distance);
    vars.carCondition.value.set(car.brakeLights||car.brake>.18?1:0,car.damage||0,car.wheels?.[0]?.wear||0,car.activeAero||0);
    lamps.visible=distance<125&&vars.carCondition.value.x>0;
    if(lamps.visible){lamps.position.copy(body.position);lamps.quaternion.copy(body.quaternion);}
    vars.carDamage.value.set(car.wing||0,car.damageSide||1,car.suspension||0,car.v||0);
    vars.probeStrength.value=0;
    const station=((car.s||0)%3337+3337)%3337;
    vars.carPlace.value.set(station,tunnel?1:0,car.d||0,entry.design);
    const visible=hero?clamp((97-distance)/63):clamp((29-distance)/17)*.78;
    vars.carReflect.value=vars.circuitAtlas.value.image?visible:0;
    if(tunnel||visible){
      vars.carOrigin.value.copy(root.position);
      vars.carBasis.value.setFromMatrix4(basis.makeRotationFromQuaternion(root.quaternion)).transpose();
    }
    if(visible)locateProbes(vars,station,root.position);
    if(!q){
      far.position.y=body.position.y;
      far.quaternion.copy(body.quaternion);
      return;
    }
    head.visible=!cockpit&&(!hero||helmetFade<.998);
    if(hero)head.material.opacity=1-clamp(helmetFade);
    const elapsed=celebrate===true?time-23.3-(car.finish||0):Number(celebrate)||0;
    const salute=clamp((elapsed-.289)/.42)*clamp((4.45-elapsed)/.51);
    const nod=salute*(Math.sin(elapsed*9.076+.361)*.044-.051);
    head.rotation.set(nod,-(car.steer||0)*.15+salute*(.116+.051*Math.sin(3.17*elapsed)),salute*.031);
    head.position.copy(neck).applyQuaternion(head.quaternion).negate().add(neck);
    const roadLoad=clamp((car.v||0)/76),shock=(car.kerb||0)*.0037+(car.impact||0)*.009;
    const shake=.00013+roadLoad*.0004+shock;
    const phase=time*57+(car.s||0)*.29;
    holder.position.set(shake*Math.sin(phase*.84),STEERING_Y+shake*Math.sin(phase),-.276+.36*shake*Math.cos(phase*.913));
    holder.rotation.z=-clamp(4.15*Math.atan((car.steer||0)*1.7),-3.02,3.02);
    for(let i=0;i<4;i++){
      const m=tyres[i],w=car.wheels?.[i],d=w?.damage||0;
      m.rotation.x=-((w?.spin??time*100)%TAU);
      m.rotation.z=(i%2===0?-1:1)*(Math.abs(w?.camber??.031)+d*.22);
      m.rotation.y=-(w?.steer??(i<2?car.steer||0:0));
      const y=hubs[i][1], flat=w?.puncture?.061:0;
      const radius=w?.radius??y-flat, ground=(w?.ground??-flat)+flat;
      m.position.y=radius+floor[i]+ground;
      const travel=(w?.travel??0)+floor[i]+radius-y+flat;
      vars.carTemps.value.setComponent(i,clamp(((w?.brakeTemp??0)-595)/480));
      vars.carRoll.value.setComponent(i,m.rotation.x);
      vars.carRadius.value.setComponent(i,radius);
      vars.carCamber.value.setComponent(i,m.rotation.z);
      vars.carSteer.value.setComponent(i,-m.rotation.y);
      vars.carTravel.value.setComponent(i,travel);
      vars.carSpeed.value.setComponent(i,Math.abs(w?.omega??0));
      vars.carWear.value.setComponent(i,w?.wear||0);
    }
    if(dash)dash(car,time);
    if(rearView)rearView(car,time);
    if(rig)rig.update(car,celebrate,time);
    else if(podiumRig||elapsed>0&&elapsed<5){
      // Only podium finishers borrow the articulated hands when visible.
      // They use the same shoulder and wrist constraints as the player.
      const visible=elapsed>0&&elapsed<5;
      podiumRig??=fitArms(body,holder,parts(3),mat);
      hands.geometry=visible?parts(3).hands:parts(q).hands;
      for(const hand of podiumRig.hands)hand.gloveMesh.visible=hand.sleeve.visible=visible;
      if(visible)podiumRig.update(car,elapsed,time);
      else podiumRig.upper.visible=false;
    }
  }
  return {root,eye,update,body,head,tyres,holder,entry,mat,rig,footprint,captureReflections,get level(){return q}};
}
