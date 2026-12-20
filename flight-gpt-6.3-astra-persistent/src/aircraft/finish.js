import {pressing} from './pressing.js'
import {acousticFinish} from './reflections.js'
import * as T from 'three'
import { paint, randomSequence, texture, tau, mix } from './geometry.js'

// Surface drawings are in panel coordinates. The paint and fastener pattern
// therefore move with the skin, even on curved fairings and moving flaps.
export function painter(c,seed=441,stamp=false) {
  const press=stamp?pressing(c,seed):null
  const random=randomSequence(seed)
  const path=(points,color,width=1,close=false)=>{
    c.beginPath()
    c.moveTo(points[0][0],points[0][1])
    for(let i=1;i<points.length;i++)c.lineTo(...points[i])
    if(close)c.closePath()
    if(!width) { c.fillStyle=color;c.fill() }
    else { c.lineWidth=width;c.strokeStyle=color;c.stroke() }
  }
  const rect=(x,y,w,h,r,fill,stroke,width=1)=>{
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  const line=(x,y,a,b,color,w)=>path([[x,y],[a,b]],color,w)
  const text=(x,y,str,size,color='#e8e4d8',weight='bold',align='center')=>{
    c.font=weight+' '+size+'px Arial'
    c.fillStyle=color;c.textAlign=align;c.fillText(str,x,y)
  }
  const sunken=(x,y,a,b,w=2,alpha=.7)=>{
    press?.line(x,y,a,b,w,alpha)
    line(x+.5*w,y+.45*w,a+.5*w,b+.45*w,'rgba(231,235,235,'+alpha*.44+')',w*.78)
    line(x,y,a,b,'rgba(6,10,18,'+alpha+')',w)
  }
  const rivets=(x,y,a,b,spacing=21,r=2.75,dark=false)=>{
    const count=Math.max(1,Math.round(Math.hypot(a-x,b-y)/spacing))
    press?.row(x,y,a,b,count,r)
    // Three batched stamps per row for the recess, cap and directional glint.
    const tones=dark?['#020913bb','#8495a7a8','#ccd4d9b9']:['#0b162382','#9a9991db','#ffffffe0']
    for(let pass=0;pass<3;pass++) {
      c.beginPath()
      const tone=tones[pass], off=[.05,0,-.39][pass]*r
      for(let i=0;i<=count;i++){
        const px=mix(x,a,i/count)+off,py=mix(y,b,i/count)+off
        const rad=r*[1.12,.72,.24][pass]
        c.moveTo(px+rad,py);c.arc(px,py,rad,0,tau)
      }
      c.fillStyle=tone
      c.fill()
    }
  }
  const panel=(x,y,w,h,r=10,spacing=24,rad=2.3,dark=false)=>{
    press?.panel(x,y,w,h,r)
    rect(x+1.3,y+1.5,w,h,r,null,'#ffffff48',2)
    rect(x,y,w,h,r,null,'#0509139d',2)
    if(rad>0){
      for(const xx of [x+7,x+w-7])rivets(xx,y+9,xx,y+h-9,spacing,rad,dark)
      for(const yy of [y+7,y+h-7])rivets(x+14,yy,x+w-14,yy,spacing,rad,dark)
    }
  }
  const speckle=(w,h,n,light=false)=>{
    for(let i=0;i<n;i++){
      const x=random()*w,y=random()*h
      const size=.25+2.5*Math.pow(random(),5)
      c.fillStyle=random()<.4?(light?'#fff2d031':'#fff1df24'):(light?'#15161619':'#07090c35')
      c.fillRect(x,y,size*(1+random()*1.3),size)
    }
    for(let i=0;i<n/16;i++){
      const x=random()*w,y=random()*h,len=2+random()**6*92
      line(x,y,x+len,y+(random()-.5)*len*.45,random()<.45?'#eaeefa21':'#0a0a1026',.24+random()*.65)
    }
  }
  const brushed=(w,h,vertical=false)=>{
    for(let i=0;i<1900;i++){
      const p=random(),p1=random(),p2=p1+random()**2*.47
      line((vertical?p:p1)*w,(vertical?p1:p)*h,(vertical?p:p2)*w,(vertical?p2:p)*h,random()<.5?'#f3f3e735':'#171d2114',random()*.8+.2)
    }
  }
  const soft=(x,y,rx,ry,color)=>{
    c.save();c.translate(x,y);c.scale(rx,ry)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,'transparent')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  return {random,path,rect,line,text,sunken,rivets,panel,speckle,brushed,soft,press}
}

// Original swept two-wing motif, also used at the sharklets.
export function bird(c,x,y,span,flip=false){
  c.save();c.translate(x,y);c.scale((flip?-1:1)*span/100,span/100)
  const copper=c.createLinearGradient(0,-24,0,17)
  copper.addColorStop(0,'#f7d7ab');copper.addColorStop(.55,'#c69060');copper.addColorStop(1,'#eabc82')
  c.fillStyle=copper
  c.beginPath()
  c.moveTo(-53,4);c.bezierCurveTo(-45,3,-40,-3,-34,-3)
  c.bezierCurveTo(-29,-4,-25,-2,-23,-1)
  c.bezierCurveTo(-29,-10,-32,-23,-48,-30)
  c.bezierCurveTo(-32,-29,-14,-26,-5,-5)
  c.bezierCurveTo(12,-24,31,-18,53,-26)
  c.bezierCurveTo(38,-12,18,-9,11,4)
  c.quadraticCurveTo(20,11,32,14)
  c.lineTo(19,16);c.lineTo(22,20)
  c.bezierCurveTo(1,11,-12,17,-24,6)
  c.bezierCurveTo(-31,1,-43,4,-53,4);c.fill();c.restore()
}

// Single periodic microfinish map. R and B store a pair of gentle rolling
// slopes from the pressing and polishing process. G stores roughness.
export function microfinish(){
  const map=texture(512,512,(c,w,h)=>{
    const random=randomSequence(234)
    const image=c.createImageData(w,h)
    const grain=Float32Array.from({length:w},()=>random()-.5)
    const relief=new Float32Array(w*h)
    const wave=(n,p)=>Math.sin(tau*n*p)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const u=i/w,v=j/h
      relief[j*w+i]=
        .73*wave(3,u+.039*wave(2,v))*wave(2,v)+.57*wave(1,u-.28*wave(3,v))+
        .32*wave(6,u+.031*wave(3,v))*wave(4,v)+.043*wave(13,u+.01*wave(9,v))*wave(9,v)
    }
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const p=j*w+i,k=4*p
      const spread=(random()-.5)*64+17*grain[i]+6*Math.sin(i*tau*11/w)*Math.cos(j*tau*3/h)
      image.data[k]=128+1420*(relief[p]-relief[j*w+(i+1)%w])+spread*.47
      image.data[k+1]=201+spread+14*relief[p]
      image.data[k+2]=128+1520*(relief[p]-relief[(p+w)%relief.length])+spread*.25
      image.data[k+3]=255
    }
    c.putImageData(image,0,0)
  },true)
  if(map){map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(3,3)}
  return map
}


