import * as T from 'three'
import {tau,grid,mesh,group,batch,paint,mix,tube,texture,randomSequence,smooth,saturate} from './geometry.js'
import {painter} from './finish.js'
import {reflectedShell} from './reflections.js'
import {FAN_SPEED} from '../flight/constants.js'
import {spinnerPaint,rotorPaint} from './rotor.js'
import {nacelleCrush} from './crush.js'

const radial=(z,r,a)=>[Math.sin(a)*r,Math.cos(a)*r,z]
const shellRadius=z=>1.24-.049*(z-.91)**2-.00215*(z-.91)**4+.0001*Math.sin(z*81)
const pi=Math.PI
// Weld lighting around a closed barrel while retaining both sides of
// the UV seam. The front-most station is especially clear at 5x zoom.
function barrel(n,m,point,inside=false){
  const g=grid(n,m,point,inside),normal=g.attributes.normal
  const a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<=n;i++){
    const j=i+m*(n+1)
    a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,j)).normalize()
    normal.setXYZ(i,a.x,a.y,a.z);normal.setXYZ(j,a.x,a.y,a.z)
  }
  return g
}
function nacelle(parent,mat,profile,inward=false,sectors=96){
  return mesh(parent,barrel(profile.length-1,sectors,(u,v,i)=>{
    const [z,r]=profile[i]
    return [...radial(z,r,v*tau),u,1-Math.abs(1-v*2)]
  },inward),mat)
}

function shroud(z,a,r=0){
  const y=shellRadius(z)+r
  return [...radial(z,y,a),1-z/3.27,Math.abs(a)/pi]
}

