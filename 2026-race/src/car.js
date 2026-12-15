import {helmet} from './helmet'
import {makeWheel} from './wheel'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mat,mesh,box,rod,line,canvas,patch,V,merge,images} from './kit'
import {signature,podSkin,layVinyl,surface,coat} from './livery'
const tau=2*Math.PI,signpow=(v,n)=>Math.sign(v)*Math.pow(Math.abs(v),n)
const carbon=mat('#14161a',.25,.45), alloy=mat('#737378',.86,.23), black=mat('#07080a',.1,.5)
const darkGlass=mat('#151c2c',.83,.10)
const red=mat('#e11122',.35,.32,{emissive:0xff0011,emissiveIntensity:4})
function solid(g,m,x,y,z,w,h,d,r=.012){return mesh(g,new RoundedBoxGeometry(w,h,d,1,r),m,x,y,z)}
function ellipse(g,m,x,y,z,w,h,d){
 let o=mesh(g,new T.SphereGeometry(1,24,16),m,x,y,z)
 o.scale.set(w,h,d);return o
}
// Longitudinal sections [z, half-width, floor, crown, optional lateral offset]
function hull(g,m,sections,n=.63){
 const sec=sections.map(([z,w,b,t,x=0])=>[z,w,b,t,x])
 function point(u,v){
  const f=v*(sec.length-1),i=Math.min(sec.length-2,Math.floor(f)),[z,w,b,t,x]=sec[i].map((a,k)=>a+(sec[i+1][k]-a)*(f-i))
  return [x+w*signpow(Math.sin(u*tau),n),(t+b)/2+(t-b)*.5*signpow(Math.cos(u*tau),n),z]
 }
 const skin=patch(point,48,sec.length-1,true)
 if(m.userData.pod)layVinyl(skin,m.userData.pod)
 mesh(g,skin,m)
 for(let end of [0,1]){
  const [z,w,b,t,x]=sec[end?sec.length-1:0]
  mesh(g,patch((u,v)=>[x+w*v*signpow(Math.sin(u*tau),n),(t+b)/2+(t-b)*.5*v*signpow(Math.cos(u*tau),n),z],48,1,!end),m.userData.pod?mat('#10141a',.1,.5):m)
 }
 return point
}
function badge(bg,fg,draw,w=1024,h=256){
 const map=canvas(w,h,(c,w,h)=>{
  if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
  c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle'
  draw(c,w,h)
 })
 return mat(0xffffff,.17,.32,{map,alphaTest:.35,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}
function vinyl(g,m,x,y,z,w,h,rx=0,ry=0,rz=0){
 let p=mesh(g,new T.PlaneGeometry(w,h),m,x,y,z)
 p.rotation.set(rx,ry,rz,'YXZ');return p
}
let contact
const intake=mat('#060709',.02,.87),shade=mat('#101012',.28,.51)
const undertray=mat('#131418',.21,.59)
export function car(team){
 const group=new T.Group(),g=new T.Group()
 const paint=new T.MeshPhysicalMaterial({color:team.paint,metalness:.37,roughness:.245,clearcoat:.53,clearcoatRoughness:.103}),trim=mat(team.stripe,.33,.26)
 const {ink,icon}=team
 const mark=images[icon+(ink==='#ffffff'?'white':'black')]
 surface(paint,'pearl');surface(carbon,'carbon');surface(undertray,'carbon')
 const whiteWing=team.id==='OpenAI'
 const word=badge(null,whiteWing?ink:'white',(c,w,h)=>signature(c,team,w/2,h/2,1839,281,!whiteWing),1920,340)
 const noseTag=badge(null,ink,(c,w,h)=>{c.font='800 139px Inter';c.fillText('arena.ai',512,116,882)})
 const no=badge(null,ink,(c,w,h)=>{c.font='italic 800 233px Barlow';c.fillText(team.num,w/2,119,247)},256,256)
 const emblem=badge(null,ink,c=>c.drawImage(mark,5,5,246,246),256,256)
 const small=badge(null,whiteWing?ink:'white',(c,w,h)=>{c.font='800 130px Inter';c.fillText('ARENA.AI',512,121,932)})
 // Ground-effect floor, cockpit cell and swept nose
 hull(g,undertray,[[-1.18,.24,.095,.145],[-.9,.59,.085,.132],[-.73,.927,.076,.116],[.94,.95,.071,.119],[1.19,.69,.08,.14],[1.55,.525,.105,.18],[2.18,.53,.216,.265]],.24)
 hull(g,paint,[[-2.6,.067,.161,.201],[-2.54,.096,.148,.236],[-2.27,.114,.16,.28],[-1.91,.136,.198,.353],[-1.43,.17,.237,.434],[-1.15,.235,.23,.512],[-.78,.285,.16,.618],[-.54,.331,.12,.666],[-.13,.35,.119,.619],[.32,.352,.12,.649],[.83,.309,.13,.637],[1.38,.233,.147,.53],[1.98,.148,.17,.405]],.54)
 for(let s of [-1,1]){
  line(g,trim,[[.085*s,.231,-2.48],[.117*s,.316,-1.93],[.154*s,.392,-1.46],[.2*s,.489,-1.12],[.249*s,.568,-.8],[.304*s,.581,-.44]],.014)
  // Venturi ridges
  for(let j=0;j<3;j++){
   let x=s*(.41+.136*j)
   hull(g,carbon,[[-1.01-j*.017,.007,.111,.163,x],[-.83,.012,.115,.223,x+.069*s],[-.24,.009,.119,.133,x+.14*s]],.4)
  }
  line(g,trim,[[s*.697,.116,-.851],[s*.915,.114,-.709],[s*.946,.114,.962],[s*.68,.133,1.14]],.008)
  // Raised and undercut side pods, carbon radiator mouths
  const livery=podSkin(team,s)
  livery.userData.pod=s
  surface(livery,'pearl')
  hull(g,livery,[[-.62,.168,.431,.522,.482*s],[-.539,.243,.38,.589,.546*s],[-.432,.286,.297,.619,.566*s],[-.258,.289,.203,.628,.59*s],[.15,.286,.176,.606,.601*s],[.545,.279,.161,.556,.586*s],[.85,.255,.149,.494,.526*s],[1.125,.206,.133,.409,.424*s],[1.47,.129,.121,.332,.36*s],[1.93,.058,.153,.255,.24*s]],.49)
  ellipse(g,intake,s*.524,.471,-.612,.2,.064,.025)
  line(g,shade,[[s*.34,.466,-.625],[s*.417,.416,-.627],[s*.611,.415,-.625],[s*.706,.459,-.616]],.008)
  for(let j=0;j<3;j++)rod(g,carbon,[s*(.41+.1*j),.42,-.636],[s*(.44+.1*j),.523,-.636],.003)
  // Fasteners and panel seams around the intakes
  for(let j=0;j<4;j++)ellipse(g,alloy,s*(.385+j*.075),.55,-.594,.005,.005,.005)
  line(g,carbon,[[s*.329,.538,-.614],[s*.6,.565,-.594],[s*.75,.536,-.532],[s*.81,.493,-.482]],.012)
  for(let j=0;j<8;j++){
   const panel=solid(g,carbon,s*(.502-j*.006),.618-j*.0071,.02+j*.061,.19,.012,.032,.005)
   panel.rotation.set(.19,-s*.21,0)
  }
  // Roll-hoop mirrors and stay
  rod(g,carbon,[s*.264,.591,-.523],[s*.578,.68,-.463],.014)
  rod(g,carbon,[s*.512,.56,-.532],[s*.581,.675,-.458],.009)
  solid(g,trim,s*.581,.687,-.432,.166,.076,.079,.023)
  solid(g,darkGlass,s*.581,.687,-.391,.14,.053,.008,.004)
  for(const rear of [false,true]){
   const z=rear?1.545:-1.615,root=rear?.1:.067
   for(const h of [.231,.435]){
    for(const dz of [-.39,.38]){
     rod(g,carbon,[s*root,h+(rear?-.012:-.041)+(dz<0?(h>.33?-.124:.028):.026),z+dz],[s*.768,h-.027,z],.023,.019)
    }
   }
   rod(g,alloy,[s*.081,rear?.353:.405,z+.364],[s*.748,.243,z-.041],.016,.014)
   if(rear){
    rod(g,carbon,[s*.108,.311,1.75],[s*.108,.427,1.984],.035)
    rod(g,carbon,[s*.21,.194,1.92],[s*.077,.293,1.99],.026)
   }
   rod(g,carbon,[s*root,.284,z-.18],[s*.76,.303,z-.114],.016)
  }
 }
 vinyl(g,noseTag,0,.331,-2.031,.18,.094,-Math.PI/2+.19,Math.PI,0)
 vinyl(g,no,0,.421,-1.571,.236,.306,-Math.PI/2+.185,Math.PI,0)
 vinyl(g,emblem,0,.543,-1.087,.256,.275,-Math.PI/2+.255,Math.PI,0)
 // Multi-element front wing with cambered flaps and outwash tips
 for(const s of [-1,1]){
  for(let j=0;j<4;j++){
   const a=-2.645+j*.124
   mesh(g,patch((u,v)=>{
    const edge=.085+u*.914
    return [s*edge,.091+.046*j+.043*v+.025*Math.sin(v*Math.PI)+.062*u**4-.043*u*Math.sin(j*.91),a+v*.163+.152*u**2]
   },18,6),[carbon,paint,carbon,paint][j]).material.side=T.DoubleSide
  }
  for(const dx of [.312,.71]){
   const x=s*dx,z=-2.574+.163*dx*dx
   rod(g,carbon,[x,.123,z],[x,.254,z+.372],.006,.006,5)
   for(let j=0;j<4;j++)rod(g,alloy,[x-.004,.12+.045*j,z+j*.124],[x+.004,.12+.045*j,z+j*.124],.009,.009)
  }
  solid(g,carbon,s*.98,.184,-2.202,.052,.215,.554,.02).rotation.x=-.125
  solid(g,paint,s*.996,.225,-2.198,.032,.151,.533,.015).rotation.x=-.125
  vinyl(g,no,s*1.015,.223,-2.212,.154,.139,0,s*Math.PI/2)
  rod(g,carbon,[s*.092,.12,-2.52],[s*.1,.204,-2.39],.019)
  for(let k=0;k<4;k++){
   const z=1.64+k*.02,x=s*(.13+k*.106)
   box(g,carbon,x,.15,z+.26,.014,.147,.67).rotation.x=-.224
  }
 }
 // Cockpit interior, helmet, visor, protective halo
 ellipse(g,black,0,.633,-.093,.277,.064,.413)
 ellipse(g,carbon,0,.665,.134,.27,.103,.191)
 solid(g,carbon,0,.687,-.369,.279,.093,.076,.029)
 helmet(g,team)
 line(g,carbon,[[-.274,.642,.185],[-.274,.8,-.07],[-.216,.873,-.278],[0,.88,-.418],[.216,.873,-.278],[.274,.8,-.07],[.274,.642,.185]],.029,9)
 rod(g,carbon,[0,.652,-.492],[0,.891,-.415],.023,.017)
 for(let s of [-1,1])line(g,paint,[[s*.314,.626,-.34],[s*.314,.635,-.075],[s*.271,.733,.205],[s*.208,.807,.305]],.039)
 // Airbox and tapered engine spine
 hull(g,paint,[[.189,.138,.585,.993],[.281,.182,.543,1.047],[.466,.193,.504,1.052],[.638,.174,.435,1.017],[.945,.136,.35,.91],[1.328,.12,.303,.771],[1.708,.081,.273,.646],[2.008,.049,.269,.493]],.68)
 ellipse(g,shade,0,.926,.215,.132,.114,.065)
 ellipse(g,intake,0,.951,.166,.1,.071,.032)
 solid(g,carbon,0,1.059,.369,.261,.047,.067)
 solid(g,trim,0,1.079,.369,.231,.018,.06)
 for(let s of [-1,1]){
  line(g,trim,[[s*.14,.933,.243],[s*.179,.9,.462],[s*.146,.834,.81],[s*.104,.696,1.33],[s*.064,.538,1.836]],.014)
  vinyl(g,no,s*.195,.779,.493,.213,.204,0,s*Math.PI/2)
  vinyl(g,small,s*.169,.69,.922,.36,.094,0,s*Math.PI/2)
 }
 rod(g,carbon,[0,.624,-.779],[0,.864,-.724],.006,.002)
 solid(g,shade,0,.293,1.94,.308,.258,.178,.045)
 rod(g,black,[0,.34,1.976],[0,.363,2.19],.074,.072)
 rod(g,alloy,[0,.34,2.119],[0,.355,2.198],.079,.077)
 rod(g,intake,[0,.355,2.196],[0,.356,2.208],.063,.063,24)
 for(let i=0;i<5;i++)for(let s of [-1,1]){
  const x=s*(.149+.072*i)
  box(g,shade,x,.142,2.065,.042,.132,.22).rotation.x=-.2
 }
 box(g,undertray,0,.252,2.15,1.083,.029,.111)
 box(g,shade,0,.102,2.16,1.008,.015,.08)
 for(let s of [-1,1]){
  rod(g,carbon,[s*.097,.291,1.885],[s*.54,.723,2.267],.013)
  rod(g,carbon,[s*.541,.722,2.14],[s*.084,.363,1.9],.018)
 }
 for(let s of [-1,1]){
  rod(g,carbon,[s*.092,.296,1.921],[s*.128,.863,2.082],.027)
  solid(g,carbon,s*.541,.807,2.134,.039,.385,.511,.019).rotation.x=-.106
  solid(g,paint,s*.553,.861,2.12,.029,.27,.501,.013).rotation.x=-.106
  vinyl(g,emblem,s*.571,.849,2.115,.211,.211,0,s*Math.PI/2)
  solid(g,red,s*.539,.859,2.397,.017,.109,.013,.004)
  line(g,carbon,[[s*.532,.716,2.24],[s*.438,.586,2.077],[s*.104,.333,1.956]],.022)
 }
 solid(g,carbon,0,.739,2.059,1.068,.061,.395,.025).rotation.x=-.245
 solid(g,paint,0,.796,2.195,1.079,.039,.171,.017).rotation.x=-.286
 solid(g,whiteWing?paint:carbon,0,.921,2.28,1.11,.189,.117,.022).rotation.x=.22
 solid(g,trim,0,1.023,2.235,1.082,.013,.176,.005)
 vinyl(g,word,0,.926,2.345,.963,.172,.22)
 vinyl(g,word,0,.931,2.213,.944,.156,-.205,Math.PI)
 solid(g,black,0,.242,2.21,.15,.189,.039)
 for(let j=0;j<4;j++)for(let k=0;k<3;k++)box(g,red,.036*(k-1),.19+j*.034,2.233,.025,.022,.011)
 const body=merge(g,true,true);group.add(body)
 // Darken recessed surfaces underneath the side pods, around the helmet and within the rear diffuser.
 body.traverse(o=>{
  if(!o.isMesh)return
  const pos=o.geometry.attributes.position,norm=o.geometry.attributes.normal
  const ambient=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
   const y=pos.getY(i),x=Math.abs(pos.getX(i)),z=pos.getZ(i)
   let occlusion=1-.36*Math.exp(-Math.max(y-.09,0)*7)
   occlusion*=1-.29*Math.max(0,-norm.getY(i))
   if(z>-1.04&&z<1.46)occlusion*=1-.42*Math.exp(-(((y-.18)*4.8)**2+((x-.35)*2.6)**2))
   if(z>1.72&&y<.54)occlusion*=.56
   if(x<.36&&Math.abs(z)<.36&&y<.77)occlusion*=.72
   ambient.fill(occlusion,i*3,i*3+3)
  }
  o.geometry.setAttribute('color',new T.BufferAttribute(ambient,3))
  o.material=o.material.clone();o.material.vertexColors=true
 })
 const wheels=[]
 for(let side of [-1,1])for(let rear of [0,1]){
  const w=makeWheel(team,rear,side)
  group.add(w);wheels.push(w)
 }
 // Mark vehicle pixels for the moving-camera shutter pass
 group.traverse(o=>{
  if(!o.isMesh)return
  coat(o)
 })
 if(!contact){
  const ao=canvas(256,512,(c,w,h)=>{
   function spot(x,y,r,d,strength){
    c.save();c.translate(x,y);c.scale(r,d)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(0,0,0,'+strength+')');g.addColorStop(.48,'rgba(0,0,0,'+strength*.86+')');g.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
   }
   spot(128,262,95,247,.87);spot(128,281,104,144,.74)
   for(let x of [70,186])for(let y of [141,365])spot(x,y,28,42,1)
   spot(128,87,98,31,.66)
  })
  contact=new T.MeshBasicMaterial({color:0x080b11,map:ao,transparent:true,depthWrite:false,opacity:.86})
 }
 vinyl(group,contact,0,.021,0,3.56,7.12,-Math.PI/2)
 group.update=(s,t,j)=>{
  for(const w of wheels)w.rotation.set(-s/.365,w.position.z<0?group.steer:0,0,'YXZ')
  // Chassis heave follows the tarmac. Roll and pitch depend on curvature
  // and longitudinal acceleration. The wheel contact patches stay planted.
  body.position.y=.0017*Math.sin(s*1.53+3*j)+.0023*Math.sin(s*.49+j)-.0042*(group.speed/50)**2
  body.rotation.x=.00061*group.longitudinal
  body.rotation.z=-.00069*group.lateral+.0013*Math.sin(s*.65+j)
 }
 return group
}