// Circumferential machine marks follow the developed length of the inlet.
// A separate 1 MiB tile stores two slopes, the width of the reflection and
// a filtered measure of polish. Unlike a screen-space grain these strokes
// stay on the metal and integrate as the observer moves away.
function turnedAluminium(){
  const w=1024,h=256,data=new Uint8ClampedArray(w*h*4)
  const rand=randomSequence(8702)
  function bands(n){
    const points=Float32Array.from({length:n},()=>rand()-.5)
    return t=>{
      const i=Math.floor(t),v=t-i
      return mix(points[(i+n)%n],points[(i+n+1)%n],v*v*(3-2*v))
    }
  }
  const grain=bands(617),tool=bands(131),lobe=bands(17),drag=bands(43)
  const marks=new Float32Array(w*h),polish=new Float32Array(w*h)
  for(let y=0;y<h;y++){
    const v=y/h,s=Math.sin(v*tau),t=Math.cos(v*tau),wave=drag(v*7)
    for(let x=0;x<w;x++){
      const u=x/w,q=y*w+x
      const off=u+.00039*(s+wave)+.00077*t*Math.sin(u*19)
      const groove=grain(off*617)+.29*(rand()-.5)
      const band=tool(off*131+.47*wave)
      const pass=lobe(u*17+.29*s)+.56*drag(u*43+t*.41)
      const rolled=.49*Math.sin(tau*(u*5+.32*s))+.59*Math.sin(tau*(u+.16*t))
      const wear=groove*.49+band*.71+pass*.4
      marks[q]=groove*.27+band*.62+pass*.57+rolled*1.59
      polish[q]=wear
      data[4*q+1]=196+wear*92+18*rolled+(rand()-.5)*32
      data[4*q+3]=128-153*wear+18*(rand()-.5)
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const q=y*w+x
    const du=marks[y*w+(x+1)%w]-marks[y*w+(x+w-1)%w]
    const dv=marks[(q+w)%marks.length]-marks[(q+marks.length-w)%marks.length]
    data[4*q]=128-182*du+41*polish[q]
    data[4*q+2]=128-104*dv+18*(rand()-.5)
  }
  const map=rolledTexture(w,h,data)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1,4)
  return map
}
export function rolledTexture(w,h,data){
  const map=new T.DataTexture(new Uint8Array(data.buffer),w,h,T.RGBAFormat)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.anisotropy=4;map.needsUpdate=true
  return map
}

