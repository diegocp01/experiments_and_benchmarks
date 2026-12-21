import * as T from 'three';
import { optics } from './optics.js';
import { indicator,lightbar } from './lamps.js';
import { phaseOf,runBlend,movement } from './gait.js';
import { Form,S,J,clamp,smooth,black } from './form.js';
import { shell,proportions,windows } from './shell.js';
import { fittings } from './fascia.js';
import { wheels } from './wheels.js';
import { undertray } from './chassis.js';
import { cabin,pedestrian } from './people.js';
import { rig } from './commercial.js';
import { motorcycle } from './special.js';
import { surfaceLibrary } from './finish.js';
import { VEHICLE_SPECS,coachwork } from './specs.js';

function responsePackage(g,p){
  const {van,W,L,H,side,face}=p;
  const y=H+.04,z=van?-.803:.069;
  const blue=[S.EMERGENCY,0x123783],red=[S.EMERGENCY,0x920e16];
  g.rig(J.SIREN);
  g.box([0,y,z],[1.128,.029,.244],black);
  for(const s of [-1,1]){
    const lamp=s>0?blue:red;
    g.box([s*.393,y-.036,z],[.062,.079,.198],black);
    g.box([s*.291,y+.049,z],[.528,.061,.218],lamp);
    g.box([s*.281,y+.082,z],[.534,.008,.213],black);
    if(!van){
      g.patch(7,2,[S.MARK,0xffffff],(u,v)=>side(s,-.864+.841*(s>0?1-u:u),.421+.274*v,.008),s>0);
    }
    g.box(face(-1,.228*s,van?.517:.596,.072),[.124,.028,.022],lamp);
    const rear=van?[.752*s,y-.226,L-.019]:p.windshield(1,s*.761,.813,.01);
    g.box(rear,[.082,.042,.053],lamp);
    if(g.hi){
      for(let k=0;k<6;k++){
        const x=(.069+k*.084)*s;
        g.box([x,y+.049,z],[.012,.063,.227],black);
        for(const d of [-1,1]){
          g.box([x+s*.036,y+.049,z+d*.116],[.048,.036,.009],lamp);
        }
      }
    }
  }
  g.rig();
}

function build(kind,level,style=0,family=false){
  const g=new Form(level),pane=new Form(level),spec=VEHICLE_SPECS[kind];
  if(kind==='runner'){pedestrian(g,style);return [g.build()]}
  if(kind==='truck'||kind==='bus'){
    rig(g,pane,spec,kind==='bus');
    undertray(g,spec,kind);
  }
  else if(kind==='bike')motorcycle(g,pane,spec);
  else {
    const p=proportions(spec,kind,style);
    p.family=family;
    shell(g,p);windows(g,pane,p);fittings(g,p);
    undertray(g,spec,kind,p.sill);
    if(level>0)cabin(g,p);
    if(level>0&&style!==3&&!family&&(kind==='suv'||kind==='van'))responsePackage(g,p);
  }
  wheels(g,spec,kind,style);
  return pane.p.length?[g.build(),pane.build()]:[g.build()];
}

