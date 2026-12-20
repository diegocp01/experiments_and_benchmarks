import * as T from 'three'
import {tau,grid,mesh,group,batch,tube,box,paint,smooth,texture,mix} from './geometry.js'
import {contactShadow,hardware,wheelSet} from './wheels.js'
import {painter} from './finish.js'
import {lamp} from './lights.js'

function flexibleLine(root,points,rad,material){
  const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  mesh(root,new T.TubeGeometry(spline,16,rad,6,false),material)
}
// A telescoping rod spans two different moving parts without stretching
// the eyes at either end.
function ram(parent,r,m){
  const g=group(parent)
  tube(g,[0,0,0],[0,.583,0],r,m.white,10)
  tube(g,[0,.581,0],[0,.646,0],r*1.17,m.titanium,10)
  tube(g,[0,.646,0],[0,1,0],r*.71,m.aluminium,10)
  hardware(g,m)
  const axis=new T.Vector3(0,1,0),v=new T.Vector3()
  return (a,b)=>{
    v.subVectors(b,a)
    g.position.copy(a)
    g.scale.y=v.length()
    if(g.scale.y>.001)g.quaternion.setFromUnitVectors(axis,v.normalize())
  }
}

function doorFinish(){
  const map=texture(384,320,(c,w,h)=>{
    const {sunken,text,rivets,rect,speckle}=painter(c)
    c.fillStyle='#e1e2de';c.fillRect(0,0,w,h)
    rect(7,7,w-14,h-14,4,null,'#545864',3)
    text(191,185,'LF',151,'#19324b')
    rect(28,235,201,59,0,'#9a2d21')
    text(128,275,'NO TOW',31,'#fff2dc')
    rivets(22,26,w-22,26,20,2.6)
    rivets(21,21,21,h-21,20,2.6)
    rivets(w-21,21,w-21,h-21,20,2.6)
    speckle(w,h,1200,true)
  })
  return paint(0xffffff,.23,.35,{map})
}

function mainDoorFinish(){
  const map=texture(512,768,(c,w,h)=>{
    const {random,sunken,soft,rect,text,panel,rivets,speckle,line}=painter(c,8453)
    c.fillStyle='#d6d8d9';c.fillRect(0,0,w,h)
    soft(236,124,481,231,'#191a22bd')
    for(const x of [13,w-15])rivets(x,8,x,h-9,24,2.34)
    for(const y of [91,329,504,741]){
      sunken(0,y,w,y,2,.57)
      rivets(7,y+9,w-10,y+9,21,2.43)
    }
    panel(225,424,89,59,6,14,1.46)
    rect(248,443,39,18,4,'#565451','#838081',2)
    text(268,556,'DO NOT PUSH',16,'#343431')
    line(181,567,351,567,'#982e1e',3)
    for(let i=0;i<81;i++){
      const x=random()*w
      soft(x,732+random()*37,5+random()*34,44+random()*211,'#33282210')
    }
    speckle(w,h,2800)
  })
  return paint(0xffffff,.27,.405,{map})
}

