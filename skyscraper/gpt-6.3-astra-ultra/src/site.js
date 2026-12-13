import * as T from 'three'
import {rng, Batch, cube, pipe, rock, matte, steel, shape, group, canvasMap, grainMap, lampSpriteMap, lerp, smooth, progress, PI, TAU} from './common.js'
import {addTree} from './street.js'

function earthTexture(side) {
  const random=rng(side?723:238)
  return canvasMap(2048,side?320:2048,(c,w,h)=>{
    c.fillStyle=side?'#574336':'#a28b6c'; c.fillRect(0,0,w,h)
    if(side) {
      const strata=['43362c','76513a','865f45','997456','805a40','654937','61483a','4b4138','514842','373334','423835','262429']
      for(let i=0;i<strata.length;i++){
        c.fillStyle='#'+strata[i];c.beginPath()
        c.moveTo(0,h)
        for(let x=0;x<=w;x+=5) c.lineTo(x,i*h/strata.length+Math.min(i*2,7)*(Math.sin(x/123+i*.7)+Math.cos(x/45)+random()-.5))
        c.lineTo(w,h);c.fill()
      }
    }
    for(let d=90;d>=1;d/=2) {
      for(let i=0;i<4*w*h/(d*d+25);i++) {
        const x=random()*w,y=random()*h
        c.fillStyle=random()<.51?'rgba(44,29,20,.066)':'rgba(234,212,180,.056)'
        c.beginPath();c.ellipse(x,y,random()*d*1.8+d*.12,(random()+.15)*d*(side?.31:.7),random()*.38-.19,0,TAU);c.fill()
      }
    }
    if(!side){
      for(let i=0;i<16;i++) {
        c.save(); c.translate(random()*w,random()*h);c.rotate(random()*PI)
        for(const x of [-32,32]){
          c.fillStyle='rgba(52,38,29,.1)';c.fillRect(x-7,0,14,700)
          c.fillStyle='rgba(52,38,29,.22)'
          for(let j=0;j<700;j+=6) c.fillRect(x-7,j,14,2.3)
        }
        c.restore()
      }
    }
    const im=c.getImageData(0,0,w,h)
    for(let i=0;i<w*h*4;i+=4) {
      const d=(random()+random()-1)*48
      for(let k=0;k<3;k++)im.data[i+k]+=d
    }
    c.putImageData(im,0,0)
    if(side) {
      const g=c.createLinearGradient(0,0,0,h)
      g.addColorStop(0,'rgba(12,10,12,.18)');g.addColorStop(.45,'rgba(7,5,5,.05)');g.addColorStop(1,'rgba(9,8,12,.77)')
      c.fillStyle=g;c.fillRect(0,0,w,h)
    }
  })
}
export function createSite(scene) {
  const random=rng(451), ground=group(scene)
  const side=earthTexture(true), dirt=earthTexture(false)
  const stoneMap=grainMap()
  const concrete=new T.MeshStandardMaterial({color:0xd2cbc0,map:stoneMap,roughness:.82,bumpMap:stoneMap,bumpScale:.11})
  const strata=new T.MeshStandardMaterial({map:side,bumpMap:side,bumpScale:.24,roughness:1})
  const soil=new T.MeshStandardMaterial({map:dirt,bumpMap:dirt,bumpScale:.19,roughness:1})
  shape(ground,cube,strata,0,-8.7,0,73.96,3.4,63.96)
  // Continuous, cut-open geological faces, separate from the retaining walls.
  for(let i=0;i<4;i++) {
    const angle=i*PI/2, dx=i%2?37:32
    let plane=shape(ground,new T.PlaneGeometry(i%2?64:74,10.4),strata,Math.sin(angle)*dx,-5.2,Math.cos(angle)*dx,1,1,1,false)
    plane.rotation.y=angle
  }
  const rubble=new Batch(rock,matte), util=new Batch(pipe,steel), fixed=new Batch()
  for(let i=0;i<3000;i++) {
    let q=Math.floor(random()*4), a=q*PI/2, r=(q%2?37:32), d=(random()-.5)*(q%2?62:72)
    let y=-.34-random()*8.9, size=.04+random()**4*.81
    const color=y< -5? [0x464247,0x393532,0x534945] : [0x65503b,0x70533d,0x806148,0x9d8167,0x594437]
    rubble.add(Math.sin(a)*(r-size*.136)+Math.cos(a)*d, y, Math.cos(a)*(r-size*.136)-Math.sin(a)*d, size*1.7,size*(.32+random()*.6),size*.55,color[Math.floor(random()*color.length)],0,a,random()*.32,random()*.55)
  }
  for(let sign of [-1,1]) {
    for(let [x,y,r] of [[31.3,-2.4,1.66],[33.5,-1.36,.58],[29.45,-1.39,.55]]) {
      util.add(x,y,sign*32,r,.12,r,0x81776e,0,0,PI/2).add(x,y,sign*32.07,r*.79,.045,r*.79,0x141416,0,0,PI/2)
      util.add(sign*37,y,x-4.4,r,.12,r,0x837a72,0,0,0,PI/2).add(sign*37.07,y,x-4.4,r*.79,.045,r*.79,0x151516,0,0,0,PI/2)
    }
  }
  rubble.bake(ground,false);util.bake(ground,false)
  // Four ground strips share coordinates with the moving excavation cap.
  const topGeo=new T.PlaneGeometry(1,1);topGeo.rotateX(-PI/2)
  function cap(x,z,w,d) {
    let g=topGeo.clone(), uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i, (x+(uv.getX(i)-.5)*w)/74+.5,(-z+(uv.getY(i)-.5)*d)/64+.5)
    return shape(ground,g,soil,x,0,z,w,1,d,false)
  }
  cap(-28.5,0,17,64);cap(28.5,0,17,64);cap(0,-25,40,14);cap(0,25,40,14)
  const excavation=cap(0,0,40,36)
  const wall=new Batch(cube,matte)
  for(let s of [-1,1]){
    for(let x=-20;x<20;x++) {
      const tint=[0x897665,0x75685a,0x706459,0x807363][Math.floor(random()*4)]
      wall.add(x+.5,-3.5,s*18.11,1,7,.24,tint)
      if(x%3===0)wall.add(x,-3.5,s*17.94,.18,7,.18,0x624934)
    }
    for(let z=-18;z<18;z++){
      wall.add(s*20.11,-3.5,z+.5,.24,7,1,random()<.5?0x77695a:0x8d7e6c)
      if(z%3===0)wall.add(s*19.94,-3.5,z,.18,7,.18,0x554637)
    }
    for(let y=-.7;y>-6;y-=1.4){
      wall.add(0,y,s*17.89,39.9,.16,.17,0x504339)
      wall.add(s*19.89,y,0,.17,.16,35.9,0x504339)
    }
  }
  wall.bake(ground)
  const mud=new Batch(rock)
  for(let i=0;i<430;i++) {
    let x=(random()-.5)*39,z=(random()-.5)*35
    let s=.06+random()**4*.46
    mud.add(x,.018,z,s,s*.51,s*1.4,random()>.5?0x8e765a:0xb39b7d,0,random()*7)
  }
  const spoils=group(ground)
  mud.bake(spoils)
  const piles=group(ground)
  const heap=new Batch(rock)
  for(let [x,z] of [[-25,6],[10,-22],[20,-24],[-11,-23]]) {
    for(let i=0;i<100;i++){
      const u=random()*TAU,r=random()*3.82,s=(1-r/4)
      heap.add(x+Math.cos(u)*r,random()*s*2.5,z+Math.sin(u)*r*.75,1+s*1.1,.6+random()*1.2,1+s, [0x806347,0x73513b,0x9d7d55,0x967454][i%4],0,random()*6,random(),random())
    }
  }
  heap.bake(piles)
  // Piles, reinforcement cage and basement grid.
  const rebar=new Batch(cube,steel), piers=new Batch(pipe), basement=new Batch(cube,matte)
  for(let x=-15;x<=15;x+=5) for(let z=-12;z<=12;z+=6) {
    const time=7.1+(z+12)/26+(x+15)*.012
    piers.add(x,-5.79,z,1.38,.5,1.38,0xbcb6a8,time)
    for(let i=0;i<6;i++)rebar.add(x+Math.cos(i*PI/3)*.35,-5.27,z+Math.sin(i*PI/3)*.35,.061,1.4,.061,0x794326,time+.23)
    basement.add(x,-2.76,z,.85,4.99,.85,0x9c968d,11.56+(z+12)/30)
    basement.add(x,-.57,z,.49,.57,6,0xaaaaaa,12.6+(z+12)/42)
  }
  for(let x=-19;x<=19;x+=.4)rebar.add(x,-5.45,0,.058,.058,34.95,0x784a36,8.02+(x+19)/59)
  for(let z=-17;z<=17;z+=.4)rebar.add(0,-5.38,z,38.4,.058,.058,0x6a412f,8.34+(z+17)/62)
  // First arrival of concrete spreading from each position along the pump path.
  const pourGeo=new T.PlaneGeometry(39.87,35.87,95,85).rotateX(-PI/2)
  const surface=pourGeo.attributes.position
  const flow=new Float32Array(surface.count)
  function arrival(x,z){
    let a=11.2
    for(let t=8.61;t<11.4;t+=.048){
      const u=(t-8.56)*1.88
      const distance=Math.hypot(x-.24+11*Math.sin(u*2.45),z-3.1+6.5*Math.sin(u))
      a=Math.min(a,t+distance*.117)
    }
    return a
  }
  for(let i=0;i<surface.count;i++) flow[i]=arrival(surface.getX(i),surface.getZ(i))+random()*.07
  const raft=shape(ground,pourGeo,concrete,0,-6.02,0)
  const wetLevel=(x,z,t)=>{
    const start=arrival(x,z)
    return -6+smooth(t,start,start+.53)
  }
  const pumpSurface=(t)=>{
    const p=(t-8.56)*1.88
    return wetLevel(.24-11*Math.sin(p*2.45),3.1-6.5*Math.sin(p),t)
  }
  for(let i=0;i<10;i++) {
    basement.add(-18+i*4,-.19,0,3.998,.38,35.98,0xbdb9b1,13.09+i*.088)
  }
  rebar.bake(ground); piers.bake(ground);basement.bake(ground)
  // Perimeter hoarding, entry bollards, trailers and material storage.
  const yard=group(ground), fence=new Batch(), plant=new Batch(cube,steel)
  const barrier=(x,z,rot,width)=>{
    const c=Math.cos(rot),s=Math.sin(rot)
    fence.add(x,1.1,z,width-.023,2.17,.09,0x38546b,0,rot)
    fence.add(x,2.21,z,width,.09,.13,0xabb3ae,0,rot)
    fence.add(x,.48,z,width,.12,.11,0xcda154,0,rot)
    for(let i=0;i<12;i++) {
      let k=width*(i/12-.5)
      fence.add(x+k*c,1.1,z-k*s,.042,2.19,.13,0x64707a,0,rot)
    }
  }
  for(let i=0;i<20;i++) {
    barrier(-34.4+3*i,-30.5,0,3)
    if(i<5||i>8)barrier(-34.4+3*i,21.58,0,3)
  }
  for(let i=0;i<17;i++)for(let x of [-35.9,24.1])barrier(x,-29+i*3,PI/2,3)
  fence.bake(yard)
  const frontFence=new Batch()
  for(let i=0;i<14;i++)frontFence.add(-20.9+i*.92,1.04,21.58,.89,2,.1,0x455768)
  const closed=frontFence.bake(yard)
  for(let i=0;i<3;i++){
    const z=-22.2+i*8.4
    plant.add(-31.9,1.55,z,3.75,3.1,8.1,i===2?0xb45b2b:0xd9d9cf)
    plant.add(-31.9,3.15,z,3.91,.18,8.2,0xe1dfd2)
    for(let j=0;j<32;j++)plant.add(-31.9,3.27,z-3.96+j*.25,3.8,.095,.07,0xb4b2a9)
    for(let j=0;j<3;j++){
      plant.add(-30,1.75,z-2.6+j*2.3,.12,1.13,1.84,0x374955)
      plant.add(-29.92,1.75,z-2.6+j*2.3,.13,1.16,.07,0xeeeeea)
    }
  }
  for(let [x,z,rot] of [[-23,14,0],[21,-9,PI/2],[-23,-9,PI/2],[1,-25,0],[-30,11,PI/2],[-30,16,0]]) {
    for(let j=0;j<4;j++)for(let k=-2;k<=2;k++){
      plant.add(x+Math.sin(rot)*k*.45,.23+j*.39,z+Math.cos(rot)*k*.45,6.05,.34,.41, j%2?0x7a8486:0x4e5c62,0,rot)
    }
    for(let k of [-1.87,1.87])plant.add(x+Math.cos(rot)*k,.85,z-Math.sin(rot)*k,.14,1.72,2.45,0xb9874c,0,rot)
  }
  const storage=plant.bake(yard)
  const markers=new Batch(pipe)
  for(let [x,z] of [[-20.5,21.47],[-10.7,21.47],[21,18],[21,16],[21,14],[-29,-1],[-29,1]]){
    markers.add(x,.49,z,.21,1, .21,0xef7221).add(x,.68,z,.222,.19,.222,0xf8e9cc).add(x,.07,z,.48,.14,.48,0x353537)
  }
  markers.bake(yard)
  const lights=new Batch(), heads=new Batch(cube,new T.MeshBasicMaterial({vertexColors:false}))
  const glow=new T.SpriteMaterial({map:lampSpriteMap(),color:0xffdeae,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  for(let [x,z] of [[-25,-17],[21,18],[21,-20],[-24,18]]){
    lights.add(x,4,z,.115,8,.115,0x898679).add(x,.45,z,.71,.9,.74,0x4d4944)
    lights.add(x,8,z,1.55,.51,.33,0x323031)
    heads.add(x,7.82,z,1.45,.31,.35,0xffe6bc)
    const a=new T.Sprite(glow); a.scale.setScalar(6);a.position.set(x,8,z); yard.add(a)
    const pool=shape(yard,topGeo,new T.MeshBasicMaterial({map:glow.map,color:0xffbc79,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),x,.053,z,16,1,16,false)
    pool.userData.pool=true
  }
  lights.bake(yard); heads.bake(yard,false)
  const plaza=group(ground), finish=new Batch(), paving=new Batch()
  for(let x=-36;x<26;x+=2)for(let z=-31;z<22;z+=2){
    if(Math.abs(x)<14.1&&Math.abs(z)<12.1)continue
    paving.add(x,-.059,z,1.979,.2,1.979, [0xb2b1aa,0xbabbb9,0xb3b3ae,0xaaaead][Math.floor(random()*4)],49.2+(x+36)*.038+random()*.26)
  }
  for(let z=-31;z<22;z+=2)paving.add(25.5,-.059,z,.99,.2,1.979,0xb3b4af,51.69)
  paving.bake(ground,false)
  for(let x of [-31,-21,20]) for(let z=-26;z<=17;z+=10) {
    finish.add(x,.29,z,5.43,.54,6.73,0xbebdb1).add(x,.57,z,4.92,.13,6.25,0x586b38)
    addTree(plaza,x,.56,z,5.8+random()*3.5,Math.floor(random()*68033))
    finish.add(x+2.72,.63,z,1.02,.13,5.3,0x865c3b)
  }
  // Low reflecting pool with a stone rim in the finished forecourt.
  finish.add(-26,.27,19.6,16,.48,3.4,0xbfc0bb).add(-26,.53,19.6,15.54,.07,3.05,0x51889a)
  for(let x=-14;x<16;x+=4) {
    finish.add(x,.37,19,.16,.7,.16,0x31383d)
    finish.add(x,.78,19,.18,.13,.18,0xffe3b8)
  }
  finish.bake(plaza)
  return function updateSite(t,night) {
    const dig=smooth(t,1.5,7),pour=smooth(t,8.5,11.8),pitY=-6*dig
    excavation.position.y=pitY; spoils.position.y=pitY
    spoils.visible=t<8.1
    piles.scale.y=Math.max(.0001,smooth(t,2,6.2)*(1-smooth(t,8.5,14)))
    piles.visible=piles.scale.y>.001
    raft.visible=t>=8.5&&t<14
    if(raft.visible) {
      for(let i=0;i<surface.count;i++)surface.setY(i,1.02*smooth(t,flow[i],flow[i]+.53))
      surface.needsUpdate=true
      pourGeo.computeVertexNormals()
      concrete.roughness=.29+pour*.47
    }
    rebar.at(t);piers.at(t);basement.at(t);paving.at(t)
    yard.visible=t<51.65
    storage.visible=t>.85&&t<49.1
    closed.visible=t>12.8
    heads.mat.color.setScalar(.94+night*6)
    glow.opacity=night*.8
    for(let a of yard.children) if(a.userData.pool)a.material.opacity=night*.43
    plaza.visible=t>=51.6;plaza.scale.y=Math.max(.001,smooth(t,51.6,52.65))
    return {pitY:pitY+pour, hoseY:t>8.5&&t<11.8?pumpSurface(t):pitY+pour,wetLevel}
  }
}
