import * as T from 'three'
import {texture,paint,randomSequence,mix,smooth,tau} from './geometry.js'
import {painter,bird,rolledTexture} from './finish.js'

export const slatBounds=[1.65,2.34,5.47,6.31,8.87,11.42,14.03,16.53,17.05]

export const spoilerBounds=[2.24,4.65,6.26,8.62,10.95,13.3]

// The alloy rolls on separate tooling and weathers in individual panels.
// Encode the local slope and polish in the same channels as the cowl's
// surface finish so they move through the sun with the articulated sheet.
function slatPolish(){
  const w=1536,h=96,rgba=new Uint8ClampedArray(w*h*4)
  const random=randomSequence(857236)
  const samples=Float32Array.from({length:1024},()=>random()-.5)
  function band(t){
    const i=Math.floor(t),v=t-i
    return mix(samples[i&1023],samples[(i+1)&1023],v*v*(3-2*v))
  }
  const panels=[.812,.591,.729,.814,.619,.766,.601,.721]
  let k=0
  for(let i=0;i<w;i++){
    const u=(i+.5)/w,x=1.65+u*15.4
    if(x>slatBounds[k+1])k++
    const t=(x-slatBounds[k])/(slatBounds[k+1]-slatBounds[k])
    const fade=Math.exp(-16*Math.min(t,1-t))
    const profile=.229*band(14.51*u)+.157*band(47*u+170)
    const depth=panels[k]+profile+.166*fade
    for(let j=0;j<h;j++){
      const v=(j+.5)/h,q=4*(i+j*w)
      const flow=band(33*u+.59*Math.sin(v*6.1))
      const patch=band(89*u+1.16*v+79)
      const roll=band(163*u+1.54*v+332)
      const drag=band(v*54+.26*patch+189)
      const finish=depth+.078*drag+.171*patch+.075*roll+.054*(random()-.5)
      const metal=smooth(.5+(v-.237)*16)*smooth(.5+(.736-v)*18)
      rgba[q]=128+74*flow+59*patch+112*roll+28*(random()-.5)
      rgba[q+1]=255*mix(.523+profile*.24,finish,metal)
      rgba[q+2]=128+47*flow+55*patch+37*roll+16*drag+28*(random()-.5)
      rgba[q+3]=255
    }
  }
  return rolledTexture(w,h,rgba)
}