const euler=new T.Euler(0,0,0,'YXZ'),q=new T.Quaternion(),v=new T.Vector3(),matrix=new T.Matrix4(),one=new T.Vector3(1,1,1),rgb=new T.Color();
const bodyBounds=new T.Sphere();
function refresh(attr,n){
  attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
}
class Pool {
  constructor(scene,surfaces,kind,level,templates){
    this.level=level;this.dents=surfaces.dents;
    this.cap=level===2?32:level===1?96:512;
    this.count=0;
    this.bounds=new T.Sphere();
    this.ink=this.attr();this.lamp=this.attr();this.flags=this.attr();
    if(level){this.travel=this.attr();this.springs=this.attr()}
    this.objects=templates.map((base,i)=>{
      // Keep one set of immutable vertex/index buffers for both directions
      // of travel. Only matrices and instance state have per-sector storage.
      const geometry=new T.BufferGeometry();
      geometry.setIndex(base.index);
      for(const [k,a] of Object.entries(base.attributes))geometry.setAttribute(k,a);
      geometry.boundingSphere=base.boundingSphere;
      const mesh=new T.InstancedMesh(geometry,surfaces.get(level,i===1),this.cap);
      for(const key of ['ink','lamp','flags','travel','springs'])if(this[key])geometry.setAttribute(key,this[key]);
      mesh.name='Traffic '+kind+' L'+level+(i?' glass':'');
      mesh.visible=false;mesh.count=0;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.boundingSphere=this.bounds;
      mesh.castShadow=level>0&&i===0;
      mesh.receiveShadow=level>0;
      if(mesh.castShadow)mesh.customDepthMaterial=surfaces.get(level,false,true);
      scene.add(mesh);
      return mesh;
    });
    if(this.objects[1])this.objects[1].instanceMatrix=this.objects[0].instanceMatrix;
  }
  attr(){return new T.InstancedBufferAttribute(new Float32Array(this.cap*4),4).setUsage(T.DynamicDrawUsage)}
  add(a,t,runner=false){
    const n=this.count++;
    const id=Number(a.id)||0;
    euler.set(a.pitch||0,a.yaw||0,a.roll||0);
    q.setFromEuler(euler);v.set(a.x,a.y,a.z);
    const front=a.crushF||0,back=a.crushB||0;
    if(!this.level&&(front||back)){
      // Distant bodies no longer receive individual contact records.
      const length=VEHICLE_SPECS[a.kind].l;
      const shift=.5*(front-back);
      one.z=1-(front+back)/length;
      matrix.compose(v,q,one);
      const m=matrix.elements;
      m[12]+=shift*m[8]/one.z;m[13]+=shift*m[9]/one.z;m[14]+=shift*m[10]/one.z;
      one.z=1;
    }else matrix.compose(v,q,one);
    this.objects[0].setMatrixAt(n,matrix);
    bodyBounds.copy(this.objects[0].geometry.boundingSphere).applyMatrix4(matrix);
    bodyBounds.radius+=runner?.73:a.damage?.725:.238;
    if(n===0)this.bounds.copy(bodyBounds);
    else this.bounds.union(bodyBounds);
    rgb.setHex(a.kind==='bus'?0xe0e1de:a.color??0x435961);
    this.ink.setXYZW(n,rgb.r,rgb.g,rgb.b,id);
    const signal=indicator(a,t);
    this.lamp.setXYZW(n,a.brake||0,signal,a.damage||0,Math.max(a.panic||0,clamp((a.damage||0)*2.92)));
    const seats=a.abandoned?0:id===0?1:id===1?4:(id*73%21<7?2:1);
    const response=lightbar(a,t);
    if(runner){
      this.flags.setXYZW(n,movement(a),phaseOf(a,t),a.frozen?1:0,runBlend(a));
    }else{
      // The motorcycle has no reversing lamps. This channel holds its
      // signed tip-over angle, keeping the rider loaded against the bike.
      const lean=a.kind==='bike'?Math.sin(a.roll||0):0;
      const reverse=a.kind==='bike'?Math.sign(lean)*smooth(.527,.991,Math.abs(lean)):a.speed<-.5?1:a.dir<0?-1:0;
      // Integer part keeps the reverse lamp and coach route. The fraction
      // turns the driver towards an actual lane change or mirror check.
      let gaze=0;
      if(this.level===2&&a.kind!=='bike'&&a.goal!==undefined){
        const offset=(a.x-(a.ground?.dx||0)-a.goal)*(a.dir||1);
        const signal=a.signal?-a.signal*(1.-smooth(.084,.906,t-(a.switch??-5))):0;
        gaze=.375*clamp(.61*signal+.313*offset,-1,1);
      }
      this.flags.setXYZW(n,seats,this.level?this.dents.row(a):0,reverse+gaze,response);
    }
    if(this.level){
      const ws=a.wheels;
      const w0=ws?.[0]?.offset||0,w1=ws?.[1]?.offset||0,w2=ws?.[2]?.offset||0,w3=ws?.[3]?.offset||0;
      this.travel.setXYZW(n,a.steer||0,a.spin||0,w0,w1);
      this.springs.setXYZW(n,w2,w3,a.glass||0,a.hit||0);
    }
  }
  commit(){
    for(const mesh of this.objects){mesh.count=this.count;mesh.visible=this.count>0}
    if(!this.count)return;
    refresh(this.objects[0].instanceMatrix,this.count);
    refresh(this.ink,this.count);refresh(this.flags,this.count);refresh(this.lamp,this.count);
    if(this.level){refresh(this.springs,this.count);refresh(this.travel,this.count)}
    this.count=0;
  }
  dispose(){for(const m of this.objects){m.removeFromParent();m.geometry.dispose();m.dispose()}}
}

