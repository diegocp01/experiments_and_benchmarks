import {gallery,tunnelMaterials} from './tunnel.js'
import {catchFence,catchNet,galvanized,rail} from './armco.js'
import * as T from 'three'
import {L,sample,diff,track} from '../track.js'
import {Batch,at,pos,vec,root,rng,tint,drawTex,lambert,std,basic,yaw} from './mesh.js'
import {asphalt,pavementQuad,paintMaterial,residueMap,coverMap} from './asphalt.js'
const boards=[['MONACO','#991725','#fff'],['A U R U M','#134638','#efca77'],['GRAND PRIX   DE   MONACO','#fbf5e9','#bf1928'],['P  I  S  T  A','#ffcc1b','#b41614'],['CÔTE D’AZUR','#132d47','#fff'],['A P E X','#17181c','#fff'],['R I V I E R A','#196391','#fff'],['MONTE–CARLO','#e62e1c','#fff']]
export function sponsors(){
 return drawTex(1024,1024,(ctx,w,h)=>{
  boards.forEach(([str,bg,fg],i)=>{
    let y=i*128;ctx.fillStyle=bg;ctx.fillRect(0,y,w,128);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font=(i===1||i===4?'bold 88px Georgia':'italic 950 88px Helvetica Neue,Arial');ctx.fillText(str,w/2,y+66,w-78);ctx.fillRect(4,y+5,2,118);ctx.fillRect(w-6,y+5,2,118)
  })
 })
}
export function road(scene,maps,sim){
 const g=root(scene),r=rng(12),surface=asphalt(maps),roadPaint=paintMaterial(maps),steel=std({roughness:.47,metalness:.22,side:T.DoubleSide}),boardsMat=lambert({map:sponsors(),side:T.DoubleSide}),dark=basic({side:T.DoubleSide})
 const galleryMats=tunnelMaterials(maps)
 const fenceMat=catchNet(),rolled=galvanized(maps)
 const fittings=[]
 function detailed(o,r){
    if(o){o.layers.set(1);fittings.push([o,r])}
 }
 const marbles=basic({side:T.DoubleSide,map:residueMap(),transparent:true,opacity:.73,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
 const covers=std({metalness:.29,roughness:.71,map:coverMap(),alphaTest:.5,side:T.DoubleSide})
 const lights=basic({side:T.DoubleSide})
 for(let start=0;start<L;start+=128){
  const data=[],clamps=new Batch,residue=new Batch,drains=new Batch,pavement=new Batch,mark=new Batch,guard=new Batch,metal=new Batch,post=new Batch,net=new Batch,ads=new Batch,unlit=new Batch,lit=new Batch
  const passage=gallery(g,galleryMats,unlit,lit)
  for(let i=start;i<Math.min(start+128,L);i++){
   const a=sample(i),b=sample(i+1),c=sample(i+.5),l=a.half,h=b.half
   const shade=!c.tunnel?1:.843
   const cc=tint(0xffffff,shade)
   pavementQuad(pavement,data,a,b,sim,i,shade)
   const line=(d,e,w,color,y=.012)=>mark.quad(at(a,d-w,y),at(a,d+w,y),at(b,e+w,y),at(b,e-w,y),color)
   for(const sign of [-1,1]){
    const j=sign*l,k=sign*h
    line(j-sign*.38,k-sign*.38,.057,tint(0xeeeae1,shade))
    const race=sim.line(i),seam=sign*(1.21+Math.min(2.16,Math.abs(a.k)*57))
    if(Math.abs(a.k)>.005||i%85<25||i>2980||i<205){
      residue.quad(at(a,j,.004),at(a,j-seam,.004),at(b,k-seam,.004),at(b,k,.004),0xffffff,0,i/7,1,(i+1)/7)
    }
    if((i+(sign>0?8:40))%74===0&&!c.kerb){
      let d=j-sign*(1+r()*.93),e=k-sign*(1+r()*.93),z=.33
      drains.quad(at(a,d-z,.007),at(a,d+z,.007),at(b,e+z,.007,-.34),at(b,e-z,.007,-.34))
    }
    if(i%16===3&&!c.kerb){
      const off=sign*.162
      const plate=(d,u,v,hue,y)=>mark.quad(at(a,j-d-off*.71,y,u),at(a,j-d+off*.71,y,u),at(a,j-d+off*.71,y,v),at(a,j-d-off*.71,y,v),hue)
      plate(off,.1,.93,0x595653,.008)
      for(let k=0;k<10;k++)plate(off,.126+k*.079,.184+k*.079,0x1e1f1e,.012)
    }
    if(c.kerb===sign){
     const u=j-sign*.93,v=k-sign*.93
     mark.quad(at(a,u,.018),at(a,j,.094),at(b,k,.094),at(b,v,.018),(i%4)<2?0xdd1a27:0xeeeae2)
    }
    const panel=(bch,d,lo,hi,color,u0=0,u1=1,v0=0,v1=1)=>{
      const p=at(a,j+sign*d,lo),q=at(b,k+sign*d,lo),s=at(a,j+sign*d,hi),t=at(b,k+sign*d,hi)
      if(sign===1)bch.quad(q,p,s,t,color,u0,v0,u1,v1)
      else bch.quad(p,q,t,s,color,u0,v0,u1,v1)
    }
    const painted=!c.tunnel&&(Math.floor((i+96*sign)/40)+sign*2)%4!==0&&!(i>=3112&&i<3288)
    if(painted){
      const id=Math.abs(Math.floor(i/64)+sign*2)%8
      panel(ads,0,.056,.951,tint(0xffffff,.885+.137*Math.sin(7.91*Math.floor(i/8))),(sign>0?-i-1:i)/8,(sign>0?-i:i+1)/8,1-(id+.984)/8,1-(id+.016)/8)
    }else rail(metal,i,sign,a,b,c.tunnel)
    panel(guard,.103,-.21,1.005,c.tunnel?0x383431:0x3d3c3a)
    panel(guard,.28,-.26,.984,c.tunnel?0x292726:0x525655)
    guard.quad(at(a,j,.949),at(a,j+sign*.284,.985),at(b,k+sign*.284,.985),at(b,k,.949),c.tunnel?0x675f56:0x969591)
    const aperture=sign>0&&(i>=2984&&i<2996||i>=256&&i<268)
    if(!c.tunnel&&!aperture&&(sign>0||i<1245||i>1323)){
      catchFence(post,clamps,net,i,sign,a,b)
    }
   }
   if(c.tunnel){
    passage.add(i,a,b,c)
    mark.quad(at(a,-l-.6,5.6),at(a,l+.6,5.6),at(b,h+.6,5.6),at(b,-h-.6,5.6),0x998f86)
   }
   if(i<51||i>L-222){
    let n=(i+L*(i<51?0:-1))+224
    if(n%8<5){let d=n%16<8?-2.5:2.5
     line(d-1.25,d-1.25,.043,0xe0dfdb);line(d+1.25,d+1.25,.043,0xe0dfdb)
     if(n%8===4)mark.quad(at(a,d-1.29,.014),at(a,d+1.29,.014),at(a,d+1.29,.014,.12),at(a,d-1.29,.014,.12),0xe3e2da)
    }
   }
   if(i===0){
    for(let j=0;j<32;j++)for(let k=0;k<2;k++){
     let d=-6+j*.375
     mark.quad(at(a,d,.017,k*.37),at(a,d+.375,.017,k*.37),at(a,d+.375,.017,(k+1)*.37),at(a,d,.017,(k+1)*.37),(j+k)%2===1?0xf8f7f5:0x1e2124)
    }
   }
   if((i>255&&i<742||i>1000&&i<1110||c.tunnel||i>2200&&i<2360)&&i%8<3)line(0,0,.057,tint(0xc7c5bf,shade))
   if(i>=2910&&i<2914||i>=3007&&i<3011){
    for(let d=-3.84;d<=3.85;d+=.96)line(d,d,.218,tint(0xddd9cd,.617+r()*.214))
   }
  }
  const pave=pavement.mesh(g,surface,false,true,'Asphalt')
  pave.geometry.setAttribute('roadData',new T.Float32BufferAttribute(data,4))
  detailed(residue.mesh(g,marbles,false,false,'Rubber marbles'),55);detailed(drains.mesh(g,covers,false,true,'Sewer plates'),75)
  mark.mesh(g,roadPaint,false,true,'Kerbs & markings')
  guard.mesh(g,roadPaint,true,true,'Armco')
  detailed(metal.mesh(g,rolled,false,true,'Galvanized rails'),108)
  detailed(post.mesh(g,steel,true,true,'Catch posts'),206)
  const straps=clamps.mesh(g,steel,false,true,'Post flanges and tension wire')
  detailed(straps,56)
  ads.mesh(g,boardsMat,false,true,'Barrier livery');detailed(net.mesh(g,fenceMat,false,false,'FIA mesh'),214)
  passage.seal()
  unlit.mesh(g,dark,true,false,'Gallery fittings');lit.mesh(g,lights,false,false)
 }
 g.update=(camera,live=sim)=>{
  surface.lightCars(live)
  for(let [o,r] of fittings){
   const bounds=o.geometry.boundingSphere
   o.visible=camera.position.distanceToSquared(bounds.center)<(bounds.radius+Math.max(47,r*64/camera.fov))**2
  }
 }
 return g
}
