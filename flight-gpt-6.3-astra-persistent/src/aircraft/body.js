import * as T from 'three'
import {windowPitch,windowOrigin,firstWindow,lastWindow} from '../stations.js'
import {tau,grid,mesh,group,batch,paint,mix,smooth,tube,box,saturate,randomSequence} from './geometry.js'
import {bodyMaterials,bodyU,finUV} from './body-skin.js'
import {lamp,pulses} from './lights.js'

// Stations of the pressure hull [Z, half-width, lower ordinate, crown] in m.
// The extra closely spaced nose sections retain a rounded radome silhouette.
const sections=[
  [-16.27,.003,-.633,-.627],[-16.251,.169,-.760,-.49],[-16.20,.334,-.884,-.344],
  [-16.07,.543,-1.066,-.188],[-15.82,.79,-1.239,-.001],
  [-15.55,1.001,-1.348,.115],[-15.12,1.236,-1.509,.244],
  [-14.88,1.318,-1.562,.357],[-14.27,1.547,-1.719,1.129],
  [-13.55,1.746,-1.838,1.571],[-12.41,1.917,-1.929,1.866],
  [-10.38,1.975,-1.975,1.975],[-8.4,1.975,-1.975,1.975],
  [6.1,1.975,-1.975,1.975],[7.8,1.968,-1.934,1.975],
  [10.4,1.88,-1.601,1.975],[11.2,1.81,-1.45,1.96],
  [15,1.376,-.52,1.899],[18.5,.75,.302,1.69],
  [20.8,.305,.728,1.298],[21.33,.224,.825,1.223]
]
export function contours(z){
  const n=sections.length
  let i=0
  while(i<n-2 && sections[i+1][0] < z)i++
  const [a,b,c,d]=[sections[Math.max(0,i-1)],sections[i],sections[i+1],sections[Math.min(n-1,i+2)]]
  const f=(z-b[0])/(c[0]-b[0]), f2=f*f, f3=f*f2
  const cubic=k=>{
    const slope1=(c[k]-a[k])*(c[0]-b[0])/(c[0]-a[0])
    const slope2=(d[k]-b[k])*(c[0]-b[0])/(d[0]-b[0])
    return (2*f3-3*f2+1)*b[k]+(f3-2*f2+f)*slope1+(-2*f3+3*f2)*c[k]+(f3-f2)*slope2
  }
  return [cubic(1),cubic(2),cubic(3)]
}

function surface(z,a,offset=0){
  const [x,b,t]=contours(z)
  return [(x+offset)*Math.sin(a),(t+b)/2+((t-b)/2+offset)*Math.cos(a),z]
}
function skinAt(sign,z,y,off=0){
  const [x,b,t]=contours(z)
  const q=(2*y-b-t)/(t-b)
  return [sign*(off+x*Math.sqrt(Math.max(0,1-q*q))),y,z]
}

