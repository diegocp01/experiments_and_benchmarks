import {
  ShapeBatch,Frame,DEG,GROUND,PI,
  WALL,GLASS,ROOF,METAL,HANGAR,PANEL,LAMP,DOOR,
  FRAME,SILVER,WHITE,ALLOY,CHARCOAL,WINDOW
} from './geometry.js'

function superbay(b,ctx){
  const f=new Frame(475,0,-2186),{lights,shade}=ctx
  // The two opposite pairs of enormous sliding doors are the most prominent
  // landmarks to the right of 28R. Skylights separate the nine roof trusses.
  const w=144,d=174
  b.box(f,0,17.1,0,w,34.4,d,0xb4b6af,HANGAR)
  b.box(f,0,34.22,0,w+2,1.13,d+4,0xb5b2aa,0,ROOF)
  b.box(f,0,37.29,0,w+1.8,6.38,30,0xe2dbca,HANGAR)
  b.box(f,0,40.77,0,w+3,.78,31,SILVER,0,ROOF)
  for(let i=-4;i<=4;i++){
    const x=i*16
    for(const side of [-1,1]){
      const z=side*51.42
      b.box(f,x,35.39,z,7.24,1.68,73.55,0x718592,0,PANEL)
      for(const edge of [-1,1]){
        const t=x+edge*3.61
        b.beam(f,[t,34.7,side*88],[t,41,side*15],.68,1.26,SILVER)
        for(let k=0;k<4;k++){
          const a=15+k*16
          b.beam(f,[t,34.8,side*a],[t,41-(k+.5)*1.39,side*(a+7)],.39,.46,FRAME)
        }
      }
    }
    b.box(f,x,41.89,-2,4.76,1.86,5.2,ALLOY,HANGAR)
  }
  for(const side of [-1,1]){
    const wall=f.sub(0,0,0,side<0?PI:0)
    b.box(wall,0,14.5,87.22,141,29,.63,0x272f34)
    for(const corner of [-1,1]){
      b.box(wall,corner*71,.5*31,87.51,3.8,31,1.9,SILVER,HANGAR)
      for(let i=0;i<5;i++){
        const px=corner*(7.18+13.62*i),open=corner===1&&side===1
        const x=open?Math.min(62,px*1.23+15):px
        b.box(wall,x,14.1,87.61+i*.24,13.22,28.36,.74,i%2?0xb9b7b1:0xcbc9c3,DOOR)
        b.box(wall,x,21.6,88.03+i*.24,12.65,1.42,.21,WINDOW,GLASS)
      }
      const u=corner*73
      b.box(wall,u,13.7,0,2.6,27.4,28,0xd8d3c8,HANGAR)
      b.box(wall,u,30.72,0,2.83,1.82,175,0xa8b3b2,METAL)
      b.box(wall,u,26.52,0,2.71,3.1,171,WINDOW,GLASS)
      lights.light(wall,u*.97,35.68,87,2.24,0xff3415,.41)
    }
    b.box(wall,0,30.38,88.8,145.6,3.44,1.95,0x565e5f,HANGAR)
    b.box(wall,0,33,88.8,146,1.84,2,0xd8d7d1,METAL)
    for(let i=-3;i<=3;i++){
      b.box(wall,i*21,29.2,90.05,2.61,.49,.72,0xffdba5,LAMP)
      lights.light(wall,i*21,29.2,90.55,2.06)
    }
  }
  shade.rect(f,0,0,w,d,35.18)
  shade.rect(f,0,0,w,32,41.6)
}

function warehouse(b,ctx,[x,z,a,w,d,h,hangar=0]){
  const f=new Frame(x,0,z,a*DEG),{random,lights,shade}=ctx
  const col=[0xcfcdc3,0xb5b6b1,0xc2bcb1,0xbdbbb7,0xcacbc3,0x9fa5a4][Math.floor(random()*6)]
  const roof=[0xe2dfd4,0xaca8a1,0xacaba6,0xbabab4,0xcecec6,0x9c9b94][Math.floor(random()*6)]
  b.box(f,0,(h+GROUND)*.5,0,w,h-GROUND,d,col,HANGAR)
  b.box(f,0,h+.36,0,w+1.99,.84,d+1.91,roof,METAL,ROOF)
  shade.rect(f,0,0,w,d,h+.74)
  if(hangar){
    const bays=Math.max(1,Math.floor(w/62)),width=w/bays
    for(let i=0;i<bays;i++){
      const x=-w/2+(i+.5)*width
      b.box(f,x,h*.416,d*.5+.21,width-2.07,h*.832,.58,CHARCOAL)
      const offset=random()>.73?.27:.016
      for(const side of [-1,1]){
        b.box(f,x+side*(width*.248+width*.25*offset),h*.411,d*.5+.651,width*(.494-offset*.5),h*.82,.61,random()>.4?SILVER:FRAME,DOOR)
      }
      lights.light(f,x,h*.88,d*.5+1.17,1.94)
      // Shallow gabled roof over a clear-span structural bay.
      for(const side of [-1,1]){
        const t=x+side*width*.5
        b.face(f,[t,h+.79,-d*.5],[x,h+3.14,-d*.5],[x,h+3.14,d*.5],[t,h+.79,d*.5],roof,ROOF)
        b.face(f,[t,h+.79,d*.5],[x,h+.79,d*.5],[x,h+3.14,d*.5],[t,h+.81,d*.5],col,METAL)
      }
    }
    b.box(f,0,h*.921,d*.5+.39,w,.086*h,.91,0x527080,GLASS)
    for(let i=0;i<2;i++)lights.light(f,(i-.5)*(w-2),h+1.42,d*.5,1.55,0xff2610,1.4)
  }else{
    b.box(f,0,h*.74,0,w+.18,Math.min(2.99,h*.219),d+.18,WINDOW,GLASS)
    for(let j=0;j<Math.floor(w/19);j++){
      b.box(f,w*.5-10-13*j,1.92,d*.5+.16,4.1,3.82,.42,0x64696a,HANGAR)
    }
    for(let j=0;j<Math.floor(w*d/1380);j++){
      const fx=(random()-.5)*(w-12),fz=(random()-.5)*(d-11)
      b.box(f,fx,h+1.16,fz,5.6,1.1,3.64,random()<.39?0x65777b:ALLOY,HANGAR)
    }
    if(d>45&&random()<.41)b.box(f,0,h+1,0,w*.73,.44,d*.375,0x39495c,0,PANEL)
  }
}