export function createFleet({scene,renderer,car}){
  const group=new T.Group();group.name='US 101 commuter fleet';scene.add(group);
  const surfaces=surfaceLibrary(scene,car),pools=new Map(),templates=new Map(),lighting=optics(group);
  const projected=new T.Vector3(),direction=new T.Vector3(),priority=[];
  const candidates=[];
  const stats={close:0,near:0,far:0,hidden:0,triangles:0,templates:0,buildMs:0};
  let disposed=false;
  const state={get stats(){return stats},group,update,dispose,ready:Promise.all([surfaces.ready,prepare()])};
  function template(kind,level,style,family=false){
    const key=kind+'-'+level+'-'+style+(family?'-family':'');
    if(!templates.has(key)){
      const before=performance.now();
      templates.set(key,build(kind,level,style,family));
      stats.buildMs+=performance.now()-before;
      stats.templates++;
    }
    return key;
  }
  async function prepare(){
    // Oncoming traffic brings every close-up body type through the lens
    // in the first 12 seconds. Build their immutable buffers while the
    // scene textures decode, yielding between batches. Instance storage
    // and uploads remain lazy and are shared by both directions.
    const yieldToBrowser=()=>new Promise(resolve=>setTimeout(resolve,0));
    await yieldToBrowser();
    if(disposed)return;
    template('suv',2,1,true);
    template('suv',2,3);
    for(const kind of [...Object.keys(VEHICLE_SPECS),'runner']){
      await yieldToBrowser();
      if(disposed)return;
      const count=kind==='sedan'||kind==='suv'?3:kind==='runner'?2:1;
      if(kind!=='runner')template(kind,0,0);
      for(let style=0;style<count;style++){
        template(kind,1,style);
        template(kind,2,style);
      }
    }
  }
  function pool(kind,level,style,north=false,family=false){
    const id=template(kind,level,style,family);
    const key=north?id+'N':id;
    if(!pools.has(key)){
      pools.set(key,new Pool(group,surfaces,kind,level,templates.get(id)));
    }
    return pools.get(key);
  }
  function add(a,level,north,t){
    // Only this one SUV has four occupants at the driver's window.
    // Other cars sharing its coachwork do not submit those faces.
    const family=level===2&&a.id===1&&a.kind==='suv';
    let batch=pool(a.kind,level,level?coachwork(a):0,north,family);
    if(batch.count===batch.cap&&level)batch=pool(a.kind,0,0,north);
    if(batch.count>=batch.cap){stats.hidden++;return}
    batch.add(a,t);
    if(batch.level===2)stats.close++;
    else if(batch.level===1)stats.near++;
    else stats.far++;
  }
  function update(s){
    const {time:t,traffic,player:p,camera,quality=2,view}=s;
    surfaces.shared.fleetTime.value=t;surfaces.dents.start();
    lighting.update(s);surfaces.update(s);
    const eye=camera.position;
    const near=[12.8,17.9,19.8][quality],mid=[45,69,92][quality];
    const zoom=clamp(camera.projectionMatrix.elements[5]/1.798,1,3.65);
    camera.getWorldDirection(direction);
    const sideThreshold=Math.cos(Math.atan(1/camera.projectionMatrix.elements[0])+.362);
    candidates.length=0;
    stats.close=stats.near=stats.far=stats.hidden=stats.triangles=0;
    if(view!=='driver'&&view!=='hood'&&p&&!p.offstage){
      pool('suv',2,3).add(p,t);
      stats.close++;
    }
    for(let i=0;i<traffic.length;i++){
      const a=traffic[i];
      if(a.offstage||(a.wet&&a.y< -3)){stats.hidden++;continue}
      const delta=projected.set(a.x,a.y,a.z).sub(eye);
      const ds=delta.lengthSq();
      if(ds>1570*1570){stats.hidden++;continue}
      // Screen size determines the detail tier. Keep the same 3D scene for
      // mirrors and peripheral views while favouring the driver's gaze.
      const forward=delta.dot(direction);
      const side=forward<sideThreshold*Math.sqrt(ds);
      const range=side?ds*1.94:ds/(zoom*zoom);
      if(range<near*near){
        priority[i]=range;
        candidates.push(i);continue;
      }
      const level=range<mid*mid||ds<mid*mid?1:0;
      // Split along the span so a forward view needn't process all traffic
      // behind the driver. Mirror cameras test each sector independently.
      add(a,level,a.z>eye.z,t);
    }
    candidates.sort((a,b)=>priority[a]-priority[b]);
    const max=[4,6,8][quality];
    for(const i of candidates){
      const a=traffic[i],level=stats.close>=max?1:2;
      add(a,level,a.z>eye.z,t);
    }
    let detailedPeople=0;
    for(const a of s.pedestrians||[]){
      const ds=projected.set(a.x,a.y,a.z).distanceToSquared(eye);
      if(ds>175*175||a.wet||a.offstage||a.hidden)continue;
      const detailed=ds<Math.pow(19*zoom,2)&&detailedPeople<([2,4,6][quality]);
      const b=pool('runner',detailed?2:1,(a.id||0)%3===0?1:0,a.z>eye.z);
      if(detailed)detailedPeople++;
      if(b.count<b.cap)b.add(a,t,true);
    }
    surfaces.dents.commit();
    for(const b of pools.values()){
      for(const obj of b.objects)stats.triangles+=obj.geometry.index.count*b.count/3;
      b.commit();
    }
  }
  function dispose(){
    disposed=true;
    for(const b of pools.values())b.dispose();
    pools.clear();templates.clear();
    surfaces.dispose();lighting.dispose();group.removeFromParent();
  }
  return state;
}
