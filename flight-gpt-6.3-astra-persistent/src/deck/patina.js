// The grain in the enamel is painted at actual feature scale. Most of it
// disappears at the normal seat position. Larger contact marks, press lines
// and small paint losses stay visible in grazing light.
import {rng} from '../util.js'

export function wornPlate(c,img,scale){
  const random=rng(93621)
  const w=img.width,h=img.height
  const mm=scale*.001
  const smudge=(x,y,a,b,colour)=>{
    c.save();c.translate(x,y);c.scale(a,b)
    const shade=c.createRadialGradient(0,0,0,0,0,1)
    shade.addColorStop(0,colour);shade.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore()
  }
  for(let n=0;n<88;n++){
    const x=random()*w,y=random()*h
    smudge(x,y,mm*(21+183*random()),mm*(4+96*random()),n%2?'#1a172019':'#cec3af0b')
  }
  for(let n=0;n<w*h/1602;n++){
    const x=w*random(),y=h*random(),a=6.28*random(),len=mm*(.55+random()**7*20)
    c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len)
    c.strokeStyle=n%3?'#d8d2c733':'#10141c92';c.lineWidth=mm*(.066+.43*random()**3);c.stroke()
  }
  for(let i=0;i<2;i++){
    const y=(i?.999:.001)*h
    for(let k=0;k<w/(mm*4);k++){
      c.fillStyle=k%2?'#e0c59c66':'#05070b77'
      c.fillRect(w*random(),y+(random()-.5)*mm*1.53,mm*(.31+2.6*random()**3),mm*random()*.88)
    }
  }
}
export function stamped({line,rect,c},x,y,w,h,seed=11){
  const r=rng(seed)
  rect(x,y-.0013,w+.0028,h+.0028,'#090e13')
  rect(x,y,w,h,'#6b717c')
  rect(x,y-.0005,w-.0019,h-.0028,'#484f5b')
  for(const s of [-1,1]){
    const u=x+s*(w/2-.0011),v=y+s*(h/2-.0013)
    line(u,y-h/2+.002,u,y+h/2-.002,s<0?'#bcbcb9a0':'#101519aa',.00095)
    line(x-w/2+.001,v,x+w/2-.001,v,s>0?'#a7a49d94':'#080e12ba',.0008)
    for(let k=0;k<Math.ceil(w/.006);k++){
      const a=(r()-.5)*.97*w,b=v+(r()-.5)*.0021
      line(x+a,b,x+a+.0004+r()**3*.006,b-.00021,k%3?'#1c222846':'#e2d5c479',.00066)
    }
  }
  const g=c.createLinearGradient(0,-y-h/2,0,-y+h/2)
  g.addColorStop(0,'#0e182b20');g.addColorStop(.28,'#ccb99a08')
  g.addColorStop(.77,'#adadab14');g.addColorStop(1,'#02050b42')
  rect(x,y,w-.004,h-.003,g)
}
export function contact({c,rect},x,y,w,h){
  c.save();c.translate(x,-y);c.scale(w,h)
  const g=c.createRadialGradient(0,0,.04,0,0,1)
  g.addColorStop(0,'#060a0fe8');g.addColorStop(.41,'#080c1295')
  g.addColorStop(.68,'#070a0f33');g.addColorStop(1,'#080e1400')
  rect(0,0,2,2,g);c.restore()
}
