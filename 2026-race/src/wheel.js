import * as T from 'three'
import {mat,canvas} from './kit'

const TAU=Math.PI*2, radius=.365
const cache=new Map()
let rubber,metal
const wave=(x,center,width)=>Math.exp(-Math.pow((x-center)/width,2))
function noise(seed){
  let n=seed
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)-.5
}

// The unrolled maps run around the axle horizontally. Long circumferential
// streaks survive at race speed, while shorter scuffs blend into the surface.
function tyreMaterial(){
  const width=1536,height=1024, rand=noise(310321)
  const packed=new Uint8ClampedArray(width*height*4)
  const map=canvas(width,height,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h)
    const rgba=pixels.data
    let grit=0
    for(let y=0;y<h;y++){
      const v=(y+.5)/h, d=Math.min(v,1-v)
      const edge=wave(d,.254,.041)
      const tread=T.MathUtils.smoothstep(d,.184,.268)
      const shoulder=wave(d,.225,.024)
      const bead=wave(d,.026,.022)
      const sidewall=wave(d,.108,.066)
      grit=.67*grit+rand()*4.7
      const abrasion=grit+Math.sin(y*.213)*1.75+Math.sin(y*.053)*1.6+rand()*4
      const light=26-7*bead+4*sidewall+17*tread+7*shoulder+2*edge
        +abrasion*(.16+.84*tread)+4*wave(v,.62,.078)
      const rough=.655-.094*tread-.048*shoulder-.026*sidewall+.07*bead+.01*grit
      for(let x=0;x<w;x++){
        const i=4*(y*w+x)
        const grain=rand()*(tread*11+4)
        const b=light+grain
        rgba[i]=b
        rgba[i+1]=b+.7
        rgba[i+2]=b+2.8-1.5*tread
        rgba[i+3]=255
        packed[i]=128+grain*2+abrasion*1.4
        packed[i+1]=rough*255+grain*1.9
        packed[i+2]=0
        packed[i+3]=255
      }
    }
    ctx.putImageData(pixels,0,0)
    // Mould parting lines, polished bead, flash and concentric cast lettering.
    const line=(y,thick,ink)=>{
      ctx.fillStyle=ink
      ctx.fillRect(0,y*h-thick/2,w,thick)
    }
    for(const inset of [false,true]){
      ctx.save()
      if(inset){ctx.translate(0,h);ctx.scale(1,-1)}
      for(const [offset,size] of [[.017,3],[.031,2],[.047,1],[.069,1.5],[.145,1],[.158,2],[.176,2.5],[.181,1.5],[.219,1.1],[.262,2]]){
        line(offset,size,'#090908b0')
        line(offset+(size+.35)/h,1.25,'#75757466')
      }
      // A faded compound stripe and its two fine circumferential keylines.
      line(.081,2.6,'#776033')
      line(.139,2.4,'#947d42')
      line(.135,1,'#705e38')
      line(.112,10,'#4c422937')
      ctx.fillStyle='#ac8f49'
      ctx.textAlign='center'
      ctx.font='italic 900 42px sans-serif'
      // Integrate the hand-painted marks over an angular exposure so they
      // remain legible as a muted revolving band instead of flashing.
      for(let p=0;p<4;p++){
        const cx=(p+.5)*w/4
        ctx.globalAlpha=.011
        for(let i=-34;i<=34;i++){
          const x=cx+i*3
          ctx.fillText('R  2 6',x,.126*h,162)
          for(const s of [-1,1])ctx.fillRect(x+s*105,.097*h,7,26)
        }
      }
      ctx.globalAlpha=1
      for(let i=0;i<340;i++){
        const x=(rand()+.5)*w, y=(.055+(rand()+.5)*.095)*h
        ctx.fillStyle=rand()>.12?'#9d938219':'#0505041c'
        ctx.fillRect(x,y,8+12*(rand()+.5),.5+(rand()+.5)*1.3)
      }
      ctx.restore()
    }
    // Thin streaks of pickup and abrasion, wrapped seamlessly at the join.
    for(let j=0;j<4700;j++){
      const x=(rand()+.5)*w,y=(.5+.59*rand())*h, length=28+(rand()+.5)*273
      const slope=rand()*.009, rt=rand()
      ctx.strokeStyle=rt<-.2?'#b7aaa410':rt>.24?'#00010733':'#16161320'
      ctx.lineWidth=.25+.75*(rand()+.5)
      ctx.beginPath()
      for(const t of [x,x-w]){
        ctx.moveTo(t,y)
        ctx.quadraticCurveTo(t+length*.35,y-.45,t+length,y+slope*length)
      }
      ctx.stroke()
    }
    for(let j=0;j<1200;j++){
      const x=(rand()+.5)*w, y=(.5+.51*rand())*h
      ctx.fillStyle=rand()>0?'#98908718':'#1212123f'
      ctx.fillRect(x,y,5+23*(rand()+.5),1.7)
    }
  })
  map.wrapS=T.RepeatWrapping
  const channels=canvas(width,height,(g,w,h)=>g.putImageData(new ImageData(packed,w,h),0,0))
  channels.colorSpace=T.NoColorSpace
  channels.wrapS=T.RepeatWrapping
  return mat(0xffffff,.015,1,{map,roughnessMap:channels,bumpMap:channels,bumpScale:.00025})
}

