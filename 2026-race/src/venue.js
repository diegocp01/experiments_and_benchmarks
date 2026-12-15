import * as T from 'three'
import {pt,place,path,rng} from './track'
import {months,gates,teams,mix} from './timing'
import {box,mesh,mat,canvas,patch,rod,merge,images} from './kit'
import {grandstand,pitBuilding} from './stands'
import {forest} from './forest'
const gray=mat('#555961',.5,.39),white=mat('#f0eee3',.04,.64),metal=mat('#b7b6b2',.68,.37),dark=mat('#151b23',.24,.47)
const neon=mat('#e7ffa0',.16,.3,{emissive:0xb2fb32,emissiveIntensity:1.2})
function repeat(map,x=1,y=1){
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(x,y);map.anisotropy=8;return map
}
const rnd=rng(650)
function strip(parent,m,x1,h1,x2,h2,start,end,step=2){
 const g=patch((u,v)=>pt(mix(start,end,v),mix(x1,x2,u),mix(h1,h2,u)).toArray(),1,Math.ceil((end-start)/step))
 const obj=mesh(parent,g,m)
 obj.receiveShadow=true;return obj
}
function bannerTexture(){
 return canvas(4096,128,(c,w,h)=>{
  for(let i=0;i<8;i++){
   c.fillStyle=['#101721','#e8e8df','#273948','#d9fa35'][i%4]
   c.fillRect(512*i,0,512,128)
   c.fillStyle=i%2?'#121821':'white'
   c.font='italic 800 88px Barlow';c.textAlign='center'
   c.fillText(['CODE ARENA','2026','WEBDEV','arena.ai'][i%4],256+512*i,94,428)
   for(let j=0;j<3500;j++){
    c.fillStyle='rgba(27,28,27,'+rnd()*.2+')'; c.fillRect(512*i+rnd()*512,rnd()*128,1+rnd()*4,1)
   }
  }
 })
}
function surfacing(){
 const rubber=canvas(1536,2048,(c,w,h)=>{
  for(let i=0;i<4200;i++){
   const x=rnd()*w,y=rnd()*h
   let wide=i<800?35:4
   c.strokeStyle='rgba(10,7,8,'+(.016+rnd()*.14)+')'
   c.lineWidth=rnd()*wide;c.beginPath();c.moveTo(x,y);c.lineTo(x+2,y+rnd()*(i%7?100:530));c.stroke()
  }
  for(let x=175;x<w;x+=244){
   for(let j=0;j<65;j++){
    c.strokeStyle='rgba(10,7,8,'+(rnd()*.079)+')'
    c.lineWidth=1+25*rnd();let drift=39*rnd()-19
    c.beginPath();c.moveTo(x+drift,-4);c.bezierCurveTo(x+drift+66,h*.4,x+drift-80,h*.7,x+drift,h+4);c.stroke()
   }
  }
  for(let i=0;i<18;i++){
   let x=rnd()*w,y=rnd()*h
   for(let s of [0,160]){
    c.beginPath();c.moveTo(x+s,y);c.quadraticCurveTo(x+s-35,y+165,x+s+48,y+541)
    c.lineWidth=16;c.strokeStyle='rgba(22,14,14,'+rnd()*.33+')';c.stroke()
   }
  }
 })
 return new T.MeshBasicMaterial({map:repeat(rubber,1,2),transparent:true,depthWrite:false,opacity:.61})
}
function gate(index){
 const g=new T.Group(),last=index===11
 const graphics=canvas(4096,256,(c,w,h)=>{
  c.fillStyle='#10141b';c.fillRect(0,0,w,h)
  c.textAlign='center';c.fillStyle='#fff';c.font='italic 800 195px Barlow'
  c.fillText((last?'FINISH   /   DEC 13':months[index].toUpperCase()),2048,195)
  for(const s of [-1,1]){
   let x=2048+1400*s
   c.font='800 116px Inter';c.fillStyle='#f4f4ee'; c.fillText('arena.ai',x,167)
   c.fillStyle='#d6fc3d';c.font='italic 800 201px Barlow'
   if(!last)c.fillText(String(index+1).padStart(2,'0'),2048+846*s,195)
   for(let i=0;i<3;i++){
    let p=2048+(1814+i*67)*s
    c.beginPath();c.moveTo(p-40,256);c.lineTo(p+28,0);c.lineTo(p+74,0);c.lineTo(p+6,256);c.fill()
   }
   if(last)for(let x=0;x<6;x++)for(let y=0;y<4;y++)if((x+y)%2===0)c.fillRect(2048+815*s+(x-3)*60,y*64,60,64)
  }
 })
 const panel=mat('white',.08,.47,{map:graphics,emissiveMap:graphics,emissive:0xffffff,emissiveIntensity:.23})
 for(const s of [-1,1]){
  const x=s*10.3
  box(g,dark,x,3.75,0,1.34,7.5,1)
  for(let z of [-.58,.58]){
   box(g,neon,x-s*.57,3.645,z,.09,7.19,.042)
   box(g,gray,x+s*.7,3.6,z,.12,7.3,.12)
  }
  for(let j=0;j<7;j++)rod(g,metal,[x+s*.8,j,-.46],[x+s*.8,j+1,.46],.061)
 }
 if(![3,8].includes(index)){
  box(g,dark,0,6.88,0,21.7,1.52,1.2)
  box(g,neon,0,6.17,0,20,.06,1.24)
  for(let z of [-1,1]){
   const sign=mesh(g,new T.PlaneGeometry(21.7,1.37),panel,0,6.9,z*.616)
   if(z<0)sign.rotation.y=Math.PI
   box(g,metal,0,8.12,z*.5,21,.043,.043)
   for(let x=-10;x<=10;x+=2)box(g,metal,x,7.85,z*.5,.036,.56,.036)
  }
 }
 const out=merge(g,true,true)
 return place(out,gates[index],0)
}
export async function venue(scene){
 const load=new T.TextureLoader()
 const [asphalt,grit]=await Promise.all([load.loadAsync(ASSETS.road),load.loadAsync(ASSETS.normal)])
 asphalt.colorSpace=T.SRGBColorSpace
 const road=mat('#a7a7ab',.024,.81,{map:repeat(asphalt,4,20),normalMap:repeat(grit,4,20),normalScale:new T.Vector2(.43,.43)})
 const shoulder=mat('#867e74',.1,.9,{map:asphalt})
 const grassTex=canvas(512,512,(c,w,h)=>{
  c.fillStyle='#72703d';c.fillRect(0,0,w,h)
  for(let i=0;i<78000;i++){
   c.fillStyle=rnd()>.49?'#37362170':'#dcc97c66'; c.fillRect(rnd()*w,rnd()*h,rnd()*6,rnd()*3)
  }
 })
 const turf=mat('#cdd18b',0,1,{map:repeat(grassTex,13,11)})
 const curbTex=canvas(128,1024,(c,w,h)=>{
  c.fillStyle='#ebeee7';c.fillRect(0,0,w,h);c.fillStyle='#d02023';c.fillRect(0,0,w,h/2)
  for(let i=0;i<32;i++){c.fillStyle='#27211f3c';c.fillRect(0,i*32,w,4)}
  for(let j=0;j<18000;j++){c.fillStyle='rgba(36,20,22,'+rnd()*.37+')';c.fillRect(rnd()*w,rnd()*h,2,5)}
 })
 const kerb=mat('white',.03,.7,{map:repeat(curbTex,1,20)})
 const concrete=mat('#a09f99',.15,.8)
 const green=mat('#368582',.05,.72)
 const skid=surfacing()
 const walls=[-1,1].map(s=>mat('white',.07,.56,{map:repeat(bannerTexture(),1,2),side:T.DoubleSide}))
 for(let [i,m] of walls.entries()){
  m.map.center.set(.5,.5);m.map.rotation=i===0?Math.PI/2:-Math.PI/2
  m.map.repeat.set(2,1)
 }
 const grid=canvas(512,256,(c,w,h)=>{
  c.lineWidth=2;c.strokeStyle='#3f4247'
  for(let i=-256;i<768;i+=12)for(let s of [-1,1]){c.beginPath();c.moveTo(i,0);c.lineTo(i+h*s,h);c.stroke()}
  c.fillStyle='#303130';c.fillRect(0,5,w,3);c.fillRect(0,h-8,w,4)
 })
 const fence=new T.MeshBasicMaterial({map:repeat(grid,1,10),side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.58})
 fence.map.rotation=Math.PI/2;fence.map.repeat.set(12,1)
 const checks=canvas(1536,96,(c,w,h)=>{
  for(let i=0;i<48;i++)for(let j=0;j<3;j++){c.fillStyle=(i+j)%2?'#161616':'#f3f3f0';c.fillRect(i*32,j*32,32,32)}
 })
 const chequered=mat('white',.01,.78,{map:checks})
 const elements=[],arches=[],stands=[grandstand(29),grandstand(16),pitBuilding(55)]
 function add(obj,d,range=370){scene.add(obj);elements.push({obj,d,range})}
 for(let k=-4;k<48;k++){
  const a=k*80,b=a+80,g=new T.Group(),struts=new T.Group()
  strip(g,road,-8.35,0,8.35,0,a,b,1)
  strip(g,skid,-8.2,.003,8.2,.003,a,b,1)
  for(const [idx,s] of [-1,1].entries()){
   const ribbon=(m,u,y,v,h)=>s>0?strip(g,m,u,y,v,h,a,b):strip(g,m,-v,h,-u,y,a,b)
   ribbon(white,7.71,.009,7.88,.009)
   ribbon(kerb,7.95,.014,8.77,.06)
   ribbon(green,8.77,.057,9.83,0)
   ribbon(shoulder,9.83,-.002,12.1,-.005)
   ribbon(concrete,11.52,-.02,11.73,1.13)
   ribbon(white,11.73,1.13,12.23,1.13)
   ribbon(turf,11.95,-.04,117,-.85)
   ribbon(walls[idx],11.55,.221,11.703,1.03)
   ribbon(fence,12.03,1.09,12.07,3.69)
   for(let d=a;d<b;d+=5){
    const u=pt(d,12.04*s,1.09),v=pt(d,12.05*s,3.74)
    rod(struts,gray,u.toArray(),v.toArray(),.047,.044,5)
    rod(struts,gray,v.toArray(),pt(d,11.54*s,4.11).toArray(),.039,.039,5)
    rod(struts,gray,pt(d,11.54*s,4.11).toArray(),pt(d+5,11.54*s,4.11).toArray(),.016,.016,4)
    if((d+40*idx)%80===0){
     const h=10+rnd()*3
     rod(struts,metal,pt(d,14*s,0).toArray(),pt(d,14*s,h).toArray(),.127,.064)
     const p=pt(d,14*s,h)
     const l=box(struts,gray,...p.toArray(),.45,.78,2.96)
     l.rotation.y=path(d).yaw
     for(let j=-3;j<=3;j++){
      const q=pt(d+j*.4,13.75*s,h)
      box(struts,white,...q.toArray(),.11,.54,.29).rotation.y=l.rotation.y
     }
    }
   }
   if(k%3===1||k===0||k===2||k===40||k===41||k===42||k===43||((k+idx)%5===0)){
    const sideObj=stands[s>0&&k%3===0?2:Math.abs(k+idx)%2].clone()
    place(sideObj,a+40,s*(18+rnd()*5),-.09)
    if(s>0)sideObj.rotateY(Math.PI)
    add(sideObj,a+40,290)
   }
  }
  g.add(merge(struts));add(g,a+40)
 }
 for(let i=0;i<12;i++){
  const d=gates[i], group=new T.Group()
  const structure=gate(i);group.add(structure);arches.push(structure)
  strip(group,i===11?chequered:white,-7.84,.013,7.84,.013,d-.12,d+(i===11?.88:.15),.4)
  for(let v=0;v<6;v++)for(let s of [-1,1]){
   const z=d-11-v*10
   const x=s*4.93
   strip(group,white,x-1.16,.008,x+1.16,.008,z,z+.11)
   for(let j of [-1,1])strip(group,white,x-1.13*j-.05,.008,x-1.13*j+.05,.008,z-1.2,z)
  }
  add(group,d)
 }
 scene.add(forest())
 return (d,free)=>{
  for(const e of elements){
   e.obj.visible=Math.abs(d-e.d)<e.range
   if(free&&e.range===290&&free.r>13&&Math.abs(d-e.d)<free.r+50)e.obj.visible=false
  }
  // Open up the sightline for spectator cameras above or outside the circuit.
  for(let i=0;i<arches.length;i++)arches[i].visible=!free||Math.abs(gates[i]-d)>free.r+36
 }
}
