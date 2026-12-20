import * as T from 'three'
import {Frame,ShapeBatch,origin,PI,DEG,GROUND,METAL,FUSELAGE,LAMP,WHITE,SILVER,FRAME,CHARCOAL,ALLOY,RUBBER} from './geometry.js'
import {apron} from './terminal.js'

const LIVERY=11
const liveries=[0x193e87,0x195c91,0x742d31,0xc74332,0x934d36,0x086171,0x184266,0x257375,0x25274e,0x17325c,0xb03237,0x535c80,0x1c5183,0x798c91]
// An original 37.6 m twinjet. Each stand instance carries its own tail colour.
// Body, swept surfaces, cowls and wheels are closed meshes at all distances.
function jet(far=false){
  const b=new ShapeBatch(),f=origin
  const body=f.sub(0,3.42,0)
  b.pod(body,[
    [0,.02,-.56],[.28,.71,-.53],[1.39,1.31,-.35],[2.67,1.67,-.13],[4.91,1.96],
    [24.4,1.96],[28.1,1.78,.15],[31.6,1.3,.57],[35.9,.59,1.09],[37.6,.17,1.34]
  ],0xf2f1ec,FUSELAGE,far?7:12)
  // Full fin outline and an inset two-tone swept stripe.
  for(const s of [-1,1]){
    const X=s*.164
    b.face(f,[X,4.98,27.19],[X,4.98,35.9],[X*.47,11.96,37.3],[X*.47,11.96,34.91],WHITE,LIVERY)
    const mark=X*1.143
    b.face(f,[mark,7.95,30.6],[mark,7.85,32.14],[mark,10.26,36.32],[mark,10.74,36.13],0xdfdfd6)
    b.face(f,[mark,7.41,31.9],[mark,7.29,32.78],[mark,9.86,36.45],[mark,9.97,36.24],0xe8bb72)
    // Fixed leading edge, tip and pressure skin on both swept wings.
    const l=[1.21*s,2.79,12.4],r=[17.11*s,4.24,20.17]
    const a=[1.21*s,2.42,21.79],c=[17.11*s,4.22,21.84]
    const l0=[1.21*s,2.1,12.4],r0=[17.11*s,4.12,20.17]
    b.face(f,l,r,c,a,0xc0c5c6,METAL)
    b.face(f,l0,r0,c,a,0x939999)
    b.face(f,l,r,r0,l0,WHITE,METAL)
    b.face(f,r,c,[17.78*s,6.36,22.84],[17.78*s,6.36,21.99],WHITE,LIVERY)
    b.face(f,[s*.22,4.03,30.77],[s*6.23,5.12,34.26],[s*6.23,5.04,35.84],[s*.22,4.03,35.04],0xd5d9d7)
    if(!far){
      b.face(f,[s*1.72,2.832,18.97],[s*16.85,4.27,21.28],[s*16.85,4.26,21.67],[s*1.72,2.48,21.71],SILVER)
      for(const x of [4.56,7.96,11.41,13.89]){
        const y=1.82+.127*x,z=21.451-.043*x
        b.pod(f.sub(s*x,y,z),[[-1.25,.164],[.36,.179],[1.219,.031,.127]],0xa6acad,METAL,5)
      }
      b.face(f,[s*.07,3.98,.72],[s*1.32,3.89,1.59],[s*1.02,4.63,2.29],[s*.06,4.72,1.64],0x1b2935)
      b.face(f,[s*1.35,3.89,1.64],[s*1.87,4.08,3.76],[s*1.53,4.69,3.95],[s*1.04,4.63,2.34],0x203341)
    }
    const e=f.sub(s*5.91,2,11.3)
    b.box(e,0,.96,2.43,.59,1.11,3.22,SILVER)
    b.pod(e,[[0,1.08],[.32,1.24],[2.36,1.23],[3.42,.91]],0xe8e8e5,METAL,far?6:10)
    b.pod(e,[[.077,.01],[.01,1.074]],0x1b2026,0,far?6:10)
    if(!far){
      b.pod(e,[[.082,.95],[-.004,.963],[-.016,1.084],[.12,1.164]],SILVER,METAL,12)
      b.pod(e,[[-.011,.043],[.06,.231]],0x323b40,0,7)
    }
    b.pod(e,[[3.42,.93],[3.55,.75],[4.37,.42],[4.51,.04]],0x4e5255,METAL,far?6:10)
    b.pod(e,[[.16,1.188],[.61,1.284],[2.27,1.266]],WHITE,LIVERY,far?6:10)
  }
  b.face(f,[-.16,4.98,27.19],[.16,4.98,27.19],[.084,11.96,34.91],[-.084,11.96,34.91],FRAME)
  b.face(f,[-.16,4.98,35.9],[.16,4.98,35.9],[.084,11.96,37.3],[-.084,11.96,37.3],0x899198,METAL)
  for(const [x,z,r] of [[-3.8,17.84,.58],[3.8,17.84,.58],[0,5.01,.39]]){
    b.box(f,x,1.63,z,.25,2.44,.24,ALLOY)
    if(far)b.box(f,x,r,z,r*1.78,r*2,r*1.94,RUBBER)
    else{
      const g=f.sub(x,r*.96,z,PI*.5)
      const bottom=b.p.length
      b.pod(g,[[-.92,.54],[-.885,.97],[-.77,1],[-.14,1],[-.107,.631],[.107,.631],[.14,1],[.77,1],[.885,.97],[.92,.54]]
        .map(([z,d])=>[z*r,d*r]),RUBBER,0,12)
      for(let i=bottom+1;i<b.p.length;i+=3)if(b.p[i]<.115*r)b.p[i]=.004
      for(const side of [-1,1]){
        b.pod(g,[[side*r*.917,r*.569],[side*r*.934,r*.483],[side*r*.827,r*.38],[side*r*.861,.001]],ALLOY,METAL,10)
        b.pod(g,[[side*r*.869,r*.165],[side*r*.993,.003]],CHARCOAL,METAL,8)
      }
      b.beam(f,[x,r+.082,z],[x,2.3,z-.87],.12,.121,FRAME,METAL)
    }
  }
  return b.geometry()
}

