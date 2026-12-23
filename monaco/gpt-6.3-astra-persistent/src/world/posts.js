// Protection and press positions. Keep crew feet on the narrow public
// sidewalk and in the plane of the local crossfall, including Mirabeau.
import * as T from 'three'
import {sample,L,diff,wrap} from '../track.js'
import {vec,rng,at,yaw,Batch,std,lambert,drawTex,tint,root} from './mesh.js'
import {createTrackStaff} from './staff.js'

const {PI,sin,cos,abs,max,min}=Math
const aid=[
 [-219,1],[-168,1],[-133,1],[-96,-1],[-52,1],[47,1],[101,-1],[176,1],[213,-1],[238,1],[279,-1],
 [317,-1],[394,1],[459,-1],[516,1],[602,-1],[669,-1],[732,1],[782,-1],[827,1],[881,-1],[924,1],[990,-1],
 [1037,1],[1109,-1],[1140,1],[1174,1],[1215,1],[1254,1],[1278,1],[1306,1],[1351,1],[1396,1],[1444,-1],[1508,-1],
 [1959,1],[2020,-1],[2077,1],[2114,-1],[2164,1],[2212,-1],[2263,1],[2322,-1],[2387,1],[2432,-1],[2490,1],
 [2537,-1],[2571,1],[2611,-1],[2667,1],[2722,-1],[2754,1],[2820,-1],[2862,-1],[2897,1],[2946,-1],[2974,-1],[3026,-1],[3065,1]
]
const press=[
 [-233,1],[-201,-1],[-184,1],[-164,-1],[-144,1],[-128,-1],[-116,1],[-89,1],[-69,-1],[-32,1],
 [19,-1],[78,1],[128,-1],[167,-1],[205,-1],[232,-1],[277,1],[314,1],[364,-1],[476,1],[535,-1],[614,1],
 [685,-1],[757,1],[805,1],[846,-1],[911,1],[958,-1],[1016,1],[1066,-1],[1126,1],[1158,-1],[1196,1],[1230,1],
 [1263,1],[1287,1],[1322,1],[1365,1],[1430,1],[1468,-1],[1501,1],[1975,1],[2031,1],[2094,1],[2128,1],[2150,-1],
 [2189,1],[2251,-1],[2348,1],[2391,-1],[2460,1],[2515,-1],[2547,1],[2587,-1],[2608,1],[2638,-1],[2709,1],
 [2735,-1],[2769,1],[2811,1],[2843,-1],[2874,1],[2922,-1],[2964,1],[3023,1],[3052,1]
]
function patchNumbers(){
 return drawTex(1024,1024,(c,w,h)=>{
  for(let i=0;i<64;i++){
    const x=i%8*128,y=(i>>3)*128
    c.fillStyle='#e2ddd4';c.fillRect(x,y,128,128)
    c.fillStyle='#182026';c.fillRect(x+3,y+3,122,122)
    c.fillStyle='#fff5d7';c.fillRect(x+7,y+7,114,114)
    c.fillStyle='#d03321';c.fillRect(x+6,y+6,116,27)
    c.font='bold 18px Arial';c.textAlign='center';c.fillStyle='white';c.fillText('P O S T E',x+64,y+26)
    c.fillStyle='#1a1c21';c.font='900 79px Helvetica Neue, Arial';c.fillText(String((i+54)%59+1).padStart(2,'0'),x+64,y+104,112)
  }
 })
}
export function trackPosts(parent,terrace){
 const group=root(parent),staff=createTrackStaff(group,terrace),r=rng(14742)
 const flags=[],zones=new Map,signs=new Batch
 const gear=std({side:T.DoubleSide,roughness:.56,metalness:.23}),finish=lambert({map:patchNumbers(),side:T.DoubleSide})
 const actors=[]
 function post(s,side,k,photo){
   const a=sample(s),theta=yaw(a),face=theta+PI*.5*side,offset=a.half
   const pt=(x,z,h=0)=>at(a,(offset+z)*side,h+.017,x)
   // Each piece lives in a 120 m sector. A concrete wall and the real
   // galvanized rail separate each post from the road.
   let i=Math.floor(wrap(s)/120)
   if(!zones.has(i))zones.set(i,new Batch)
   const metal=zones.get(i)
   function person(role,x,z,angle=0,opts={}){
     const D=offset+z,y=side<0&&s>=-168&&s< -103&&D>7.55?.128:.016
     const h=pt(x,z,y-.017)
     const actor=staff.at({position:h,yaw:face+side*angle,role,variant:Math.floor(5*r()),...opts})
     actors.push({h,role,s})
     return actor
   }
   const box=(x,z,h,along,d,w,c)=>metal.box(pt(x,z,h),d,w,along,c,theta)
   const rail=(x,z,y,u,v,w,radius,c)=>metal.beam(pt(x,z,y),pt(u,v,w),radius,c,5)
   function stool(x,z){
     box(x,z,.462,.382,.38,.054,0x242527)
     for(let d of [-.166,.166]){
       rail(x+d,z-.149,.024,x+d,z+.146,.438,.019,0x91999e)
       rail(x+d,z+.149,.024,x+d,z-.146,.438,.019,0xa5acb0)
     }
   }
   if(photo){
    const n=2+Math.floor(r()*3)
    for(let i=0;i<n;i++){
      let x=(i-(n-1)*.5)*.91,z=1.017+r()*.22
      const tv=i===0&&k%4===1,sit=!tv&&(k+i)%3===2
      if(sit)stool(x,z)
      person(tv?'camera':'photographer',x,z,.09+r()*.38,{seat:sit?.502:0})
    }
    // Foam-lined flight cases, lenses and marshalling high-visibility tabs.
    const p=(n-1)*.455+.81
    box(p,1.21,.214,.666,.376,.409,0x252b2f)
    for(let d of [-.288,.288])box(p+d,1.21,.221,.025,.394,.423,0x999d9b)
    box(p,1.21,.309,.68,.397,.024,0x959899)
    box(p+.063,1.004,.179,.144,.022,.078,k%2?0xff6224:0xf5c330)
    if(k%3!==0)metal.pole(pt(p,1.193,.614),.113,.377,0x282624,7)
    return
   }
   const base=1.12
   person(k%4===0?'official':'marshal',-1.034,base,.083+r()*.206,{white:k%5===0})
   person('radio',.063,1.26,.01-r()*.369,{white:k%3===1})
   if(k%3===1||s===-133)person('marshal',.981,base,.184+r()*.32)
   else flags.push({s,person:person('flag',1.262,1.217,.12,{flag:'yellow',waving:false})})
   // A pair of fire bottles with discharge hoses, pressure seals and labels.
   for(let n=0;n<2;n++){
    let x=-1.92-n*.287,h=.31+.064*n,z=.859
    metal.pole(pt(x,z,h+.022),.117,h*2,0xc81c13,7)
    metal.pole(pt(x,z,.057),.125,.061,0x242731,7)
    metal.pole(pt(x,z,h+.054),.12,h*.73,0xeee6cc,7)
    metal.pole(pt(x,z,h*2+.05),.044,.082,0xaaa7a2,6)
    box(x-.046,z,h*2+.116,.183,.061,.031,0x2e2b2a)
    rail(x,z,h*2+.076,x-.093,z+.111,h*2-.04,.023,0x181926)
    rail(x-.093,z+.111,h*2-.04,x-.087,z+.104,.157,.019,0x222225)
   }
   // Number at eye height for recovery crews. Set behind the catch mesh.
   let x=1.938
   box(x,.481,1.121,.088,.085,2.279,0x74736c)
   box(x,.448,2.15,.57,.075,.577,0x262423)
   const P=(u,y)=>pt(x-u*side,.395,2.15+y)
   const u=(k%8)/8,v=1-((k>>3)+1)/8
   signs.quad(P(-.266,-.266),P(.266,-.266),P(.266,.266),P(-.266,.266),0xffffff,u+.002,v+.002,u+.123,v+.123)
   if(k%4===3||s===-133){
     // Marker for the gap in the rescue fence and a stack of refuge pads.
     for(let j=0;j<4;j++){
       box(-2.887,.725,.221+j*.441,.67,.714,.41,j===2?0xede8e0:0xe1441c)
       for(let x of [-3.08,-2.674])box(x,.352,.221+j*.441,.032,.039,.424,0x362921)
     }
   }
 }
 aid.forEach(([s,side],i)=>post(s,side,i,false))
 press.forEach(([s,side],i)=>post(s,side,i,true))
 const line=sample(1)
 const check=staff.at({position:at(line,6.55,2.651),yaw:yaw(line)+PI/2+.16,role:'flag',variant:4,white:true,waving:false,flag:'checker'})
 const boards=signs.mesh(group,finish,false,true,'Marshal post numbers')
 const hardware=Array.from(zones.values()).map(batch=>batch.mesh(group,gear,false,true,'Rescue bottles and press cases'))
 for(let o of [boards,...hardware])o.layers.set(1)
 const crew={group,staff,flags,press,check,actors}
 crew.update=ctx=>{
   const {camera,sim}=ctx
   const c=sim.player
   const end=sim.cars.some(a=>a.s>2*L-165)
   check.waving=end
   for(let {s,person} of flags){
     const hazard=sim.cars.some(a=>a.impact>.18&&diff(a.s,s)>-4&&diff(a.s,s)<98||!a.finish&&a.v<2.31&&diff(a.s,s)>0&&diff(a.s,s)<100)
     let pass=c.flag==='blue'&&abs(diff(c.s,s))<111
     person.flag=pass&&!hazard?'blue':'yellow';person.waving=hazard||pass
   }
   for(let o of hardware){
     const b=o.geometry.boundingSphere
     o.visible=camera.position.distanceToSquared(b.center)<(b.radius+150*62/camera.fov)**2
   }
   crew.stats=staff.update(ctx)
 }
 return crew
}
