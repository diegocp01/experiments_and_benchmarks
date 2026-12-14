import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bounds} from './tower.js'
import {clamp, group, lampSpriteMap, lerp, PI, smooth, TAU} from './common.js'

const sin = Math.sin, cos = Math.cos, atan = Math.atan2
const hash = i => {const n = sin(i*12.717 + 4.923)*43758.54; return n - Math.floor(n)}
const fabric = 0x26344a, boot = 0x392e25, stripe = 0xf7fcde
const helmets = [0xffcd12,0xfff4da,0xffc515,0xf7f3ec]
const vests = [0xff5a09,0xddff15,0xdbff18,0xff7909]
const tones = [0xcd8958,0x9b5831,0xf1b381,0x73452f]
const box = new T.BoxGeometry(), cylinder = new T.CylinderGeometry(.5,.5,1,8)
const ball = new T.SphereGeometry(.5,8,5)
function model(fn) {
  const pieces = []
  fn((primitive,color,x,y,z,w,h,d,angle=0) => {
    const geo=primitive.clone().scale(w,h,d).rotateX(angle).translate(x,y,z)
    const c=new T.Color(color), colors=[]
    for(let i=0;i<geo.attributes.position.count;i++) colors.push(c.r,c.g,c.b)
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    pieces.push(geo)
  })
  const mesh = mergeGeometries(pieces)
  for (const piece of pieces) piece.dispose()
  return mesh
}
function torso(i) {
  return model(add=>{
    add(cylinder,vests[i],0,.334,0,.499,.62,.347)
    add(cylinder,0x2c2921,0,.067,0,.505,.113,.357)
    add(box,boot,.227,.058,-.041,.101,.171,.159)
    add(cylinder,stripe,0,.222,0,.509,.082,.355)
    for (const x of [-.114,.114]) add(box,stripe,x,.461,0,.055,.376,.312)
    add(cylinder,tones[i],0,.713,0,.143,.19,.127)
    add(ball,tones[i],0,.81,.015,.288,.321,.282)
    add(ball,0x172331,0,.842,.115,.258,.092,.093)
    add(cylinder,helmets[i],0,.885,.041,.385,.048,.414)
    add(ball,helmets[i],0,.908,-.004,.345,.222,.346)
  })
}
const arm=model(add=>{
  add(cylinder,fabric,0,-.145,0,.154,.335,.152)
  add(cylinder,0xeb912d,0,-.15,0,.164,.074,.163)
  add(cylinder,fabric,0,-.436,.06,.132,.289,.132,-.48)
  add(ball,0xb79053,0,-.578,.139,.14,.154,.15)
})
const thigh=model(add=>add(cylinder,fabric,0,-.214,0,.189,.464,.186))
const shin=model(add=>{
  add(cylinder,0x30415a,0,-.204,0,.172,.462,.17)
  add(cylinder,0xe6c25d,0,-.289,0,.178,.055,.178)
  add(box,boot,0,-.413,.057,.18,.154,.301)
})

