import * as T from 'three'
import {mat, mesh, box, rod, patch, canvas, images} from './kit'

const pi = Math.PI
const clamp = x => Math.min(1, Math.max(0,x))
const floor = .67, roof = .958
const ink = '#080e17', porcelain = '#f5f8fa'

// The seam sits at the back. Left and right cheek graphics meet under the chin.
// These UVs are linear in shell height even where the mesh has more crown rings.
function paintwork(team) {
  const {paint, stripe, icon, num} = team
  return canvas(1536,512,(c,w,h)=>{
    c.fillStyle=paint
    c.fillRect(0,0,w,h)
    c.lineJoin='round'
    const ribbon = (points, widths) => {
      const p = new Path2D()
      p.moveTo(...points.slice(0,2))
      for(let i=2;i<points.length;i+=6)p.bezierCurveTo(...points.slice(i,i+6))
      for(const [color,breadth] of widths){
        c.strokeStyle=color
        c.lineWidth=breadth
        c.stroke(p)
      }
    }
    for(let side of [-1,1]){
      c.save()
      c.translate(w/2,0)
      c.scale(side,1)
      c.beginPath()
      c.rect(0,0,w/2,h)
      c.clip()
      // Split pinstripes rise from the jaw to the rear spoiler.
      ribbon([-8,402, 172,404, 242,315, 372,292, 477,272, 625,179, 802,186],
        [[ink,109],[porcelain,100],[ink,90],[stripe,64],[ink,46]])
      ribbon([-10,327, 216,329, 302,201, 502,174, 612,159, 663,87, 802,89],
        [[ink,32],[porcelain,23],[stripe,15]])
      ribbon([-8,478, 139,478, 319,442, 443,429, 620,418, 636,338, 781,338],
        [[ink,72],[stripe,61],[ink,47]])
      ribbon([76,211, 171,104, 251,76, 308,43, 401,-3, 451,-2, 526,-37],
        [[ink,63],[porcelain,51],[stripe,39],[ink,17]])
      ribbon([18,194, 80,115, 146,59, 205,-23], [[porcelain,24],[ink,14]])
      c.fillStyle=ink
      c.beginPath()
      c.moveTo(541,102)
      c.lineTo(578,114)
      c.lineTo(741,53)
      c.lineTo(717,39)
      c.fill()
      for(let j=0;j<4;j++) {
        c.fillStyle = j===0 ? porcelain : stripe
        c.fillRect(543+13*j,216-5*j,7,34)
      }
      c.restore()
    }
    const badge=(x,y,s)=>{
      c.fillStyle=ink
      c.beginPath()
      c.arc(x,y,s*.69,0,2*pi)
      c.fill()
      c.strokeStyle=porcelain
      c.lineWidth=3
      c.stroke()
      c.drawImage(images[icon+'white'],x-s/2,y-s/2,s,s)
    }
    badge(768,99,66)
    for(let side of [-1,1]){
      badge(768+side*458,253,81)
      c.save()
      c.translate(768+side*540,370)
      c.rotate(-side*.18)
      c.font='italic 800 86px Barlow, sans-serif'
      c.textAlign='center'
      c.textBaseline='middle'
      c.lineWidth=12
      c.strokeStyle=ink
      c.strokeText(num,0,0)
      c.fillStyle=porcelain
      c.fillText(num,0,0)
      c.restore()
    }
  })
}

function brow(team){
  // The anti-glare strip and the crown number share one satin decal atlas.
  const map=canvas(1024,512,(c,w)=>{
    const h=80
    c.fillStyle=ink
    c.fillRect(0,0,w,h)
    c.fillStyle=team.paint
    c.fillRect(0,3,w,6)
    c.fillRect(0,h-6,w,4)
    c.fillStyle=porcelain
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='800 55px Inter, sans-serif'
    c.fillText(team.short,512,42,360)
    for(let s of [-1,1]){
      c.drawImage(images[team.icon+'white'],488+s*227,17,48,48)
      c.font='italic 800 47px Barlow, sans-serif'
      c.fillText(team.num,512+371*s,42)
      for(let j=0;j<3;j++){
        c.fillStyle=j===2 ? team.paint : porcelain
        c.fillRect(512+s*(290+j*12)-3,22,6,36)
      }
      c.fillStyle=porcelain
    }
    for(const [radius,color] of [[208,ink],[198,porcelain],[187,team.paint],[169,ink]]){
      c.beginPath()
      c.arc(512,296,radius,0,2*pi)
      c.fillStyle=color
      c.fill()
    }
    c.font='italic 800 275px Barlow, sans-serif'
    c.fillStyle=porcelain
    c.fillText(team.num,509,283,278)
    c.fillStyle=team.paint
    c.fillRect(444,397,136,8)
  })
  return mat(0xffffff,.16,.33,{map})
}

