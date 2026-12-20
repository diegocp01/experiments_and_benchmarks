// Seven luminous bars recessed into dark smoked glass. Keeping a faint
// trace of the unlit elements makes the counter read as hardware at 4×.
import {canvasMap,mesh} from '../util.js'
import * as T from 'three'

const segments={
  '0':63,'1':6,'2':91,'3':79,'4':102,'5':109,'6':125,
  '7':7,'8':127,'9':111,'-':64,' ':0
}
function digit(c,ch,x){
  c.save()
  c.translate(x,0);c.transform(1,0,-.041,1,0,0)
  const mask=segments[ch]||0
  const parts=[[0,-22,0],[12,-11,1],[12,11,1],[0,22,0],[-12,11,1],[-12,-11,1],[0,0,0]]
  for(const [i,[u,v,vertical]] of parts.entries()){
    c.save();c.translate(u,v)
    if(vertical)c.rotate(Math.PI/2)
    const lit=mask&(1<<i)
    c.fillStyle=lit?'#ffeac5':'#2a2523'
    const half=vertical?10.3:11.3
    c.beginPath();c.moveTo(-half,0)
    c.lineTo(-half+3.04,-3.04);c.lineTo(half-3.04,-3.04);c.lineTo(half,0)
    c.lineTo(half-3.04,3.04);c.lineTo(-half+3.04,3.04);c.closePath();c.fill()
    c.restore()
  }
  c.restore()
}

export function counters(mount,cols){
  const colsN=cols.length,w=288,h=94
  const map=canvasMap(colsN*w,h,()=>{})
  const c=map.image.getContext('2d'),xyz=[],uv=[],idx=[]
  cols.forEach(([x],i)=>{
    const n=xyz.length/3,half=i===3||i===4?.0382:.0322
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      xyz.push(x+(u*2-1)*half,.032+(v*2-1)*.00982,.01016)
      uv.push((i+u)/colsN,v)
    }
    idx.push(n,n+1,n+2,n,n+2,n+3)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  const m=new T.MeshBasicMaterial({map})
  m.color.setScalar(1.16)
  const o=mesh(mount,g,m,0,0,0,false)
  o.name='Autoflight segmented readouts'
  const last=[]
  return numbers=>{
    let repaint=false
    for(const [i,value] of numbers.entries()){
      if(last[i]===value)continue
      repaint=true;last[i]=value
      c.save();c.translate((i+.5)*w,h*.5)
      const shade=c.createLinearGradient(-8,-45,8,45)
      shade.addColorStop(0,'#141519');shade.addColorStop(.15,'#1f2024')
      shade.addColorStop(.48,'#101316');shade.addColorStop(1,'#080a0e')
      c.fillStyle=shade;c.fillRect(-w*.5,-h*.5,w,h)
      c.strokeStyle='#6962544a';c.lineWidth=2
      c.beginPath();c.moveTo(-w*.45,-h*.326);c.lineTo(w*.45,-h*.34);c.stroke()
      const count=i===3||i===4?5:3
      const str=value.padStart(count,' ')
      const step=Math.min(43,237/str.length)
      c.scale((i===3||i===4?1.05:1.24)*Math.min(step/42,1),1.276)
      for(let j=0;j<str.length;j++)digit(c,str[j],(j-.5*(str.length-1))*step)
      c.restore()
    }
    if(repaint)map.needsUpdate=true
  }
}