// XYZ scale changes the fuselage length, span and diameter independently.
export const sizes={
  regional:[.784,.792,.823],short:[.941,.982,.867],standard:[1,1,1],long:[1.01,1.022,1.172],
  transpacific:[1.711,1.464,1.697],heavy:[1.822,1.515,1.914],commuter:[.528,.517,.493]
}
export function stands(){
  const gates=[]
  const add=(letter,p,wide=false,busy=null)=>{
    const id=gates.length
    const random=Math.abs(Math.sin((id+89)*.773+1.59))
    const size=wide?(id%3===0?'heavy':'transpacific'):random>.89?'long':random<.25?'short':(id%13===2?'regional':'standard')
    gates.push({letter,frame:p,id,size,wide,occupied:busy??(Math.sin(id*13.927+.813)>-.52),lead:wide?18.8:15.2})
  }
  for(const x of [185,237,289,337]){
    add('A',apron(x,568,180),true)
    add('A',apron(x,599,0),true)
  }
  add('A',apron(168,583,-90),true)
  for(const x of [224,254,284,314,344,374,404]){
    add('B',apron(x,x<287?811:819,180))
    add('B',apron(x,847))
  }
  add('B',apron(201,833,-90))
  for(const z of [799,829,859,884]){
    add('C',apron(578,z,-90))
    add('C',apron(604,z,90))
  }
  add('C',apron(591,890),false,true)
  for(const a of [-80,-48,-16,16,48,80,112,144]){
    const dist=a<0?42:a<60?36:54
    add('D',apron(790,839,a).sub(0,0,dist))
  }
  for(const x of [767,795,824,852]){
    add('E',apron(x,617,180))
    add('E',apron(x,643))
  }
  add('E',apron(857,630,90),false,true)
  for(const z of [260,290,320,350,380]){
    add('F',apron(771,z,-90))
    add('F',apron(797,z,90))
  }
  add('F',apron(784,249,180),true)
  add('F',apron(845,420,180))
  add('F',apron(846,444))
  add('F',apron(861,432,90))
  for(const z of [166,218,270,322,374]){
    add('G',apron(529,z,-90),true)
    add('G',apron(561,z,90),true)
  }
  add('G',apron(545,141,180),true,true)
  return gates.filter(g=>g.id!==6)
}

