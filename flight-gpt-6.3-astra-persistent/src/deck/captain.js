import * as T from 'three'
import {group} from './parts.js'
import {mat, mesh, smooth} from '../util.js'
import {wristwatch} from './captain/watch.js'
import {bands,visibleSleeve} from './captain/visibility.js'
import {seated} from './captain/seat.js'
import {sleeves} from './captain/uniform.js'

const X=-.54
const V=(x,y,z)=>new T.Vector3(x,y,z)
const axis=V(0,0,1)

async function fitted(asset){
  const r=await fetch('./deck/captain/'+asset+'.bin')
  if(!r.ok)throw Error('Missing captain asset '+asset)
  const bytes=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [n,count]=new Uint32Array(bytes,0,2)
  const raw=new Int16Array(bytes,8,n*9)
  const geometry=new T.BufferGeometry()
  const p=new Float32Array(n*3),uv=new Float32Array(n*2),norm=new Float32Array(n*3),c=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    for(let j=0;j<3;j++){
      p[i*3+j]=raw[9*i+j]/24000
      norm[i*3+j]=raw[9*i+j+3]/32767
      c[i*3+j]=raw[9*i+8]/32767
    }
    uv[2*i]=raw[9*i+6]/32767;uv[2*i+1]=raw[9*i+7]/32767
  }
  for(const [key,array,size] of [['position',p,3],['normal',norm,3],['uv',uv,2],['color',c,3]])
    geometry.setAttribute(key,new T.BufferAttribute(array,size))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes,8+18*n,count*3),1))
  return geometry
}

