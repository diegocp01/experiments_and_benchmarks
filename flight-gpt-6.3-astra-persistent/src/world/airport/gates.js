import * as T from 'three'
import {Frame,ShapeBatch,origin,PI,DEG,GROUND,METAL,GLASS,HANGAR,LAMP,WHITE,SILVER,FRAME,CHARCOAL,ALLOY,RUBBER} from './geometry.js'
import {sizes} from './fleet.js'
import {canvasMap} from '../../util.js'

// Maintenance stairs descend away from the parked fuselage. The tunnel
// runs on paired lifting columns that sit on a steerable, two-wheel drive.
function undercarriage(b,f,wheel,endX,endZ,low){
  const g=f.sub(wheel[0],0,wheel[2])
  b.box(g,0,.491,0,2.84,.331,.791,CHARCOAL)
  b.box(g,0,.689,0,2.311,.149,.837,0xe2ae36)
  for(const side of [-1,1]){
    const bogie=g.sub(side*1.212,.438,0,side*PI*.5)
    b.pod(bogie,[[-.241,.031],[-.24,.487],[.221,.487],[.227,.258]],RUBBER,0,9)
    b.pod(bogie,[[.212,.269],[.248,.093],[.253,.008]],ALLOY,METAL,8)
    const mid=(wheel[1]+.433)*.5
    b.box(g,side*.771,mid,0,.372,wheel[1]-.41,.45,ALLOY,METAL)
    b.box(g,side*.771,mid-.416,0,.493,wheel[1]-.875,.508,FRAME,HANGAR)
  }
  const door=f.sub(endX,0,endZ)
  for(let i=0;i<5;i++)b.box(door,1.711+.143*i,low+1.453,0,.049,3.15,2.736,0x42464a)
  b.box(door,-.04,low+1.136,1.679,2.962,.139,.149,0xe8b432)
  b.box(door,.247,low+1.939,1.716,.085,1.179,.089,SILVER,METAL)
  b.box(door,-1.722,low+1.115,.783,.097,2.179,1.08,0x57656e)
  b.box(door,-1.781,low+1.557,.783,.068,.92,.733,0x22333c)
  const stairs=door.sub(-1.76,0,.793)
  const steps=Math.ceil(low/.241),length=.273*steps
  for(let j=0;j<steps;j++){
    const y=low*(1-j/steps),x=-.273*j
    b.deck(stairs,x,y,0,.274,.842,SILVER,METAL)
    b.face(stairs,[x-.136,y,-.415],[x-.136,y,.415],[x-.136,y-.117,.415],[x-.136,y-.117,-.415],ALLOY)
  }
  for(const z of [-.447,.447]){
    b.beam(stairs,[0,low-.046,z],[-length,.013,z],.108,.156,FRAME,METAL)
    b.beam(stairs,[0,low+.918,z],[-length,.948,z],.065,.069,0xd09d39,METAL)
    for(const p of [0,.48,.95])b.box(stairs,-length*p,low*(1-p)+.419,z,.052,1.04,.052,FRAME,METAL)
  }
}

function bridge(b,services,f,g,ctx){
  const [w,h,len]=sizes[g.size]
  const inUse=g.occupied
  // Door 1L is about five metres aft of the nose. With an empty stand the
  // telescopic tunnel folds back clear of the incoming aircraft's path.
  const startX=g.wide?-15.9:-12.6
  const endX=inUse?-1.87*w-2.34:startX-1.42
  const endZ=inUse?g.lead+4.72*len:14.17
  const low=inUse?3.11*h:4.29
  const high=5.43
  const point=(q,dy=0)=>[startX+q*(endX-startX),high+(low-high)*q+dy,4.16+q*(endZ-4.16)]
  const socket=point(0,0),wheel=point(.88)
  b.box(f,startX,high+1.43,-.45,3.98,3.42,10.25,SILVER,HANGAR)
  b.box(f,startX,high+1.63,-.45,4.07,1.28,10.35,0x52626b,GLASS)
  b.box(f,startX,high*.5,socket[2],1.4,high,1.43,ALLOY)
  b.cylinder(f,startX,high+1.38,socket[2],2.12,3.47,FRAME,HANGAR,7)
  b.box(f,startX,9.567,6.155,3.748,2.564,.093,CHARCOAL)
  for(const [i,j,w,col] of [[0,.56,3.34,WHITE],[.55,1,3.11,SILVER]]){
    b.beam(f,point(i,1.33),point(j,1.33),w,3.26,col,HANGAR)
    b.beam(f,point(i,1.71),point(j,1.71),w+.05,.87,0x627276,GLASS)
  }
  b.box(f,wheel[0],wheel[1]-.39,wheel[2],2.43,.429,1.178,CHARCOAL)
  b.box(f,endX,low+1.41,endZ,3.41,3.39,3.24,FRAME,HANGAR)
  b.box(f,endX+1.71,low+1.44,endZ,1.36,3.12,2.63,CHARCOAL)
  b.box(f,endX,low+1.94,endZ+1.62,1.86,1.17,.18,0x263841)
  b.box(f,endX-.37,low+3.42,endZ,.83,.65,1.45,ALLOY)
  undercarriage(services,f,wheel,endX,endZ,low)
  const a=point(0,2.97),c=point(1,2.97)
  ctx.shade.hull(f,[a,c,[a[0]+2,a[1]-3,a[2]],[c[0]+2,c[1]-3,c[2]]])
  ctx.shade.rect(f,startX,4.18,3.8,3.8,high+2.97)
  ctx.shade.rect(f,wheel[0],wheel[2],2.66,1.124,wheel[1])
  ctx.shade.contact(f,wheel[0],wheel[2],3.12,1.927,1)
  ctx.shade.contact(f,endX-.954,endZ,5.631,4.134,.48)
  if(g.id%3===0)ctx.lights.light(f,endX,low+3.66,endZ+.81,1.17,0xffb948,g.id+.52)
}