function jetShade(shade,f,size){
  const [x,y,z]=sizes[size]
  shade.contact(f,0,17.2*z,5.2*x,21.31*z,.85)
  shade.contact(f,0,17.2*z,18.5*x,7.21*z,.71)
  for(const side of [-1,1])shade.contact(f,side*5.91*x,13.14*z,3.23*x,4.311*z,.844)
  for(const s of [-1,1])shade.contact(f,s*3.8*x,17.84*z,2.6*x,3.2*z,1)
  shade.contact(f,0,5.01*z,2.5*x,2.43*z,1)
  const p=(a,b)=>[a*x,b*z]
  shade.poly(f,[p(0,0),p(-1.9,2.8),p(-1.97,27),p(-1.4,31),p(-.14,37.6),p(1.4,31),p(1.97,27),p(1.9,2.8)],y*3.36)
  for(const side of [-1,1]){
    shade.poly(f,[p(0,12),p(side*17.5,20.17),p(side*17.5,21.84),p(0,21.79)],3.17*y)
    shade.poly(f,[p(0,30.77),p(side*6.23,34.26),p(side*6.23,35.84),p(0,35.04)],4.44*y)
  }
  shade.hull(f,[[0,5*y,27.19*z],[0,5*y,35.9*z],[0,11.96*y,37.3*z],[0,11.96*y,34.91*z]])
}

export function parkedFleet(parent,ctx){
  const fleet=ctx.gates.filter(g=>g.occupied).map(g=>({f:g.frame.sub(0,GROUND,g.lead),size:g.size,id:g.id}))
  // Remote parking and servicing pads around Superbay, North Cargo and the
  // maintenance apron. Positions stay off live taxiways and both runway pairs.
  for(const [x,z,a,size] of [
    [516,-2375,180,'heavy'],[471,-2048,0,'transpacific'],[564,-2050,0,'transpacific'],
    [260,-2657,180,'commuter'],[295,-2658,180,'commuter'],[343,-2658,180,'commuter'],
    [388,-2657,180,'regional'],[477,-2650,180,'standard'],[250,-2599,0,'commuter'],
    [274,-2595,0,'commuter'],[304,-2596,0,'commuter'],[334,-2594,0,'commuter'],
    [373,-2594,0,'commuter'],[463,-2595,0,'commuter'],[491,-2595,0,'commuter'],
    [817,-3673,-58,'transpacific'],[829,-3730,-58,'transpacific'],[781,-3604,-58,'long'],
    [462,-3795,-5,'heavy'],[311,-3702,-51,'transpacific'],[162,-3802,-37,'transpacific'],
    [-1130,-3434,43,'short'],[-1087,-3474,43,'standard'],[-1374,-3183,43,'standard'],
    [-826,-3377,43,'regional'],[-786,-3344,43,'long'],[-540,-3248,0,'transpacific']
  ])fleet.push({f:new Frame(x,GROUND,z,a*DEG),size,id:fleet.length})
  const g=jet(),simple=jet(true)
  const transform=new T.Matrix4()
  const attr=new T.Color(),scale=new T.Vector3()
  const clusters=[]
  for(let i=0;i<4;i++){
    const district=j=>j.f.x>0?(j.f.z< -3200?3:2):(j.f.z< -2670?1:0)
    const subset=fleet.filter(j=>district(j)===i)
    const aircraft=new T.InstancedMesh(g,ctx.material,subset.length)
    aircraft.name=['Domestic stands','International and long-haul stands','North Field ramp','Heavy maintenance apron'][i]
    const records=subset.map(({f,size,id},k)=>{
      transform.makeRotationY(f.yaw).scale(scale.fromArray(sizes[size])).setPosition(f.x,f.y,f.z)
      aircraft.setMatrixAt(k,transform)
      aircraft.setColorAt(k,attr.set(liveries[(id*7+Math.floor(id*.579))%liveries.length]))
      jetShade(ctx.shade,f,size)
      return {matrix:transform.clone(),color:attr.clone(),bounds:g.boundingSphere.clone().applyMatrix4(transform)}
    })
    aircraft.computeBoundingSphere()
    parent.add(aircraft)
    clusters.push({mesh:aircraft,records})
  }
  return {count:fleet.length,update(camera,frustum){
    if(!camera)return
    const magnification=Math.max(1,camera.projectionMatrix.elements[5]*.48)
    for(const {mesh,records} of clusters){
      const {center,radius}=mesh.boundingSphere
      const distance=camera.position.distanceTo(center)-radius
      mesh.geometry=distance/magnification>2550?simple:g
      let n=0
      for(const record of records)if(frustum.intersectsSphere(record.bounds)){
        mesh.setMatrixAt(n,record.matrix)
        mesh.setColorAt(n++,record.color)
      }
      mesh.count=n
      mesh.visible=n>0
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  }}
}