export function nacelleMaterials(m){
  const base=texture(2048,2048,(c,w,h)=>{
    const {random,path,rect,line,text,sunken,rivets,panel,speckle,soft,press}=painter(c,441,true)
    const g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'#223d58');g.addColorStop(.56,'#182e47');g.addColorStop(1,'#132840')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    const x=z=>2048*(1-z/3.27)
    // Diffuse occlusion under the engine mount and the latching rails.
    soft(944,20,844,250,'#020611dd')
    soft(1610,203,231,47,'#0a0a0c80')
    for(const z of [.264,.91,2.04,2.73,3.22]){
      const a=x(z)
      rect(a-14,0,14,h,0,'#05051017')
      sunken(a,0,a,h,z===.91?4:2.43,.92)
      rivets(a-10,16,a-10,h-16,23,2.8,true)
      if(z!==2.73)rivets(a+10,14,a+10,h-17,27,2.45,true)
      for(let j=0;j<14;j++)soft(a,random()*h,random()*28,random()*180,'#00040b27')
    }
    rect(x(2.04),0,x(.91)-x(2.04),h,0,'#3146672e')
    rect(x(3.27),0,x(2.73),h,0,'#37445e21')
    for(const [z0,z1,y] of [[.26,.91,410],[.26,.91,1220],[.91,2.04,225],[.91,2.04,1458],[2.04,3.23,1230],[2.04,3.23,550],[2.04,3.23,221]]){
      sunken(x(z0),y,x(z1),y,1.8,.64)
      rivets(x(z0)-9,y+8,x(z1)+8,y+8,31,1.97,true)
    }
    panel(x(2.55),720,184,256,21,27,2.6,true)
    panel(x(1.96),297,184,121,13,28,2.12,true)
    panel(x(2.66),1298,288,184,19,23,2.7,true)
    panel(x(1.44),1257,207,111,17,26,2.55,true)
    for(const y of [322,652,1564,1824]){
      const a=x(2.04)
      rect(a-18,y-9,52,42,7,'#0f1d2e','#8192a783',1)
      rect(a-12,y-4,40,30,3,'#060a12')
      rect(a-9,y-1,36,18,2,'#294059')
      line(a-5,y+17,a+23,y+17,'#aab3bd8f',2)
    }
    for(const [z,y,tag] of [[1.11,301,'OIL SERVICE'],[1.81,364,'ACCESS'],[2.46,848,'MAIN LATCH'],[.39,237,'NO STEP'],[1.29,1321,'DRAIN'],[2.22,471,'NO PUSH'],[2.97,618,'NO STEP']]){
      const a=x(z)
      text(a,y,tag,13,'#d1d2ca')
      if(y!==237 && y!==618)text(a,y+11,'CHECK LOCKED',8,'#a9b3be')
    }
    text(x(.335),745,'NO STEP',14,'#aab3bb')
    const ax=x(.68)
    rect(ax-36,315,72,41,3,'#9ea9ad','#07101e',2)
    rect(ax-34,317,68,11,1,'#5d2620')
    text(ax,325,'WARNING',8,'#fff3e2')
    for(let i=0;i<5;i++)line(ax-29,332+i*4,ax+20+random()*10,332+i*4,'#253044',1.8)
    const b=x(.38)
    c.save();c.translate(b,1270);c.rotate(-Math.PI/2)
    path([[-147,0],[-86,-23],[-86,-10],[46,-10],[46,-20],[124,0],[46,20],[46,10],[-86,10],[-86,23]],'#b53b32',0,true)
    text(-22,4,'DANGER',12,'#ffe1bc')
    c.restore()
    for(let i=0;i<52;i++){
      const ax=random()*w, y=random()*h
      soft(ax,y,44+random()*142,2+random()*23,random()>.66?'#dbd5c718':'#08080942')
    }
    // Erosion near panel joins and rubbed paint surrounding the strake root.
    for(let i=0;i<1950;i++){
      const a=x([.27,.91,2.04,2.73][i%4])+Math.sign(random()-.5)*random()**2*57
      const y=random()*h
      const width=1.12+random()**5*6.1
      line(a,y,a-width*random()*1.69,y+2*random(),random()>.68?'#eadcbdba':'#080d10a1',width*.54)
    }
    soft(x(1.35),757,341,47,'#07060cbf')
    for(let i=0;i<109;i++){
      const a=x(.991+random()*.708),y=740+random()*29
      line(a,y,a-random()**4*36,y+1+random()*4,random()>.5?'#dcc2988d':'#030a0d96',1.5+random()*2)
    }
    speckle(w,h,7700);press?.seal()
  })
  const rim=texture(512,2048,(c,w,h)=>{
    const {random,rect,line,sunken,rivets,brushed,speckle,soft,press}=painter(c,339,true)
    c.fillStyle='#cdcbca';c.fillRect(0,0,w,h)
    for(const y of [0,674,1219,1810]){
      rect(0,y,w,584,0,random()<.5?'#54524c0b':'#fffffd0d')
      sunken(0,y,w,y,1.55,.54)
      for(const offset of [-8,8])rivets(3,y+offset,w-3,y+offset,27,2.45)
    }
    rivets(13,4,13,h-2,21,2.68)
    rivets(w-10,4,w-10,h-2,21,2.68)
    sunken(w-4,0,w-4,h,2.5,.8)
    brushed(w,h,true)
    for(let i=0;i<460;i++){
      const a=random()*w,y=random()*h
      line(a,y,a-12+28*random(),y+random()*124,'#fff8e647',.55)
      if(i<61)soft(a,y,5+random()*50,14+random()*103,random()<.6?'#6b5b4931':'#f7f4df3e')
    }
    // Tool drag around the rolled return, plus short independent erosion
    // marks concentrated on the forward arc exposed to airborne grit.
    for(let k=0;k<420;k++){
      const x=205+(random()-.5)*246,y=random()*h
      const width=.4+random()**3*3.6,n=2+random()**4*47
      const horizontal=random()<.24
      const dx=horizontal?n:(random()-.5)*n*.174,dy=horizontal?width:n
      line(x,y,x+dx,y+dy,random()<.34?'#67574a59':'#fff8e751',width*.52)
      if(k%2===0)press?.score(x,y,dx,dy)
    }
    for(let i=0;i<146;i++){
      const x=218+random()*139,y=random()*h
      const r=.8+random()**3*2.7
      rect(x,y,r,r*.73,.35,'#53514f55')
      line(x,y+r*.83,x+r*.73,y+r*.82,'#fffce777',r*.44)
      if(i%2===0)press?.score(x,y,r*.7,r*.16)
    }
    speckle(w,h,2350,true);press?.seal()
  })
  // The perforated acoustic liner is recessed behind the lip. Its surface
  // loses ambient light with depth, especially at the blade containment ring.
  const liner=texture(512,2048,(c,w,h)=>{
    const {random,rect,line,brushed,rivets,speckle,soft,sunken,press}=painter(c,3287,true)
    const shade=c.createLinearGradient(0,0,w,0)
    for(const [p,tone] of [[0,'#625b4e'],[.022,'#aba99f'],[.062,'#bfbfb8'],[.118,'#aaa592'],
      [.142,'#656365'],[.151,'#8c8881'],[.25,'#828284'],[.53,'#686b70'],[.64,'#595b5e'],
      [.654,'#262424'],[.672,'#67615c'],[.687,'#43403f'],[.697,'#585456'],[.72,'#26272a'],[1,'#13151a']])shade.addColorStop(p,tone)
    c.fillStyle=shade;c.fillRect(0,0,w,h)
    for(let k=0;k<8;k++){
      const y=k*h/8
      rect(74,y,267,256,0,random()>.5?'#15161422':'#ebdfd611')
      sunken(63,y,342,y,1.7,.78)
      rivets(74,y+7,336,y+7,16,1.51)
      for(let j=0;j<11;j++)soft(62+random()*302,y+random()*256,26+random()*89,6+random()*21,'#120f0d38')
    }
    // Offset holes share one tiny tile so ordinary texture mip filtering
    // integrates the perforations at typical passenger viewing distances.
    const tile=document.createElement('canvas');tile.width=3;tile.height=5
    const stamp=tile.getContext('2d')
    stamp.fillStyle='#08090be6';stamp.fillRect(0,0,1.24,1.2);stamp.fillRect(1.5,2.5,1.24,1.2)
    rect(76,0,261,h,0,c.createPattern(tile,'repeat'))
    for(const x of [2,18,66,73,338,344,371])sunken(x,0,x,h,x===66?4:2,.81)
    for(const x of [11,52,355])rivets(x,12,x,h-7,18,2.03)
    for(const y of [172,841,1356]){
      line(0,y,64,y,'#090a0ccc',2.8)
      rivets(4,y+7,58,y+7,18,2.13)
    }
    for(let i=0;i<8;i++){
      const y=i*h/8
      rect(78,y+244,258,8,2,i%3?'#12151447':'#2630335f')
      rivets(85,y+248,331,y+248,31,1.84)
      rect(85,y+28,26,13,1,'#d4ccad4a')
      for(let j=0;j<3;j++)line(87,y+31+3*j,105-j*3,y+31+3*j,'#161913ba',1.39)
    }
    for(let i=0;i<240;i++){
      const y=random()*h,x=random()*67
      const len=2+random()**5*76
      line(x,y,x+len,y+random()*2.63,random()<.5?'#2824256d':'#dfd9cf80',.47+random()*.86)
      if(i%3===1)press?.score(x,y,len,.28)
      if(i<56)soft(17+random()*74,y,8+random()*22,14+random()**3*128,random()<.5?'#393b4b3e':'#62422242')
    }
    for(const x of [15,19,49,56,63,68,340,351,368]){
      line(x,0,x,h,random()<.56?'#2f353459':'#ece3bd52',.63+random()*.84)
    }
    brushed(w,h,true);speckle(w,h,1355);press?.seal()
  })
  const fan=texture(1024,32,(c,w,h)=>{
    const {line,random}=painter(c,6623)
    const g=c.createLinearGradient(0,0,w,0)
    for(const [p,tone] of [[0,'#19191b'],[.034,'#34353a'],[.046,'#6f6e69'],[.064,'#34353a'],
      [.143,'#505461'],[.329,'#929596'],[.38,'#7c8286'],[.533,'#676a6e'],[.7,'#3f444c'],
      [.79,'#676c71'],[.876,'#929395'],[.901,'#6c7378'],[.922,'#818280'],[.967,'#444548'],[1,'#171719']])g.addColorStop(p,tone)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<w;i++)line(i,0,i,h,random()<.5?'#d0cebf1d':'#14141421',.5+.61*random())
    // Interrupted polish, successive leading-edge coatings and the
    // discoloured tip of the blade survive motion as shallow rings.
    for(const q of [.041,.107,.153,.516,.537,.777,.807,.858,.899,.948,.962]){
      const x=q*w
      for(let i=0;i<14;i++){
        const p=x+(random()-.5)*32
        line(p,0,p,h,random()>.59?'#28282129':'#c3c1a726',.8+random()**2*2.82)
      }
    }
  })
  const cap=texture(2048,512,(c,w,h)=>{
    const {path,rect,line,text,sunken,rivets,panel,speckle,brushed,soft,random,press}=painter(c,441,true)
    c.fillStyle='#d0cdca';c.fillRect(0,0,w,h)
    rect(0,314,w,198,0,'#474f5caa')
    rect(0,0,761,h,0,'#cdcdc8bc')
    rect(1382,0,343,314,0,'#7f889544')
    rect(1729,1,307,332,0,'#ecdcbf22')
    rect(0,0,w,52,0,'#57627050')
    for(let i=0;i<77;i++)soft(random()*w,random()*366,random()*217,random()*16,random()<.5?'#42332a23':'#e6e2d82b')
    for(const x of [371,743,991,1374,1720]){
      sunken(x,0,x,h,2.9)
      rivets(x-8,0,x-8,h,21,2.65)
      rivets(x+8,0,x+8,h,21,2.65)
    }
    sunken(0,314,w,314,2.5)
    rivets(0,303,w,303,21,2.45)
    sunken(25,152,1394,152,2.35)
    rivets(25,142,1364,142,23,2.66)
    sunken(1374,152,1719,171,2.14)
    sunken(1720,171,2027,205,2.43)
    sunken(25,55,1894,55,2.32)
    rivets(26,63,1875,63,29,3.48)
    rivets(1391,144,1706,162,27,3.51)
    rivets(1737,164,2004,193,27,3.65)
    rivets(1391,284,1711,276,33,3.04)
    rivets(1737,274,1963,251,29,3.14)
    for(const x of [1390,1702,1738])soft(x,178,14,156,'#46362940')
    panel(1461,196,129,59,7,31,2.61)
    panel(1095,181,157,108,10,22)
    path([[792,148],[985,148],[1070,225],[1070,300]],'#44434cbb',1.74)
    for(let i=0;i<91;i++){
      const a=[991,1374,1720,1937][i%4]-random()**2*84,y=44+random()*243
      soft(a,y,random()*40+5,2.8+random()*12,random()<.6?'#4c35251a':'#ebe5d727')
      line(a,y,a-random()**2*49,y-1.2+random()*2.4,'#3c36322d',1.26)
    }
    for(const x of [1475,1571]){
      rect(x,211,8,14,1,'#54545a')
      line(x+1,218,x+7,218,'#cecbc6',1.15)
    }
    text(1526,232,'LATCH',8.5,'#465057')
    sunken(1908,0,1908,263,1.49,.65)
    rivets(1901,0,1901,253,23,2.54)
    brushed(w,h);speckle(w,h,2707,true);press?.seal()
  })
  return {
    coat:paint(0xffffff,.205,.238,{map:base,roughnessMap:m.finish,userData:{gauge:.0028}}),
    breached:paint(0xffffff,.205,.238,{map:burntNacelle(base),roughnessMap:m.finish,userData:{gauge:.0022},vertexColors:true,side:T.DoubleSide}),
    reverseCoat:paint(0xffffff,.205,.251,{map:reverseNacelleMap(base),roughnessMap:m.finish,userData:{gauge:.0022}}),
    scorched:paint(0xffffff,.374,.572,{map:reverseNacelleMap(base,true),roughnessMap:m.finish,side:T.DoubleSide,vertexColors:true}),
    rim:paint(0xffffff,.897,.269,{map:rim,roughnessMap:turnedAluminium(),userData:{gauge:.00186}}),
    liner:acousticFinish(paint(0xffffff,.337,.605,{map:liner,roughnessMap:m.finish})),
    blade:paint(0xdadee2,.68,.381,{map:fan,side:T.DoubleSide,roughnessMap:m.finish,vertexColors:true}),
    rotorBand:paint(0xffffff,.63,.418,{map:fan,transparent:true,opacity:.86,depthWrite:false}),
    cap:paint(0xffffff,.51,.286,{map:cap,roughnessMap:m.finish,userData:{gauge:.0021}}),
  }
}

