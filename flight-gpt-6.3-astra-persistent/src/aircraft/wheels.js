import * as T from 'three'
import {batch,group,mesh,grid,tube,box,paint,tau,texture,mix,smooth} from './geometry.js'
import {painter} from './finish.js'

// The small metal parts share one draw per moving link. Paint varies per
// vertex, and rubber and the polished oleo remain separate materials.
export function hardware(root,m){
  if(!m.castMetal)m.castMetal=paint(0xffffff,.49,.415,{vertexColors:true})
  for(const part of root.children) {
    if(!part.isMesh || part.material.map || part.material===m.rubber || part.material===m.castMetal)continue
    const N=part.geometry.attributes.position.count
    const color=part.material.color,colors=new Float32Array(N*3)
    for(let i=0;i<N;i++)color.toArray(colors,3*i)
    part.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    part.material=m.castMetal
  }
  batch(root)
}

function tireCoating(m){
  if(m.tirePaint)return m.tirePaint
  const marks=texture(768,1024,(c,w,h)=>{
    const {random,speckle,line,text}=painter(c,13594)
    c.fillStyle='#272828';c.fillRect(0,0,w,h)
    const g=c.createLinearGradient(0,0,w,0)
    for(const [u,k] of [[0,'#111215'],[.08,'#1e2021'],[.21,'#232325'],[.27,'#444343'],[.44,'#3a3b3d'],[.59,'#3c3b38'],[.74,'#3a3936'],[.81,'#222224'],[1,'#151517']])g.addColorStop(u,k)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(const x of [30,104,161,w-30,w-104,w-161]){
      line(x,0,x,h,'#141414',4)
      line(x+2,0,x+2,h,'#292a2b',2)
    }
    for(let k=0;k<370;k++){
      const x=204+random()*353
      line(x,0,x,h,random()>.5?'#0c0c0d27':'#f4f2f118',.3+random()*1.71)
    }
    for(const x of [65,w-65]){
      c.save();c.translate(x,0);c.rotate(Math.PI*.5)
      text(223,6,'RADIAL',32,'#121619')
      text(225,8,'RADIAL',32,'#39393a')
      text(593,7,'AIR     20 PLY',21,'#353537')
      text(859,4,'TUBELESS',14,'#353537')
      c.fillStyle='#b98445';c.beginPath();c.arc(31,0,7,0,tau);c.fill()
      c.restore()
    }
    speckle(w,h,15000)
  })
  return m.tirePaint=paint(0xffffff,.015,.84,{map:marks,roughnessMap:m.finish})
}

