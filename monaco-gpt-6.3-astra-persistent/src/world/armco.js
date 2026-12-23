// A stack of three pressed, lapped W-section rails. The edge of the swept
// profile is also the collision edge. The back channel carries the fence posts.
import * as T from 'three'
import {sample,L} from '../track.js'
import {at,vec,yaw,rng,tint,drawTex,lambert,std} from './mesh.js'

function rolledZinc(){
 const rand=rng(84695)
 const tex=drawTex(2048,256,(c,w,h)=>{
   c.fillStyle='#d0d0cd';c.fillRect(0,0,w,h)
   // Vertical oil bleeds, short oxidation streaks, fine roller striations.
   for(let i=0;i<3350;i++){
     c.fillStyle=rand()>.28?'#21160906':'#ffffff1f'
     c.fillRect(rand()*w,rand()*h,rand()*257,rand()*1.8+.16)
   }
   for(let i=0;i<380;i++){
     const x=rand()*w,y=rand()*h,d=2+rand()*12,s=rand()*h
     const g=c.createLinearGradient(x,y,x,y+s)
     g.addColorStop(0,'#2014000c');g.addColorStop(1,'#39190300')
     c.fillStyle=g;c.fillRect(x,y,d,s)
   }
   // Spangles form as zinc crystallizes.
   for(let i=0;i<15400;i++){
     const x=rand()*w,y=rand()*h,v=rand()*6+.7
     c.fillStyle=rand()<.5?'#22231b16':'#ffffff46'
     c.beginPath();c.moveTo(x-v,y-v);c.lineTo(x,y+v);c.lineTo(x+1.4*v,y-v*.65);c.fill()
   }
   function pin(x,y,r) {
     for(const [dx,dy,rad,hue] of [[2,6,1.16,'#201f20bd'],[0,0,1.17,'#6a6560'],[-.6,-.5,1,'#d8d5c6'],[0,0,.91,'#656466']]){
       c.fillStyle=hue;c.beginPath();c.ellipse(x+dx,y+dy,r*rad,r*rad*1.25,0,0,Math.PI*2);c.fill()
     }
     const b=c.createRadialGradient(x-r*.23,y-r*.45,.3,x,y,r)
     b.addColorStop(0,'#fffbec');b.addColorStop(.29,'#e8eced');b.addColorStop(.65,'#a6a7a8');b.addColorStop(.84,'#5e5f61');b.addColorStop(1,'#37393b')
     c.fillStyle=b;c.beginPath();c.ellipse(x,y,r,r*1.14,0,0,Math.PI*2);c.fill()
   }
   for(let i=0;i<4;i++){
     let x=i*512+202
     c.fillStyle='#191f2029';c.fillRect(x-7,0,12,h)
     c.fillStyle='#191819a9';c.fillRect(x-4,0,4,h)
     c.fillStyle='#fffef4';c.fillRect(x,0,1.6,h)
     for(let y of [66,192])for(let u of [-86,-20,18,84])pin(x+u,y,7.4)
     pin(x+256,129,9.45)
   }
   // Transfer marks from sidewalls, aluminium and paint. The actual contact
   // scuffs are concentrated on the proud portions of the profile.
   for(let i=0;i<7;i++){
    const x=rand()*w,y=rand()<.5?64:193,len=45+rand()*470,ang=rand()*.048-.024
    c.save();c.translate(x,y);c.rotate(ang)
    let streak=['#201f1d51','#554f466e','#18181849','#90252a48'][Math.floor(rand()*4)]
    for(let n=0;n<23;n++){
     c.fillStyle=rand()<.84?streak:'#fffedf8c'
     c.fillRect(len*(rand()-.74),rand()*28-12,len*rand(),rand()*2.83+.27)
    }
    c.restore()
   }
 })
 return tex
}
export function galvanized(maps){
 const steel=std({map:rolledZinc(),side:T.DoubleSide,roughness:.405,metalness:.59,envMapIntensity:1.35})
 steel.onBeforeCompile=s=>{
  s.uniforms.zinc={value:maps.noise}
  s.fragmentShader='uniform sampler2D zinc;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 ribs = vMapUv * vec2(1.53,.15);
   vec4 dust = texture2D(zinc,ribs);
   float ash=texture2D(zinc,ribs*vec2(.102,.129)).a;
   float smudge=texture2D(zinc,ribs*vec2(.023,.824)).r;
   diffuseColor.rgb *= (.91+.19*dust.r) * (.79+.46*ash) * (.88+.196*smudge);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.235+dust.a*.114+.151*(1.-ash)+smudge*.047,.23,.65);
  `)
 }
 return steel
}
const fold=[[0,.081,.24],[.022,.085,.38],[.045,.062,.84],[.086,.008,.89],[.105,.001,1.12],
 [.121,.010,.89],[.146,.042,.69],[.167,.042,.79],[.196,.009,.94],[.211,.001,1.09],[.228,.004,1.06],
 [.27,.061,.91],[.289,.079,1],[.304,.08,.57]]
export function rail(batch,i,sign,a,b,shaded){
 const span=i-L*(i>3080?1:0),flip=sign>0
 for(let row=0;row<3;row++){
   const u=span*.25+row*.39+sign*.24,v=.05+row*.308
   const value=shaded?.926+.16*Math.cos((i-1.5)*1.571):.95+.085*Math.cos(Math.floor(i/4)*9.89+row*.77)
   const stain=row===0?0xbbbbb4:row===1?0xcecfcf:0xd8d9d8
   let loA,loB,v0
   for(let [y,d,f] of fold){
     let hiA=at(a,sign*(a.half+d),v+y),hiB=at(b,sign*(b.half+d),v+y),v1=y/.304
     if(loA){
       const c=tint(stain,f*value)
       if(flip)batch.quad(loB,loA,hiA,hiB,c,u+.25,v0,u,v1)
       else batch.quad(loA,loB,hiB,hiA,c,u,v0,u+.25,v1)
     }
     loA=hiA;loB=hiB;v0=v1
   }
 }
}
export function catchNet(){
 const map=drawTex(256,256,(c,w,h)=>{
   for(let [k,width,color] of [[1.9,4.35,'#45403b'],[0,3.19,'#787976'],[-1.1,1.23,'#e4e0d3']]){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    for(let i=-w;i<=w*2;i+=64){
      c.moveTo(i+k,0);c.lineTo(i+256+k,256)
      c.moveTo(i-k,0);c.lineTo(i-256-k,256)
    }
    c.stroke()
   }
   c.fillStyle='#686967';c.fillRect(0,0,w,2)
   c.fillStyle='#d7d4c9';c.fillRect(0,0,w,.8)
 })
 return lambert({map,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.46})
}
// Four metres per upright, a roll-over with two tension cables, clamp plates,
// channel and corner reflectors. Wide shots retain the load-bearing outline.
export function catchFence(post,fittings,net,i,sign,a,b){
 const A=(p,d,h,x=0)=>at(p,sign*(p.half+d),h,x)
 const p=(d,h,x=0)=>A(a,d,h,x)
 const u=(i<3000?i:i-L)/.94
 net.quad(p(.128,.93),A(b,.128,.93),A(b,.128,3.71),p(.128,3.71),0xffffff,u,0,u+1/.94,3.35)
 net.quad(p(.128,3.71),A(b,.128,3.71),A(b,-.298,4.19),p(-.298,4.19),0xedefed,u,0,u+1/.94,.733)
 for(let h of [1.135,2.36,3.55]){
  fittings.quad(p(.088,h-.008),A(b,.088,h-.008),A(b,.088,h+.008),p(.088,h+.008),0x656968)
  fittings.quad(p(.088,h+.008),A(b,.088,h+.008),A(b,.088,h+.013),p(.088,h+.013),0xc2bdb6)
 }
 if(i%4!==0)return
 const theta=yaw(a),wide=i%28===0,w=wide?.107:.078,f=sample(i+Math.min(4,L-i))
 const c=i%16===0?0x777974:0x646b70, shine=0xb9b8ae
 post.box(p(.199,1.83),.134,3.786,w,c,theta)
 post.beam(p(.199,3.67),p(-.286,4.208),.047,c,4)
 const cable=(d,h,r,shade)=>post.beam(p(d,h),A(f,d,h),r,shade,4)
 cable(.119,3.675,.018,0x676865)
 cable(-.27,4.195,.014,0x616262)
 fittings.box(p(.122,2.346),.019,2.75,w+.023,shine,theta)
 fittings.box(p(.269,2.323),.019,2.79,w+.023,0x818784,theta)
 // Straps overlap the mesh. Tension wires are flat ribbons to limit
 // specular aliasing once a cable is under one pixel thick.
 for(let h of [1.135,2.36,3.55]){
  fittings.box(p(.169,h),.176,.076,w+.038,0x494a47,theta)
  fittings.box(p(.073,h),.018,.071,w+.029,shine,theta)

 }
 fittings.box(p(.193,3.724),.172,.084,w+.034,0xa2a7a8,theta)
 fittings.box(p(.199,1.013),.224,.047,.221,0x2b3132,theta)
 if(i%12===0){
   const hue=i%48===0?0xe7c73c:0xd94b2e
   post.box(p(.066,1.22),.076,.37,.115,0x343537,theta)
   post.box(p(.059,1.255),.074,.234,.131,hue,theta)
   fittings.box(p(.056,1.318),.077,.035,.135,0xfff4da,theta)
 }
}