// A break on the inboard fan cowl leaves the fan case, pylon and intake in
// place. Each torn edge has its own profile, lip, char and exposed backing.
function makeDamage(parent,materials){
  const broken=group(parent), random=randomSequence(29104)
  const {titanium,black,aluminium,dark}=materials
  const tarnish=paint(0x856447,.71,.367,{roughnessMap:materials.finish,side:T.DoubleSide})
  const scored=reflectedShell(materials.breached,-1,materials.light)
  const edgeRandom=Float32Array.from({length:74},()=>random()-.5)
  // Long seams separate along the latches while shorter splinters break
  // irregularly across them. Concentrate the extra samples at the opening.
  const chip=randomSequence(71544),rows=[0]
  for(let j=0;j<72;j++){
    const count=j>=7&&j<40?3+Math.floor(chip()*3):1
    for(let k=1;k<=count;k++)rows.push(j+(k===count?1:(k+.56*(chip()-.5))/count))
  }
  const count=rows.length-1
  const reads=(t,offset)=>{
    const n=Math.floor(t)
    return mix(edgeRandom[(n+offset+74)%74],edgeRandom[(n+1+offset+74)%74],t-n)
  }
  const torn=(v,sign)=>{
    const a=pi*v,d=(a-1.02)/.673
    const width=.652*Math.pow(Math.max(0,1-d*d),.464)
    const w=saturate(width*6)
    const t=72*v+(sign===1?0:3)
    const r=w*(.75*reads(t*.611,3)+.46*reads(t*1.741,47)+.314*reads(t*4.57,11))
    const failureLine=w*(.048*Math.sin(9.61*a)+.052*Math.sin(4.9*a+1.12)+.019*Math.cos(24.7*a))
    return [1.474+sign*(width+.171*r+.008*w*Math.sin(t*9.13))+failureLine,w,r]
  }
  // A short piece of laminate remains attached to the forward fastener
  // line. Its trailing edge has buckled away from the underlying fan case.
  function peeled(u,v,j,under=0){
    const y=13+j
    const [edge,w,r]=torn(y/72,-1)
    const lift=.039*w+.108*r+u*(.112+.085*Math.sin(pi*v))+.054*Math.sin(pi*u)
    const tooth=.448+.104*Math.sin(pi*v)+.156*edgeRandom[j]
    const z=edge-.015+u*tooth+.031*Math.sin(4.6*v+2.7*u)
    return shroud(z,y*pi/72-.035*u*u+.028*v*u,lift-.011*under+.021*Math.sin(10.*v+u*1.42)*u)
  }
  const outer=grid(10,6,(u,v,i,j)=>peeled(u,v,j))
  const scuffs=[]
  for(let j=0;j<=6;j++)for(let i=0;i<=10;i++){
    const light=.87-.036*i
    scuffs.push(light,light**1.2,light**1.4)
  }
  outer.setAttribute('color',new T.Float32BufferAttribute(scuffs,3))
  mesh(broken,outer,scored)
  mesh(broken,grid(10,6,(u,v,i,j)=>peeled(u,v,j,1),true),titanium)
  mesh(broken,grid(1,6,(u,v,i,j)=>peeled(1,v,j,u)),aluminium)
  for(const j of [0,6])mesh(broken,grid(10,1,(u,v)=>peeled(u,j/6,j,v)),titanium)
  for(const sign of [-1,1]){
    const colors=[]
    const station=rows.map(t=>{
      const a=pi*t/72
      const [edge,w,r]=torn(t/72,sign)
      const relief=w*(.022+.048*r+(sign===1?.064:.026)*Math.sin(a*12)**2)
      return {a,edge,w,r,relief}
    })
    const damaged=grid(13,count,(u,v,i,j)=>{
      const {a,edge,w,r,relief}=station[j]
      const dist=sign<0?1-u:u
      const offset=dist*dist*.72+dist*.28
      const z=mix(edge,sign<0?.255:3.27,offset)
      const peel=Math.exp(-offset*24)
      const crease=.018*Math.sin(47*a+offset*27)*Math.sin(17*a-offset*19)*peel*(1-peel)
      const disp=relief*peel+w*crease
      const stain=(1-.81*w*peel)*(1-w*(sign===1?.51:.18)*(.8+.3*r)*(1-offset))
      const col=Math.max(.072,stain)
      colors.push(col,col**1.22,col**1.42)
      return shroud(z,a,disp)
    })
    damaged.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    mesh(broken,damaged,scored)
    fracture(station,sign)
  }
  function fracture(station,sign){
    // Scorched honeycomb core and a thin metallic skin. White fracture
    // lines only catch sections of the lip where the outer foil survives.
    mesh(broken,grid(2,count,(u,v,i,j)=>{
      const {a,edge,w,r,relief}=station[j]
      return shroud(edge-u*(.019+.024*r)*sign*w,a,relief-u*(.022+.011*r)*w)
    }),dark)
    mesh(broken,grid(1,count,(u,v,i,j)=>{
      const {a,edge,w,r,relief}=station[j]
      return shroud(edge-u*(.004+.003*r)*w*sign,a,relief-u*.005*w)
    }),tarnish)
    for(let j=1;j<count-2;j++){
      const A=station[j],B=station[j+1]
      if(A.w<.61)continue
      if(chip()>.35)mesh(broken,grid(1,1,(u,v)=>{
        const {a,edge,w,r,relief}=v===0?A:B
        return shroud(edge+u*(.0038+.0054*r)*w*sign,a,relief+.0009)
      },sign*A.a<0),aluminium)
      if(chip()<.41){
        const length=.008+.061*chip()**3,fold=.021*(chip()-.41)
        mesh(broken,grid(2,1,(u,v)=>{
          const {a,edge,relief}=v===0?A:B
          return shroud(edge+(u*length-.001)*-sign,mix(a,A.a,u*.96),relief-.004+fold*u)
        }),chip()<.6?titanium:dark)
      }
    }
  }
  // Pressure unseats a smaller outboard service panel. The opening is
  // staggered relative to the inboard break and exposes a continuous barrel.
  function outerStation(t,sign){
    const a=-pi*t/72,d=(a+1.221)/.504
    const width=.599*Math.pow(Math.max(0,1-d*d),.462)
    const w=saturate(width*9)
    const row=t+sign*9.015
    const r=w*(.81*reads(.692*row,31)+.434*reads(1.816*row,2)+.395*reads(5.7*row,67))
    const shear=.031*Math.sin(5.857*a)+.071*Math.sin(11.4*a)+.021*Math.sin(18.43*a)
    const edge=1.787+w*(shear-.087*d)+sign*(width+.187*r)
    const relief=w*(.041+.073*r+.072*Math.sin(a*7.41+sign*2.46)**2)
    return {a,edge,w,r,relief}
  }
  for(const sign of [-1,1]){
    const mottled=[],station=rows.map(t=>outerStation(t,sign))
    const other=grid(14,count,(u,v,i,j)=>{
      const {a,edge,w,r,relief}=station[j]
      const dist=sign<0?1-u:u,offset=dist*(.28+.72*dist)
      const z=mix(edge,sign<0?.255:3.27,offset)
      const peel=Math.exp(-offset*19)
      const heat=w*(.72-.25*r)*Math.exp(-offset*5.4)
      const k=Math.max(.072,(1-.49*smooth((z-.56)*2)*smooth((.77+a/pi)*6))*(1-heat))
      mottled.push(k,k**1.24,k**1.37)
      return shroud(z,a,peel*relief+.016*w*Math.sin(36*a+offset*12)*peel*(1-peel))
    },true)
    other.setAttribute('color',new T.Float32BufferAttribute(mottled,3))
    mesh(broken,other,materials.scorched)
    fracture(station,sign)
    if(sign<0){
      // A second torn skin has curled into the flow at the upper corner.
      const lip=(u,j,under=0)=>{
        const {a,edge,relief}=outerStation(19.26+j*.56,sign)
        const tooth=.335+.112*edgeRandom[j]+.069*Math.sin(j*.44)
        const bend=.081*Math.sin(2.62*u)+.129*u+.045*Math.sin(.73*j+u)*u
        return shroud(edge-.039+u*tooth,a+.112*u*u,relief+bend-.014*under)
      }
      mesh(broken,grid(8,13,(u,v,i,j)=>lip(u,j),true),dark)
      mesh(broken,grid(8,13,(u,v,i,j)=>lip(u,j,1)),titanium)
      mesh(broken,grid(1,13,(u,v,i,j)=>lip(1,j,u)),tarnish)
      for(const j of [0,13])mesh(broken,grid(8,1,(u,v)=>lip(u,j,v)),titanium)
    }
  }
  mesh(broken,grid(6,25,(u,v)=>radial(.805+u*1.944,1.043,-.565-v*1.337),true),dark)
  for(const z of [1.26,1.42,1.72,1.826,2.073,2.23,2.34]){
    mesh(broken,grid(4,14,(u,v,i)=>radial(z+u*.051,[1.021,1.06,1.071,1.066,1.041][i],-.681-v*1.107),true),titanium)
  }
  for(let j=0;j<9;j++){
    const a=-.771-.109*j
    const dz=.36*random(),bend=(random()-.5)*.3
    const knots=[[1.023,a],[1.16+dz,a],[1.34+dz,a+bend],[1.63+dz,a+bend*.806],[1.842+dz,a-.069*Math.sin(4.28*j)],[2.542,a+.124*edgeRandom[j]]]
    run(knots.map(([z,theta])=>[z,theta,1.092+.021*random()]),
      .009+random()*.012,[titanium,tarnish,black,dark][j%4],[.223+.056*random(),.536+.239*random()])
  }
  for(let j=0;j<13;j++){
    const a=-.753-random()*.903,z=1.307+random()*.95
    const bracket=mesh(broken,new T.BoxGeometry(.104,.089,.075+random()*.128),j%4?dark:titanium,...radial(z,1.075,a))
    bracket.rotation.z=-a
    tube(broken,radial(z,1.114,a),radial(z,1.131,a),.011,tarnish,6)
  }
  run([[2.26,-.657,1.064],[2.072,-.852,1.117],[2.079,-1.033,1.136],[1.989,-1.237,1.143],[1.771,-1.343,1.137],[1.752,-1.621,1.106],[1.521,-1.744,1.053]],.034,titanium,[.232,.41,.65,.814],true)
  run([[1.014,-1.426,1.07],[1.337,-1.414,1.136],[1.465,-1.332,1.152],[1.521,-1.161,1.161],[1.706,-1.084,1.149],[1.925,-1.054,1.17],[2.14,-1.164,1.141],[2.461,-1.154,1.093]],.015,aluminium,[.24,.321,.615,.718],true)
  run([[1.134,-.971,1.11],[1.283,-1.083,1.162],[1.358,-1.192,1.167],[1.538,-1.216,1.176],[1.607,-1.327,1.176],[1.744,-1.529,1.166],[2.049,-1.544,1.106]],.012,tarnish,[.101,.51,.63])
  // A broken standoff exposes the smaller harness at the bottom of the case.
  for(let k=0;k<3;k++){
    const offset=k*.008
    run([[1.154,-1.316+offset,1.069],[1.293,-1.361+offset,1.136],[1.458,-1.407+offset,1.131],
      [1.52,-1.533+offset,1.149],[1.684,-1.523+offset,1.162],[1.772,-1.422+offset,1.176],
      [1.914,-1.36+offset,1.164],[2.109,-1.35+offset,1.144],[2.376,-1.207+offset,1.093]],
      .0041,k?black:tarnish,[.179,.63,.737])
  }
  for(const [z,a] of [[1.416,-1.302],[1.639,-1.554],[1.768,-1.339],[2.131,-1.316],[1.995,-1.032]]){
    const clamp=mesh(broken,new T.BoxGeometry(.077,.045,.061),titanium,...radial(z,1.148,a))
    clamp.rotation.z=-a
    tube(broken,radial(z,1.168,a),radial(z,1.178,a),.014,dark,10)
    tube(broken,radial(z,1.175,a),radial(z,1.183,a),.009,aluminium,6)
  }
  mesh(broken,grid(8,32,(u,v)=>radial(.46+u*2.19,1.018,.14+v*1.74)),dark)
  for(const z of [.76,.84,1.035,1.44,1.59,1.97,2.07,2.17,2.26]){
    mesh(broken,grid(4,24,(u,v,i)=>radial(z+u*.069,[1.014,1.05,1.069,1.058,1.017][i],.15+v*1.71)),titanium)
  }
  // Local insulation pads between the flanges. Sparse folded creases catch
  // the flash and remain readable when the fire dies back.
  for(const [z0,a0,w,h] of [[1.08,.807,.363,.396],[1.667,.394,.263,.563],[1.48,1.327,.381,.218],
    [1.434,-1.619,.376,.463],[1.861,-1.211,.469,.391],[1.087,-1.277,.326,.314]]){
    mesh(broken,grid(12,15,(u,v,i,j)=>{
      const crease=.026*Math.sin(pi*u)*Math.sin(pi*v)
      const folded=.011*edgeRandom[(i+11*j)%74]*Math.sin(pi*v)
      return radial(z0+u*w,1.041+crease+folded,a0+v*h)
    }),titanium)
  }
  for(let j=0;j<17;j++){
    const a=.29+j*.083, z=.67+random()*.18, dy=(j%3===0?-1:1)*(.04+.138*random())
    const pts=[[z,a],[1.04+.14*random(),a+.012],[1.24+.15*random(),a+dy],[1.46+.33*random(),a+dy-.021],[1.91+.15*random(),a],[2.41,a]].map(([z,theta],i)=>new T.Vector3(...radial(z,1.088+.011*(j%4)+.008*Math.sin(i),theta)))
    const path=new T.CatmullRomCurve3(pts)
    mesh(broken,new T.TubeGeometry(path,17,.009+random()*.012,6,false),[titanium,black,aluminium,dark,dark,black][j%6])
    for(const u of [.27,.65]){
      const a=path.getPoint(u),b=path.getPoint(u+.014)
      tube(broken,a.toArray(),b.toArray(),.025,j%2?aluminium:black,6)
    }
  }
  for(let j=0;j<15;j++){
    const z=.9+1.11*random(),a=.45+random()*1.1
    const g=new T.BoxGeometry(.07+random()*.068,.071,.07+random()*.133)
    const b=mesh(broken,g,j%3?dark:titanium,...radial(z,1.118,a))
    b.rotation.z=-a
  }
  // A heavier circumferential pipe crosses the lighter harnesses. The
  // sleeves are aligned with each local tangent and share the metal batch.
  function run(route,radius,mat,sleeves,flexible=false){
    const path=new T.CatmullRomCurve3(route.map(([z,a,r])=>new T.Vector3(...radial(z,r,a))))
    mesh(broken,new T.TubeGeometry(path,33,radius,8,false),mat)
    const collar=(u,v,r0,r1,finish,sides=8)=>
      tube(broken,path.getPointAt(u).toArray(),path.getPointAt(v).toArray(),r0*radius,finish,sides,r1*radius)
    for(const u of sleeves){
      collar(u,u+.024,1.33,1.33,aluminium)
      if(flexible){
        collar(u-.009,u,1.06,1.22,dark)
        collar(u+.012,u+.019,1.49,1.49,tarnish,6)
        collar(u+.024,u+.032,1.24,1.065,titanium)
      }
    }
    if(flexible)for(let n=9;n<60;n++){
      const u=n*.0143
      if(!sleeves.some(t=>Math.abs(u-t-.012)<.029))collar(u,u+.005,1.078,1.104,titanium,7)
    }
  }
  run([[1.32,.35,1.097],[1.5,.49,1.145],[1.76,.596,1.15],[1.8,.739,1.151],[1.721,.974,1.147],[1.747,1.245,1.146],[1.598,1.43,1.158],[1.591,1.739,1.076]],.031,titanium,[.069,.269,.45,.551,.731,.918],true)
  run([[.77,1.43,1.068],[1.066,1.33,1.139],[1.159,1.26,1.153],[1.415,1.263,1.17],[1.481,1.35,1.174],[1.648,1.421,1.178],[1.997,1.46,1.096]],.018,black,[.229,.41,.684])
  run([[.83,.852,1.08],[1.09,.899,1.174],[1.173,.87,1.183],[1.412,.828,1.18],[1.614,.872,1.173],[1.697,.782,1.162],[1.95,.642,1.091]],.013,aluminium,[.186,.531,.733],true)
  // A braided electrical loom, interrupted by a broken clamp. The nearby
  // heat sleeve and coupling flats pick up light from the moving fire.
  for(let k=0;k<4;k++){
    const offset=k*.008
    run([[1.08,.62+offset,1.084],[1.151,.705+offset,1.134],[1.096,.796+offset,1.145],
      [1.146,.914+offset,1.139],[1.274,1.016+offset,1.134],[1.467,1.036+offset,1.151],
      [1.555,1.154+offset,1.179],[1.633,1.242+offset,1.154]],.0041,k===1?tarnish:black,[.149,.797])
  }
  for(const [z,a] of [[1.127,.709],[1.291,1.038],[1.583,1.216],[1.836,.787],[1.979,1.286]]){
    const clamp=mesh(broken,new T.BoxGeometry(.09,.041,.053),titanium,...radial(z,1.146,a))
    clamp.rotation.z=-a
    tube(broken,radial(z,1.159,a),radial(z,1.174,a),.014,dark,10)
    tube(broken,radial(z,1.171,a),radial(z,1.18,a),.009,aluminium,6)
  }
  for(let j=0;j<15;j++){
    const y=.49+random()*1.12
    const z=torn(y/pi,j%2?-1:1)[0]
    const dz=(j%2?1:-1)*(.028+random()*.083)
    const lift=.085+random()*.065
    mesh(broken,grid(4,1,(u,v)=>shroud(z+dz*u,y+.026*(1-u)*v,-.097+lift*1.36*u)),titanium)
  }
  batch(broken)
  broken.visible=false
  return broken
}