// A continuous recessed carbon disc with machined bands and dark shutter-
// averaged cooling slots. The concentric finish stays stable at high RPM.
function rimMaterial(){
  const rand=noise(1847)
  const map=canvas(1024,512,(g,w,h)=>{
    for(let y=0;y<h;y++){
      const r=.232*(y+.5)/h
      const grain=rand()*16
      const shade=208+grain-55*wave(r,.206,.004)-42*wave(r,.067,.004)
      g.fillStyle='rgb('+shade+','+(shade+2)+','+(shade+6)+')'
      g.fillRect(0,y,w,1)
    }
    for(const [r,size,ink] of [[.021,2,'#ffffff'],[.026,2,'#706050'],[.030,2.3,'#fff2cc'],
      [.043,4,'#413629'],[.055,2,'#fff'],[.078,4,'#525562'],[.085,2,'#eef0ff'],
      [.097,2,'#737373'],[.137,1.5,'#a6a6a6'],[.177,3,'#737574'],[.193,1.3,'#ebe7d9'],
      [.204,3,'#555'],[.211,2,'#d0c4b8'],[.219,3,'#fff']]){
      g.fillStyle=ink
      g.fillRect(0,r*h/.232,w,size)
    }
    for(let j=0;j<9;j++){
      const a=j*w/9,wedge=g.createLinearGradient(a,0,a+w/9,0)
      wedge.addColorStop(0,'#00000000')
      wedge.addColorStop(.31,'#0000002b')
      wedge.addColorStop(.87,'#e2effa16')
      wedge.addColorStop(1,'#c8d1de00')
      g.fillStyle=wedge
      g.save()
      g.transform(1,0,.19,1,-.19*280,0)
      for(const t of [-w,0,w])g.fillRect(a+t,192,w/9,201)
      g.restore()
    }
  })
  map.wrapS=T.RepeatWrapping
  return mat(0xffffff,.685,.324,{map,vertexColors:true})
}

// Generate indexed rings with continuously varying normals. The UV seam is
// split but the normals on each side are identical. A 180° rotation about Y
// maps the complete assembly onto the left axle without reversing winding.
function revolve(profile,slices,side,tinted){
  const geom=new T.BufferGeometry()
  const xyz=[], normals=[], uvs=[],colors=[],idx=[]
  const stride=slices+1
  const color=new T.Color()
  for(let i=0;i<profile.length;i++){
    const point=profile[i], [x,r,uv,ink]=point
    const p=profile[Math.max(0,i-1)], n=profile[Math.min(profile.length-1,i+1)]
    const a=Math.hypot(x-p[0],r-p[1])||1,b=Math.hypot(n[0]-x,n[1]-r)||1
    const nx=(p[1]-r)/a+(r-n[1])/b
    const nr=(x-p[0])/a+(n[0]-x)/b
    const inv=1/(Math.hypot(nx,nr)||1)
    if(tinted)color.set(ink)
    for(let j=0;j<=slices;j++){
      const u=j/slices, sin=Math.sin(u*TAU)*side, cos=Math.cos(u*TAU)
      xyz.push(x*side,r*cos,r*sin)
      normals.push(nx*inv*side,nr*inv*cos,nr*inv*sin)
      uvs.push(u,1-uv)
      if(tinted)colors.push(color.r,color.g,color.b)
      if(i&&j){
        const k=i*stride+j
        idx.push(k-stride-1,k-stride,k, k-stride-1,k,k-1)
      }
    }
  }
  geom.setIndex(idx)
  geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geom.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  if(tinted)geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geom.computeBoundingSphere()
  return geom
}