export function wingMaterials(m){
  const skin=texture(4096,1536,(c,w,h)=>{
    const {rect,path,line,rivets,panel,speckle,sunken,text,soft,random,press}=painter(c,830,true)
    const column=x=>(x-1.65)/15.4*w
    c.fillStyle='#dadbda';c.fillRect(0,0,w,h)
    // Pressure skin, walkway, fastener rows and the duller central spar box.
    rect(0,h*.178,w*.937,h*.37,0,'#c6c9c9')
    rect(0,h*.732,w,h*.046,0,'#c7cacc')
    rect(0,h*.105,w,h*.02,0,'#a5a8a9')
    for(let i=0;i<39;i++){
      const a=i*w/39,b=(i+1)*w/39
      rect(a,0,b-a,h,0,random()>.5?'#fff5e714':'#1d282d12')
      if(i%2===0){
        sunken(a,0,a,h,1.34,.47)
        rivets(a+5,16,a+5,h-12,14,1.43)
      }else{
        rivets(a+6,.17*h,a+6,.59*h,17,1.24)
      }
      soft(a,h*.716,33+random()*40,370,'#53443010')
    }
    for(const frac of [.095,.131,.167,.179,.269,.453,.516,.547,.585,.626,.726,.772,.91,.983]){
      const y=frac*h
      const major=[.131,.167,.547,.726,.772].includes(frac)
      sunken(0,y,w,y,major?2.7:1.1,major?.72:.41)
      rivets(15,y+6,w-8,y+6,major?13:17,major?1.65:1.24)
      if(major)rivets(18,y-6,w-8,y-6,14,1.56)
    }
    for(const x of [...spoilerBounds,16.48]){
      const a=column(x)
      sunken(a,h*.551,a,h,3.2,.91)
      rivets(a-6,h*.561,a-6,h*.992,17,1.74)
      rivets(a+6,h*.561,a+6,h*.992,17,1.74)
    }
    for(const x of [2.63,4.28,5.48,7.42,9.79,12.13,13.91,15.75]){
      c.save();c.translate(column(x),h*.653);c.scale(1,-1)
      text(0,0,'NO STEP',14,'#31373c')
      c.restore()
    }
    for(let i=0;i<19;i++) {
      const x=column(2.2+i*.73), y=h*(.36+.045*Math.sin(.22*i))
      const rw=41-i*.92
      panel(x,y,rw,71,Math.min(rw*.5,16),16,1.13)
    }
    path([[40,h*.211],[column(14.8),h*.211],[column(14.8),h*.478],[40,h*.478]],'#292e35',3)
    for(const x of [2.41,3.31,4.06]){
      const a=column(x)
      path([[a,308],[a+7,373],[a+30,363],[a+5,416],[a-28,365],[a-5,374]],'#303339',0,true)
      rect(a-4,251,8,89,0,'#303339')
    }
    for(let i=0;i<86;i++){
      const x=random()*w
      const y=h*random()
      soft(x,y,8+14*random(),100+188*random(),'#26232114')
    }
    speckle(w,h,14400,true);press?.seal()
  })
  const slat=texture(4096,448,(c,w,h)=>{
    const {rect,line,brushed,rivets,panel,speckle,sunken,text,soft,random,press}=painter(c,997,true)
    const px=x=>w*(x-1.65)/15.4
    const stencil=(x,y,label,size,tint)=>{
      // The extrados runs toward increasing texture V. From the cabin
      // this is upward, opposite to a canvas font's vertical axis.
      c.save();c.translate(x,y);c.scale(1,-1)
      text(0,size*.35,label,size,tint)
      c.restore()
    }
    // Different finishes meet just ahead of the upper fastener row.
    // Chordwise seams end at the same physical breaks as the moving slats.
    const cladding=c.createLinearGradient(0,0,0,h)
    for(const [y,tint] of [[0,'#a7a9ac'],[.194,'#b3b5b5'],[.21,'#92979a'],[.26,'#c6c6c2'],
      [.55,'#c9c7c2'],[.714,'#babbb9'],[.731,'#acafaf'],[.74,'#d0d2cf'],[.97,'#e2e2de'],[1,'#b2b6b5']])
      cladding.addColorStop(y,tint)
    rect(0,0,w,h,0,cladding)
    const joints=slatBounds.map(px)
    for(let k=1;k<joints.length;k++){
      const a=joints[k-1],b=joints[k],width=b-a
      const tint=['#2f332e12','#f6f1dd1c','#25243627','#eeeee816','#28190013','#eeeeff0e','#44372217','#fffceb20'][k-1]
      rect(a,0,width,h,0,tint)
      // Localised brushing on each formed piece of the nose skin.
      for(let j=0;j<52;j++){
        const x=a+width*random(),y=104+204*random()
        soft(x,y,17+77*random(),.81+random()*5.8,random()<.6?'#d4d8ce17':'#5b5b4d23')
      }
      if(width>440){
        const seam=Math.round(mix(a,b,.475+.07*random()))
        sunken(seam,3,seam,335,1.31,.45)
        rivets(seam+5,12,seam+5,322,17.3,1.43)
        rivets(seam-5,10,seam-5,319,17.3,1.43)
        soft(seam,198,11,190,'#62543d3e')
        for(const t of [.19,.81]){
          const x=Math.round(mix(a,b,t))
          panel(x-31,371,62,37,7,19,1.21)
          rect(x-6,382,12,13,4,'#484a4b','#c0bcb5',1)
          rect(x-4,384,8,6,2,'#adaca4')
          sunken(x-7,372,x+7,372,1.41,.7)
          soft(x,416,10,35,'#3c372e37')
        }
        const centre=Math.round((a+b)*.5)
        stencil(centre,377,'NO STEP',14.7,'#373738')
        for(let i=-1;i<=1;i+=2){
          rect(centre+i*51-5,370,10,15,1,'#884731')
          rect(centre+i*51-4,371,8,6,0,'#ddc199')
        }
      }else if(k===3){
        panel(a+34,343,width-70,65,7,15,1.76)
        stencil(a+width/2,375,'NO STEP',13,'#313335')
      }
      for(const u of width>440?[.265,.735]:[.5]){
        const x=a+width*u
        panel(x-40,31,80,36,5,14,1.15)
        stencil(x,50,'LIFT',9,'#495057')
      }
      // A dark gasket in each real gap. Wide rows stop either side of the
      // nose radius. The metal turning the corner is unbroken.
      rect(a-4.5,0,9,h,0,'#4a4b4ed8')
      sunken(a,0,a,h,3,.98)
      for(const sign of [-1,1]){
        const x=a+sign*8.5
        rivets(x,13,x,177,14,1.96)
        rivets(x,283,x,435,13.7,1.97)
        line(x+sign*4,13,x+sign*4,426,'#51483f4e',1.31)
      }
      soft(a,337,18,153,'#3e2f2267')
      soft(a,111,11,185,'#64564e44')
      for(let j=0;j<12;j++){
        const x=a+(random()-.5)*47,y=243+random()*182
        soft(x,y,2+13*random(),5+20*random(),'#443f2e3e')
      }
    }
    for(const [y,r,spacing] of [[9,1.9,13.8],[24,1.58,16.5],[99,1.52,17.5],
      [321,1.8,14.9],[336,1.58,15.1],[422,1.99,15.4],[439,1.6,13.7]])
      rivets(6,y,w-8,y,spacing,r)
    sunken(0,431,w,431,1.96,.89)
    sunken(0,329,w,329,1.73,.68)
    sunken(0,107,w,107,1.53,.56)
    // A few dark streaks run aft from the fasteners under the deicer.
    for(let i=0;i<146;i++){
      const x=6+Math.round(random()*273)*14.9
      const n=14+random()**2*115
      const y=321+random()*5
      soft(x+2,y+n*.46,1+random()**3*6,n*.67,random()<.41?'#35271640':'#5644242c')
      if(i%3===0)line(x,y,x+n*.087,y+n,'#5a4b312e',1.05)
    }
    for(let i=0;i<164;i++){
      const x=random()*w,y=205+(random()-.5)*219
      const n=random()**2*29,dy=(random()-.6)*21
      line(x,y,x+n,y+dy,'#fff8e563',.56)
      if(i%4===0)press?.score(x,y,n,dy)
    }
    brushed(w,h);speckle(w,h,7380,true);press?.seal()
  })
  const shark=texture(768,1024,(c,w,h)=>{
    const {rect,brushed,rivets,sunken,speckle,panel,line,soft}=painter(c,872)
    c.fillStyle='#162b41';c.fillRect(0,0,w,h)
    const edge=c.createLinearGradient(0,0,49,0)
    edge.addColorStop(0,'#8f9a9e');edge.addColorStop(.5,'#e6e4dc');edge.addColorStop(1,'#aaafb2')
    rect(0,0,49,h,0,edge)
    rect(0,930,w,h-930,0,'#eaebea')
    rect(0,909,w,5,0,'#cb9660')
    rivets(62,0,62,916,18,1.8,true)
    rivets(w-26,0,w-26,916,18,1.8,true)
    for(const y of [112,871,916]){
      sunken(0,y,w,y,2.1)
      rivets(0,y+6,w,y+6,18,2,true)
    }
    // The smoked light cover sits against its gasket in the leading edge.
    // Texture coordinates follow the vertical rise of the curved winglet.
    const y=u=>1024*(1-(u-.138*(1-Math.exp(-7*u)))/.862)
    rect(0,y(.252),95,y(.066)-y(.252),8,'#c3c7c8','#515963',2.7)
    rect(-14,y(.245),99,y(.077)-y(.245),11,'#111820')
    const glass=c.createLinearGradient(0,y(.244),0,y(.078))
    for(const [p,col] of [[0,'#232c36'],[.16,'#58616a'],[.33,'#263042'],[.57,'#0e1722'],[.78,'#3f464b'],[1,'#212933']])
      glass.addColorStop(p,col)
    rect(-8,y(.239),88,y(.083)-y(.239),9,glass)
    line(0,y(.161),82,y(.161),'#181a21',4)
    rivets(91,y(.243),91,y(.077),16,2.4)
    panel(118,940,82,38,9,20,2)
    for(const u of [.432,.684,.936]){
      rect(729,y(u)-7,43,14,2,'#161d26','#676971',1.2)
      rivets(735,y(u),762,y(u),10,2.32)
    }
    bird(c,376,571,596)
    for(let i=0;i<10;i++){
      const v=99+83*i
      soft(61,v,78,32,'#260f0c17')
      line(60,v,215,v+5,'#e8e4d710',1.26)
    }
    speckle(w,h,2814)
  })
  const ribbing=texture(768,256,(c,w,h)=>{
    const {sunken,rivets,rect,brushed,speckle}=painter(c,118)
    c.fillStyle='#878c90';c.fillRect(0,0,w,h)
    rect(0,0,w,18,0,'#555c63')
    rect(0,h-17,w,17,0,'#6b7176')
    for(let i=0;i<8;i++){
      const x=i*w/8
      sunken(x,0,x,h,2.2,.88)
      rect(x+7,18,w/8-14,h-37,13,'#697078','#a5a9a9',1.5)
      rivets(x+3,10,x+3,h-10,15,1.85)
    }
    for(const y of [13,h-12])rivets(0,y,w,y,14,1.88)
    brushed(w,h);speckle(w,h,370)
  })
  const finish={roughnessMap:m.finish}
  return {
    pressure:paint(0xffffff,.36,.235,{map:skin,userData:{gauge:.003},...finish}),
    aluminium:paint(0xffffff,.795,.422,{map:slat,userData:{gauge:.0023},roughnessMap:slatPolish()}),
    tips:paint(0xffffff,.33,.273,{map:shark,bumpMap:shark,bumpScale:.00032,...finish}),
    edge:paint(0x63686c,.36,.52,{side:T.DoubleSide}),
    spoilerBack:paint(0xffffff,.31,.41,{side:T.DoubleSide,map:ribbing}),
    underside:paint(0xc3cad0,.31,.405,{side:T.DoubleSide,...finish})
  }
}