function makeFan(engine,m){
  const fan=group(engine),shutter={value:0}
  const {aluminium}=m
  // Each leading edge is swept, variable-pitch and edged in titanium.
  const wear=randomSequence(90388)
  for(let k=0;k<18;k++){
    const blade=(u,v)=>{
      const a=tau*k/18+u*u*.27-.05*Math.sin(u*Math.PI)+v*(.51-u*.26)
      return radial(.84+.08*u+.29*v-.09*Math.sin(u*Math.PI),.22+u*.74,a)
    }
    const shape=grid(12,5,blade)
    const values=[],contrast=.87+.222*wear()
    for(let j=0;j<=5;j++)for(let i=0;i<=12;i++){
      const value=contrast*(1.-.37*j/5)*(.947+.083*wear())
      values.push(value,value**1.08,value**1.19)
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(values,3))
    mesh(fan,shape,m.blade)
    mesh(fan,grid(8,1,(u,v)=>{
      const p=blade(u,v*.034);p[2]-=.003;return p
    }),aluminium)
  }
  batch(fan)
  const spinner=group(engine)
  const hubZ=r=>.392+.475*(r/.237)**2
  const nose=Array.from({length:19},(_,i)=>{
    const r=.208*i/18;return [hubZ(r),r]
  })
  nacelle(spinner,spinnerPaint(shutter),[...nose,[.764,.21],[.769,.215],[.773,.222],
    [.781,.222],[.782,.251],[.788,.254],[.816,.254]])
  // The time-averaged blade surface has the same swept profile and pitch as
  // the rotating leading edges. Its radial tangent catches the sky and the
  // transient light from a surge as the windmilling shaft slows.
  const phase={value:0}
  const blurMat=rotorPaint(m.rotorBand.clone(),shutter,phase)
  const swept=grid(18,96,(u,v)=>[...radial(.811+.08*u-.09*Math.sin(pi*u),.222+.749*u,v*tau),u,v])
  const normals=swept.attributes.normal
  for(let j=0;j<=96;j++)for(let i=0;i<=18;i++){
    const u=i/18,a=tau*j/96
    const sweep=.54*u-.05*pi*Math.cos(pi*u)
    const chord=.51-.26*u
    const slope=(.08-.09*pi*Math.cos(pi*u)-.117*sweep/chord)/.74
    const pitch=.59*(.52+.42*(1-u))+.41*.29/((.222+.74*u)*chord)
    normals.setXYZ(j*19+i,slope*Math.sin(a)+pitch*Math.cos(a),slope*Math.cos(a)-pitch*Math.sin(a),-1)
  }
  swept.normalizeNormals()
  const blur=mesh(engine,swept,blurMat)
  blur.castShadow=false
  return {fan,spinner,update(n1,angle){
    fan.rotation.z=angle
    spinner.rotation.z=fan.rotation.z
    phase.value=fan.rotation.z
    shutter.value=n1*FAN_SPEED/143
    blurMat.opacity=smooth((n1-.013)/.064)
    blur.visible=blurMat.opacity>.003
    fan.visible=blurMat.opacity<1
    // Feed the same surface to the depth-based ambient occlusion pass once
    // the fan appears continuous. Otherwise separate dark blade silhouettes
    // survive under the annulus even at full shutter coverage.
    blurMat.depthWrite=blurMat.opacity>.59
    // A single instantaneous blade shadow crossing a long-exposure swept
    // surface gives strobing bands. Keep the nacelle's shadow at every speed.
    for(const part of fan.children)part.castShadow=blurMat.opacity<.35
  }}
}
function makePylon(fixed,m){
  const rail=[
    [.681,.011,1.221,1.223],[.751,.08,1.199,1.258],
    [.89,.154,1.147,1.309],[1.12,.217,1.056,1.364],
    [1.48,.245,.979,1.412],[2.16,.252,.829,1.456],
    [2.81,.261,.732,1.444],[3.40,.268,.67,1.392],
    [3.8,.28,.666,1.346],[4.19,.272,.677,1.332],
    [4.58,.23,.735,1.25],[5.05,.17,.79,1.113],[5.85,.043,.876,.95]
  ]
  // Fit smooth sections through the measured stations. A non-uniform
  // Hermite tangent keeps the short nose tangent to the long main crown.
  function profile(k){
    const i=Math.min(rail.length-2,Math.floor(k)),u=k-i
    const a=rail[i],b=rail[i+1],p=rail[Math.max(i-1,0)],q=rail[Math.min(i+2,rail.length-1)]
    const arc=j=>{
      const ma=(b[j]-p[j])/(b[0]-p[0]),mb=(q[j]-a[j])/(q[0]-a[0])
      return mix(a[j],b[j],smooth(u))+(b[0]-a[0])*u*(1-u)*((1-u)*ma-u*mb)
    }
    return [mix(a[0],b[0],u),arc(1),arc(2),arc(3)]
  }
  function point(row,a){
    const [z,b,lower,upper]=row,px=Math.sin(a),py=Math.cos(a)
    const x=b*Math.sign(px)*Math.pow(Math.abs(px),.69)
    const y=mix(lower,upper,.5+.5*Math.sign(py)*Math.pow(Math.abs(py),.74))
    return [x,y,z]
  }
  const profiles=Array.from({length:37},(_,i)=>profile(i/3))
  mesh(fixed,barrel(profiles.length-1,40,(u,v,i)=>{
    const p=point(profiles[i],v*tau)
    return [...p,1-(p[2]-.681)/5.169,1-Math.abs(2*v-1)]
  }),m.cap)
  // Locate the seam on the curved shell rather than on a horizontal plane.
  // This keeps the flexible seal and each fastener seated around the taper.
  const railJoint=Array.from({length:51},(_,i)=>{
    const row=profile(.63+i*.144)
    let a=0,b=pi
    for(let k=0;k<12;k++){
      const t=(a+b)/2,p=point(row,t)
      if(Math.hypot(p[0],p[1])>shellRadius(row[0]))a=t
      else b=t
    }
    return point(row,(a+b)*.5)
  })
  for(const side of [-1,1]){
    mesh(fixed,grid(50,4,(u,v,i,j)=>{
      const [x,y,z]=railJoint[i]
      const taper=smooth(12*u)
      const extend=[-.003,.005,.011,.022,.025][j]*taper
      const rise=[.006,.01,.006,.002,-.001][j]*taper
      return [side*(x+extend),y+rise-extend*x/y,z]
    },side<0),m.dark)
    for(let i=3;i<50;i+=2){
      const [x,y,z]=railJoint[i]
      tube(fixed,[side*(x+.015),y-.005,z],[side*(x+.015),y+.006-.015*x/y,z],.0043,m.titanium,6)
    }
  }
  // Small aerodynamic strake on the inboard cowling.
  const strake=group(fixed)
  const shape=[
    [.966,.006],[.987,.036],[1.012,.068],[1.126,.162],[1.284,.228],
    [1.442,.25],[1.636,.25],[1.673,.242],[1.702,.214],[1.721,.151],[1.733,.01]
  ]
  const sign=fixed.parent.position.x<0?1:-1
  const p=(z,length,depth)=>{
    const a=1.136
    const r=shellRadius(z)-.006
    return [sign*(r*Math.sin(a)+length),r*Math.cos(a)+length*.051+depth,z]
  }
  for(const side of [-1,1])mesh(strake,grid(shape.length-1,14,(u,v,i)=>{
    const [z,len]=shape[i]
    const thickness=.0127*Math.sin(v*pi)+.032*(1-v)**8
    const [x,y,t]=p(z,len*v,side*thickness)
    return [x,y,t,1-(z-.966)/.767,v]
  },sign*side<0),side>0?m.strake:m.titanium)
  // The mounting flange tracks the cowl radius. Rounded ends and individual
  // fasteners close the discontinuity at each end of the airfoil.
  const shoe=(z,a,r)=>radial(z,shellRadius(z)+r,sign*a)
  mesh(strake,grid(24,4,(u,v)=>{
    const z=.93+.839*u,corner=Math.min(1,.24+Math.min(u,1-u)*15)
    return shoe(z,1.136+corner*(v-.5)*.087,v===0||v===1?.001:.009)
  },sign<0),m.titanium)
  for(const a of [1.107,1.165])for(let i=0;i<14;i++){
    const z=.975+i*.057
    tube(strake,shoe(z,a,.006),shoe(z,a,.013),.0059,m.aluminium,6)
  }
  return batch(strake)
}

