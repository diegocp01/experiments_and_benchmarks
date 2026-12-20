import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group} from '../parts.js'
import {mat,mesh,canvasMap} from '../../util.js'
import {Cut,tau} from './tailor.js'

function watchDial(){
  return canvasMap(384,384,c=>{
    c.translate(192,192)
    const sunburst=c.createRadialGradient(-23,-64,31,0,0,198)
    sunburst.addColorStop(0,'#1d303a');sunburst.addColorStop(.72,'#0a161e');sunburst.addColorStop(1,'#172533')
    c.fillStyle=sunburst;c.fillRect(-192,-192,384,384)
    const circle=(r,color,w)=>{
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
    }
    circle(187,'#ab9d87',3);circle(164,'#6b7372',1.2);circle(127,'#435053',1)
    c.textAlign='center';c.textBaseline='middle'
    for(let i=0;i<60;i++){
      const a=i*tau/60
      c.save();c.rotate(a)
      c.fillStyle=i%5?'#c0b99e':'#ede8cc'
      if(i%5)c.fillRect(-1.1,-181,2.2,10)
      else c.fillRect(-4.5,-181,9,21)
      c.restore()
      if(i%5===0){
        c.fillStyle='#e6e7d2';c.font='600 29px Arial'
        c.fillText(String(i/5||12),142*Math.sin(a),-142*Math.cos(a))
      }
    }
    c.fillStyle='#d8af74'
    for(const s of [-1,1])for(let i=0;i<3;i++)c.fillRect(s*8,-88+i*4,s*(18-4*i),2)
    c.beginPath();c.arc(0,-84,5,0,tau);c.fill()
    c.font='bold 14px Arial';c.fillStyle='#d7d7c3';c.fillText('P A C I F I C',0,-63)
    c.font='12px Arial';c.fillStyle='#b4c3bc';c.fillText('U T C',0,76)
    c.font='10px Arial';c.fillText('AUTOMATIC',0,92)
  })
}

export function wristwatch(cuff){
  const centre=group(cuff,0,0,.033)
  centre.rotation.z=.21
  const steel=new Cut(),band=new Cut()
  const edge=[[-.011,.0011],[-.0107,.0026],[-.0099,.003],[-.0087,.0031],[-.0083,.00289],
    [-.0079,.0031],[0,.0035],[.0079,.0031],[.0083,.00289],[.0087,.0031],[.0099,.003],[.0107,.0026],[.011,.0011]]
  band.skin(48,edge.length,(u,j)=>{
    const [z,r]=edge[j],a=tau*u
    band.point((.0264+r)*Math.cos(a),(.0292+r)*Math.sin(a),z,u*2,z*16,
      j===4||j===8?0x725539:0x312726)
  })
  const profile=[[.012,.028,0x493a2f],[.0198,.028,0x696965],[.021,.0288,0x939792],
    [.0214,.032,0xc9c4b8],[.021,.034,0x8b8884],[.0219,.035,0x504c45],
    [.0215,.0362,0xd4d0be],[.0205,.0372,0xa19d93],[.0198,.0378,0x51545a],
    [.0183,.0378,0x282c32],[.0174,.0377,0xe4dac7],[.017,.0372,0xc9bba4],[.0167,.0367,0x28292c]]
  steel.skin(64,profile.length,(u,i)=>{
    const [r,h,color]=profile[i],a=u*tau
    steel.point(r*Math.cos(a),h,r*Math.sin(a),u,h,color)
  },true,true)
  for(const s of [-1,1]){
    for(const k of [-1,1])steel.object(new RoundedBoxGeometry(.009,.005,.0038,1,.001),
      0xb0aca3,.0169*s,.0289,k*.0122,0,0,-s*.31)
    steel.object(new T.CylinderGeometry(.0021,.0021,.023,12),0x8b7761,s*.021,.023,0,Math.PI*.5)
  }
  steel.object(new T.CylinderGeometry(.0035,.0035,.0041,24),0xbebdb8,0,.032,-.022,Math.PI*.5)
  for(const [g,m] of [
    [steel.finish(),mat(0xffffff,.27,.78,{vertexColors:true})],
    [band.finish(),mat(0xffffff,.54,.06,{vertexColors:true})],
    [new T.CircleGeometry(.0171,56).rotateX(-Math.PI*.5).translate(0,.03685,0),
      mat(0xffffff,.25,.13,{map:watchDial()})]
  ]){
    const obj=mesh(centre,g,m,0,0,0,false)
    obj.name='Captain watch'
    obj.receiveShadow=true
  }
  // All three hands share one draw. Update the vertex positions on the CPU
  // from simulation time, matching both UTC clocks through pauses and replay.
  const sweep=new Cut()
  for(const [i,len,w] of [[0,.009,.0013],[1,.0136,.00091],[2,.0157,.00039]]){
    sweep.object(new T.BoxGeometry(w,.00011,len+.002),i===2?0xec7133:0xf4e8cb,
      0,.037+i*.00016,.001-len*.5)
  }
  const hands=sweep.finish(),p=hands.attributes.position,base=p.array.slice()
  const hand=mesh(centre,hands,new T.MeshBasicMaterial({vertexColors:true}),0,0,0,false)
  hand.name='Captain UTC'
  return t=>{
    const seconds=t+23*3600+53*60+42
    for(let i=0;i<3;i++){
      const a=seconds*tau/[43200,3600,60][i],c=Math.cos(a),s=Math.sin(a)
      for(let j=24*i;j<24*(i+1);j++){
        const x=base[3*j],z=base[3*j+2]
        p.setX(j,c*x-s*z);p.setZ(j,s*x+c*z)
      }
    }
    p.needsUpdate=true
  }
}