function tanks(b,ctx,x,z,n,r,h,dx=0,dz=0){
  for(let i=0;i<n;i++){
    const f=new Frame(x+dx*i,0,z+dz*i)
    b.cylinder(f,0,h*.5,0,r,h,SILVER,METAL,14)
    b.cylinder(f,0,h+.5,0,r+.32,.82,WHITE,METAL,14,.4*r)
    b.cylinder(f,0,h*.83,0,r+.21,.63,ALLOY,0,14)
    b.box(f,r,h*.49,0,.71,h,1.03,ALLOY)
    ctx.shade.rect(f,0,0,r*1.58,r*1.58,h)
  }
}

export function industrial(parent,ctx){
  // Models are clustered by apron. Frustum culling visits one batch per
  // district even when a high-zoom passenger camera faces away from SFO.
  const regions=[
    ['North Field · Superbay and general aviation',[
      [300,-2903,37,90,30,12,1],[373,-2848,37,75,33,10,1],[433,-2799,37,44,29,9],
      [561,-2636,90,72,25,10],[584,-2713,-142,52,29,9],[574,-2727,-142,19,17,9],
      [662,-2090,0,34,34,11],[347,-2166,93,57,20,9],[345,-2230,-46,49,23,8],
      [264,-1953,0,60,24,9],[301,-1964,0,26,40,8],[630,-2350,0,26,26,7],
      [795,-2544,10,64,38,8],[758,-2574,9,59,17,6]
    ]],
    ['United maintenance and North Cargo',[
      [403,-3953,-52,172,176,26,1],[558,-4071,-52,162,174,26,1],
      [251,-3837,-52,152,115,26,1],[151,-3871,-52,157,55,10],
      [85,-4008,-52,178,175,18],[189,-4130,-52,174,98,15],
      [617,-3870,-51,173,77,14],[686,-3783,-49,121,58,15,1],
      [927,-3635,-58,338,50,16],[383,-3550,-55,59,54,14],
      [443,-3601,-45,37,35,12],[321,-3868,-52,38,43,13],
      [259,-3379,-51,66,38,10],[350,-3442,-51,77,43,11],
      [261,-3138,0,32,79,12],[258,-3046,0,35,69,12],
      [1108,-3739,-57,85,53,9],[771,-3886,-51,86,39,11]
    ]],
    ['West Field · air cargo, workshops and support buildings',[
      [-1319,-3259,43,134,111,18,1],[-1124,-3499,43,169,77,15,1],
      [-991,-3648,44,109,104,19,1],[-852,-3804,43,194,61,12],
      [-611,-3942,43,123,96,16],[-570,-3660,-48,132,83,13],
      [-504,-3468,-48,127,78,14],[-733,-3447,45,126,61,11],
      [-715,-3300,45,156,60,12],[-553,-3290,0,119,64,15,1],[-495,-3484,90,129,65,11],
      [-728,-3783,45,98,64,15],[-832,-3727,-48,113,47,12],
      [-1524,-2668,0,184,56,16],[-1513,-2736,0,159,48,14],
      [-1306,-3051,-27,38,82,19],[-1496,-2865,22,96,52,15]
    ]]
  ]
  for(let i=0;i<regions.length;i++){
    const [name,specs]=regions[i],b=new ShapeBatch()
    if(i===0){
      superbay(b,ctx)
      tanks(b,ctx,252,-2425,3,9.76,12,0,25)
      tanks(b,ctx,688,-2135,2,9.17,11,0,25)
    }
    if(i===1){
      tanks(b,ctx,984,-3735,4,13.67,14,-22,-17)
    }
    for(const spec of specs)warehouse(b,ctx,spec)
    b.build(parent,ctx.material,name)
  }
}
