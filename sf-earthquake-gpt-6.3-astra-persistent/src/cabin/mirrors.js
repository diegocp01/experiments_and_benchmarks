import * as T from 'three';
import {Parts,V,plate,pose,mesh,group,clamp} from './shapes.js';
import {EYE} from './shell.js';
import {F} from './finish.js';
import {foldedWing} from './bodywork.js';

const ease=T.MathUtils.smoothstep;

// The digital mirror has a stabilized rear-hatch lens. Keep a wide field for
// close traffic and use the long view when there is clear road behind us.
// The lens stays fixed to the roof in every state, including a rollover.
export function rearOptics({player:p,traffic=[],mode,span,time}){
  const dx=Math.sin(p.yaw||0),dz=Math.cos(p.yaw||0);
  let closest=80;
  for(const a of traffic){
    const x=a.x-p.x,z=a.z-p.z,dzRear=x*dx+z*dz;
    if(dzRear>-2&&Math.abs(a.y-p.y)<8){
      const dxRear=Math.abs(x*dz-z*dx);
      const range=Math.hypot(dxRear*11.4,dzRear);
      const weight=ease(dzRear,-2,4)*(1-ease(Math.abs(a.y-p.y),3,8));
      closest=Math.min(closest,80+(range-80)*weight);
    }
  }
  const level=1-ease(Math.max(Math.abs(p.pitch||0),Math.abs(p.roll||0)),.28,1.21);
  const safe=(mode==='safe'||mode==='won')&&span?.survived?ease(time-span.survived,0,2.6)*level:0;
  const open=Math.max(ease(closest,12,55)*level,safe);
  return {fov:16.9-open*4.2-safe*2.8,level,
    pitch:-.86*level*(p.pitch||0)-open*.049-safe*.020};
}