// A fractured composite fairing sheds paint into the flow. Short forward
// scores run into a much longer, uneven fan of combustion products aft.
function burntNacelle(base){
  return texture(1024,1024,c=>{
    c.scale(.5,.5)
    c.drawImage(base.image,0,0)
    const {random,soft,path,line}=painter(c,4371)
    soft(731,690,1158,827,'#060507eb')
    soft(982,773,610,500,'#2a180fd0')
    for(let i=0;i<494;i++){
      const a=tau*random(),depth=.87+random()*.31
      const x=1125+405*depth*Math.cos(a),y=665+444*depth*Math.sin(a)
      const plume=1-.74*Math.cos(a)
      const length=(38+631*random()**2)*plume
      const width=2.5+random()**3*43
      soft(x-.46*length,y,length,width,random()>.71?'#b6814823':'#0b08089b')
      if(i%3===0)line(x,y,x-length,y+22*random(),'#0c0b0aba',.75+random()*2.8)
    }
    // Ragged paint blisters cluster at the heated edge. Metal fragments
    // are interspersed with brown heat tint and friable carbon.
    for(let i=0;i<173;i++){
      const a=tau*random(),depth=.91+random()*.33
      const x=1125+405*depth*Math.cos(a),y=665+444*depth*Math.sin(a)
      soft(x,y,50,45,random()>.63?'#b670337a':'#060609c9')
      for(let j=0;j<18;j++){
        const px=x+random()*66-33,py=y+random()*60-30
        const size=.77+random()**4*8.5
        const c=random()
        path([[px,py],[px-size,py-.55*size],[px-(1+random()*6)*size,py+random()*size],[px,py+size*.64]],
          c<.29?'#e9ddc4bc':c<.73?'#956035b4':'#040404d1',0,true)
      }
    }
    for(let i=0;i<526;i++){
      const x=55+random()*1260,y=291+random()*882
      line(x,y,x-2-random()**3*133,y+random()*7,random()<.78?'#0c0b09bd':'#c9a68860',1+random()**3*3)
    }
  })
}