function markings(b,f,g){
  const [w,h,len]=sizes[g.size]
  const stop=g.lead+len*4.87
  const tail=g.lead+len*37.6
  const y=GROUND+.028
  const start=tail+15
  b.deck(f,0,y,(start+stop)/2,.29,start-stop,0xd9b34f)
  for(let i=-1;i<2;i++)b.deck(f,0,y+.006,stop+i*1.35,3.1,.26,0xe0be5c)
  for(const s of [-1,1]){
    const x=(17.95*w+1.25)*s
    b.deck(f,x,y,(tail+16)/2,.24,tail-16,0xd26855)
    b.deck(f,(x+s*8)/2,y,14,Math.abs(x)-8,.22,0xd26151)
    b.deck(f,x*.86,y+.003,9,3.8,.24,0xe1daca)
  }
  // Cones and low dollies beside the right cargo doors.
  if(g.occupied){
    for(const [x,z] of [[6.1*w,g.lead+10.12*len],[17.91*w,g.lead+20.31*len],[2.94*w,tail]]){
      b.cylinder(f,x,.325,z,.21,.76,0xfc5e14,0,5,.04)
    }
    const x=8.52*w,z=g.lead+6*len
    b.box(f,x,.51,z,3.55,.64,1.67,ALLOY)
    for(const i of [-1,1])b.box(f,x+i*1.21,.2,z,.63,.54,1.86,RUBBER)
    b.beam(f,[2.09*w,2.28*h,z],[10.71*w,1.06,z],1.41,.5,0x9a9d94)
    b.beam(f,[2.14*w,2.58*h,z],[10.58*w,1.36,z],1.09,.21,0x343c3d)
    b.box(f,x+1.52,1.31,z-1.12,1.42,1.65,1.21,WHITE)
    b.box(f,x+1.52,1.61,z-1.13,1.47,.61,1.27,0x384745)
  }
}

export function mast(b,ctx,f,h,reach=2.98){
  b.box(f,0,.54,0,1.47,1.23,1.47,FRAME)
  b.box(f,0,h*.5,0,.47,h,.47,0x777777,METAL)
  b.box(f,0,h-1.61,0,reach*1.87,1.15,1.14,CHARCOAL)
  const count=reach>3?5:3
  for(let i=0;i<count;i++){
    const x=(i/(count-1)-.5)*reach*1.52
    b.box(f,x,h-1.81,.64,.91,.74,.33,0xffe1ac,LAMP)
    ctx.lights.light(f,x,h-1.89,.91,1.85,0xffe8cb)
  }
  if(h>24)ctx.lights.light(f,0,h+.02,0,2.06,0xff4313,h)
  ctx.shade.hull(f,[[-.4,.01,0],[.4,.01,0],[.46,h,0],[-.46,h,0]])
}

function gateLabels(parent,ctx){
  if(typeof document==='undefined')return
  const numbers={},verts=[],uv=[],indices=[]
  const map=canvasMap(1024,640,c=>{
    c.textAlign='center';c.textBaseline='middle';c.font='bold 46px Arial'
    for(const g of ctx.gates){
      const {letter,id,frame}=g
      const x=(id%8)*128,y=Math.floor(id/8)*64
      c.fillStyle='#222d38';c.fillRect(x,y,128,64)
      c.fillStyle='#ffd264';c.fillRect(x+3,y+3,122,58)
      c.fillStyle='#312719'
      numbers[letter]=(numbers[letter]||0)+1
      c.fillText(letter+numbers[letter],x+64,y+35)
      const start=g.wide?-15.9:-12.6
      const z=6.23,j=verts.length/3
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
        verts.push(...frame.p(start+(a-.5)*3.68,9.01+b*1.81,z))
        uv.push((x+1+126*a)/1024,1-(y+63-62*b)/640)
      }
      indices.push(j,j+1,j+2,j,j+2,j+3)
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
  const signs=new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.FrontSide}))
  signs.name='Concourse gate identifiers'
  parent.add(signs)
}

export function concourses(parent,details,ctx){
  const main=new ShapeBatch(),services=new ShapeBatch()
  for(const g of ctx.gates){
    bridge(main,services,g.frame,g,ctx)
    markings(services,g.frame,g)
    if(g.id%3===1)mast(main,ctx,g.frame.sub(g.wide?28:17.7,0,4.54),20.15+ctx.random()*3.6)
  }
  gateLabels(details,ctx)
  for(const [x,z,a] of [[340,-2016,0],[389,-2265,90],[571,-2066,0],[395,-2285,180],[580,-2320,180],[564,-2658,-90],[566,-2455,-90],[707,-2217,-90],[416,-2460,0],[846,-3791,-70],[736,-3696,160],[372,-3767,-50],[225,-3730,16],[-672,-3282,0],[-902,-3351,-30],[-1271,-3252,27],[-1537,-2629,0]])mast(main,ctx,new Frame(x,0,z,a*DEG),27.1,4.14)
  main.build(parent,ctx.material,'Passenger boarding bridges and high-mast illumination')
  services.build(details,ctx.material,'Stand guidance, loading belts and service equipment')
}
