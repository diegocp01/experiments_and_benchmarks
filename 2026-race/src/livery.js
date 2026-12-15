import * as T from 'three'
import {canvas,images} from './kit'
import {rng} from './track'

export function signature(c,team,x,y,width,height,light=false){
 const key=team.icon+(light?'white':'black')
 const isGrok=team.id==='SpaceXAI',picture=images[key+'text']
 const aspect=isGrok?4.6:picture.naturalWidth/picture.naturalHeight
 const showIcon=team.id!=='Anthropic'&&team.id!=='Meta'
 const h=Math.min(height,width/(aspect+(showIcon?1.15:0)))
 const w=h*aspect,ix=x-.5*(showIcon?1.15*h:0)
 if(showIcon)c.drawImage(images[key],ix-w/2,y-h/2,h,h)
 const left=showIcon?ix-w/2+1.15*h:ix-w/2
 if(isGrok){
  c.fillStyle=light?'#fff':'#0a0b10';c.font='italic 800 '+h*.955+'px Inter';c.textAlign='center';c.textBaseline='middle'
  c.fillText(team.name,left+w/2,y+4,w)
 }else c.drawImage(picture,left,y-h/2,w,h)
}
function spray(c,w,h,seed){
 const random=rng(seed)
 for(let i=0;i<12700;i++){
  const x=random()*w,y=h*random()**.51
  c.fillStyle='rgba(20,15,10,'+(.09+random()*.31)+')'
  const q=random()**5*2.3+.31
  c.fillRect(x,y,q*1.4,q)
 }
 for(let i=0;i<200;i++){
  const x=random()*w,y=h*random()**.4
  c.fillStyle='rgba(255,247,233,'+(.09*random())+')';c.fillRect(x,y,1+random()*12,.72)
 }
}
function curve(c,points,color,lineWidth){
 c.strokeStyle=color;c.lineWidth=lineWidth;c.beginPath()
 c.moveTo(...points[0])
 for(const p of points.slice(1))c.bezierCurveTo(...p)
 c.stroke()
}
function hatch(c,x,y,angle){
 c.save();c.translate(x,y);c.rotate(angle)
 c.strokeStyle='#18191a8c';c.lineWidth=2.1
 c.beginPath();c.roundRect(-18,-40,36,80,8);c.stroke()
 for(const dy of [-30,30]){
  c.fillStyle='#1d2025';c.beginPath();c.arc(0,dy,4,0,Math.PI*2);c.fill()
  c.fillStyle='#8c8b8c';c.fillRect(-2,dy-2,4,4)
 }
 c.restore()
}
// Project paint and artwork straight onto the side pod surface. Use the same
// clear coat, normals, highlights and occlusion for ink and metallic base.
export function podSkin(team,side){
 const map=canvas(2048,528,(c,w,h)=>{
  c.fillStyle=team.paint;c.fillRect(0,0,w,h)
  const dark=team.id==='SpaceXAI'?'#24282e':'#14181e',flip=side===1
  c.save()
  if(flip){c.translate(w,0);c.scale(-1,1)}
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,team.id==='SpaceXAI'?'#ffffff0b':'#ffffff2b');g.addColorStop(.48,'#ffffff00')
  g.addColorStop(.74,'#110d1f40');g.addColorStop(1,'#100d1d96')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  const s=team.id==='Google'?['#e7362e','#1b8354','#367afa']:[team.stripe,team.ink,team.stripe]
  // Lower sweep, secondary pinstripes and fastener line.
  curve(c,[[-15,198],[450,600,1080,397,2140,240]],dark,240)
  curve(c,[[-15,100],[390,491,1160,238,2140,186]],s[0],11)
  curve(c,[[-15,90],[390,483,1160,230,2140,176]],s[1],4)
  curve(c,[[-15,111],[390,501,1160,245,2140,195]],s[2],4)
  curve(c,[[5,202],[74,-64,1010,30,1763,258]],s[0],32)
  curve(c,[[0,232],[74,-36,1010,58,1763,285]],dark,6)
  curve(c,[[174,0],[167,116,168,301,234,390]],'#120d138a',1.8)
  curve(c,[[1216,7],[1176,157,1219,292,1369,421]],'#120d138a',1.8)
  hatch(c,1138,188,-.17);hatch(c,223,180,.025)
  // Mark the panel edges and slots with a halftone fade.
  for(let j=0;j<17;j++)for(let i=0;i<32;i++){
   c.fillStyle='#0c102672';c.beginPath();c.arc(1140+i*15+j*7,76+j*13,Math.min(5.2,i*.28),0,Math.PI*2);c.fill()
  }
  c.restore()
  signature(c,team,flip?w-697:697,192,823,158,team.ink==='#ffffff')
  c.font='800 19px Inter';c.textAlign='center';c.fillStyle=team.ink
  c.fillText('CODE    /    2026',flip?w-669:669,287)
  spray(c,w,h,Number(team.num)+11)
 })
 return new T.MeshPhysicalMaterial({map,metalness:.31,roughness:.245,clearcoat:.75,clearcoatRoughness:.107})
}
export function layVinyl(geometry,side){
 const p=geometry.attributes.position,uv=geometry.attributes.uv
 for(let i=0;i<p.count;i++){
  const u=(p.getZ(i)+.62)/2.55
  uv.setXY(i,side===1?1-u:u,p.getY(i)/.66)
 }
}
let metallic,carbon
export function surface(m,kind){
 if(!metallic){
  const random=rng(803)
  metallic=canvas(256,256,(c,w,h)=>{
   const bytes=c.createImageData(w,h)
   for(let i=0;i<w*h;i++){
    const k=i*4
    bytes.data[k]=228+27*random();bytes.data[k+1]=201+random()*54
    bytes.data[k+2]=random()*56+199;bytes.data[k+3]=255
   }
   c.putImageData(bytes,0,0)
  })
  carbon=canvas(256,256,(c,w,h)=>{
   c.fillStyle='#898d95';c.fillRect(0,0,w,h)
   for(let i=-4;i<=36;i++)for(let j=-4;j<=36;j++){
    let k=(i+j+40)%4
    if(k>1)continue
    c.save();c.translate(i*8,j*8)
    if(k)c.rotate(Math.PI/2)
    const shine=c.createLinearGradient(0,0,8,0)
    shine.addColorStop(0,'#74777c');shine.addColorStop(.53,k?'#fbfbfd':'#ccced5');shine.addColorStop(1,'#818388')
    c.fillStyle=shine;c.fillRect(0,0,8,16)
    c.fillStyle='#393e4c44';for(let x=0;x<8;x+=2)c.fillRect(x,0,1,16)
    c.restore()
   }
  })
  for(let map of [metallic,carbon]){
   map.colorSpace=T.NoColorSpace
   map.wrapS=map.wrapT=T.RepeatWrapping
  }
 }
 m.userData.weave=kind==='carbon'
 m.userData.finish=kind
}
export function coat(o){
 const m=o.material,kind=m.userData.finish
 if(kind)m.customProgramCacheKey=()=>kind
 m.onBeforeCompile=shader=>{
  if(kind){
   shader.uniforms.finishMap={value:kind==='carbon'?carbon:metallic}
   shader.vertexShader='varying vec3 shell;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshell = position;')
   shader.fragmentShader='varying vec3 shell;\nuniform sampler2D finishMap;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec2 grainUV=vec2(shell.x*.84+shell.z*.57, shell.y-.49*shell.x+shell.z*.71);
   vec3 paper=texture2D(finishMap,grainUV*${kind==='carbon'?'6.2':'2.5'}).rgb;
   ${kind==='carbon'?'diffuseColor.rgb*=paper*1.35;roughnessFactor+=.12*(.73-paper.g);':'diffuseColor.rgb*=.44+.58*paper.r;roughnessFactor+=.32*(paper.g-.89);'}
   `)
  }
  // The shutter pass treats bodywork as a tracked subject.
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a = 0.0;')
 }
}