export function makeEngine(parent,sign,m) {
  const engine=group(parent,sign*5.9,-1.43,-5.1), fixed=group(engine)
  engine.name=sign<0?'Port turbofan':'Starboard turbofan'
  const {coat,rim,titanium,dark,black}=m
  if(!m.strake)m.strake=paint(0xffffff,.48,.312,{map:texture(384,128,(c,w,h)=>{
    const {text,rivets,line,speckle}=painter(c)
    const g=c.createLinearGradient(0,0,0,h)
    for(const [x,tone] of [[0,'#343843'],[.17,'#929ba2'],[.66,'#a9adaf'],[.94,'#b4b6b3'],[1,'#84847f']])g.addColorStop(x,tone)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    rivets(21,24,341,24,25,3.03)
    line(4,16,378,16,'#61666a',1.82)
    text(133,71,'NO STEP',14,'#272e37')
    speckle(w,h,611)
    rivets(24,9,w-20,9,20,2.3)
  })})
  const stations=[[.25,.978],[.145,.987],[.076,1.005],[.03,1.035],[.006,1.067],[0,1.094],[.006,1.12],[.024,1.148],[.052,1.169],[.1,1.19],[.17,1.206],[.255,shellRadius(.255)]]
  const curve=new T.CatmullRomCurve3(stations.map(([z,r])=>new T.Vector3(z,r,0)))
  const turned=curve.getPoints((stations.length-1)*4).map(p=>[p.x,p.y])
  const sectors=sign<0?144:96
  nacelle(fixed,rim,turned,false,sectors)
  const pristine=group(engine)
  for(const face of [-1,1]){
    const skin=face>0?coat:m.reverseCoat
    const layer=face*sign<0?reflectedShell(skin,sign,m.light):skin
    mesh(pristine,grid(sign<0?42:26,sectors/2,(u,v)=>shroud(mix(.255,3.27,u),face*v*pi),face<0),layer)
  }
  const wall=[[.25,.978],[.254,.981],[.262,.975],[.314,.974],[.353,.971],[.359,.974],[.368,.969],[.45,.965],[.78,.963],[.792,.968],[.817,.966],[1.06,.978]]
  mesh(fixed,barrel(wall.length-1,sectors,(u,v,i)=>{
    const [z,r]=wall[i]
    return [...radial(z,r,v*tau),(z-.25)/.81,1-Math.abs(1-2*v)]
  },true),m.liner)
  nacelle(fixed,titanium,[[3.27,shellRadius(3.27)],[3.36,.896],[3.38,.854]])
  nacelle(fixed,black,[[2.93,.854],[3.39,.854]],true)
  nacelle(fixed,titanium,[[2.9,.71],[3.3,.69],[3.88,.582],[4.04,.55],[4.05,.504]])
  nacelle(fixed,dark,[[3.8,.504],[4.05,.504]],true)
  nacelle(fixed,titanium,[[3.8,.39],[4.17,.305],[4.49,.16],[4.72,.02]])
  // Stationary outlet guide vanes sit behind the moving blades. The narrow
  // gaps only become visible once the failed engine winds down.
  for(let j=0;j<29;j++){
    mesh(fixed,grid(5,1,(u,v)=>{
      const t=tau*j/29+.119*u-.046*v
      return radial(1.172+.074*u+.117*v,.285+.688*u,t)
    },true),dark)
  }
  nacelle(fixed,dark,[[1.077,.271],[1.206,.301],[1.321,.328]])
  tube(fixed,[0,0,1.37],[0,0,1.42],1,black,64)
  tube(fixed,[0,0,2.91],[0,0,2.94],.91,black,64)
  tube(fixed,[0,0,3.75],[0,0,3.78],.526,black,64)
  const rotor=makeFan(engine,m)
  const damage=sign<0?makeDamage(engine,m):null
  const strake=makePylon(fixed,m)
  batch(fixed)
  const compress=nacelleCrush(engine,[fixed,pristine,damage])
  return {engine,fan:rotor.fan,update(s,dt){
    compress(sign<0?s.damage?.leftEngine:s.damage?.rightEngine)
    const failed=sign<0&&s.failed
    const unit=sign<0?s.systems?.left:s.systems?.right
    const speed=(sign<0?s.n1L:s.n1R)??.55
    rotor.update(speed,unit?.shaft??(((s.t??0)*speed*FAN_SPEED)%tau))
    if(damage){
      damage.visible=!!failed && s.t>=18.04
      pristine.visible=strake.visible=!damage.visible
    }
    engine.rotation.x=failed?.0055*Math.sin(s.t*131)*(s.vibration??0):0
  }}
}