export function makeGear(parent,index,m){
  const nose=index===2,sign=index===0?-1:1
  const root=group(parent,nose?0:sign*3.8,nose?-1.59:-.89,nose?-11.2:1.6)
  root.name=['Left main gear','Right main gear','Nose gear'][index]
  const r=nose?.39:.58,h=3.65-r+root.position.y
  const strut=group(root), slider=group(strut,0,-h,0)
  const {wheels,offset,half,casing}=wheelSet(slider,m,nose,r)
  const contact=contactShadow(parent,offset,half,r)
  const socket=nose?.106:.127, travel=nose?.42:.48, barrel=h-travel-.221
  // Braced trunnion and the upper oleo barrel.
  tube(strut,[0,.341,0],[0,-barrel,0],socket,m.white,16)
  tube(strut,[0,.231,-.177],[0,.231,.179],socket*1.124,m.titanium,12)
  tube(strut,[0,-barrel+.086,0],[0,-barrel,0],1.112*socket,m.titanium,14)
  for(const f of [.11,.276,.431,.766,.926]){
    const y=-barrel*f
    tube(strut,[0,y-.016,0],[0,y+.016,0],1.091*socket,m.aluminium,14)
    box(strut,[socket*.65,y,socket*.77],[.077,.047,.048],m.titanium)
  }
  // The piston and brake carriers compress with their individual axle.
  tube(slider,[0,.044,0],[0,travel+.31,0],.683*socket,m.aluminium,14)
  tube(slider,[0,-.064,0],[0,.143,0],1.01*socket,m.titanium,14)
  tube(slider,[-offset,0,0],[offset,0,0],r*.195,m.titanium,12)
  tube(slider,[0,.104,0],[0,.132,0],1.084*socket,m.dark,14)
  for(const s of [-1,1]){
    const x=.056*s
    flexibleLine(strut,[[x,.11,.05],[x,-.09,socket+.044],[x,-barrel*.65,socket+.023],[x,-barrel+.044,socket+.05],[x,-barrel,.084]],.011,m.black)
    flexibleLine(slider,[[x,.317,.016],[x,.184,socket+.022],[s*.134,.056,.121],[s*.136,.018,.075]],.013,m.black)
  }
  const taxi=[]
  let mountA,mountB,brace
  if(nose){
    if(!m.door)m.door=doorFinish()
    // Hinged doors and landing light yokes are actuated with the gear.
    for(const side of [-1,1]){
      for(const face of [1,-1])mesh(strut,grid(3,3,(u,v)=>{
        const dx=.411+.039*v+.007*face,dy=-.291-.504*v
        const dz=mix(-.437+.064*v,.168,u)
        return [side*dx,dy,dz,side<0?u:1-u,v]
      },side*face<0),face>0?m.door:m.white)
      tube(strut,[side*.341,-.31,-.31],[side*.4,-.486,-.208],.036,m.titanium,8)
      tube(strut,[side*.358,-.33,.173],[side*.406,-.69,.054],.027,m.dark,8)
      tube(strut,[side*.093,-.741,.017],[side*.198,-.79,-.115],.034,m.titanium,8)
      tube(strut,[side*.191,-.77,-.076],[side*.191,-.77,-.164],.079,m.dark,12)
      taxi.push(lamp(strut,[side*.191,-.77,-.177],0xffe3aa,.064,.83))
      tube(strut,[0,-.451,-.018],[side*.129,-.961,.056],.021,m.titanium,8)
      tube(strut,[0,-.856,.25],[0,-.856,-.221],.046,m.titanium,10)
    }
    mountA=new T.Vector3(0,-.04,.795)
    mountB=new T.Vector3(0,-.72,.08)
    brace=ram(root,.057,m)
  }else{
    // Main gear doors run down the outboard side of each column.
    if(!m.mainDoor)m.mainDoor=mainDoorFinish()
    for(const face of [1,-1])mesh(strut,grid(4,6,(u,v)=>{
      const x=(.209+.024*Math.sin(v*Math.PI)+face*.006)*sign
      return [x,.177-1.457*v,mix(-.493+.173*v,.489-.26*v*v,u),sign<0?u:1-u,v]
    },face*sign<0),face===1?m.mainDoor:m.aluminium)
    for(const f of [.086,.605,.855]){
      const y=.138-1.49*f
      tube(strut,[sign*.077,y,0],[sign*.191,y,.087],.042,m.titanium,10)
      box(strut,[sign*.191,y,0],[.018,.029,.51],m.titanium)
    }
    mountA=new T.Vector3(-sign*1.29,-.142,-.054)
    mountB=new T.Vector3(-sign*.067,-1.116,.021)
    brace=ram(root,.069,m)
    tube(strut,[-sign*.062,-1.028,.027],[-sign*.18,-1.028,.027],.081,m.dark,10)
  }
  hardware(strut,m);hardware(slider,m)
  const socketA=new T.Vector3(0,-barrel+.154,.11)
  const joint=new T.Vector3(0,0,0),socketB=new T.Vector3(0,0,.103)
  const scissorA=ram(strut,.034,m),scissorB=ram(strut,.034,m)
  const anchor=new T.Vector3()
  return {root,slider,wheels,strut,update(s,dt,view){
    const w=s.wheels?.[index],steer=nose?(s.steer??0):0
    const f=(s.gear??0)*(1-(w?.collapse??s.collapse??0))
    root.visible=f>.009
    contact(s,w,view,steer)
    if(!root.visible)return
    if(nose)strut.rotation.x=(1-f)*Math.PI*.49
    else strut.rotation.z=-sign*(1-f)*Math.PI*.5
    const compression=w?.compression??0
    casing.value.z=Math.min(1.41,Math.sqrt(Math.max(0,compression)/(nose?.143:.194)))
    slider.position.y=-h+compression
    wheels.rotation.x=-(w?.angle??0)
    if(nose)slider.rotation.y=-steer
    anchor.copy(mountB).applyQuaternion(strut.quaternion)
    brace(mountA,anchor)
    socketB.y=slider.position.y+.094
    // The two links fold as the exposed length of the piston decreases.
    const d=(socketA.y-socketB.y)/2
    joint.set(0,(socketA.y+socketB.y)/2,.106+Math.sqrt(Math.max(0,.402**2-d*d)))
    scissorA(socketA,joint);scissorB(joint,socketB)
    for(const light of taxi)light.update(f>.93&&s.phase!=='crash'?1:0)
  }}
}
