import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mat,mesh,smooth} from '../../util.js'
import {Cut,bell,tau} from './tailor.js'

const V=(...p)=>new T.Vector3(...p)
const ivory=0xeeeae6
const chest=[
  // y, transverse half width, shirtfront, back
  [-.662,.138,-.085,.114],[-.614,.157,-.113,.102],
  [-.581,.16,-.12,.108],[-.549,.167,-.102,.121],[-.514,.16,-.089,.132],
  [-.47,.163,-.063,.152],[-.427,.161,-.04,.155],[-.365,.169,-.016,.157],
  [-.30,.183,.002,.154],[-.246,.194,.014,.155],[-.193,.201,.026,.16],
  [-.165,.182,.043,.166],[-.141,.159,.073,.164],
  [-.125,.101,.098,.154],[-.105,.067,.105,.157],[-.089,.044,.125,.152]
]
function shape(y){
  let n=1
  while(n<chest.length-1&&chest[n][0]<y)n++
  const lo=chest[n-1],hi=chest[n],t=(y-lo[0])/(hi[0]-lo[0])
  return lo.map((a,i)=>a+(hi[i]-a)*t)
}
const surface=(x,y)=>{
  const [,w,f,b]=shape(y)
  return (f+b)*.5-(b-f)*.5*Math.sqrt(Math.max(0,1-x*x/(w*w)))
}
function web(g,points,width,metal=false){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
  const guide=V(0,1,.22)
  const across=V(),up=V()
  const edge=[-.5,-.49,-.445,-.415,-.35,-.287,.287,.35,.415,.445,.49,.5]
  const level=[.52,.7,1.1,.62,.92,.83,.83,.92,.62,1.1,.7,.52]
  const rows=32
  g.skin(edge.length-1,rows,(u,j)=>{
    const t=j/(rows-1),k=Math.round((edge.length-1)*u)
    const centre=path.getPoint(t),forward=path.getTangent(t)
    across.crossVectors(forward,guide).normalize()
    up.crossVectors(across,forward).normalize()
    centre.addScaledVector(across,width*edge[k]).addScaledVector(up,.0015*level[k])
    g.point(...centre.toArray(),u*.53,t*4.18,metal?0x9a9588:0x343a41,level[k]*smooth(-.02,.37,t))
  },false)
}

