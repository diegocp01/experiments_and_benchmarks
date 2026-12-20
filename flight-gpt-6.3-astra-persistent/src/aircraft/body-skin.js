import {texture,paint,randomSequence,tau,mix} from './geometry.js'
import {painter,bird} from './finish.js'
import {coatedMetal} from './reflections.js'

// Body unwrap covers one side of the pressure vessel, 37.60 m by one
// half-circumference. Doors and ports use the same station system as the glass.
export const bodyU=z=>(z+16.27)/37.60
export const finUV=(z,y)=>[(z-9.2)/10.82,1-(y-1.33)/6.92]
export const doorStations=[-11.87,-.631,.01,12.83]
export function bodyMaterials(m){
  const enamel=texture(4096,1024,(c,w,h)=>{
    const {sunken,rivets,line,rect,panel,path,speckle,soft,random}=painter(c,901)
    const x=z=>w*bodyU(z), y=metres=>Math.acos(metres/1.975)*h/Math.PI
    c.fillStyle='#e4e5e3';c.fillRect(0,0,w,h)
    const belly=c.createLinearGradient(0,510,0,h)
    belly.addColorStop(0,'#e4e5e300')
    belly.addColorStop(.281,'#c5c8c966')
    belly.addColorStop(.554,'#999da2ad')
    belly.addColorStop(1,'#71777fcd')
    c.fillStyle=belly;c.fillRect(0,510,w,h-510)
    for(let i=0;i<47;i++){
      const a=x(-14.88+.737*i)
      if(i%3===0){
        sunken(a,0,a,h,.98,.29)
        rivets(a+3,3,a+3,h-12,8,.69)
      }
      rect(a,0,79,h,0,random()<.5?'#f7f4e506':'#15191104')
    }
    for(const a of [146,272,290,449,527,713,830,872]){
      const offset=a===449?1.44:.82
      sunken(0,a,w,a,offset,.29)
      rivets(0,a+3,w,a+3,11,.59)
    }
    sunken(x(-14.95),0,x(-14.95),h,2.23,.72)
    rect(0,0,x(-14.95),h,0,'#8e8f9a12')
    soft(x(.62),y(-.831),819,188,'#16171877')
    soft(x(16.1),y(.8),438,97,'#1b212459')
    soft(x(-10.8),y(-1.93),174,97,'#18141048')
    soft(x(-6.42),y(-1.732),657,133,'#32291e33')
    for(const z of [-9.747,-8.613,-4.17,3.11,4.21,5.62,9.66]){
      const a=x(z)
      for(let i=0;i<11;i++){
        const p=a-7+random()*14
        soft(p,683+random()*109,2+random()*11,random()*89,'#3c31220c')
      }
    }
    // Flecks at the rain gutters and localised staining below the outflow
    // valves break the long, nearly uniform field of pearl enamel.
    for(let i=-7;i<=28;i++){
      const a=x(-6.4+i*.641)
      soft(a,413,24,76,'#352d1f17')
      for(let j=0;j<4;j++)line(a-12+random()*23,419,a-11+random()*24,429+random()*44,'#473a251c',.67)
    }
    for(const [i,z] of doorStations.entries()){
      const a=x(z), exit=i===1||i===2
      const top=y(exit?1.13:1.345), bottom=y(exit?.047:-.544), b=exit?30:47
      rect(a-b-3,top-4,b*2+6,bottom-top+8,19,'#ebebe7','#28272f45',1)
      rect(a-b,top,b*2,bottom-top,17,'#eeede7','#313238',2.6)
      rect(a-b+2,top+2,b*2-4,bottom-top-4,16,null,'#807e7977',1)
      rect(a-b-4,bottom-5,b*2+8,8,4,'#46494c')
      rect(a-b-2,bottom-8,b*2+4,3,1,'#91908c')
      if(!exit){
        rect(a+11,y(.75),15,21,6,'#273242','#827f7d',1.5)
        rect(a+13,y(.73),8,6,2,'#a29f86')
        rect(a-b-2,y(.38),15,29,3,'#c9c8be','#343739',1)
        rect(a-b+1,y(.34),9,14,2,'#717273')
        path([[a-13,y(.68)],[a-12,y(.43)],[a-4,y(.45)]],'#953426',1.9)
        rect(a-14,y(.86),19,3,1,'#883121')
        rect(a-b-6,top-11,b*2+12,4,1,'#76797c')
        for(const py of [top+37,top+92,bottom-68])rect(a-b-4,py,7,18,2,'#767779')
      }
      for(let k=0;k<12;k++)soft(a-b+random()*b*2,bottom+18,2+random()*5,16+random()*34,'#4f413427')
    }
    for(const [z,up,b,d] of [[-14.1,-.28,45,56],[-12,-1.12,45,54],[-10.47,-1.18,63,68],[-9.55,-.38,29,26],[-7.22,-.45,66,85],[6.4,-.3,73,97],[7.9,-.39,54,74],[10.6,-.41,66,57],[14.87,-.52,79,41]]){
      const a=x(z),b0=y(up)
      panel(a,b0,b,d,7,12,.77)
      rect(a+b*.29,b0+d*.26,b*.42,d*.46,5,'#555552','#6c6764',1.4)
      rect(a+b*.35,b0+d*.36,b*.3,d*.23,3,'#bdbdb9')
      line(a+b*.24,b0+d*.87,a+b*.76,b0+d*.87,'#92291d',1.4)
    }
    for(let i=0;i<10;i++){
      const a=x(-9.526+i*1.83)
      rect(a,435,4,9,1,'#3e3834')
      soft(a,451,6,32,'#39241326')
      for(let k=0;k<6;k++)line(a+2,442,a+random()*6,450+random()*47,'#271d161a',1.14)
    }
    // Small copper and blue house mark ahead of the front door.
    c.save();c.translate(x(-12.79),417);c.scale(.77,1)
    bird(c,0,0,66);c.restore()
    for(let i=0;i<88;i++){
      const a=x(-13+random()*32),k=random()*h
      soft(a,k,129*random(),11*random(),'#7166590d')
    }
    speckle(w,h,7902,true)
  })
  const fin=texture(1536,1024,(c,w,h)=>{
    const {sunken,line,rect,rivets,speckle,brushed}=painter(c,4555)
    const x=z=>finUV(z,0)[0]*w,y=alt=>finUV(0,alt)[1]*h
    c.fillStyle='#182d42';c.fillRect(0,0,w,h)
    for(let i=0;i<10;i++){
      const a=y(1.96+i*.71)
      sunken(0,a,w,a,1.33,.72);rivets(8,a+5,w-6,a+5,9,1,true)
    }
    for(let i=0;i<7;i++){
      const a=x(10+i*1.16)
      sunken(a,1013,a+561,0,1.25,.61)
      rivets(a+4,1013,a+565,0,11,1.21,true)
    }
    const a=x(15.89),b=x(18.29)
    line(a,1012,b,0,'#061120',5)
    line(a+6,1012,b+6,0,'#738398',1.44)
    for(const px of [a-6,a+14])rivets(px,1012,px+b-a,0,10,1.22,true)
    rect(0,y(2.051),w,6,0,'#bd8656')
    bird(c,x(16.81),y(5.13),w*.249)
    speckle(w,h,5860)
  })
  const stabilizer=texture(1024,768,(c,w,h)=>{
    const {sunken,rivets,speckle,rect}=painter(c)
    c.fillStyle='#dcddda';c.fillRect(0,0,w,h)
    rect(0,0,w,h*.071,0,'#999faa')
    rect(0,h*.679,w,h*.035,0,'#babbba')
    for(let i=1;i<9;i++){
      const x=w*i/9;sunken(x,0,x,h,1.52,.5)
      rivets(x+4,0,x+4,h,13,1.34)
    }
    for(const f of [.07,.19,.42,.65,.712,.94]){
      sunken(0,f*h,w,f*h,2.45,.71)
      rivets(4,f*h+4,w-4,f*h+4,12,1.33)
    }
    speckle(w,h,2425,true)
  })
  const panes=texture(2048,192,(c,w,h)=>{
    const {rect,soft,line,random}=painter(c,848)
    for(let k=0;k<16;k++){
      const x=k*128
      c.save()
      c.beginPath();c.rect(x,0,128,h);c.clip()
      const g=c.createLinearGradient(0,0,0,h)
      g.addColorStop(0,'#586677');g.addColorStop(.24,k%3?'#415263':'#657478')
      g.addColorStop(.55,['#716453','#a38763','#756452','#3e494d'][k%4]);g.addColorStop(1,'#191e22')
      c.fillStyle=g;c.fillRect(x,0,128,h)
      const hot=x+36+random()*62
      soft(hot,62+random()*49,31+random()*30,31+random()*41,k%3===2?'#ffd29e32':'#ffdfada1')
      rect(hot-17,24+random()*14,48,6,2,'#ffe5b08f')
      rect(x-12,111+random()*38,104,105,17,'#222b39d7')
      if(k%3!==1){
        const px=x+22+random()*85,py=66+random()*69
        rect(px-42,py+31,94,78,32,'#282a34ed')
        rect(px-21,py,47,62,19,'#322722dc')
        rect(px-27,py-6,56,33,14,'#2b282bd4')
      }
      const shade=[0,0,.1,.18,.08,.43,.91,.05,.19,0,.03,.38,.53,0,0,.11][k]*h
      if(shade>0){
        rect(x,0,128,shade,0,'#bcb5a3')
        line(x,shade,x+128,shade,'#645c57',5)
        rect(x+44,shade-11,39,5,2,'#7b766a')
      }
      line(x,0,x,h,'#0e1214',12)
      line(x+124,0,x+124,h,'#222b35',8)
      c.restore()
    }
  })
  const identity=texture(1024,256,(c,w,h)=>{
    c.fillStyle='#17354d';c.font='bold 155px Georgia';c.textAlign='center'
    for(const [i,ch] of [...'PACIFIC'].entries())c.fillText(ch,(i+.5)*w/7,130)
    c.fillStyle='#25384a';c.font='bold 83px Arial';c.fillText('LF  284',251,239)
    c.fillStyle='#b77940';c.fillRect(578,171,310,9)
    c.fillStyle='#1c394d';c.fillRect(578,185,310,21)
  })
  const windshield=texture(512,256,(c,w,h)=>{
    const {rect,line,random,soft}=painter(c,156)
    const g=c.createLinearGradient(0,0,32,h)
    g.addColorStop(0,'#14191d');g.addColorStop(.21,'#222d34')
    g.addColorStop(.73,'#374552');g.addColorStop(.93,'#182530');g.addColorStop(1,'#192633')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    rect(17,6,w-34,34,6,'#131519be')
    soft(361,121,125,128,'#0d1418e0')
    soft(281,73,170,29,'#547a8040')
    for(let i=0;i<31;i++)line(44+random()*21,197+random()*38,445+random()*45,193+random()*35,'#b1a59310',.68)
    for(let i=0;i<5;i++)rect(34,18+3*i,w-68,h-39-6*i,6+i,null,'#0b0f1158',1)
  })
  return {
    whiteBody:coatedMetal(paint(0xffffff,.234,.242,{map:enamel,roughnessMap:m.finish}),m.light,.032),
    blueFin:coatedMetal(paint(0xffffff,.281,.263,{map:fin,roughnessMap:m.finish}),m.light,.031),
    tail:coatedMetal(paint(0xffffff,.34,.276,{map:stabilizer,roughnessMap:m.finish}),m.light,.038),
    window:paint(0xffffff,.16,.131,{map:panes,emissiveMap:panes,emissive:0xffc18b,emissiveIntensity:.071}),
    windshield:coatedMetal(paint(0xffffff,.29,.157,{map:windshield,roughnessMap:m.finish}),m.light,.017),
    identity:paint(0xffffff,.244,.264,{map:identity,transparent:true,alphaTest:.021,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  }
}
