import * as T from 'three'
import {Frame,ShapeBatch,origin,PI,DEG,GROUND,METAL,GLASS,HANGAR,LAMP,WHITE,SILVER,FRAME,CHARCOAL,ALLOY,RUBBER} from './geometry.js'
import {routes,loop} from './routes.js'
import {sizes} from './fleet.js'

const CREW=12,SIGNAL=13,BEACON=14
const wheel=0x242323
function vehicle(kind){
  const b=new ShapeBatch(),f=origin
  const bus=kind==='bus',train=kind==='train',cart=kind==='cart',tug=kind==='tug',fuel=kind==='fuel'
  const width=train?2.91:bus?2.5:cart?1.76:tug?1.87:fuel?2.43:1.94
  const length=train?11.41:bus?9.43:cart?2.72:tug?2.98:fuel?8.58:5.32
  const h=tug?1.12:cart?1.42:train?3.17:bus?3.11:fuel?3.18:2.39
  const w=width,d=length
  if(!train){
    const r=cart?.242:tug?.307:fuel||bus?.424:.342
    for(const s of [-1,1]){
      const z=s*d*.321
      b.box(f,0,r,z,w+.094,r*2,r*1.85,wheel)
    }
    b.box(f,0,.49,0,w*.91,.4,d*.93,CHARCOAL)
  }
  if(bus||train){
    b.box(f,0,1.01,0,w,1.35,d,WHITE)
    b.box(f,0,2.15,0,w-.04,1.39,d-.07,0x203846,GLASS)
    b.box(f,0,h-.18,0,w,.42,d,WHITE)
    b.box(f,0,1.23,0,w+.06,.47,d+.067,train?0x196486:0x365a70)
    b.box(f,0,h+.09,-.61,w*.65,.36,d*.54,FRAME)
    for(let i=-3;i<=3;i++)b.box(f,0,2.13,d*.126*i,w+.01,1.37,.111,0x626968)
  }else if(fuel){
    b.box(f,0,1.41,2.98,w,1.57,2.6,WHITE)
    b.box(f,0,2.36,2.98,w-.09,1.27,2.48,0x26404f)
    b.box(f,0,3.02,2.98,w,.28,2.61,WHITE)
    b.pod(f.sub(0,2.02,-1.22),[[-3.1,.01],[-3.05,.93],[-2.8,1.21],[2.43,1.21],[2.69,.93],[2.77,.02]],0xc4c5be,METAL,8)
    b.box(f,0,2,-1.41,w+.019,.35,5.16,0xab4c2f)
    b.box(f,0,3.32,-1.39,1.38,.22,4.21,ALLOY)
  }else if(cart){
    b.box(f,0,.578,0,w,.33,d,0x768180)
    b.box(f,0,1.07,0,w-.13,.86,d-.18,0xc8c3b3,HANGAR)
    b.box(f,0,1.59,0,w,.21,d,0x71888a)
    b.box(f,0,.3,d*.5+.42,.12,.11,1.01,CHARCOAL)
    for(const z of [-.8,.3])b.box(f,0,1.13,z,w-.06,.97,.11,0x475454)
  }else if(tug){
    b.box(f,0,.75,0,w,.74,d,0xcca953)
    b.box(f,0,1.47,.45,1.54,.89,1.47,0x3d4b53)
    b.box(f,0,1.99,.43,1.65,.22,1.68,SILVER)
    b.box(f,0,2.22,.51,.29,.32,.29,0xffae24,BEACON)
  }else{
    b.box(f,0,.921,0,w,.95,d,WHITE)
    b.box(f,0,1.78,.8,w-.09,1.11,d*.57,0x3a4950)
    b.box(f,0,1.48,-1.02,w-.02,1.76,d*.602,SILVER,HANGAR)
    b.box(f,0,h-.16,-.23,w,.33,d*.88,WHITE)
    b.box(f,0,1.39,-.59,w+.04,.26,d*.78,0xab6929)
    b.box(f,0,2.49,.86,.85,.23,.41,0xff9f25,BEACON)
  }
  if(!cart)for(const s of [-1,1]){
    b.box(f,w*.338*s,.84,d*.5,.34,.17,.17,0xffeda9,LAMP)
    b.box(f,w*.358*s,.81,-d*.5,.22,.25,.17,0xf73519,LAMP)
  }
  return b.geometry()
}

function worker(signalling){
  const b=new ShapeBatch(),f=origin
  const vest=signalling?0xff7918:0xc9eb22
  b.box(f,0,1.145,0,.448,.634,.281,vest,CREW)
  b.box(f,0,1.09,0,.455,.078,.296,0xeef2d8,CREW)
  b.box(f,0,.845,0,.423,.176,.269,0x212e38,CREW)
  b.cylinder(f,0,1.625,0,.152,.304,0xb27957,CREW,6)
  b.cylinder(f,0,1.779,0,.174,.12,WHITE,CREW,7,.146)
  for(const s of [-1,1]){
    b.box(f,.127*s,.424,0,.169,.811,.193,0x233049,CREW)
    b.box(f,.127*s,.066,.046,.184,.14,.283,0x2d2b27,CREW)
    b.box(f,s*.147,1.659,0,.071,.165,.124,0x303434,CREW)
    if(signalling){
      b.beam(f,[.201*s,1.391,0],[.654*s,1.693,.068],.153,.13,0x3e494f,SIGNAL)
      b.beam(f,[.654*s,1.693,.068],[.818*s,2.019,.1],.074,.077,0xff773d,SIGNAL)
    }else{
      b.beam(f,[.213*s,1.39,0],[.346*s,1.071,.15],.159,.147,0x354655,CREW)
      b.beam(f,[.346*s,1.071,.15],[.267*s,.934,.34],.12,.127,0x93725c,CREW)
    }
  }
  return b.geometry()
}