export function seated(root,cloth){
  const suit=new Cut(),fasteners=new Cut()
  const rows=64
  suit.skin(54,rows,(t,i)=>{
    const y=-.66+.567*i/(rows-1),[,w,f,b]=shape(y)
    const a=t*tau,mid=(b+f)*.5
    const fold=.002*Math.sin(67*y+6*a)+.0019*Math.sin(9*a+y*31)
    const y0=y+.0029*Math.sin(4*a+11*y)
    const x=(w+fold)*Math.sin(a),z=mid-(mid-f+fold)*Math.cos(a)
    const pleat=bell((y+.516)/.056)*(.006*Math.sin(112*y-4*a)+.003*Math.sin(78*y+7*a))
    const strap=.025+.104*Math.sin(1.5*smooth(-.56,-.128,y))
    const shadow=.39*bell((Math.abs(x)-strap)/.038)
    const shade=(.22+.52*smooth(-.66,-.402,y))*(1-shadow)*(1-.52*smooth(-.20,-.10,y))
    suit.point(x,y0,z+pleat,t*12,y*12,ivory,shade*(1-.21*bell(x/.047)))
  },true,true)
  // Navy tie with a pressed centre fold and an unobtrusive diagonal stripe.
  suit.skin(20,64,(t,i)=>{
    const y=-.548+.412*i/63+.032*Math.abs(t-.5)*2*smooth(5,0,i)-t*.018*smooth(0,6,i)
    const x=(t-.5)*(.075-.042*smooth(-.504,-.148,y))+.011*Math.sin(y*8+.98)
    const z=surface(x,y)-.011-.003*Math.sin(t*Math.PI)-.004*Math.cos(y*13)
    const color=i%7===0?0x364455:0x14202c
    suit.point(x,y,z,t,y*10,color,.83+.16*Math.sin(t*Math.PI))
  },false,true)
  // Close the waistband under the buckle, with dark wool in the trouser fold.
  suit.object(new T.SphereGeometry(1,20,12).scale(.128,.052,.112),0x11161e,0,-.682,-.127)
  // The tie knot nestles between the two leaves of a pressed spread collar.
  suit.object(new T.CylinderGeometry(.028,.017,.043,8).scale(1,1,.72),
    0x152233,-.001,-.144,.063,.79,0,.016)
  suit.object(new T.SphereGeometry(1,24,14).scale(.058,.028,.036),0x101216,0,-.105,.14)
  for(const sign of [-1,1]){
    suit.skin(12,16,(t,j)=>{
      const v=j/15,tip=.012+.049*t
      const x=sign*(tip*(1-v)+.055*v)
      const y=-.118-.017*t-v*.073
      const z=surface(x,y)-.005-(1-v)*(.012+.008*(1-t))-.009*bell((v-.08)/.24)
      suit.point(x,y,z,t*.58,v*.93,ivory,(t<.04||t>.96?.58:.82)*(.69+.31*v))
    },false,sign>0)
    suit.skin(28,17,(u,j)=>{
      const tilt=Math.PI*(j/16-.5),radius=Math.cos(tilt),angle=tau*u
      const x=sign*(.172+.075*Math.sin(angle)*radius)
      const y=-.201+.067*Math.sin(tilt),z=.094-.068*Math.cos(angle)*radius
      suit.point(x,y,z,u*4,j*.22,ivory,.74-.21*smooth(.2,1,Math.sin(tilt)))
    },true,sign>0)
    // Buckle straps lie over the trouser waistband, disappearing behind
    // the bolsters. The webbing selvedges catch light all along the strap.
    web(suit,[[sign*.214,-.733,.062],[sign*.196,-.665,-.061],
      [sign*.158,-.601,-.104],[sign*.106,-.571,-.133],
      [sign*.054,-.563,-.153],[sign*.017,-.562,-.156]],.049)
    // Shoulder restraints and the four bars on the epaulettes.
    suit.skin(10,42,(u,j)=>{
      const t=j/41,across=u-.5
      const y=-.55+.419*t+across*.013
      const x=sign*(.025+.092*Math.sin(1.63*t)+.044*across)
      const shade=[.38,.78,.53,.81,.86,.84,.84,.81,.53,.78,.38][Math.round(10*u)]
      let z=surface(x,y)-.013-.005*Math.cos(across*Math.PI)
      z-=.044*(1-smooth(0,.27,t))+.009*smooth(.68,.91,t)
      suit.point(x,y,z,u*.35,t*7.1,0x3d4145,shade)
    },false,sign>0)
    // A bound edge and separate gold braid sit proud of the shoulder.
    // Taper the board into the cloth at the collar and sleeve seam.
    const board=(x,t)=>-.114-.01*smooth(.09,.165,x)-.028*smooth(.182,.237,x)-.018*t*t
    const rank=(start,width,rise,color)=>{
      suit.skin(18,10,(u,j)=>{
        const x=start+u*width,t=j/9-.5
        const z=.091+.047*t
        const y=board(x,t)+rise
        suit.point(sign*x,y,z,u,t,color,.79-.26*t*t)
      },false,sign>0)
    }
    rank(.081,.141,0,0x101925)
    for(const edge of [-1,1]){
      suit.skin(1,25,(u,j)=>{
        const x=.081+.141*j/24,t=edge*.5
        const inset=smooth(.081,.133,x)
        suit.point(sign*x,board(x,t)-u*(.0016+.014*inset),.091+(.047-.003*u)*t,u,j*.1,0x121a25,.72-.38*u)
      },false,sign*edge<0)
    }
    suit.skin(10,4,(u,j)=>{
      const t=u-.5,x=.222+.001*j
      suit.point(sign*x,board(x,t)-j*.006,.091+.047*t,u,j*.1,0x101924,.78-.096*j)
    },false,sign<0)
    for(let k=0;k<4;k++)rank(.145+k*.017,.0105,.0015,0xc4a062)
    fasteners.object(new T.CylinderGeometry(.0061,.0066,.0017,18),0x635031,sign*.096,-.113,.091)
    fasteners.object(new T.SphereGeometry(1,14,7).scale(.0059,.00168,.0059),
      0xc2a05d,sign*.096,-.1124,.091)
  }
  // The release sits at the intersection of both lap belts. Flanges visible
  // beside the round turn handle are the two load-bearing metal tongues.
  for(const s of [-1,1]){
    fasteners.object(new RoundedBoxGeometry(.047,.009,.036,1,.002),0x8a8e92,s*.036,-.554,-.157,.42)
    fasteners.object(new RoundedBoxGeometry(.011,.011,.044,1,.002),0x34393f,s*.054,-.552,-.157,.42)
  }
  for(const [dy,r,h,tone] of [[0,.034,.016,0x242831],[.009,.032,.004,0x989a98],[.012,.029,.005,0x363b41],[.016,.026,.006,0x555960]])
    fasteners.object(new T.CylinderGeometry(r,r,h,32),tone,0,-.554+dy,-.16-dy*.51,-.464)
  fasteners.object(new RoundedBoxGeometry(.046,.006,.013,2,.0025),0xd4d1bf,0,-.534,-.171,-.462)
  const shirt=mat(0xffffff,.79,.022,{map:cloth,bumpMap:cloth,bumpScale:.00015,vertexColors:true,side:T.DoubleSide})
  const trim=mat(0xffffff,.42,.47,{vertexColors:true})
  for(const [geo,m,label] of [[suit,shirt,'Captain shirt and harness'],[fasteners,trim,'Captain harness latch']]){
    const obj=mesh(root,geo.finish(),m,0,0,0,false)
    obj.receiveShadow=true;obj.name=label
  }
}
