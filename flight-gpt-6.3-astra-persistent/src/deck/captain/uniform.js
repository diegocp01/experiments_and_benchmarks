import * as T from 'three'
import {mat,mesh,smooth} from '../../util.js'
import {Cut,tau,bell,twill} from './tailor.js'

const upper=.307
const porcelain=0xeeeae6
const axis=new T.Vector3(0,0,1)
const garment=(geometry,material,parent,tag)=>{
  const o=mesh(parent,geometry,material,0,0,0,false)
  o.receiveShadow=true;o.name=tag
  return o
}

function sleeve(sign){
  const g=new Cut()
  const start=sign<0?.059:.033,height=.053
  const cuff=[
    [height+.006,.028,.24],[.003,.028,.26],[0,.029,.56],[-.0005,.031,.91],
    [0,.032,1],[.001,.03245,1],[.0024,.0325,.94],[.003,.0321,.75],
    [.0036,.03245,.93],[.0047,.03265,1],[.022,.033,.99],[.041,.034,.94],
    [height-.004,.0346,.86],[height-.003,.03455,.61],[height-.002,.035,.93],
    [height-.001,.0353,.98],[height,.0353,.93],[height+.0005,.0342,.62],[height,.0315,.37]
  ]
  const placket=sign<0?1.93:1.18
  g.skin(48,cuff.length,(t,i)=>{
    const [z,r,intensity]=cuff[i]
    const a=t*tau,cap=bell((a-placket-.17)/.048)
    const depth=start+z+.0016*Math.cos(a*2.1+sign*.51)-.0014*Math.sin(a)
    const radius=r+.00074*Math.sin(3*a+.72*sign)+.00048*Math.sin(a*7+z*55)-cap*.0013
    const x=Math.cos(a)*radius*.99,y=Math.sin(a)*radius*1.087
    const stitch=(i===7||i===13)&&t<1?.14*Math.sin(t*tau*19):0
    g.point(x,y,depth,3*t,depth*12,porcelain,intensity*(1+stitch-.37*cap))
  })
  const stud=(a,z,r,d,tone,x=0,skew=0)=>{
    const u=new T.Vector3(Math.cos(a),Math.sin(a),0)
    const v=new T.Vector3(-u.y,u.x,0)
    u.multiplyScalar(d).addScaledVector(v,x)
    g.object(new T.CylinderGeometry(r,r*.94,.0017,14),tone,u.x,u.y,z+skew,0,0,a-Math.PI*.5)
  }
  for(const [z,a] of [[start+.026,placket]]){
    stud(a,z,.0059,.0368,0xa39889)
    stud(a,z,.00545,.0377,0xf4ebdc)
    stud(a,z,.00395,.038,0xe2d6c5)
    for(const dx of [-.0012,.0012])for(const dz of [-.0012,.0012])
      stud(a,z,.00066,.0387,0x6a635c,dx,dz)
  }
  // Gather the loose oxford cloth at the placket and inside elbow. Each
  // pleat has a compressed valley, a softer ridge and angular falloff.
  const folds=[
    [.132,.0085,.0064,.011,1.71,.67],[.149,.010,.0048,-.009,.54,1.16],
    [.176,.012,.0045,.013,2.24,1.26],[.195,.011,.003,-.018,-.55,1.1],
    [.226,.014,.0057,.013,1.62,.8],[.238,.009,.0041,-.017,2.67,1.21],
    [.266,.008,.0061,-.016,1.66,1.28],[.279,.011,.0051,.009,.2,1.26],
    [.30,.0135,.0058,-.025,1.47,1.44],[.329,.013,.0051,.021,2.55,1.34],
    [.353,.012,.0048,.02,1.05,1.48],[.397,.017,.004,-.028,-2.77,1.14],
    [.443,.018,.0042,.023,.77,1.10],[.503,.021,.0041,.024,2.22,1.24]
  ]
  const begin=start+height-.0044
  const rows=80
  g.skin(36,rows,(t,i)=>{
    const a=t*tau,u=i/(rows-1)
    const z=begin+(.607-begin)*(.57*u+.43*u*u)
    const edge=smooth(begin,begin+.011,z)
    const rise=smooth(begin,.224,z),arm=smooth(.305,.538,z)
    const l=a+sign*.18*Math.sin(z*25)
    let cut=.031+edge*(.012+.011*rise+.014*arm+.003*Math.cos((z-.277)*33))
    let shade=.46+.54*edge
    let variation=.0017*Math.sin(5*l+.8*Math.sin(7*z))+.0014*Math.cos(3*a+z*17)
    variation+=.0016*Math.sin(9*a+4*z+sign)*bell((z-begin-.02)/.046)
    const seam=bell((a-placket+.14*Math.sin(z*9))/.089)*bell((z-begin)/.094)
    variation-=.0035*seam;shade-=.289*seam
    for(let [at,width,power,lean,peak,extent] of folds){
      const theta=sign*(a-Math.PI*.5)+Math.PI*.5-peak
      const d=(z-at+lean*Math.sin(theta+.34*sign)+.002*Math.cos(3*theta))/width
      const factor=bell(2*Math.sin(theta*.5)/extent)
      variation+=power*factor*(.68*bell(d-.87)-.93*bell(d+.49))
      shade-=.255*factor*bell(d+.5)
    }
    cut=(cut+variation*edge)*Math.sqrt(1-smooth(.543,.607,z))
    const hue=porcelain
    g.point(cut*Math.cos(a),cut*Math.sin(a)*1.055,z+.0018*Math.sin(l*2)*edge,4*t,12*z,hue,
      shade*(.86+.14*Math.sin(a))*(1-.13*arm))
  })
  return g.finish()
}

export function sleeves(root,mats){
  const cloth=twill()
  return {cloth,arm(sign,cuff){
    const m=mat(0xffffff,.79,.018,{map:cloth,bumpMap:cloth,bumpScale:.00013,vertexColors:true})
    const bend=new T.Matrix3(),length=new T.Vector2()
    m.onBeforeCompile=shader=>{
      shader.uniforms.elbow={value:bend};shader.uniforms.sizes={value:length}
      shader.vertexShader='uniform mat3 elbow; uniform vec2 sizes;\n'+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
          float upper=smoothstep(.209,.329,position.z);
          objectNormal=mix(objectNormal,elbow*objectNormal,upper);`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          float dz=position.z-.269;
          vec3 upperPos=elbow*vec3(position.xy,dz*sizes.y);
          vec3 lowerPos=vec3(position.xy, dz+(sizes.x-.269)*(smoothstep(.103,.30,position.z)-1.));
          transformed=vec3(0.,0.,sizes.x)+mix(lowerPos,upperPos,upper);`)
    }
    const o=garment(sleeve(sign),m,cuff,sign<0?'Captain left sleeve':'Captain right sleeve')
    o.frustumCulled=false
    const dir=new T.Vector3(),q=new T.Quaternion(),rotation=new T.Matrix4()
    return {mesh:o,update(p,e,s){
      const U=dir.subVectors(s,e).length()
      dir.normalize().applyQuaternion(q.copy(cuff.quaternion).invert())
      q.setFromUnitVectors(axis,dir)
      bend.setFromMatrix4(rotation.makeRotationFromQuaternion(q))
      length.set(e.distanceTo(p),U/upper)
    }}
  }}
}