const wrist=V(-.205,.00827,.14109)
function skin(turn){
  const m=mat(0xfff1e5,.58,.013,{vertexColors:true,normalScale:new T.Vector2(.63,.63)})
  // Fold the last 26 mm of the palm into the solved forearm. Every knuckle
  // and fingertip stays locked to the real grip through pitch and roll.
  m.onBeforeCompile=shader=>{
    shader.uniforms.wristTurn={value:turn}
    shader.uniforms.pivot={value:wrist}
    shader.vertexShader='uniform mat3 wristTurn; uniform vec3 pivot;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float flex=smoothstep(-.027,.013,position.z-pivot.z);
        objectNormal=mix(objectNormal,wristTurn*objectNormal,flex);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed=mix(transformed,wristTurn*(transformed-pivot)+pivot,flex);`)
  }
  return m
}

export function captain(deck,mats){
  const yoke=deck.getObjectByName('Captain yoke')
  const column=yoke.parent,base=column.parent
  const root=group(deck,X),hands=group(root)
  root.name='Captain'
  root.visible=false
  const loader=new T.TextureLoader(),work=[]
  const texture=(name,rgb=true)=>loader.loadAsync('./deck/captain/'+name+'.webp').then(map=>{
    map.anisotropy=6
    if(rgb)map.colorSpace=T.SRGBColorSpace
    return map
  })
  const grip=Promise.all([fitted('grip'),texture('hands'),texture('detail',false)]).then(([g,map,detail])=>
    ({g,map,normalMap:detail,limit:bands(g,wrist)}))
  const frame=new T.Frustum(),local=new T.Frustum()
  const viewProjection=new T.Matrix4(),projected=new T.Matrix4()
  const coat=sleeves(root,mats)
  seated(root,coat.cloth)
  const feet=new T.Vector2()
  for(const id of ['trousers','shoes']){
    const boots=id==='shoes'
    const m=boots?mat(0x928d87,.49,.12,{vertexColors:true}):
      mat(0x303944,.81,.021,{vertexColors:true,map:coat.cloth,bumpMap:coat.cloth,bumpScale:.00019})
    m.onBeforeCompile=shader=>{
      shader.uniforms.pedals={value:feet}
      shader.vertexShader='uniform vec2 pedals;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          float toe=smoothstep(.45,.82,-position.z);
          transformed.z-=toe*pedals.x*sign(position.x)*.019;
          transformed.y-=toe*pedals.y*.006;`)
    }
    const obj=mesh(root,new T.BufferGeometry(),m,0,0,0,false)
    obj.receiveShadow=true
    obj.name='Captain '+id
    work.push(fitted(id).then(g=>{
      obj.geometry=g
      if(!boots){
        const u=g.attributes.uv
        for(let i=0;i<u.count;i++)u.setXY(i,26*u.getX(i),26*u.getY(i))
      }
    }))
    if(boots)work.push(texture('leather').then(map=>{m.map=map;m.needsUpdate=true}))
  }
  const pose=new T.Matrix4(),wheel=new T.Quaternion(),invWheel=new T.Quaternion()
  const rigs=[-1,1].map(sign=>{
    const left=sign<0
    const twist=new T.Matrix3(),finish=skin(twist)
    const hand=mesh(hands,new T.BufferGeometry(),finish,0,0,0,false)
    hand.receiveShadow=true
    hand.scale.x=-sign
    hand.name=left?'Captain left hand':'Captain right hand'
    let limitHand
    work.push(grip.then(({g,map,normalMap,limit})=>{
      // Independent draw ranges, shared vertex and index buffers.
      for(const [key,v] of Object.entries(g.attributes))hand.geometry.setAttribute(key,v)
      hand.geometry.setIndex(g.index)
      hand.frustumCulled=false
      limitHand=limit
      finish.map=map;finish.normalMap=normalMap;finish.needsUpdate=true
    }))
    const cuff=group(root)
    const suit=coat.arm(sign,cuff)
    const timepiece=left?wristwatch(cuff):null
    const pivot=V(sign*.164,0,.043)
    const swivel=new T.Quaternion(),vertical=V(0,1,0),grasp=new T.Quaternion()
    const localHand=wrist.clone().multiply(V(-sign,1,1))
    const shoulder=V(),span=V(),elbow=V(),down=V(),forearm=V(),axisGrip=V()
    const delta=new T.Quaternion(),rotation=new T.Matrix4()
    return s=>{
      const P=cuff.position.copy(localHand).applyMatrix4(pose)
      // Roll the palm around the grip on the low side of a bank. This draws
      // the wrist away from the thigh as the column moves back into the lap.
      const swing=smooth(-.537,-.666,P.y)*smooth(-.482,-.292,P.z)
      swivel.setFromAxisAngle(vertical,-sign*swing*1.36)
      hand.quaternion.copy(swivel)
      hand.position.copy(pivot).applyQuaternion(swivel).negate().add(pivot)
      P.copy(localHand).applyQuaternion(swivel).add(hand.position).applyMatrix4(pose)
      grasp.copy(wheel).multiply(swivel)
      invWheel.copy(grasp).invert()
      shoulder.set(sign*.19,-.183,.083)
      span.subVectors(P,shoulder)
      const reach=span.length()
      span.normalize()
      // At full forward travel the shoulder advances a little and the torso
      // inclines, preserving arm length while keeping the upper sleeve low.
      const U=.307,L=.269
      shoulder.addScaledVector(span,Math.min(.019,Math.max(0,reach-U-L+.003)))
      const d=shoulder.distanceTo(P),along=(U*U-L*L+d*d)/(2*d)
      const offset=Math.sqrt(Math.max(0,U*U-along*along))
      down.set(.51*sign,-.88,.48)
      down.addScaledVector(span,-span.dot(down)).normalize()
      elbow.copy(shoulder).addScaledVector(span,along).addScaledVector(down,offset)
      elbow.y=Math.max(elbow.y,-.509)
      elbow.x=sign*Math.min(.315,Math.max(.222,elbow.x*sign))
      forearm.subVectors(elbow,P).normalize()
      axisGrip.copy(forearm).applyQuaternion(invWheel)
      axisGrip.x*=-sign
      delta.setFromUnitVectors(axis,axisGrip)
      twist.setFromMatrix4(rotation.makeRotationFromQuaternion(delta))
      axisGrip.x*=-sign
      cuff.quaternion.copy(grasp).multiply(delta.setFromUnitVectors(axis,axisGrip))
      hand.updateMatrix()
      local.setFromProjectionMatrix(projected.multiplyMatrices(viewProjection,pose).multiply(hand.matrix))
      limitHand(hand,local,twist)
      suit.mesh.visible=visibleSleeve(frame.planes,P,elbow,shoulder)
      suit.update(P,elbow,shoulder)
      timepiece?.(s.t)
    }
  })
  root.traverse(o=>{o.userData.skipBake=true})
  const checks=[]
  const ready=Promise.all(work).then(()=>{
    for(const o of root.children)if(o.isMesh){
      const limit=bands(o.geometry,null,o.name==='Captain shoes'||o.name==='Captain trousers'?.021:0)
      checks.push(()=>limit(o,frame))
    }
    root.visible=true
  })
  return {root,ready,update(s,dt,view,camera){
    if(view!=='cockpit'||!root.visible)return
    root.updateWorldMatrix(true,false)
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(root.matrixWorld)
    frame.setFromProjectionMatrix(viewProjection)
    for(const check of checks)check()
    feet.set(s.rudder||0,s.brakes||0)
    base.updateMatrix();column.updateMatrix();yoke.updateMatrix()
    pose.copy(base.matrix).multiply(column.matrix).multiply(yoke.matrix)
    pose.elements[12]-=X
    hands.position.setFromMatrixPosition(pose)
    hands.quaternion.copy(wheel.setFromRotationMatrix(pose))
    for(const rig of rigs)rig(s)
  }}
}