// Negative Z is forward. The lower shell narrows around the jaw, extends at
// the chin and lifts at the rear to clear the collar. r is radial offset.
function skin(a,y,r=0){
  const jaw=clamp((.79-y)/.12), crown=clamp((y-.811)/.147)
  const radius=Math.sqrt(1-crown*crown), c=Math.cos(a)
  const extension=Math.max(0,c)**2*(.014*radius+.013*jaw+.007*Math.sin(pi*jaw))
  return [
    -Math.sin(a)*(.147*radius*(1-.147*jaw*jaw)+r),
    y+.021*(1-c)*jaw*jaw,
    -.018-c*(.165*radius+r)-extension
  ]
}

export function helmet(g,team){
  const enamel = new T.MeshPhysicalMaterial({
    map:paintwork(team),metalness:.25,roughness:.25,clearcoat:.73,clearcoatRoughness:.1
  })
  const glass = new T.MeshPhysicalMaterial({
    color:team.icon==='deepmind'||team.icon==='anthropic'?0x35588d:0xc17a37,
    roughness:.075,metalness:.87,clearcoat:.49,clearcoatRoughness:.07,
    iridescence:.85,iridescenceIOR:1.55,iridescenceThicknessRange:[300,380]
  })
  const gasket = mat('#07090d',.08,.61)
  const titanium = mat('#a3a7af',.91,.21)
  const graphite = mat('#242835',.5,.32)
  const accent = mat(team.paint,.37,.24)
  const cloth = mat('#26262a',.01,.95)
  const face=(m,fn,x,y,flip=false)=>mesh(g,patch(fn,x,y,flip),m)
  const ring=(m,b,t,rb,rt)=>face(m,(u,v)=>skin((u-.5)*2*pi,b+v*(t-b),rb+v*(rt-rb)),52,1)
  // Fitted neck, high collar, cheek pads and chin strap webbing.
  rod(g,cloth,[0,.602,-.002],[0,.755,-.013],.115,.091,24)
  rod(g,gasket,[0,.64,-.011],[0,.686,-.016],.15,.12,26)
  for(let s of [-1,1]){
    const pad=mesh(g,new T.SphereGeometry(1,16,8),cloth,s*.135,.672,-.007)
    pad.scale.set(.047,.043,.12)
    pad.rotation.y=s*.18
    const strap=box(g,gasket,s*.084,.674,-.091,.024,.011,.128)
    strap.rotation.set(-.18,s*.53,-s*.23)
    const buckle=box(g,titanium,s*.063,.668,-.13,.029,.014,.022)
    buckle.rotation.y=s*.53
    box(g,gasket,s*.063,.668,-.13,.019,.015,.013).rotation.y=s*.53
  }

  const shell=face(enamel,(u,v)=>skin((u-.5)*2*pi,roof-(roof-floor)*(1-v)**1.65),56,22)
  const uv=shell.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,1-(1-uv.getY(i))**1.65)
  // Join the normal field at the longitudinal paint seam.
  const norm=shell.geometry.attributes.normal
  for(let i=0;i<=22;i++){
    const j=i*57
    const n=new T.Vector3().fromBufferAttribute(norm,j).add(new T.Vector3().fromBufferAttribute(norm,j+56)).normalize()
    norm.setXYZ(j,n.x,n.y,n.z)
    norm.setXYZ(j+56,n.x,n.y,n.z)
  }
  ring(gasket,.666,.677,.0005,.004)
  ring(graphite,.677,.682,.004,.001)
  ring(gasket,.665,.666,-.036,.001)

  // A single bowed shield sits above a rubber seal. Its changing curvature
  // reflects the circuit across the lens when the camera passes the car.
  const shield=(u,v,margin=0,offset=0)=>{
    const q=2*u-1, t=Math.abs(q)
    const low=.761+.037*t**3+.005*Math.exp(-q*q*27)
    const high=.869-.034*t*t
    const y=low+(high-low)*v+(v*2-1)*margin
    return skin(q*(1.393+margin*7),y,.0085+.0044*Math.sin(pi*v)*(1-.65*t*t)+offset)
  }
  face(gasket,(u,v)=>shield(u,v,.004,-.002),40,8)
  face(glass,(u,v)=>shield(u,v),44,10)
  const decals=brow(team)
  const band=face(decals,(u,v)=>shield(.03+u*.94,.792+.207*v,0,.0013),38,3)
  const bandUV=band.geometry.attributes.uv
  for(let i=0;i<bandUV.count;i++)bandUV.setY(i,1-(1-bandUV.getY(i))*80/512)
  const crest=face(decals,(u,v)=>{
    const point=skin((u-.5)*pi*2,.811+.147*Math.sqrt(1-(v*.41)**2))
    point[1]+=.001
    return point
  },40,8,true)
  const disk=crest.geometry.attributes.uv
  for(let i=0;i<disk.count;i++){
    const a=(disk.getX(i)-.5)*2*pi, r=disk.getY(i)*206
    disk.setXY(i,(512+Math.sin(a)*r)/1024,1-(296+Math.cos(a)*r)/512)
  }
  for(let edge of [0,1]){
    face(graphite,(u,v)=>shield(u,edge+(v-.5)*.029,0,.0012),40,1)
  }
  // Pivot bearings, socket screws, tear-off buttons and side latches.
  for(let s of [-1,1]){
    const bolt=(y,z,x,depth,r,m,segments=14)=>
      rod(g,m,[s*x,y,z],[s*(x+depth),y,z],r,r,segments)
    bolt(.816,-.05,.14,.016,.023,gasket,20)
    bolt(.816,-.05,.155,.003,.018,titanium,20)
    bolt(.816,-.05,.157,.002,.015,graphite,18)
    bolt(.816,-.05,.158,.002,.0085,titanium,12)
    bolt(.816,-.05,.159,.002,.004,gasket,6)
    bolt(.818,-.081,.14,.011,.0056,titanium,10)
    bolt(.818,-.081,.15,.002,.0027,gasket,8)
    bolt(.764,.009,.14,.008,.008,gasket)
    bolt(.764,.009,.147,.002,.005,titanium,8)
    const wing=box(g,graphite,s*.15,.8,-.032,.011,.013,.041)
    wing.rotation.x=.36
    // Visor thumb tabs follow the cheek angle.
    const tab=(u,v,r=0)=>skin(-s*.88+(u-.5)*(.19-.055*v),
      .772+.009*v+.001*Math.cos(u*2*pi),.011+.01*(1-v)+r)
    face(graphite,(u,v)=>tab(u,v),8,2)
    face(accent,(u,v)=>tab(u,0,-v*.009),8,1,true)
    face(titanium,(u,v)=>tab(u,.12+.14*v,.0005),8,1)
    // Raised crown intakes with a recessed mouth and a fine lower lip.
    const scoop=(u,v,h)=>skin(s*(.58+.015*v)+(u-.5)*(.30-.11*v),.895+.036*v,
      .0009+h*(1-.89*v)*Math.sin(pi*u)**.45)
    face(graphite,(u,v)=>scoop(u,v,.012),10,5)
    face(gasket,(u,v)=>scoop(u,0,.012*v),10,2)
    face(accent,(u,v)=>scoop(u,.068+.04*v,.0126),10,1)
    // Twin banks of small vents angled up the jaw.
    for(let k=0;k<3;k++){
      const a=.53+.121*k
      face(gasket,(u,v)=>skin(s*(a+.077*v)+(u-.5)*.073*(.5+Math.sin(pi*v)*.5),
        .698+k*.003+.034*v,.0018),4,4)
    }
  }
  // Wedge-shaped chin duct. The raised graphite ribs catch the low sun.
  const chin=(u,v,lift=0)=>{
    const x=u*2-1
    return skin(x*(.28+.072*v),.7+.042*v+.004*x*x,
      .002+lift+.007*(1-.55*x*x)*v)
  }
  face(graphite,(u,v)=>chin(u,v),16,4)
  face(gasket,(u,v)=>chin(.074+.852*u,.115+.785*v,.0009),14,3)
  for(let i=1;i<=3;i++)face(graphite,(u,v)=>chin(.071+.858*u,.19*i+.09+.06*v,.0022),14,1)
  face(gasket,(u,v)=>chin(u,1,-.008*v),16,1)
  // Rear aerodynamic lip, set below the airbox.
  face(graphite,(u,v)=>skin(pi+(u-.5)*2.06,.847+.026*v+.009*Math.sin(pi*u),
    .001+.011*Math.sin(pi*u)*v),24,3)
  face(accent,(u,v)=>skin(pi+(u-.5)*2.06,.873+.009*Math.sin(pi*u),
    .001+.011*Math.sin(pi*u)*(1-v)),24,1)
}