function glass(root,m,s){
  const random=randomSequence(s===1?540:984)
  // Separate UVs for the printed marks keep both sides readable and avoid
  // duplicating the high-resolution pressure skin.
  for(const [z0,z1,top,bottom,first,last] of [[-10.514,-5.128,1.521,.951,0,.575],[10.156,12.167,.328,.069,.595,.987]]){
    const mark=mesh(root,grid(32,9,(u,v)=>{
      const z=mix(z0,z1,s<0?u:1-u)
      return [...skinAt(s,z,mix(top,bottom,v),.0033),u,mix(first,last,v)]
    },true),m.identity)
    mark.castShadow=false
  }
  let previous=-1
  for(let i=firstWindow;i<=lastWindow;i++){
    const station=windowOrigin+i*windowPitch
    let shade=Math.floor(random()*16)
    if(shade===previous)shade=(shade+7)%16
    previous=shade
    const vertex=(u,r,off)=>{
      const a=u*tau,c=Math.cos(a),sn=Math.sin(a)
      const shape=r*Math.pow(Math.abs(c)**2.66+Math.abs(sn)**2.66,-1/2.66)
      const z=station+.151*c*shape,y=.65+.208*sn*shape
      return [...skinAt(s,z,y,off),(shade+.5+.454*c*shape)/16,.5-.48*sn*shape]
    }
    mesh(root,grid(26,1,(u,v)=>vertex(u,mix(.926,1.046,v),.015-.009*v),s<0),m.aluminium)
    mesh(root,grid(26,1,(u,v)=>vertex(u,mix(.855,.931,v),.01+.005*v),s<0),m.dark)
    mesh(root,grid(26,3,(u,v)=>vertex(u,.862*v,.012+.004*(1-v*v)),s<0),m.window)
  }

  // Invert the upper hull to wrap the forward windshield around the crown.
  const frontAt=(x,y,off=0)=>{
    let lo=-15,hi=-12.4
    for(let k=0;k<15;k++){
      const z=(lo+hi)/2,[w,b,t]=contours(z)
      const top=.5*(b+t+(t-b)*Math.sqrt(Math.max(0,1-(x/w)**2)))
      if(top<y)lo=z
      else hi=z
    }
    return [s*x,y,(hi+lo)/2-off]
  }
  const panes=[
    (u,v,off)=>frontAt(mix(.061,mix(.953,.819,v),u),mix(.396+.042*u,.909+.018*u,v),off),
    (u,v,off)=>{
      const y=mix(.414-.085*u,.938,v)
      const edge=frontAt(mix(1.017,.889,v),.44+.49*v,0)[2]
      return skinAt(s,mix(edge,-13.574-.167*v,u),y,off)
    },
    (u,v,off)=>skinAt(s,mix(-13.51-.167*v,-12.965-.06*v,u),mix(.326-.018*u,.934-.051*u-.127*smooth((u-.71)*3.45),v),off)
  ]
  for(const [i,pane] of panes.entries()){
    for(const [inset,off,mat] of [[0,.009,m.aluminium],[.011,.014,m.dark],[.033,.021,m.windshield]]){
      const window=grid(12,7,(u,v)=>{
        const bevel=.018*(1-smooth(Math.min(v,1-v)*8))
        return pane(mix(inset+bevel,1-inset-bevel,u),mix(inset,1-inset,v),off)
      },s>0)
      mesh(root,window,mat)
    }
  }
  // Wipers park at the lower windshield seam.
  const points=[[.152,.364],[.273,.407],[.767,.421],[.897,.418]].map(([x,y])=>frontAt(x,y,.042))
  for(let i=1;i<points.length;i++)tube(root,points[i-1],points[i],.012,m.black,6)
  tube(root,frontAt(.169,.309,.049),points[2],.009,m.black,6)
  for(const [z,y] of [[-14.27,-.332],[-13.89,-.592],[-13.015,-.26]]){
    const base=skinAt(s,z,y,.003),probe=skinAt(s,z,y,.115)
    tube(root,base,probe,.023,m.aluminium,8,.014)
    tube(root,probe,[probe[0],probe[1],probe[2]-.13],.012,m.titanium,8,.008)
  }
}

function tailSurfaces(root,m){
  const hinge=y=>15.899+.375*(y-1.43)
  const finBounds=y=>{
    const t=(y-1.43)/6.685
    const lead=11.663+5.275*t-2.101*Math.exp(-t*21)+.265*smooth((t-.967)/.033)
    return [lead,19.706-.562*t-.119*smooth((t-.978)/.022)]
  }
  const rudder=group(root)
  rudder.position.set(0,1.43,hinge(1.43))
  const rudderAxis=new T.Vector3(0,1,.375).normalize()
  const elevators=[]
  for(const s of [-1,1]){
    for(const f of [0,1,2]){
      const geom=grid(33,14,(u,v)=>{
        const y=mix(1.43,8.115,u)
        const [a,b]=finBounds(y)
        const bounds=[a,a+.072,hinge(y),b]
        const z=mix(bounds[f]+(f===2?.009:0),bounds[f+1],.5-.5*Math.cos(Math.PI*v))
        const q=(z-a)/(b-a)
        const width=Math.min(.306,.044*(b-a))*Math.pow(Math.sin(Math.PI*q),.57)
        return [s*width,y,z,...finUV(z,y)]
      },s<0)
      if(f===2)geom.translate(0,-1.43,-hinge(1.43))
      mesh(f===2?rudder:root,geom,f===0?m.aluminium:m.blueFin)
    }
    const elevator=group(root)
    elevator.position.set(s*.55,.46,17.738)
    const axis=new T.Vector3(5.75,s*.69,s*2.00).normalize()
    elevators.push({part:elevator,axis})
    for(const f of [0,1,2]) for(const face of [1,-1]){
      const g=grid(14,8,(u,v)=>{
        const x=s*(.55+5.75*u),b=.46+.69*u
        const a=14.02+4.42*u, zEnd=19.31+.889*u
        const rails=[a,a+.15,17.738+2*u,zEnd]
        const z=mix(rails[f]+(f===2?.013:0),rails[f+1],.5-.5*Math.cos(Math.PI*v))
        const frac=(z-a)/(zEnd-a)
        const y=b+face*(zEnd-a)*.046*Math.pow(Math.sin(Math.PI*frac),.59)
        return [x,y,z,u,frac]
      },s*face>0)
      if(f===2)g.translate(-elevator.position.x,-elevator.position.y,-elevator.position.z)
      mesh(f===2?elevator:root,g,f===0?m.aluminium:m.tail)
    }
    batch(elevator)
    for(let i=0;i<3;i++){
      const x=5.93-.37*i
      tube(elevator,[s*(x-.55),.12*(x-.55),2.394-.055*i],[s*(x-.55),.12*(x-.55),2.604-.055*i],.008,m.dark,5)
    }
  }
  for(let i=0;i<6;i++){
    const y=3.92+i*.7
    const end=finBounds(y)[1]-hinge(1.43)
    tube(rudder,[0,y-1.43,end-.03],[0,y-1.43,end+.175],.008,m.dark,5)
  }
  batch(rudder)
  return s=>{
    rudder.quaternion.setFromAxisAngle(rudderAxis,.424*(s.rudder||0))
    for(const {part,axis} of elevators)part.quaternion.setFromAxisAngle(axis,-.38*(s.elevator||0))
  }
}