function lanes(b,loop){
  const p=loop.path.filter((a,i)=>i%3===0)
  if(p.at(-1)!==loop.path.at(-1))p.push(loop.path.at(-1))
  const points=p.map(([x,z],i)=>{
    const a=p[i===0?p.length-2:i-1],c=p[i===p.length-1?1:i+1]
    const yaw=Math.atan2(c[0]-a[0],c[1]-a[1])
    return new Frame(x,GROUND+.044,z,yaw)
  })
  const line=(a,b0,x0,x1,k,dy)=>b.quad(a.p(x0,dy,0),a.p(x1,dy,0),b0.p(x1,dy,0),b0.p(x0,dy,0),k)
  for(let i=1;i<points.length;i++){
    const a=points[i-1],c=points[i]
    line(a,c,-2.89,2.89,0xa3a19b,0)
    line(a,c,-2.67,-2.47,0xdad8cd,.01)
    line(a,c,2.47,2.67,0xdad8cd,.01)
  }
}

// Vehicles on one loop share a phase speed. This retains their spacing through
// every bend. Tow carts sample arc length behind the driver, so they articulate
// around corners instead of rotating about a single point.
export function service(parent,ctx){
  const roads=routes.map(r=>loop(r))
  const roadMesh=new ShapeBatch()
  for(const path of roads)lanes(roadMesh,path)
  roadMesh.build(parent,ctx.material,'Ramp perimeter roads')
  const collections=new Map()
  const add=(type,item)=>{
    if(!collections.has(type))collections.set(type,[])
    collections.get(type).push(item)
  }
  for(let i=0;i<roads.length;i++){
    const route=roads[i]
    const count=Math.max(3,Math.round(route.length/134))
    const speed=4.14+ctx.random()*2.65
    for(let j=0;j<count;j++){
      const phase=(j+.109*ctx.random())*route.length/count
      const type=['van','tug','van','bus','tug','fuel'][(i+2*j+Math.floor(i*.47))%6]
      add(type,{route,phase,speed})
      if(type==='tug')for(let a=1;a<=2+i%2;a++)add('cart',{route,phase:phase-a*3.84,speed})
    }
  }
  for(const g of ctx.gates){
    if(!g.occupied)continue
    const {frame:f,id,lead}=g
    const [x,y,z]=sizes[g.size]
    const position=(a,b,yaw)=>f.sub(a,GROUND+.035,b,yaw*DEG)
    add('crew',{frame:position(11.72*x,lead+4.35*z,-67)})
    if(id%2===0)add('crew',{frame:position(6.51*x,lead+3.17*z,109)})
    if(id%3===2)add('marshal',{frame:position(2.1,lead-4.71,-13)})
    if(id%3)add('van',{frame:position(13.09*x,lead+.7,24)})
    if(id%2)for(let q=0;q<3;q++)add('cart',{frame:position((13.46+q*2.15)*x,lead+6.4*z,7)})
  }
  // The train traverses the guideway and reverses after a brief dwell at
  // each terminus. Its cars follow the track rather than a rigid train body.
  const train=loop(ctx.track,false)
  for(let k=-1;k<=1;k++)add('train',{route:train,phase:k*11.72,rail:true})
  const moving=[],matrix=new T.Matrix4(),scratch={x:0,z:0,yaw:0}
  const set=(item,j,f,height=0)=>{
    matrix.makeRotationY(f.yaw)
    matrix.setPosition(f.x,f.y??height,f.z)
    item.setMatrixAt(j,matrix)
  }
  const summary={}
  for(const [type,records] of collections){
    const geo=['crew','marshal'].includes(type)?worker(type==='marshal'):vehicle(type)
    const instances=new T.InstancedMesh(geo,ctx.material,records.length)
    instances.name='Apron · '+type
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage)
    instances.frustumCulled=false
    const reach={crew:1350,marshal:1500,cart:1720,van:2320,tug:1850}[type]||3600
    moving.push({instances,records,reach,radius:geo.boundingSphere.radius+2})
    summary[type]=records.length
    parent.add(instances)
  }
  const bounds=new T.Sphere()
  return {summary,update(t,camera,frustum){
    const zoom=camera?Math.max(1,camera.projectionMatrix.elements[5]*.48):1
    for(const {instances,records,reach,radius} of moving){
      let j=0
      const maxDistance=(reach*zoom)**2
      bounds.radius=radius
      for(const a of records){
        const {route,phase,speed}=a
        let frame=a.frame,height=GROUND+.048
        if(a.rail){
          const distance=route.length-48
          const cycle=distance/11.9
          const p=(t+41)/(cycle+4)%2
          const u=Math.min(1,(1-Math.abs(p-1))*(cycle+4)/cycle)
          frame=route.at(24+u*distance+phase,scratch)
          height=14.85
        }else if(!frame){
          frame=route.at(t*speed+phase,scratch)
        }
        bounds.center.set(frame.x,height+1,frame.z)
        if(camera&&(camera.position.distanceToSquared(bounds.center)>maxDistance||!frustum.intersectsSphere(bounds)))continue
        set(instances,j++,frame,height)
      }
      instances.count=j
      instances.visible=j>0
      instances.instanceMatrix.needsUpdate=true
    }
  }}
}