function engraving(){
  const c=document.createElement('canvas');c.width=768;c.height=448;
  const p=c.getContext('2d');
  p.font='bold 16px Arial';p.textAlign='center';p.fillStyle='white';
  p.fillText('OBJECTS IN MIRROR ARE CLOSER THAN THEY APPEAR',384,412);
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
}
function silvering(map,side,splinter,text,chip,immersion){
  const m=new T.MeshBasicMaterial({map,color:side?0xd2dde2:0xe1e7e8});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{shift:chip,mirrorSide:{value:side},starMap:{value:splinter},engraved:{value:text},immersion});
    s.fragmentShader=`
      uniform float shift;
      uniform float mirrorSide;
      uniform sampler2D starMap;
      uniform sampler2D engraved;
      uniform float immersion;
    `+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=(vMapUv-.5)*2.;
      vec2 lens=vMapUv+.0072*uv*(dot(uv,uv)-1.)*abs(mirrorSide);
      vec3 cracks=vec3(.0);
      if(shift>.01&&abs(mirrorSide)>.5){
        vec2 origin=vec2(.72-.31*mirrorSide,.56);
        vec2 d=(vMapUv-origin)*vec2(1.,.58);
        float mask=shift*(1.-smoothstep(.30,.54,length(d)));
        cracks=texture2D(starMap,d*1.036+.5).rgb*mask;
        lens+=vec2(.023,-.036)*(cracks.g+.27*cracks.r);
      }
      vec3 reflected=texture2D(map,lens).rgb;
      float weight=1.-.137*smoothstep(.82,1.39,length(uv));
      reflected*=weight*(1.-clamp(.72*cracks.b+.35*cracks.g,.0,.94));
      reflected+=vec3(.73,.84,.94)*(cracks.r+.57*cracks.g);
      if(mirrorSide>.5){
        float letters=texture2D(engraved,vec2(1.-vMapUv.x,vMapUv.y)).a;
        reflected=mix(reflected,vec3(.069,.085,.081),letters*.76);
      }
      diffuseColor.rgb*=mix(reflected,vec3(.007,.043,.053),immersion*.98);
    `);
  };
  m.customProgramCacheKey=()=>'mirror-glass-v2';return m;
}

export function makeMirrors({scene,renderer,car,parent,material,splinter,immersion}){
  const items=[];
  const text=engraving();
  const mount=new Parts('Mirror bases');
  mount.box(F.trim,.021,1.656,-.720,.157,.168,.124,.039,.021,-.67);
  mount.box(F.black,.028,1.588,-.754,.136,.073,.074,.031,.017,-.59);
  mount.rod(F.black,[0,1.63,-.732],[.031,1.493,-.737],.012,.016);
  for(const side of [0,-1,1]){
    const rear=side===0;
    const center=rear?V(.031,1.493,-.706):V(1.06*side,1.193,-.741);
    const w=rear?.278:.244,h=rear?.078:.141,r=rear?.016:.036;
    const direction=V(side*.205,rear?-.033:-.061,1).normalize();
    const n=EYE.clone().sub(center).normalize().add(direction).normalize();
    const pivot=group(parent,...center);
    pivot.quaternion.setFromUnitVectors(V(0,0,1),n);
    const normal=pivot.quaternion.clone();
    const shell=new Parts(rear?'Rear-view mirror':'Wing mirror');
    if(rear){
      shell.box(F.black,0,0,-.018,w+.019,h+.017,.044,.023,.009,0,0,0,7);
      shell.box(F.gun,0,0,.002,w+.005,h+.004,.008,r+.001,.002,0,0,0,7);
      shell.box(F.trim,0,-.052,-.015,.072,.015,.031,.007);
      shell.ball(F.mint,.018,-.053,.001,.0017,.0017,.001);
      shell.box(F.gloss,-.003,-.052,.0002,.019,.006,.001,.002);
    }else{
      const s=side;
      mount.rod(F.trim,[s*.847,1.077,-.834],[s*1.037,1.155,-.793],.046,.033,12);
      shell.box(F.shell,0,0,-.057,w+.039,h+.037,.114,.062,.037,0,0,0,8);
      shell.box(F.rubber,0,0,-.019,w+.030,h+.021,.047,.047,.012,0,0,0,7);
      shell.box(F.void,0,0,-.004,w+.012,h+.009,.018,r+.004,.005,0,0,0,8);
    }
    shell.finish(pivot,material);
    const width=rear?480:256,height=rear?134:148;
    const target=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:true,stencilBuffer:false});
    target.texture.repeat.x=-1;target.texture.offset.x=1;
    const chip={value:0};
    const glass=mesh(pivot,plate(w,h,r,12),silvering(target.texture,side,splinter,text,chip,immersion),0,0,.0063);
    glass.name=rear?'Live rear view':'Live side view';
    const camera=new T.PerspectiveCamera(rear?16.9:25.1,w/h,.09,22000);
    camera.userData.mirror=true;
    const orig=rear?V(0,1.727,2.134):center;
    items.push({camera,side,pivot,normal,center,orig,direction,target,chip,last:-1,visible:false,lastEye:V(),
      width:w,height:h,frames:0,draws:0,triangles:0,cpu:0,lastSkew:0});
  }
  mount.finish(parent,material);
  const rotation=new T.Quaternion(),offset=V(),matrix=new T.Matrix4(),look=V(),frustum=new T.Frustum();
  const base=new T.Quaternion(),world=V(),horizontal=V(),vertical=V();
  const localEye=V(),normal=V(),reflection=V(),rot=new T.Euler();
  const diagnostics={draws:0,triangles:0,cpu:0};
  function update({player:p,time:t,mode,quality}){
    const tremble=(p.quake||0)*(.011*Math.sin(53*t)+.008*Math.sin(43*t))+.023*(p.hit||0)*Math.cos(70*t);
    for(const m of items){
      // The escape shot pushes into the rear plate until it fills the screen.
      // Keep its texture object for the dissolve, then restore the small
      // running target on a retry or replay.
      if(!m.side){
        const wide=mode==='safe'||mode==='won';
        const width=wide?([960,1600,2304][quality]||1600):480;
        if(m.target.width!==width){
          m.target.setSize(width,wide?Math.round(width*.078/.278):134);
          m.last=-1;
        }
      }
      const fold=m.side?foldedWing(p,m.side):0;
      m.chip.value=clamp((fold-.173)*1.56);
      m.bob=m.side?tremble*.4+fold*.151:tremble;
      m.skew=m.side?-m.side*fold*.57:clamp((p.mirror||0),-.095,.095);
      m.pivot.position.copy(m.center);
      if(m.side){
        m.pivot.position.x-=m.side*.064*fold;
        m.pivot.position.z+=.105*fold;m.pivot.position.y-=.033*fold;
      }
      rotation.setFromEuler(rot.set(m.bob+.13*m.skew,m.skew+.23*m.bob,m.skew*.72,'YXZ'));
      m.pivot.quaternion.copy(m.normal).multiply(rotation);
    }
  }
  let warmAll=false;
  function render(state) {
    const {camera,quality,time,view,paused}=state;
    diagnostics.draws=diagnostics.triangles=diagnostics.cpu=0;
    if(view!=='driver')return;
    camera.updateMatrixWorld();car.updateWorldMatrix(true,false);
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    car.getWorldQuaternion(base);
    localEye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(matrix.copy(car.matrixWorld).invert());
    const target=renderer.getRenderTarget(),oldAuto=renderer.shadowMap.autoUpdate,oldShadow=renderer.shadowMap.needsUpdate;
    const clear=renderer.autoClear;
    const trigger=items.filter(m=>{
      // Test the real mirror plate against every frustum plane. A sphere
      // around the wide, thin rear glass wastes a pass when looking down.
      world.copy(m.pivot.position).applyMatrix4(car.matrixWorld);
      horizontal.set(m.width*.51,0,0).applyQuaternion(m.pivot.quaternion).applyQuaternion(base);
      vertical.set(0,m.height*.51,0).applyQuaternion(m.pivot.quaternion).applyQuaternion(base);
      const seen=frustum.planes.every(p=>p.distanceToPoint(world)+
        Math.abs(p.normal.dot(horizontal))+Math.abs(p.normal.dot(vertical))>-.011);
      const interval=1/(m.side?[9,14,20][quality]||16:[15,24,30][quality]||25);
      m.urgent=!m.visible||time<m.last||m.last<0;
      m.priority=(time-m.last)/interval;
      const eyeMoved=m.side&&localEye.distanceToSquared(m.lastEye)>1e-8;
      const draw=warmAll||seen&&(m.urgent||time-m.last>=interval-.001||paused&&(time!==m.last||m.skew!==m.lastSkew||eyeMoved));
      m.visible=seen;return draw;
    });
    warmAll=false;
    if(!trigger.length)return;
    // Double passes over the collapsing span are the worst spikes in the
    // driver's view. Stagger refreshes, except on entry or exact stills.
    if(!paused&&trigger.length>1&&!trigger.some(m=>m.urgent)){
      trigger.sort((a,b)=>b.priority-a.priority);
      trigger.length=1;
    }
    const visible=car.visible;
    try {
      car.visible=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.autoClear=true;
      for(const m of trigger){
        const c=m.camera;
        c.position.copy(m.side?m.pivot.position:m.orig).applyMatrix4(car.matrixWorld);
        c.up.copy(offset.set(0,1,0)).applyQuaternion(base);
        if(m.side){
          look.copy(m.direction).applyEuler(rot.set(1.8*m.bob+.2*m.skew,1.8*m.skew+.27*m.bob,0,'YXZ'));
          normal.set(0,0,1).applyQuaternion(m.pivot.quaternion);
          reflection.subVectors(m.pivot.position,localEye).normalize().reflect(normal);
          look.lerp(reflection,.62).normalize();
        }else{
          const optic=rearOptics(state);
          if(c.fov!==optic.fov){c.fov=optic.fov;c.updateProjectionMatrix();}
          look.copy(m.direction).applyEuler(rot.set(optic.pitch+.56*m.bob+.2*m.skew,m.skew+.13*m.bob,0,'YXZ'));
          c.up.lerp(offset,.64*optic.level).normalize();
        }
        look.applyQuaternion(base).add(c.position);c.lookAt(look);
        const stats=renderer.info.render;
        const draws=renderer.info.autoReset?0:stats.calls,tris=renderer.info.autoReset?0:stats.triangles;
        const start=performance.now();
        renderer.setRenderTarget(m.target);renderer.render(scene,c);m.last=time;m.lastSkew=m.skew;m.lastEye.copy(localEye);
        m.cpu=performance.now()-start;m.frames++;
        m.draws=stats.calls-draws;m.triangles=stats.triangles-tris;
        diagnostics.draws+=m.draws;diagnostics.triangles+=m.triangles;diagnostics.cpu+=m.cpu;
      }
    } finally {
      renderer.setRenderTarget(target);renderer.autoClear=clear;
      renderer.shadowMap.autoUpdate=oldAuto;renderer.shadowMap.needsUpdate=oldShadow;car.visible=visible;
    }
  }
  function invalidate(){
    // A seek may land on exactly the previous timestamp. Refresh all
    // three targets together on the next driver render, then resume
    // frustum culling and the independent budgets of the three plates.
    warmAll=true;
    for(const m of items){m.visible=false;m.last=-1;}
  }
  function inspect(){
    return {...diagnostics,panes:items.map(m=>({side:m.side,visible:m.visible,lastTime:m.last,frames:m.frames,
      draws:m.draws,triangles:m.triangles,cpu:m.cpu,damage:m.chip.value,angle:m.skew,fov:m.camera.fov,width:m.target.width}))};
  }
  return {update,render,items,inspect,invalidate};
}