export function wheelSet(slider,m,nose,r){
  const wheels=group(slider),rim=group(wheels)
  wheels.name=nose?'Nose wheel pair':'Main wheel pair'
  const half=nose?.117:.216, offset=nose?.21:.337
  const tire=tireCoating(m).clone(),rimRadius=nose?.1905:.254
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  const casing={value:new T.Vector3(r,offset,0)}
  for(const material of [tire,depth]){
    material.onBeforeCompile=shader=>{
      shader.uniforms.casing=casing
      shader.vertexShader='uniform vec3 casing;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        // World vertical in the rotating tire's own frame. The patch stays
        // underneath the axle as the tread, sidewall and lettering roll by.
        vec3 up=vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y);
        float clearance=dot(up,position)+casing.x;
        float flatten=1.-smoothstep(.052,.37,clearance/casing.x);
        float squash=min(clearance,flatten*casing.z*casing.x*.078);
        transformed-=up*squash;
        float width=position.x-sign(position.x)*casing.y;
        transformed.x+=width*casing.z*flatten*.145;
      `)
    }
    material.customProgramCacheKey=()=> 'loaded-tire'
  }
  const R=rimRadius/r
  // Grooves run continuously round the tire. Width and radius are measured
  // at the tread, never from a bounding box or a visual offset.
  const cross=[[-.97,R],[-1,.63],[-.99,.762],[-.94,.852],[-.855,.93],[-.756,.982],[-.686,.996]]
  for(const g of [-.482,-.16,.16,.482])cross.push([g-.045,1],[g-.032,.966],[g+.032,.966],[g+.045,1])
  for(const [x,y] of cross.slice(0,7).reverse())cross.push([-x,y])
  for(const side of [-1,1]){
    const x=side*offset
    const radial=(p,v,a)=>[x+half*p,r*v*Math.cos(a),r*v*Math.sin(a)]
    const geom=grid(cross.length-1,60,(u,v,i)=>{
      const [px,py]=cross[i]
      return [...radial(px,py,v*tau),u,v]
    },true)
    mesh(wheels,geom,tire).customDepthMaterial=depth
    // Wheel hub lip, concave dish and bolt circle.
    const lip=[[.97,1],[1.013,1.067],[1.029,1.015],[1.013,.918],[.855,.895],[.763,.795],[.734,.746],[.738,.536],[.853,.434],[1.017,.407],[1.052,.326],[1.07,0]]
    mesh(rim,grid(lip.length-1,28,(u,v,i)=>{
      const [p,d]=lip[i]
      return radial(p*side,d*R,v*tau)
    },side>0),m.white)
    tube(rim,[x-half*.677,0,0],[x+half*.677,0,0],rimRadius*.959,m.titanium,24)
    tube(rim,[x+side*half*.902,0,0],[x+side*half*1.108,0,0],rimRadius*.292,m.titanium,22)
    tube(rim,[x+side*half*1.089,0,0],[x+side*half*1.128,0,0],rimRadius*.251,m.aluminium,22,rimRadius*.207)
    tube(rim,[x+side*half*1.118,0,0],[x+side*half*1.142,0,0],rimRadius*.132,m.dark,6)
    tube(rim,[x+side*half*1.14,0,0],[x+side*half*1.15,0,0],rimRadius*.088,m.titanium,9)
    // Recesses and vents are inset from the polished retaining ring.
    for(let j=0;j<6;j++){
      const y=rimRadius*.498*Math.cos(j*tau/6+.34),z=rimRadius*.498*Math.sin(j*tau/6+.34)
      tube(rim,[x+side*half*.741,y,z],[x+side*half*.845,y,z],rimRadius*.071,m.titanium,7)
      tube(rim,[x+side*half*.835,y,z],[x+side*half*.849,y,z],rimRadius*.046,m.black,7)
    }
    const bolts=nose?10:12
    for(let j=0;j<bolts;j++){
      const a=j*tau/bolts+.12
      const y=rimRadius*.697*Math.cos(a),z=rimRadius*.697*Math.sin(a)
      tube(rim,[x+side*half*.727,y,z],[x+side*half*.81,y,z],rimRadius*.109,m.dark,7)
      tube(rim,[x+side*half*.805,y,z],[x+side*half*.861,y,z],rimRadius*.067,m.aluminium,6)
    }
    if(!nose) {
      const a=x-side*half*.965
      tube(rim,[x,0,0],[a-side*.045,0,0],rimRadius*.918,m.dark,24)
      tube(rim,[a-side*.052,0,0],[a-side*.074,0,0],rimRadius*.731,m.titanium,16)
      for(let j=0;j<8;j++){
        const y=rimRadius*.743*Math.cos(j*tau/8),z=rimRadius*.743*Math.sin(j*tau/8)
        tube(rim,[a,y,z],[a-side*.061,y,z],.04,m.black,6)
      }
    }
  }
  hardware(rim,m);batch(wheels)
  // Rigid batching merges both sidewalls. Preserve their deformation
  // material in the directional shadow pass as well.
  for(const part of wheels.children)if(part.isMesh)part.customDepthMaterial=depth
  return {wheels,offset,half,casing}
}

let contactMap
export function contactShadow(parent,offset,half,r){
  if(!contactMap)contactMap=texture(128,128,(c,w,h)=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64)
    grad.addColorStop(0,'rgba(15,13,18,1)')
    grad.addColorStop(.23,'rgba(15,13,18,.94)')
    grad.addColorStop(.48,'rgba(15,13,18,.518)')
    grad.addColorStop(1,'rgba(15,13,18,0)')
    c.fillStyle=grad;c.fillRect(0,0,w,h)
  })
  const shadow=group(parent),mat=new T.MeshBasicMaterial({map:contactMap,transparent:true,opacity:.76,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
  shadow.name='Wheel contact'
  for(const sign of [-1,1]){
    const p=mesh(shadow,new T.PlaneGeometry(half*5.18,r*2.68),mat,sign*offset)
    p.rotation.x=-Math.PI/2;p.castShadow=p.receiveShadow=false
  }
  batch(shadow)
  shadow.children[0].renderOrder=1
  const angles=new T.Euler(0,0,0,'YXZ'),q=new T.Quaternion()
  return (s,w,view,steer)=>{
    const gap=w?.gap??8
    shadow.visible=gap<.91 && s.surfaceHeight>-2 && s.gear>.92 && (w?.collapse??s.collapse??0)<.28 && (view==='chase'||view==='cinematic')
    if(!shadow.visible)return
    mat.opacity=.81*(1-smooth(Math.max(0,gap)/.91))**3
    angles.set(s.pitch,-s.heading,-s.bank)
    q.setFromEuler(angles).invert()
    shadow.position.set(w.x-s.x,.026+s.surfaceHeight-s.y,w.z-s.z).applyQuaternion(q)
    angles.set(0,-s.heading-steer,0)
    shadow.quaternion.setFromEuler(angles).premultiply(q)
  }
}
