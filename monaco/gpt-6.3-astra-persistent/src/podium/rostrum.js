// The dais is part of the timing-straight scene. Local negative Z faces
// the road. Looking over the winners' shoulders reveals Port Hercule.
import * as T from 'three'
import {sample} from '../track.js'
import {Batch,at,yaw,drawTex,vec,lambert,std,tint,basic,rng,root} from '../world/mesh.js'
import {frame} from '../world/classic.js'
import {batch,clearKit} from '../terrace/kit.js'
const {PI,cos,sin}=Math
const navy=0x121d2c,enamel=0x253446,red=0xcb1830,white=0xf5f5ef,calico=0xfff1db
const pipe=0x8c9699,gold=0xf0c386,bronze=0x94785a
export const places=[
 {x:0,y:.746,z:-.09,w:2.17},
 {x:2.058,y:.556,z:.113,w:1.891},
 {x:-2.058,y:.459,z:.113,w:1.891}
]
export const jets=[{x:3.872,y:.427,z:-1.277},{x:3.556,y:.427,z:1.254}]
function atlas(){
 // Backlit typographic panels use a three-pixel gutter on all sides.
 const slots={}
 const map=drawTex(2048,2048,ctx=>{
   const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
   const tile=(key,x,y,w,h,bg,paint)=>{
     slots[key]=[(x+3)/2048,1-(y+h-3)/2048,(x+w-3)/2048,1-(y+3)/2048]
     ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x,y)
     box(0,0,w,h,bg);paint(w,h);ctx.restore()
   }
   const label=(str,x,y,size,max,color='#fffff5',style='italic 900',face='Arial, sans-serif')=>{
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=style+' '+size+'px '+face
     ctx.fillStyle=color;ctx.fillText(str,x,y,max)
   }
   function wedge(x,y,w,h,c,run){
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w-run,y+h);ctx.lineTo(x-run,y+h);ctx.fillStyle=c;ctx.fill()
   }
   const amber='#ffce88',paper='#fffaf2',ink='#122033',fire='#c61935'
   function crest(x,y,s){
     ctx.save();ctx.translate(x,y);ctx.scale(s,s)
     ctx.strokeStyle=amber;ctx.fillStyle=amber;ctx.lineWidth=4
     for(let d of [-1,1]){
       ctx.save();ctx.scale(d,1)
       ctx.beginPath();ctx.moveTo(-20,86);ctx.bezierCurveTo(56,79,105,19,78,-47);ctx.stroke()
       for(let i=0;i<11;i++){
         const t=1.425-i*.172,x=85*cos(t),y=85*sin(t)
         for(let a of [-1,1]){
          ctx.beginPath();ctx.ellipse(x+cos(t)*9*a,y+sin(t)*9*a,5,14,t+.54*a,0,PI*2);ctx.fill()
         }
       }
       ctx.restore()
     }
     ctx.beginPath();ctx.moveTo(-42,-53);ctx.lineTo(-53,-92);ctx.lineTo(-21,-71)
     ctx.lineTo(0,-101);ctx.lineTo(21,-71);ctx.lineTo(53,-92);ctx.lineTo(42,-53);ctx.closePath();ctx.fill()
     box(-42,-49,84,5,amber)
     label('M',0,13,116,115,amber,'italic bold','Georgia')
     ctx.restore()
   }
   const stripes=(w,h,bg=ink)=>{
     const g=ctx.createLinearGradient(0,0,w,h)
     g.addColorStop(0,bg);g.addColorStop(.6,'#1b2d42');g.addColorStop(1,bg)
     ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
     for(let j=-2;j<18;j++)wedge(j*w/12,0,w*.029,h,'#a9b6b908',h*.4)
   }
   tile('banner',0,0,2048,192,ink,(w,h)=>{
     stripes(w,h);crest(116,98,.736);crest(w-116,98,.736)
     label('GRAND  PRIX  DE  MONACO',w/2,103,139,1527,paper,'bold','Georgia, serif')
     for(let y of [7,h-11])box(9,y,w-18,4,amber)
   })
   tile('race',0,192,2048,208,fire,(w,h)=>{
     for(let j=0;j<20;j++)wedge(j*128,0,54,h,'#8a0e1c4f',125)
     label('G R A N D   P R I X   D E   M O N A C O',w/2,111,126,w*.917,paper)
   })
   tile('arms',0,400,624,720,ink,(w,h)=>{
     stripes(w,h)
     for(let i=0;i<2;i++){ctx.strokeStyle=amber;ctx.lineWidth=i?2:6;ctx.strokeRect(19+i*11,19+i*11,w-38-i*22,h-38-i*22)}
     crest(w/2,292,2.11)
     label('MONACO',w/2,568,85,487,paper,'bold','Georgia')
     label('M O N T E   C A R L O',w/2,643,41,456,amber,'bold')
   })
   tile('partners',624,400,592,720,fire,(w,h)=>{
     for(let j=0;j<6;j++){
       const b=j%2===0?paper:fire,f=j%2===0?ink:paper
       box(0,j*120,w,120,b)
       const names=['GIRO','A P E X','R I V I E R A','ALTIO','B E L L U N O','CÔTE  D’AZUR']
       label(names[j],w/2,j*120+64,j%3===2?55:76,.84*w,f,j%3===2?'bold':'italic 900')
     }
   })
   tile('marque',1216,400,832,720,fire,(w,h)=>{
     const g=ctx.createLinearGradient(0,0,0,h)
     g.addColorStop(0,'#da2132');g.addColorStop(1,'#87091f')
     ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
     crest(w/2,359,3.21)
   })
   for(let i=0;i<3;i++)tile(i,i*680,1120,680,592,ink,(w,h)=>{
      stripes(w,h,'#101927')
      for(let k=0;k<2;k++)wedge(78+580*k,0,22,h,'#ffcd8542',129)
      label(String(i+1),w*.489,h*.56,614,560,paper,'italic 900','Arial Black, Arial')
   })
   tile('cirque',0,1712,2048,336,ink,(w,h)=>{
      stripes(w,h);crest(158,h/2,1.126);crest(w-158,h/2,1.126)
      label('M  O  N  A  C  O',w/2,182,191,w*.671,amber,'bold','Georgia')
   })
 },false)
 return {slots,map}
}
function raise(b,labels,key,x,y,z,w,h,rot=0,c=white){
 const p=frame(vec(x,y,z),rot)
 // The front face points along -Z, so the lettering starts at local +X.
 b.quad(p(w/2,-h/2),p(-w/2,-h/2),p(-w/2,h/2),p(w/2,h/2),c,...labels[key])
}
export function rostrum(parent,town,staff){
 const p=sample(68.7),angle=yaw(p)+PI/2,origin=at(p,15.258).setY(12.72)
 const stage=root(parent),local=frame(origin,angle),random=rng(3076)
 stage.position.copy(origin);stage.rotation.y=angle;stage.name='Tribune d’honneur'
 const paint=new Batch(),iron=new Batch(),textile=new Batch(),glazing=new Batch(),trims=new Batch(),sign=new Batch(),lamps=new Batch()
 const {slots,map}=atlas()
 const panel=(...a)=>raise(sign,slots,...a)
 const box=(b,x,y,z,w,h,d,c,a=0)=>b.box(vec(x,y,z),w,h,d,c,a)
 const beam=(a,b,w,c=pipe,n=6)=>iron.beam(vec(...a),vec(...b),w,c,n)
 const led=(x,y,z,w,h,d,t=calico,f=1.75)=>box(lamps,x,y,z,w,h,d,tint(t,f))
 const side=T.DoubleSide
 const brushed=std({roughness:.334,metalness:.682,side}),steel=std({metalness:.35,roughness:.52,side})
 const enamelled=std({roughness:.231,metalness:.226}),soft=lambert({side})
 const gable=std({roughness:.143,metalness:.61,side,envMapIntensity:1.179})
 gable.userData.window=true
 const W=22.8,B=W/2,D=11.091,A=D/2
 // Raised deck, glazed viewing lounge, two mechanical floors and coffered fascia.
 box(paint,0,-7.154,0,W-.42,6.894,D-.49,0xc2c0b5)
 box(paint,0,-3.5,0,W,.488,D,white)
 box(paint,0,-1.956,0,W-.79,3.041,D-.566,navy)
 box(paint,0,-.269,0,W,.57,D,white)
 for(let d of [-1,1]){
    const h=A*d
    box(glazing,0,-1.926,h-d*.235,W-.7,2.669,.07,0x44576a)
    box(iron,0,-2.926,h-d*.103,W-.75,.086,.164,pipe)
    box(iron,0,-.555,h-d*.089,W+.082,.135,.302,red)
    box(iron,0,-3.261,h-d*.107,W,.105,.322,navy)
    for(let k=0;k<=14;k++)box(iron,(-.5+k/14)*(W-.786),-1.939,h-d*.194,.062,2.676,.183,steelGrey(k))
    for(let k=0;k<4;k++){
      const x=(k-1.5)*5.57
      box(paint,x,-5.282,h-d*.16,5.362,2.998,.065,0x555c61)
      for(let v=0;v<13;v++)box(iron,x,-6.636+v*.227,h-d*.132,5.264,.062,.096,0x81868b)
    }
    box(paint,0,-4.019,h,W+.012,.796,.22,navy)
    panel('race',0,-4.023,h+d*.123,11.85,.741,d===1?PI:0)
    for(let k of [-1,1])panel('cirque',8.617*k,-4.019,h+d*.121,5.202,.746,d===1?PI:0)
 }
 function steelGrey(k){return k%7===0?0x6d7880:0xc8cccd}
 for(let d of [-1,1]){
    const h=B*d
    box(glazing,h-d*.22,-1.937,0,.117,2.636,D-.44,0x415663)
    box(iron,h-d*.086,-.554,0,.291,.127,D,red)
    for(let k=-3;k<=3;k++)box(iron,h-d*.126,-1.951,k*1.66,.176,2.74,.062,0x8d9598)
    for(let k=-1;k<=1;k++){
      box(paint,h-d*.167,-5.461,k*3.361,.133,2.968,3.15,0x9d9e98)
      for(let i=0;i<10;i++)box(iron,h-d*.085,-6.668+i*.252,k*3.361,.094,.106,3.057,0x7d8589)
    }
 }
 // A pressed-rubber photographer's trench on the front edge.
 box(paint,0,.013,0,W,.06,D,0x56616a)
 for(let i=-6;i<=6;i++){
   const x=i*1.653
   box(trims,x,.046,0,.013,.006,D,0x262626)
   for(let k of [-1,1])box(trims,x+.042,.048,k*5.187,.035,.011,.034,pipe)
 }
 for(let j=-3;j<=3;j++)box(trims,0,.046,j*1.518,W,.006,.012,0x252934)
 // The platform has a deep red centre runner with a narrow stitched edge.
 box(textile,0,.068,-.315,12.645,.054,7.572,0x9d1126)
 for(let d of [-1,1]){
   box(iron,0,.093,-.315+d*3.596,12.541,.012,.021,gold)
   box(iron,d*6.158,.093,-.315,.024,.012,7.215,gold)
   box(iron,d*6.107,.094,-.315,.012,.012,7.135,0xf1dbb7)
 }
 // Pair of open steel towers, angled sponsor fins and a floating top rail.
 for(let d of [-1,1]){
   const X=d*5.54
   box(paint,X,2.628,2.569,2.171,5.189,.637,0x101c2a)
   for(let i=0;i<11;i++){
      const x=X-.98+i*.194
      box(iron,x,2.635,2.207,.079,5.1,.179,0x344153,.224*d)
   }
   for(let j of [-1,1]){
     box(iron,X+j*1.044,2.622,2.137,.078,5.163,.117,gold)
     led(X+j*.975,2.619,2.112,.029,5.159,.042,0xffe6b9)
   }
   for(let h of [1.237,3.621]){
     box(paint,X,h,2.08,1.79,2.269,.101,0x9b7346)
     panel(h<2?'marque':'arms',X,h,2.021,1.757,2.216)
   }
   for(let j=0;j<2;j++){
     const x=d*(7.166+.904*j),rot=-d*.273,z=2.81+.184*j
     box(iron,x,1.568,z,.836,3.112,.128,0x282936,rot)
     panel('partners',x+.082*d,1.578,z-.12,.773,2.974,rot)
   }
   for(let j=0;j<17;j++){
     const x=d*(4.029+j*.139)
     box(iron,x,5.27,2.11,.056,.354,.115,bronze,-d*.25)
   }
   for(let dx of [-.498,.498]){
     for(let z of [2.942,3.469]){
       beam([X+dx,0,z],[X+dx,5.266,z],.046)
       for(let k=0;k<6;k++)beam([X+dx,k*.863,z],[X-dx,k*.863+.858,z],.025,0x818283,5)
     }
   }
 }
 box(paint,0,5.15,2.287,13.907,.875,.684,navy)
 box(iron,0,4.739,2.243,13.968,.085,.626,gold)
 box(iron,0,5.595,2.257,13.929,.062,.592,gold)
 for(let k of [-1,1])panel('banner',0,5.155,2.287+.351*k,13.853,.763,k<0?0:PI)
 led(0,4.736,2.002,13.75,.041,.044)
 for(let k=-4;k<=4;k++){
   const x=k*.923
   box(iron,x,4.594,2.239,.31,.182,.344,0x2a2d30)
   led(x,4.571,2.056,.24,.083,.026,0xfff3dd,3.68)
 }
 // Keep the aperture clear behind the drivers. Perimeter barriers have
 // steel cable infill and a machined cap in the same brass as the podium.
 const rail=(a,b,n)=>{
   const p=(u,h)=>vec(a[0]*(1-u)+b[0]*u,h,a[1]*(1-u)+b[1]*u)
   for(let j=0;j<=n;j++)iron.pole(p(j/n,.61),.026,1.16,pipe,6)
   for(let y of [.231,.526,.839,1.176])iron.beam(p(0,y),p(1,y),y>1?.033:.009,y>1?gold:pipe,6)
 }
 for(let d of [-1,1]){
   rail([-B+.1,d*(A-.119)],[B-.1,d*(A-.119)],16)
   rail([d*(B-.118),-A+.118],[d*(B-.118),A-.118],8)
   rail([d*6.972,-3.486],[d*10.854,-3.486],4)
   rail([d*6.972,-3.486],[d*6.972,1.787],4)
 }
 // Media riser and back stairs. Camera posts keep the middle clear for the lift.
 for(let d of [-1,1]){
   box(paint,d*4.232,.242,-4.741,3.656,.4,1.275,0x252c34)
   for(let j=0;j<6;j++)box(iron,d*4.235,.443,-5.249+j*.183,3.65,.018,.043,0x3d4144)
   for(let k=0;k<2;k++){
     const x=d*(2.776+k*1.994)
     box(iron,x,.634,-5.403,.084,1.193,.083,pipe)
     box(iron,x,1.288,-5.403,.366,.17,.031,navy)
   }
 }
 box(paint,0,.568,-A+.091,12.913,1.011,.199,navy)
 panel('cirque',0,.56,-A-.021,8.677,.953)
 for(let d of [-1,1])led(5.415*d,.566,-A-.021,1.858,.051,.028)
 // Enameled podium bodies are separate from the thin, luminous inlay.
 const major=batch('Palmarès',{enamel:enamelled,edge:brushed})
 for(let i=0;i<places.length;i++){
   const {x,y,z,w}=places[i]
   // Keep the dark inset pad proud of the body to avoid two coincident
   // coplanar surfaces flickering between the boots during the crane shot.
   major.round('enamel',navy,x,.5*(y+.082),z,w,y-.106,1.751,.065)
   major.round('edge',gold,x,y-.056,z,w+.016,.057,1.77,.022)
   major.round('edge',bronze,x,.143,z,w+.013,.04,1.759,.013)
   major.round('enamel',0x353a40,x,y-.009,z,w-.08,.018,1.644,.006)
   for(const d of [-1,1]){
     box(iron,x+d*(w*.5-.078),y+.0006,z,.008,.0021,1.567,bronze)
     box(iron,x,y+.0007,z+.779*d,w-.152,.002, .008,bronze)
     for(const side of [-1,1]){
       const x0=x+d*(w*.5-.079),z0=z+.778*side
       iron.pole(vec(x0,y+.0027,z0),.013,.006,gold,9)
       box(trims,x0,y+.0058,z0,.018,.002,.003,navy,.721)
     }
   }
   const plaqueHeight=y-.213,plaqueWidth=plaqueHeight*1.217,centerY=.5*(y+.059)
   panel(i,x,centerY,z-.898,plaqueWidth,plaqueHeight)
   box(iron,x,centerY,z-.888,plaqueWidth+.021,plaqueHeight+.024,.015,bronze)
   for(let side of [-1,1]){
     const gap=(w-plaqueWidth)*.5-.119,dx=side*(plaqueWidth*.5+.047+gap*.5)
     led(x+dx,y-.112,z-.878,gap,.015,.02,0xffe3a6,2.12)
     led(x+dx,.156,z-.883,gap,.013,.021,0xffebc8,1.28)
     box(iron,x+dx,centerY,z-.878,gap*.66,.012,.014,0xedc478)
   }
   for(let j=-3;j<=3;j++)box(trims,x+j*.209,y+.001,z-.654,.127,.002,.012,0x11161a)
 }
 for(let d of [-1,1]){
   const x=d*3.359
   box(textile,x,.156,.141,.676,.122,1.637,0x1d232e)
   box(iron,x,.221,.14,.657,.019,1.601,gold)
   for(const jet of jets){
     const x=d*jet.x,z=jet.z
     box(paint,x,.13,z,.312,.073,.316,navy)
     box(iron,x,.183,z,.257,.089,.25,0x242732)
     iron.pole(vec(x,.304,z),.093,.227,0x242a33,13)
     iron.pole(vec(x,.393,z),.101,.046,gold,16)
     iron.pole(vec(x,.419,z),.089,.015,0x13171d,16)
     box(iron,x,.185,z-.134,.101,.051,.024,navy)
     led(x,.185,z-.149,.044,.012,.004,0xf03d21,1.65)
   }
 }
 const dais=major.finish(stage);clearKit()
 // Two banks of television lights hang over the press rail.
 for(let d of [-1,1]){
   const x=d*6.542,z=-3.968
   box(iron,x,.125,z,.608,.171,.601,navy)
   iron.pole(vec(x,1.947,z),.042,3.749,pipe,8)
   box(iron,x,3.667,z,.988,.647,.186,0x1e2631)
   for(let j=-2;j<=2;j++)for(let k=-1;k<=1;k++)led(x+j*.181,3.667+k*.18,z+.096,.142,.136,.035,0xffefde,3)
   box(iron,x,3.372,z+.015,1.030,.035,.338,0x1d2128)
   box(iron,x,3.995,z+.015,1.031,.036,.337,0x1d2128)
 }
 // Aligned hedges and red geraniums flank the press yard.
 for(let d of [-1,1])for(let j=0;j<4;j++){
   const x=d*(7.514+j*.958)
   box(paint,x,.368,-4.086,.934,.655,.789,0x615443)
   box(iron,x,.679,-4.086,.966,.071,.822,bronze)
   for(let k of [-1,1])town.beds.push([j%2?'hedge':'rose',local(x+k*.23,.699,-4.103),.739,.539,1])
 }
 const party=[],press=[]
 function person(x,y,z,role,variant,focus=0){
   const dir=Math.atan2(x-focus,z),a=staff.at({position:local(x,y,z),yaw:angle+dir,role,variant,team:'VELOCE'})
   a.visible=false
   party.push(a);return a
 }
 for(let d of [-1,1]){
   for(let j=0;j<4;j++){
     const x=d*(2.816+j*.902),y=.454,z=-4.793+(random()-.5)*.255
     const role=j===2?'camera':'photographer'
     const actor=person(x,y,z,role,j+(d===1?2:0),-d*.365)
     if(role==='photographer'){
       actor.tint=[0xa91f31,0x2c4e72,0xb95b16,0x9f1123,0x414653,0x8d1634][press.length]
       press.push(actor)
     }
   }
   for(let j=0;j<3;j++)person(d*(4.056+j*.848),.097,1.086+.173*random(),j===1?'official':'crew',2*j+(d===1?1:0),d*.596)
   for(let j=0;j<5;j++){
     person(d*(7.601+j*.743),.046,-1.961+random()*.422,j%2?'crew':'headset',j+(d===1?2:0),d*1.119)
     person(d*(7.549+j*.788),.046,-.647+random()*.325,'crew',j+(d===1?3:1),d*1.32)
   }
   for(let j=0;j<4;j++)person(d*(7.722+j*.907),.046,1.136+random()*.48,j===3?'marshal':'crew',j*2+(d===1?1:0),d*.498)
   for(let j=0;j<3;j++){
      const observer=local(d*(8.025+j*1.249),.046,-4.832)
      town.patrons.push([observer,angle,5,68.7+d*(8.02+j*1.249),j===1?0xe4d6c7:0x263240,1])
   }
 }
 const carpet=std({roughness:.791})
 carpet.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 daisUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndaisUV=position.xz;')
   s.fragmentShader='varying vec2 daisUV;\n'+s.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    vec2 rows=fract(daisUV*vec2(47.,104.));
    float tooth=dot(rows*(1.-rows),vec2(1.56,2.86));
    float detail=1.-smoothstep(.0025,.013,max(fwidth(daisUV.x),fwidth(daisUV.y)));
    diffuseColor.rgb*=mix(.936,.57+.684*tooth,detail);
   `)
 }
 const banner=lambert({map})
 banner.emissive.set(0xffffff);banner.emissiveMap=map;banner.emissiveIntensity=.303
 paint.mesh(stage,soft,true,true,'Podium · hospitality gallery')
 iron.mesh(stage,steel,true,true,'Podium · steelwork')
 glazing.mesh(stage,gable,false,true,'Podium · folded glass')
 sign.mesh(stage,banner,false,true,'Podium · enamel plaques')
 const details=trims.mesh(stage,soft,false,true,'Podium · floor seams')
 const light=lamps.mesh(stage,basic({side}),false,false,'Podium · media lights')
 const runner=textile.mesh(stage,carpet,true,true,'Podium · runner')
 for(let ob of [...dais.children,details,light,runner])ob.layers.set(1)
 const center=local(0,1.6,0)
 return {stage,origin,angle,local,press,party,update({camera},active,ranking){
    const d=center.distanceTo(camera.position)*Math.min(1,Math.tan(.00872664626*camera.fov)*1.64)
    dais.visible=runner.visible=active||d<132;details.visible=active||d<65;light.visible=active||d<286
    stage.visible=active||d<787
    for(let i=0;i<party.length;i++){
      const a=party[i]
      a.visible=active
      if(active&&ranking&&(a.role==='crew'||a.role==='headset'))a.team=ranking[i%6<4?0:i%6-3].team
    }
 }}
}
