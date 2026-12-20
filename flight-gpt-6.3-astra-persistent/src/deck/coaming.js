import * as T from 'three'
import {rounded} from './surfaces.js'
import {turned,bezel} from './machining.js'
import {canvasMap,mesh,rng} from '../util.js'

function wornShoulder(pad,side){
  const random=rng(side<0?410:313),m=pad.material
  const map=canvasMap(768,768,c=>{
    c.fillStyle='#b7b7b7';c.fillRect(0,0,768,768)
    const x=384-side*146
    const shadow=c.createRadialGradient(x,240,121,x,240,342)
    shadow.addColorStop(0,'#06090cfd');shadow.addColorStop(.56,'#191d2219')
    shadow.addColorStop(1,'#13161a00')
    c.fillStyle=shadow;c.fillRect(0,0,768,768)
    for(let i=0;i<980;i++){
      const x=random()*768,y=random()*768,angle=random()*6.28
      const l=random()**8*78+1
      c.strokeStyle=i%2?'#0e0d1054':'#fff0c884'
      c.lineWidth=.19+.89*random()**2
      c.beginPath();c.moveTo(x,y)
      c.lineTo(x+l*Math.cos(angle),y+l*Math.sin(angle));c.stroke()
    }
    for(let j=0;j<110;j++){
      const x=random()*644,y=464+random()*203
      c.strokeStyle='#fff3d318';c.lineWidth=.16+random()*2.21
      c.beginPath();c.moveTo(x,y);c.lineTo(x+74+random()*119,y+random()*13);c.stroke()
    }
  })
  map.colorSpace=T.NoColorSpace
  const style=m.onBeforeCompile
  m.customProgramCacheKey=()=>'Scuffed side pad'
  m.onBeforeCompile=shader=>{
    style(shader)
    shader.uniforms.shoulderMap={value:map}
    shader.vertexShader='varying vec2 shoulderUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      shoulderUv=position.xz/vec2(.395,-.443)+.5;`)
    shader.fragmentShader='#define SIDE_WELT\nuniform sampler2D shoulderMap; varying vec2 shoulderUv;\n'+
      shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        float damage=texture2D(shoulderMap,shoulderUv).r;
        diffuseColor.rgb*=.24+damage*1.12;
        roughnessFactor=clamp(roughnessFactor*(1.48-.79*damage),.223,.78);`)
  }
}

function recall(root,side,x){
  const legends=side<0?['FLT CONT','IRS','FUEL','ELEC','APU','OVHT DET']:['ANTI ICE','HYD','DOORS','ENG','OVHD','AIR COND']
  const map=canvasMap(512,312,()=>{})
  const c=map.image.getContext('2d')
  const draw=(i,active)=>{
    const x=i%2*256,y=Math.floor(i/2)*104
    const lens=c.createLinearGradient(x,y+4,x,y+101)
    lens.addColorStop(0,active?'#ad5518':'#333330')
    lens.addColorStop(.3,active?'#eda438':'#251f1e')
    lens.addColorStop(1,active?'#e99b2e':'#1a1c1e')
    c.fillStyle=lens;c.fillRect(x,y,256,104)
    c.font='600 37px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillStyle=active?'#39250d':'#62594a'
    c.fillText(legends[i],x+128,y+52,212)
    map.needsUpdate=true
  }
  const pos=[],uv=[],indices=[]
  for(let i=0;i<6;i++){
    draw(i,false)
    const n=pos.length/3
    for(const [a,v] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push((i%2-.5)*.032+(a-.5)*.028,.016*(1-Math.floor(i/2))+(v-.5)*.012,-.86253)
      uv.push((i%2+a)/2,1-(Math.floor(i/2)+1-v)/3)
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const annunciators=mesh(root,g,new T.MeshBasicMaterial({map,color:0xbababa}),x,-.311,0,false)
  annunciators.name='System annunciators'
  let failed=false
  return s=>{
    if(side>0&&failed!==s.failed){
      failed=s.failed
      draw(3,failed)
    }
  }
}


// The two outboard pads slope away from the centre pad. Fit each pillar
// escutcheon in the same frame as the pad so the trim lies flat on the vinyl.
export function sideCover(root,b,mats,side){
  const x=.95*side,y=-.2715,z=-.999,ry=-.36*side,rz=-.154*side
  const basis=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,ry,rz,'YXZ'))
  basis.setPosition(x,y,z)
  const p=(a,h,d)=>new T.Vector3(-side*a,h,d).applyMatrix4(basis).toArray()
  const cover=(key,col,a,h,d,w,t,l,r)=>rounded(root,mats,key,col,...p(a,h,d),w,t,l,r,0,ry,rz)
  const line=(a,c,r,key,tint)=>b.link(key,tint,p(...a),p(...c),r,r,9)
  wornShoulder(cover('vinyl',0x252627,0,0,0,.395,.045,.443,.011),side)
  cover('wrap',0x1d2023,-.052,-.003,.211,.289,.041,.031,.011)
  line([-.176,.02261,.19],[.137,.02261,.19],.0014,'rubber',0x14161c)
  line([-.182,.02261,.184],[.139,.02261,.184],.0011,'coat',0x4e4d45)
  for(let i=0;i<38;i++){
    const a=-.178+i*.008
    line([a,.02254,.184],[a+.0052,.02254,.184],.0013,'resin',0x989382)
  }
  // A welt and a painted retaining plate. The pillar channel plunges inside
  // the bellows, while the base is bolted down outside the weather seal.
  const a=.076,d=-.087
  cover('rubber',0x16191e,a,.021,d,.164,.015,.194,.0067)
  cover('coat',0x4c5055,a,.028,d,.156,.009,.186,.0041)
  cover('rubber',0x1c2026,a,.033,d,.137,.014,.168,.006)
  cover('resin',0x34383d,a,.042,d+.002,.129,.013,.152,.0062)
  for(const sign of [-1,1])for(const end of [-1,1]){
    const u=a+.071*sign,v=d+.083*end
    line([u,.03,v],[u,.0338,v],.0057,'rubber',0x13171c)
    line([u,.0337,v],[u,.0353,v],.0044,'alloy',0xa9a597)
    line([u-.003,.0353,v-.0018],[u+.003,.0353,v+.0018],.00078,'resin',0x1e2428)
  }
  // Laminate joint below the pillar and outboard brow.
  line([.136,.023,-.026],[.136,.023,.209],.00269,'rubber',0x13161a)
  line([.132,.023,-.028],[.132,.023,.205],.0011,'coat',0x484d50)
  line([-.169,.021,-.212],[-.169,.021,.196],.0025,'resin',0x181a1e)
  line([-.165,.022,-.208],[-.165,.022,.193],.0012,'coat',0x656261)
  // A small annunciator bank just outside the engine warning lenses.
  const xLamp=side*.729
  b.block('rubber',0x181b21,xLamp,-.311,-.879,.084,.079,.015,.072)
  b.block('resin',0x414850,xLamp,-.311,-.87,.081,.074,.005,.053)
  for(const sign of [-1,1]){
    for(const k of [-1,0,1]){
      const xp=xLamp+sign*.016,yp=-.311+.016*k
      b.block('rubber',0x191d21,xp,yp,-.8659,.0309,.0148,.0038,.09)
      b.block('coat',0x302b29,xp,yp,-.864,.0285,.0126,.0026,.072)
    }
    for(const q of [-1,1])b.rivet(xLamp+sign*.033,-.311+q*.03,-.867,.0032)
  }
  return recall(root,side,xLamp)
}

export function duct(b,side){
  // Separate blades, a brushed perimeter and blue-black shadow wells in
  // place of a flat raised rectangle on the coaming.
  const at=(a,d)=>[side*(.693+a),-.22,-1.022+d]
  const grille=(type,col,w,h,profile)=>{
    const temp=b.frame(...at(0,0),-Math.PI/2)
    bezel(temp,type,col,0,0,0,w,h,.009,profile)
  }
  grille('alloy',0x655f53,.078,.106,[[0,-.002],[.0013,.0004],[.0023,.00084],[.003,.00044]])
  grille('rubber',0x11141a,.073,.102,[[0,-.001],[.0011,.0015],[.0021,.0016],[.0041,.00027]])
  for(const z of [-1.175,-1.192]){
    b.block('alloy',0x626261,side*.433,-.2175,z,.486,.001,.0012)
  }
  for(const x of [.148,.716]){
    b.place(turned('vent',[[0,1],[.00091,.984],[.0024,.842],[.0025,.025]],19),
      'alloy',0x635f5a,side*x,-.219,-1.188,.011,.011,1,-Math.PI*.5)
  }
}