function fairings(root,m){
  // Broad fuselage-to-wing fillet and main-gear well doors.
  mesh(root,grid(48,32,(u,v)=>{
    const z=-5.48+13.11*u, a=v*tau
    const taper=Math.pow(Math.sin(u*Math.PI),.516)
    const w=2.694*taper, y=-1.062-.06*Math.sin(u*Math.PI)
    const b=Math.sin(a),h=Math.cos(a)
    return [w*Math.sign(b)*Math.abs(b)**.758,y+.869*taper*Math.sign(h)*Math.abs(h)**.862,z]
  }),m.white)
  for(const s of [-1,1]){
    mesh(root,grid(20,20,(u,v)=>{
      const z=-3.97+9.86*u,a=v*tau
      const taper=Math.pow(Math.sin(u*Math.PI),.48)
      return [s*(1.7+.713*taper*Math.sin(a)),-.657+.623*taper*Math.cos(a),z]
    },s<0),m.white)
    for(const z of [-6.76,5.95]){
      const g=new T.SphereGeometry(.19,16,8)
      g.scale(.51,.36,1);mesh(root,g,m.white,s*.53,1.887,z)
    }
  }
  // Flush satellite radome, communication blades, beacon surrounds and APU.
  const g=new T.SphereGeometry(1,24,12).scale(.65,.188,1.08)
  mesh(root,g,m.white,0,1.945,7.91)
  for(const [z,base,up] of [[-11.46,1.911,.254],[-4.66,1.973,.21],[10.75,1.956,.217],[7.47,-1.922,-.132],[-7.38,-1.97,-.233]]){
    for(const s of [-1,1])mesh(root,grid(3,5,(u,v)=>[s*.027*Math.sin(Math.PI*v),base+u*up,z+.089*u+v*(.305-.145*u)],s*up<0),m.white)
  }
  for(const [y,z] of [[1.969,-1.97],[-1.979,.93]]){
    tube(root,[0,y-.035,z],[0,y+.035,z],.159,m.aluminium,14)
  }
  tube(root,[0,1.024,21.31],[0,1.024,21.376],.218,m.titanium,32,.211)
  tube(root,[0,1.024,21.367],[0,1.024,21.378],.181,m.black,32)
}

export function makeBody(parent,m){
  const root=group(parent)
  root.name='Fuselage and empennage'
  Object.assign(m,bodyMaterials(m))
  const zs=[]
  for(let i=0;i<sections.length-1;i++){
    const a=sections[i][0],b=sections[i+1][0],n=Math.max(4,Math.ceil((b-a)/.315))
    for(let j=0;j<n;j++)zs.push(mix(a,b,j/n))
  }
  zs.push(21.33)
  mesh(root,grid(zs.length-1,80,(u,v,i)=>{
    const z=zs[i]
    return [...surface(z,tau*v),bodyU(z),1-Math.abs(2*v-1)]
  }),m.whiteBody)
  for(const sign of [-1,1])glass(root,m,sign)
  fairings(root,m)
  const tail=tailSurfaces(root,m)
  batch(root)
  const beacon=lamp(root,[0,2.014,-1.97],0xff2a15,.087,1.72)
  const lower=lamp(root,[0,-2.035,.93],0xff2812,.084,1.52)
  const position=lamp(root,[0,1.341,20.671],0xfff3e4,.036,.611)
  const lamps=[]
  for(const sign of [-1,1]){
    const x=sign*2.708,y=-1.244,z=-2.595
    tube(root,[x,y+.766,z+.16],[x,y,z],.110,m.titanium,12)
    tube(root,[x,y,z+.15],[x,y,z-.035],.121,m.dark,16)
    lamps.push(lamp(root,[x,y,z-.041],0xffdb98,.106,1.92))
  }
  root.update=s=>{
    tail(s)
    const p=pulses(s.t||0)
    beacon.update(p.beacon);lower.update(p.beacon);position.update(.41)
    for(const l of lamps)l.update(s.gear>.5 && s.phase!=='crash' ? 1:0)
  }
  return root
}