// The back half of an unwrapped cylinder runs in the opposite direction.
// Mirror only the stencils, preserving the axial stations of panel seams.
export function reverseNacelleMap(base,scorched=false){
  return texture(1024,1024,(c,w,h)=>{
    c.scale(.5,.5)
    const size=2048
    c.drawImage(base.image,0,0,size,size)
    const x=z=>2048*(1-z/3.27)
    for(const [z,y,half] of [[1.11,301,53],[1.81,364,42],[2.46,848,51],[.39,237,41],[1.29,1321,48],[2.22,471,46],[2.97,618,44],[.335,745,36],[.68,325,36]]){
      const a=Math.round(x(z))
      c.save();c.translate(a,y);c.scale(-1,1)
      c.drawImage(base.image,a-half,y-14,half*2,32,-half,-14,half*2,32)
      c.restore()
    }
    const b=x(.38)
    c.save();c.translate(b,1292);c.scale(-1,1)
    c.drawImage(base.image,b-8,1263,16,58,-8,-29,16,58);c.restore()
    if(!scorched)return
    const {random,line,soft}=painter(c,829)
    soft(761,826,753,584,'#0c0a09f2')
    soft(1107,767,188,332,'#ad6b3b89')
    soft(678,862,257,438,'#bc8550a0')
    for(let i=0;i<285;i++){
      const a=random()*Math.PI*2
      const depth=random()*.52+.76
      const px=935+Math.cos(a)*347*depth,py=793+Math.sin(a)*303*depth
      const strength=random()
      const len=(16+random()**2*654)*(1.05-.4*Math.cos(a))
      soft(px-len*.4,py,len,3+random()**3*59,strength<.72?'#09070893':'#8b593322')
      if(i%3===0)line(px,py,px-len,py+random()*11,'#07050459',.52+random()*1.99)
    }
    for(let i=0;i<790;i++){
      const a=random()*tau
      const x=915+Math.cos(a)*350*(.79+.45*random()),y=810+Math.sin(a)*297*(.74+.54*random())
      line(x,y,x-random()**6*82-2,y-2+random()*6,random()>.5?'#ce9c64b1':'#e3d2c58e',1+random()**4*6)
    }
    for(let i=0;i<168;i++){
      const y=500+random()*598
      const x=883-322*Math.sqrt(Math.max(.01,1-((y-790)/318)**2))
      const d=random()*413+135
      soft(x-d*.44,y,d,3+random()**4*37,random()>.72?'#ac774139':'#06060875')
      if(i%3===1)line(x,y,x-d*.64,y+.039*d,'#b29c8048',1+random()**3*2.7)
    }
  })
}
