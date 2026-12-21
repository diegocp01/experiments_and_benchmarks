// Castings, access galleries, fixtures, fenders and conduit runs. All
// coordinates are in the same world basis as the individual tower plates.
import * as T from 'three'
import {height} from '../math.js'
import {PAINT,LIT,SHADE,SEAM,PIER,FLUTE,TOWER,RUBBER,MARK,GLOW,EDGE} from './materials.js'
const axes=[-1,1],orange=0xb24e34,old=0x943721,red=0x833726,brown=0x60372a
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
const q=new T.Quaternion()
const disk=new T.CylinderGeometry(.5,.5,1,16)
const fastener=new T.CylinderGeometry(.45,.5,1,6)
const cap=new T.SphereGeometry(.5,15,9)
const eye=new T.TorusGeometry(.43,.068,5,28)
const dish=new T.SphereGeometry(.56,18,7,0,Math.PI*2,0,1.39)
function beam(g,a,b,w,c,n=0){g.beam(...a,...b,w,w,c,n)}
function rim(g,x,y,z,r,h,c,axis=Y,t=0,shape=disk){
 return g.add(shape,x,y,z,r,h,r,c,q.setFromAxisAngle(axis,t))
}
function rails(g,x,y,z,x1,z1,n,w=.042){
 for(let h of [.492,1.05])beam(g,[x,y+h,z],[x1,y+h,z1],w,PAINT)
 for(let k=0;k<=n;k++){
  const X=x+(x1-x)*k/n,Z=z+(z1-z)*k/n
  g.box(X,y+.533,Z,w,1.065,w,orange)
  g.box(X,y+.046,Z,w*2,.088,w*2,red)
 }
}
function ladder(g,x,y,z,h,f,c=PAINT){
 for(let e of axes){
  g.box(x+.31*e,y+h*.5+.29,z,.041,h+.58,.074,c)
  for(let k=.15;k<h;k+=1.52)g.box(x+.31*e,y+k,z-f*.144,.057,.071,.36,brown)
 }
 for(let k=.192;k<h;k+=.306)g.box(x,y+k,z,.598,.043,.04,orange)
}
function housing(g,x,y,z,width,f){
 // Sheet-metal coolant cabinet and head flash, ventilation and drip lip.
 g.box(x,y+.589,z,width,1.18,.483,red)
 g.box(x,y+1.197,z,width+.077,.068,.595,orange)
 g.box(x,y+.59,z+.261*f,width-.053,1.138,.056,old)
 for(let j=0;j<6;j++)g.box(x,y+.83+j*.039,z+.297*f,width*.74,.021,.036,SEAM)
 g.box(x+.41*width,y+.55,z+.301*f,.037,.164,.041,0x967c59)
 g.coat(MARK).box(x,y+.44,z+.296*f,.23,.114,.018,0xbbb1a1)
 g.box(x,y+.454,z+.31*f,.186,.03,.016,0x624432).coat(TOWER)
}
function signal(g,x,y,z,s=1){
 // Lamp has a thick Fresnel glass cover, gaskets and tie rods.
 rim(g.coat(EDGE),x,y,z,.37*s,.15*s,brown)
 rim(g,x,y+.18*s,z,.324*s,.3*s,red)
 rim(g.coat(GLOW),x,y+.283*s,z,.263*s,.425*s,0xfa2811)
 for(let f of axes)for(let j of axes)g.coat(EDGE).box(x+.101*s*f,y+.357*s,z+.102*j*s,.013*s,.264*s,.013*s,SEAM)
 for(let h of [.211,.475])rim(g,x,y+h*s,z,.327*s,.039*s,brown)
 g.add(cap,x,y+.52*s,z,.227*s,.112*s,.227*s,PAINT).coat(TOWER)
}
function bell(g,x,y,z,f,r){
 const a=Math.PI*.5*f
 const throat=new T.CylinderGeometry(.5,.136,1,24,1,true)
 const body=new T.CylinderGeometry(.505,.148,1,24)
 rim(g.coat(TOWER),x,y,z,1.06*r,1.44*r,orange,X,a,body)
 rim(g.coat(EDGE),x,y,z+.047*r*f,1.09*r,1.44*r,red,X,a,throat)
 rim(g.coat(RUBBER),x,y,z+.753*r*f,1.018*r,.036*r,0x2e1f19,X,a)
 rim(g.coat(EDGE),x,y,z+.763*r*f,.522*r,.052*r,0x130e0a,X,a)
 rim(g,x,y,z+.79*r*f,.27*r,.102*r,0x704839,X,a)
 g.coat(TOWER)
}
export function crowning(g,close,s){
 const z=-s,y=225.745
 // Raised roof, gratings, access doors and microwave equipment.
 g.coat(TOWER).box(0,y,z,20.23,.365,5.378,old)
 for(let f of axes){
  g.box(0,y+.181,z+2.68*f,20.23,.086,.24,red)
  rails(g,-9.61,y+.187,z+f*2.484,9.61,z+f*2.484,14,.058)
  for(let k=0;k<3;k++)g.box(0,y+.263,z+f*(1.34+k*.17),19.97,.117,.123,k?red:brown)
 }
 for(let j=-6;j<=6;j++){
  g.box(1.43*j,y+.196,z,.092,.059,5.11,0x7c3021)
  for(let f of axes)rim(close,1.43*j,y+.251,z+f*1.347,.092,.077,0xb05e41,Y,0,fastener)
 }
 g.box(-3,y+.304,z,2.42,.23,1.7,red).box(-3,y+.449,z,2.57,.08,1.769,orange)
 for(let f of axes)housing(g,f*5.1,y+.182,z+1.98*f,1.467,-f)
 for(let e of axes){
  const x=e*12.13,location=e*11.14
  for(let k=0;k<4;k++){
   g.coat(FLUTE).box(x,225.87+k*.258,z,5.22-k*.51,.336,7.066-k*.45,orange)
   g.box(x,226.03+k*.258,z,5.34-k*.51,.069,7.162-k*.45,old)
  }
  for(let f of axes){
   g.coat(TOWER).box(x,224.95,z+f*3.949,5.752,.222,.947,old)
   rails(g,x-2.73,225.056,z+f*4.374,x+2.73,z+f*4.374,5)
   for(let j=-2;j<=2;j++)beam(g,[x+1.21*j,224.94,z+4.35*f],[x+j*1.21,224.13,z+3.261*f],.125,red)
   // The main cable leaves through an inclined socket in the cast seat.
   const m=(s===0)===(f>0)?.53:.442,slope=f*(Math.PI*.5+Math.atan(m))
   const yy=k=>225.66-m*k
   for(let [l,d,len,c] of [[3.672,1.77,1.261,red],[4.086,1.668,.136,PAINT],[4.302,1.412,.317,old],[4.53,1.312,.162,PAINT],[4.707,1.146,.169,0x53372a]]){
    rim(g.coat(TOWER),location,yy(l),z+l*f,d,len,c,X,slope)
   }
   const H=Math.sqrt(1+m*m)
   for(let i=0;i<18;i++){
    const angle=i*Math.PI/9
    rim(close.coat(EDGE),location+.744*Math.cos(angle),yy(4.16)+.744*Math.sin(angle)/H,
        z+(4.16+.744*m*Math.sin(angle)/H)*f,.12,.108,0x9f6d4b,X,slope,fastener)
   }
   // Exposed safety lifelines enter galvanized sockets on the gallery.
   for(let j of [-.355,.355])beam(close,[location+j,224.87,z+4.18*f],[location+j,224.31,z+5.26*f],.055,brown,6)
  }
  for(let f of axes){
   rails(g,x+f*2.696,225.068,z-4.235,x+f*2.696,z+4.235,7)
   g.box(x+f*2.665,224.92,z,.46,.279,8.593,old)
  }
  ladder(close,x+e*.943,217.704,z+4.014,7.49,1)
  g.box(x,226.969,z,2.488,.285,3.45,SHADE)
  for(let f of axes)for(let j of axes){
   let a=[x+f*.712,227.058,z+j*1.18],b=[x+.27*f,229.021,z+.258*j]
   beam(g,a,b,.086,red)
   beam(g,a,[x-.27*f,229.021,z+.258*j],.049,0x783924)
  }
  g.box(x,229.06,z,1.046,.155,1.046,LIT)
  signal(g,x,229.143,z,1.51)
  for(let f of axes){
   let xa=x+f*.921,za=z+f*1.837
   let h=2.96+f*.79
   rim(g,xa,227.034+h*.5,za,.064,h,0x553f35)
   rim(g.coat(MARK),xa,227.014+h*.896,za,.117,h*.221,0xcac7bc)
   // Shallow parabolic housings on the inboard side.
   let a=e*Math.PI*.462
   const t=e*f
   let mX=x-e*4.132,mZ=z+f*.89
   g.coat(TOWER).box(mX,226.89,mZ,.093,1.975,.091,old)
   rim(g,mX-.283*e,227.52,mZ,1.07,.312,0x897661,axisZ,a,dish)
   rim(g,mX-.283*e,227.52,mZ,1.154,.127,t>0?0xc1b6a0:0x8c8373,axisZ,a)
   rim(g,mX-.387*e,227.54,mZ,.778,.086,0xb0a99b,axisZ,a)
   g.box(mX,226.037,mZ,.46,.298,.46,old)
  }
 }
}
export function webbing(g,close,s){
 let y=height(s),z=-s
 // Lighting raceways and recessed hatch panels between the first girders.
 for(const [offset,w,d] of [[36.39,21.72,6.91],[78.95,20.89,5.96],[113.755,20.24,5.26],[143.73,19.6,4.86]]){
  let h=y+offset
  for(let f of axes){
   for(let i=0;i<3;i++){
    let Z=z+(d*.5+.158+i*.071)*f
    g.coat(FLUTE).box(0,h+.105+i*.134,Z,w-.097*i,.108,.215,0x753124)
    if(offset<60)g.box(0,h-.208,z+f*(2.411+.103*i),w-.448,.063,.066,i?red:brown)
   }
   for(let j=-5;j<=5;j++){
     let x=j*1.569
     g.coat(FLUTE).box(x,h-.146,z,.157,.23,d-.151,0x743825)
     for(let k of axes)if(j%2===0){
      g.box(x+.596*k,h-.197,z+f*(d*.5-.46),.768,.23,.48,0x602f24)
      g.coat(MARK).box(x+.596*k,h-.313,z+f*(d*.5-.46),.647,.028,.379,0xb39374)
     }
   }
  }
  for(let e of axes){
   const K=e*(w*.5-.932)
   for(let f of axes)for(let j=0;j<4;j++){
    const len=1.06+j*.768,H=h-(3.37/(j+.87))
    const zf=z+f*(d*.5+.33)
    let X=K+e*(.728-len*.5)
    g.coat(FLUTE).box(X,H,zf,len,.177,.108,LIT)
    g.box(X,H-.144,zf-.023*f,len,.103,.085,0x633327)
   }
  }
 }
 for(let f of axes){
  for(let j=0;j<7;j++){
   const zf=z+(j-3)*.55
   g.coat(TOWER).box(0,y-8.416,zf,20.21,1.629,.265,0x712f20)
  }
  // Braced margins of the two large X frames below deck level.
  for(let k=0;k<2;k++){
   let a=14.72+k*21.8,b=k===1?y-9.6:a+21.8
   for(let e of axes){
    let Z=z+f*5.29
    for(let j=1;j<=22;j++){
      let dx=e*22.8/23,dy=(b-a)/23,u=(j-.5)/23
      let x=e*11.4-22.8*e*u,h=a+(b-a)*u
      g.coat(FLUTE)
      beam(g,[x+dx*.5,h-dy*.5,Z],[x+dx*.5+dy*.475,h-dy*.5+Math.abs(dx)*.475*e,Z],.083,red)
      if(k===0&&j%2){
       g.box(x,h,Z,.25,.26,.173,red)
       rim(close.coat(EDGE),x,h,Z+f*.102,.107,.113,0xc8834c,X,Math.PI*.5*f,fastener)
      }
    }
   }
   for(let j=-2;j<=2;j++)g.coat(TOWER).box(4.31*j,a+.328,z+5.23*f,1.434,.718,.217,old)
   g.box(0,a+.706,z+5.524*f,22.392,.158,1.011,orange)
   rails(g,-10.93,a+.772,z+f*5.945,10.93,z+f*5.945,15)
  }
 }
}
export function serviceLevel(g,close,s){
 let y=height(s),z=-s
 for(let e of axes){
  const x=e*10.274
  for(let f of axes){
   let Z=z+f*7.493
   // Fire mains. The sectional pipe bends behind the switch cabinet.
   const u=e*13.833
   rim(close.coat(TOWER),u,y+1.045,Z,.161,1.81,old)
   for(let k=0;k<3;k++)rim(close,u,y+.481+k*.585,Z,.263,.071,red)
   for(let h of [1.213,1.678]){
    rim(close,u,y+h,Z+.13*f,.163,.379,red,X,Math.PI/2)
    rim(close,u,y+h,Z+.347*f,.213,.071,0xb17346,X,Math.PI/2,fastener)
   }
   let wheelY=y+2.041
   rim(close.coat(EDGE),u,wheelY,Z,.069,.373,brown)
   close.add(eye,u,wheelY+.215,Z,.401,.401,.401,0xbb5029,q.setFromAxisAngle(X,Math.PI*.5))
   for(let j=0;j<3;j++)close.box(u,wheelY+.216,Z,.312,.02,.019,red,q.setFromAxisAngle(Y,j*Math.PI/3))
   housing(close,e*17.73,y+.139,Z-.041*f,.879,f)
   let K=e*10.984
   // Inspection conduits with standoff clamps on the inner tower wall.
   for(let j=0;j<3;j++){
    let h=y+3.852+j*.125
    g.coat(TOWER).box(x+.147*e,h,z,.074,.076,14.18,j===0?red:0x693428)
    g.box(e*10.803,h,z+7.123*f,.804,.085,.143,red)
    g.box(K+j*.123*e,h-.761,z+7.376*f,.067,1.66,.071,old)
   }
   for(let j=0;j<6;j++){
     let h=y+.56+j*.91,Z=z+7.406*f
     for(let k=0;k<8;k++)close.coat(EDGE).box(e*(11.067+k*.973),h,Z-.055*f,.054,.057,.037,0x95503b)
     close.coat(TOWER).box(e*11.142,h,Z,.477,.068,.15,SHADE)
   }
   // Inset grilles and small brass call boxes.
   let Z0=z+6.253*f
   close.coat(EDGE).box(x,y+1.734,Z0,.276,.68,.353,0x5c4036)
   close.coat(MARK).box(x-e*.152,y+1.774,Z0,.036,.491,.301,0xcb8418)
   close.coat(RUBBER).box(x-e*.181,y+1.781,Z0,.033,.28,.225,0x232321)
   close.coat(MARK).box(x-e*.208,y+1.731,Z0,.03,.053,.15,0xf5e2ba)
   // Calibrated lamp yokes and ribbed cast heat sinks.
   for(let k=0;k<3;k++){
    const u=e*(11.15+k*2.25)
    close.coat(EDGE)
    for(let j of axes){
      close.box(u+.245*j,y+1.051,z+7.72*f,.041,.512,.112,0x483d37)
      rim(close,u+.266*j,y+1.31,z+7.72*f,.103,.074,0x69615a,axisZ,Math.PI/2,fastener)
    }
    for(let j=0;j<6;j++)rim(close,u,y+1.128+j*.035,z+(7.679+j*.008)*f,.514,.013,0x332f2d,X,.21*f)
    rim(close,u,y+1.562,z+7.775*f,.506,.057,0x957660,X,.21*f)
    rim(close.coat(MARK),u,y+1.584,z+7.782*f,.438,.036,0xb5b7ab,X,.21*f)
   }
   for(let k=0;k<10;k++){
    const X=e*(10.68+1.111*k)
    g.coat(TOWER).beam(X,y-.23,z+f*11.1,X,y-1.618,z+f*6.734,.219,.263,red)
    for(let j=0;j<3;j++)close.coat().box(X,y+.148,z+f*(8.319+j*1.101),1.088,.014,.031,SEAM)
   }
  }
  for(let j=0;j<12;j++)g.coat(TOWER).box(e*19.99,y-.237,z+(j-5.5)*1.95,2.89,.174,.11,red)
 }
}
export function maritime(g,close,s){
 let z=-s
 for(let f of axes){
  let Z=z+f*13.862
  const x=f*5.652
  // Expansion water stops and vertical staining below the joints.
  for(let j=-3;j<=3;j++)g.coat(PIER).box(-23.808*f,8.37,z+j*3.43,.531,8.32,.222,0x63594f)
  for(let j of axes){
   let X=x+.492*j
   g.coat(TOWER).box(X,7.64,Z+f*.128,.151,10.145,.178,brown)
   g.box(X,12.883,Z-.243*f,.151,.083,.779,SHADE)
  }
  ladder(close,x,2.83,Z+.208*f,10.477,f)
  const Y=s===1280?4.173:1.37
  // Landing ladder, rubber fenders and access grate.
  g.coat(TOWER).box(x,Y+.16,Z+1.468*f,5.86,.371,3.573,red)
  g.coat(EDGE).box(x,Y+.337,Z+1.468*f,5.69,.067,3.403,0x6f6351)
  for(let j of axes){
   rails(g,x+2.81*j,Y+.37,Z-.112*f,x+2.81*j,Z+3.014*f,3)
   let X=x+2.263*j
   g.coat(RUBBER).box(X,Y-.082,Z+3.283*f,.448,1.736,.332,0x2a2623)
   rim(g.coat(EDGE),X,Y+.509,Z+2.612*f,.244,.36,0x523529)
   rim(g,X,Y+.671,Z+2.612*f,.303,.075,old)
  }
  for(let j=0;j<6;j++)g.coat(EDGE).box(x-2.08+j*.83,Y+.376,Z+1.597*f,.023,.021,3.034,0x493e37)
  housing(close,f*1.11,12.614,z+f*12.95,.816,-f)
  if(s){
   for(let j=0;j<3;j++){
    let X=(j-1)*1.394,y=15.1+(j===1?.044:-.395),u=z+f*13.46
    bell(g,X,y,u,f,[.779,.922,.709][j])
   }
  }
 }
 if(s===1280){
  const n=96
  for(let j=0;j<n;j++){
   let a=j*Math.PI*2/n,b=(j+1)*Math.PI*2/n
   let A=[48.03*Math.cos(a),4.186,z+28.03*Math.sin(a)],B=[48.03*Math.cos(b),4.186,z+28.03*Math.sin(b)]
   for(let h of [.473,.976])beam(g.coat(TOWER),[A[0],A[1]+h,A[2]],[B[0],B[1]+h,B[2]],.055,red)
   g.box(A[0],4.703,A[2],.068,1.067,.068,orange)
   if(j%3===0){
    const xa=A[0]*1.004,za=z+(A[2]-z)*1.005
    let axis=Math.atan2(48*Math.sin(a),28*Math.cos(a))
    q.setFromAxisAngle(Y,-axis)
    g.coat(RUBBER).box(xa,1.382,za,.656,5.25,1.121,0x37302b,q)
    for(let h of [.937,2.033,3.373])g.coat(EDGE).box(xa,h,za,.728,.097,1.175,0x674a3a,q)
   }
  }
 }
}