export function createPeople(scene) {
  const crew=group(scene)
  crew.name='Rigging, welding and placement crews'
  const clothes=new T.MeshLambertMaterial({vertexColors:true})
  clothes.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;')
  }
  const batches=[], m=new T.Matrix4(), pos=new T.Vector3(), q=new T.Quaternion(), scale=new T.Vector3()
  const angles=new T.Euler(0,0,0,'YXZ')
  function actors(geometry,n,material=clothes) {
    const mesh=new T.InstancedMesh(geometry,material,n)
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=material===clothes
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    crew.add(mesh)
    batches.push(mesh)
    return mesh
  }
  const torsos=[0,1,2,3].map(i=>actors(torso(i),120))
  const arms=actors(arm,320), thighs=actors(thigh,320), shins=actors(shin,320)
  const map=lampSpriteMap()
  const shade = actors(new T.PlaneGeometry(1,1).rotateX(-PI/2),160,new T.MeshBasicMaterial({
    map,transparent:true,color:0x170e0a,opacity:.77,depthWrite:false
  }))
  const arcs=actors(new T.PlaneGeometry(1,1),24,new T.MeshBasicMaterial({
    map,color:0x7bbdff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  }))
  arcs.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
      mvPosition.xy+=position.xy*instanceMatrix[0].x;
      gl_Position=projectionMatrix*mvPosition;`)
  }
  const embers=actors(new T.OctahedronGeometry(.5),320,new T.MeshBasicMaterial({color:0xffad33,toneMapped:false}))
  function put(mesh,x,y,z,yaw,pitch,size,sy=size,sz=size){
    pos.set(x,y,z); q.setFromEuler(angles.set(pitch,yaw,0)); scale.set(size,sy,sz)
    mesh.setMatrixAt(mesh.count++,m.compose(pos,q,scale))
  }

  // Two equal leg links solve from each foot to the hip; the return foot
  // clears the deck while the opposite boot bears the worker's weight.
  function worker(id,x,y,z,yaw,t,gait,speed,bend=0) {
    const k=.94+.12*hash(id+14)
    const step=sin(t*speed*4.6+id*19.73)*gait
    const lift=cos(t*speed*4.6+id*19.73)*gait
    const hip=.925-.047*step*step-.274*bend
    const h=y+hip*k, dx=sin(yaw), dz=cos(yaw)
    const lean=.06+.105*gait+.74*bend+.03*sin(id+7*t)
    put(torsos[id%4],x,h,z,yaw,lean,k)
    put(shade,x,y+.042,z,yaw,0,1.49*k,1,1.81*k)
    for (let side=-1;side<=1;side+=2){
      const sx=side*dz*k, sz=-side*dx*k
      const fore=.312*step*side+.12*bend*side
      const down=hip-.078-.161*Math.max(0,lift*side)
      const angle=atan(fore,down), flex=Math.acos(clamp(Math.hypot(fore,down)/.86))
      const knee=angle+flex, advance=.43*k*sin(knee)
      const legX=x+sx*.111, legZ=z+sz*.111
      put(thighs,legX,h,legZ,yaw,-knee,k)
      put(shins,legX+dx*advance,h-.43*k*cos(knee),legZ+dz*advance,yaw,flex-angle,k)
      const reach=.547*k*sin(lean)
      put(arms,x+sx*.275+dx*reach,h+.547*k*cos(lean),z+sz*.275+dz*reach,
        yaw,step*side*.61-.18-.19*bend+.11*sin(8*t+id+side),k)
    }
  }

  // A worker crosses a bay, pauses to work, then turns around. All paths,
  // footsteps and showers of sparks use the timeline as their only clock.
  function walk(id,t,y,alongX,a,b,offset,wetLevel) {
    const speed=6.2+6*hash(id), travel=(b-a)/speed
    const section=travel+.4+.52*hash(id+90), cycle=t+hash(id+44)*20
    const u=cycle%section, back=Math.floor(cycle/section)%2
    const p=clamp(u/travel), at=lerp(a,b,back?1-p:p)
    const gait=smooth(u,0,.088)*(1-smooth(u,travel-.075,travel))
    const turn=smooth(u,section-.23,section)
    const yaw=(alongX?PI*.5:0)+(back+turn)*PI
    const bend=.62*smooth(u,travel,travel+.16)*(1-turn)
    const x=alongX?at:offset,z=alongX?offset:at
    if(wetLevel)y=Math.max(y,wetLevel(x,z,t)+.012)
    worker(id,x,y,z,yaw,t,gait,speed,bend)
  }
  function welder(id,t,y,x,z,yaw) {
    const dx=sin(yaw), dz=cos(yaw)
    worker(id,x-.69*dx,y,z-.69*dz,yaw,t,0,0,.96)
    const u=(t+hash(id)*12)%(1+hash(id+6))
    if(u<.34){
      const size=3.05+.61*sin(88*t+id)+.62*sin(123*t-id)
      put(arcs,x,y+.53,z,0,0,size)
    }
    for(let i=0;i<13;i++){
      const age=u-.026*i
      if(age<0||age>.42) continue
      const dir=yaw+1.89*sin(id*3.56+i*13), v=1.6+hash(i+id)*4.1
      const dy=.75+hash(i+4)*2.7, distance=age*v
      const h=y+.53+age*(dy-12.8*age)
      if(h<=y && distance*cos(dir)<.1) continue
      put(embers,x+sin(dir)*distance,h,z+cos(dir)*distance,dir,
        atan(v,dy-25.6*age),.074,.14+.51*age,.074)
    }
  }
  return function update(t,frameY,glassLevels,night,pitY,wetLevel) {
    crew.visible=t>.57&&t<51.5
    if(!crew.visible)return
    for (const mesh of batches) mesh.count=0
    clothes.emissive.setRGB(.29*night,.26*night,.21*night)
    for(let i=0;i<11;i++){
      if (t<.57+hash(i)*1.1||t>51.48-hash(i+8)*2.12) continue
      if(i<4) walk(i,t,.045,false,-23.4,6.6,-28.44+.4*i)
      else if(i<8) walk(i,t,.045,true,-18,14,-18.64-.45*(i%4))
      else walk(i,t,.045,false,-4.0,12,20.85+.58*(i%3))
    }
    if(t>7.43&&t<13.04){
      const y=(wetLevel?-6:pitY)+smooth(t,8.15,8.5)*.67+.015
      for(let i=0;i<16;i++){
        if(t<7.43+hash(i)*.8 || t>13.04-.41*hash(24+i)) continue
        const s=i%2?1:-1
        if(i<9) walk(20+i,t,y,true,-15.8,15.8,s*(14+hash(i+3)*2.6),wetLevel)
        else walk(20+i,t,y,false,-13.1,13.1,s*(16.75+hash(i)*1.6),wetLevel)
      }
    }
    if(t>=15&&t<40.94) {
      const coreY=3.65*clamp((t-14.5)/.85,0,30)
      for(let i=0;i<5;i++) walk(40+i,t,coreY+.02,true,-3.64,3.64,-2.74+1.33*i)
    }
    if(t>=14&&t<50.6) {
      for(let i=0;i<8;i++) {
        if(t>=48&&i%2) continue
        walk(50+i,t,.052,true,-14,14,(i%2?1:-1)*(14.23+Math.floor(i/2)*.79))
      }
      const top=Math.floor(frameY/3.65+.00001)
      for(let f=Math.max(0,top-6,Math.ceil(glassLevels));f<=Math.min(top,29);f++){
        const {left,right,back,front}=bounds(f), y=3.65*f+.02
        const count=f===top?16:top-f<=2?11:7
        for(let i=0;i<count;i++){
          const id=80+23*f+i, side=(i+f)%4, inset=1.25+.72*Math.floor(i/4)+hash(id+2)*.12
          const a=side%2===0
          const wall=[front,right,back,left][side]
          const offset=wall-Math.sign(wall)*inset
          if (i===0 && f>0 && t<46.7) {
            const p=hash(id+11)-.5
            const edge=wall-Math.sign(wall)*.073
            welder(id,t,y,a?p*14:edge,a?edge:p*12,side*PI/2)
          } else walk(id,t,y,a,a?left+1.28:back+4.25,a?right-1.28:front-4.25,offset)
        }
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
}