function geometry(rear,side){
  const w=rear?.204:.174
  // Axial offset, radius, distance around the tyre cross section.
  const inner=[
    [-w+.016,.221,.001],[-w+.007,.228,.011],[-w+.004,.236,.024],
    [-w+.0045,.244,.037],[-w+.002,.253,.052],[-w-.0006,.274,.083],
    [-w-.0004,.294,.113],[-w+.002,.315,.151],[-w+.005,.328,.174],
    [-w+.011,.342,.196],[-w+.018,.352,.215],[-w+.029,.359,.233],
    [-w+.046,.3636,.26],[-w+.08,.3649,.31]
  ]
  const slick=[...inner,[0,radius,.5],...inner.slice().reverse().map(([x,r,u])=>[-x,r,1-u])]
  const charcoal=0x212329, recess=0x090b0f, dark=0x15171c
  const magnesium=0x626770,lip=0x888e97,gunmetal=0x3a3e46,gun=0x242932
  const brass=0xe49b47,bronze=0x85532b,cap=0x121316
  const drum=[
    [-w+.026,0,cap],[-w+.026,.057,dark],[-w+.044,.067,gunmetal],
    [-w+.044,.181,dark],[-w+.013,.202,gun],[-w+.009,.225,charcoal],
    [w-.026,.225,charcoal],[w-.009,.228,gunmetal],[w-.001,.225,lip],
    [w+.001,.22,magnesium],[w-.001,.215,gunmetal],[w-.008,.212,dark],
    [w-.023,.21,recess],[w-.029,.205,recess],[w-.029,.197,gun],
    [w-.019,.193,magnesium],[w-.012,.187,gunmetal],[w-.009,.174,charcoal],
    [w-.005,.137,gun],[w+.002,.105,gunmetal],[w+.005,.087,gunmetal],
    [w+.001,.078,charcoal],[w-.006,.072,recess],[w-.008,.063,dark],
    [w+.005,.061,gunmetal],[w+.012,.055,magnesium],[w+.012,.046,cap],
    [w+.031,.044,bronze],[w+.036,.039,brass],[w+.037,.029,brass],
    [w+.039,.026,gun],[w+.049,.024,magnesium],[w+.052,.021,charcoal],
    [w+.052,.017,cap],[w+.04,.013,recess],[w+.04,0,recess]
  ].map(([x,r,color])=>[x,r,r/.232,color])
  return [revolve(slick,72,side,false),revolve(drum,56,side,true)]
}

export function makeWheel(team,rear,side){
  const key=(rear?'rear':'front')+side
  if(!cache.has(key))cache.set(key,geometry(rear,side))
  const group=new T.Group()
  const [slick,cover]=cache.get(key)
  rubber??=tyreMaterial()
  metal??=rimMaterial()
  const tyre=new T.Mesh(slick,rubber),rim=new T.Mesh(cover,metal)
  tyre.name='Race slick'
  rim.name='Magnesium wheel and carbon cover'
  for(const component of [tyre,rim]){
    component.castShadow=component.receiveShadow=true
    group.add(component)
  }
  group.name=team.short+(rear?' rear':' front')+(side>0?' right':' left')
  group.position.set(side*(rear?.796:.81),radius,rear?1.545:-1.615)
  return group
}
