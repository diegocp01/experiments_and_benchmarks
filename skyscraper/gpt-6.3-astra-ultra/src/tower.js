import * as T from 'three'
import {Batch, cube, steel, matte, pipe, group, shape, smooth, lerp, clamp, rng, PI, TAU, grainMap, rock} from './common.js'
import {curtainWall} from './glass.js'
export const H=3.65
export const bounds=f=>({left:f<17?-15:-10, right:f<24?15:10, back:f<21?-13:-9, front:f<26?13:9})
export function state(t) {
  const coreY=H*clamp((t-14.5)/.85,0,30)
  const frameY=H*clamp((t-17.5)/.88,0,30)
  const glassLevels=clamp((t-25.25)/.797,0,30)
  return {frameY,coreY,glassLevels}
}
export function createTower(scene,sky) {
  const random=rng(83447), frame=new Batch(cube,steel), decks=new Batch(), doors=new Batch()
  const gardens=new Batch(rock,matte)
  const glass=new Batch(new T.PlaneGeometry(),curtainWall(sky)), fins=new Batch(cube,steel)
  const terraces=new Batch(), roof=new Batch(cube,steel), vents=new Batch(pipe,steel)
  const hoarding=[], strips=new Batch(), caution=new Batch(cube,new T.MeshBasicMaterial({vertexColors:false}))
  const grain=grainMap(375,256)
  grain.repeat.set(2,12)
  const coreMaterial=new T.MeshStandardMaterial({color:0xe7e4db,map:grain,roughness:.93})
  const cover={value:0}
  decks.mat=new T.MeshLambertMaterial()
  decks.mat.onBeforeCompile=sh=>{
    sh.uniforms.activeFloor=cover
    sh.vertexShader='varying vec3 deckPosition;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n deckPosition=(instanceMatrix*vec4(position,1.)).xyz;')
    sh.fragmentShader='varying vec3 deckPosition; uniform float activeFloor;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float x=deckPosition.x, z=deckPosition.z,y=deckPosition.y+.25;
      float edge=min(min(x+(y>62.6?10.:15.),(y>88.?10.:15.)-x),
                     min(z+(y>77.?9.:13.),(y>95.5?9.:13.)-z));
      float covered=smoothstep(1.36,3.22,activeFloor-y);
      float shaded=mix(.12,.59,exp(-abs(edge)*.69));
      diffuseColor.rgb*=mix(.85,shaded,covered);
    `)
  }
  const core=shape(scene,cube,coreMaterial,0,0,0,10,1,9)
  const crown=group(scene), forms=group(scene)
  const form=new Batch(), rods=new Batch()
  for(let j=0;j<4;j++){
    let r=j*PI/2,c=Math.cos(r),s=Math.sin(r)
    const len=j%2?9.95:11,rad=j%2?5.1:4.6
    const add=(x,y,z,w,h,d,color)=>form.add(x*c+z*s,y,-x*s+z*c,w,h,d,color,0,r)
    add(0,-.9,rad,len,2.06,.24,0x297b88)
    add(0,.13,rad,len,.22,.36,0xf0a039)
    add(0,-1.94,rad,len+.86,.21,1.25,0x49545c)
    add(0,-1.34,rad+.57,len+.83,.09,.08,0xffad27)
    for(let i=0;i<=10;i++) {
      const u=(i/10-.5)*(len-.35)
      add(u,-.92,rad+.12,.093,2.35,.21,0x35515e)
      add(u,-1.51,rad+.57,.078,1.07,.08,0xe1af60)
      for(let k=0;k<3;k++) {
        const v=u+k*.283
        rods.add(v*c+(rad-.39)*s,.75,-v*s+(rad-.39)*c,.052,1.48+random()*.73,.052,0x905336)
      }
    }
  }
  form.bake(forms);rods.bake(forms)
  const steelColor=0x64717d, edgeColor=0xb4bec1
  for(let f=0;f<30;f++){
    const {left:L,right:R,back:B,front:F}=bounds(f)
    const y=f*H, start=17.5+f*.88, span=R-L, depth=F-B
    const nx=Math.round(span/5),nz=Math.round(depth/4.5)
    const tx=i=>lerp(L+.46,R-.46,i/nx),tz=i=>lerp(B+.46,F-.46,i/nz)
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const x=tx(i),z=tz(j),outside=i===0||i===nx||j===0||j===nz
      const put=start+.04+random()*.245
      if(outside||Math.abs(x)>5.4||Math.abs(z)>5.2) {
        frame.add(x,y+1.82,z,.32,3.65,.32,steelColor,put)
        if(outside)for(let s of [-1,1])frame.add(x,y+1.82,z+s*.16,.43,H,.057,edgeColor,put)
      }
      if(i<nx){
        let t=start+.33+.13*random(),w=tx(i+1)-x+.08
        frame.add(x+w/2,y+3.14,z,w,.58,.15,steelColor,t)
        for(let d of [2.87,3.39])frame.add(x+w/2,y+d,z,w,.085,.34,edgeColor,t)
      }
      if(j<nz){
        let t=start+.39+.14*random(),d=tz(j+1)-z+.06
        frame.add(x,y+3.14,z+d/2,.16,.58,d,steelColor,t)
        for(let w of [2.87,3.39])frame.add(x,y+w,z+d/2,.34,.085,d,edgeColor,t)
      }
    }
    for(let j=0;j<2*nz;j++){
      let z=lerp(B,F,(j+.5)/(2*nz))
      if(j%2===1)frame.add((L+R)/2,y+3.32,z,span-.6,.23,.19,steelColor,start+.5)
      decks.add((L+R)/2,y+H-.115,z,span,.23,depth/(2*nz)+.005,0xc4c3be,start+.545+.305*(j+1)/(2*nz))
    }
    // Temporary diagonal braces and stock waiting for placement on the deck.
    const temporary=new Batch(cube,steel)
    for(let s of [-1,1]) {
      const x=s<0?L+.59:R-.59,z=s<0?B+.59:F-.59
      temporary.beam(x,y+.06,z,x,y+3.24,z-s*4.32,.17,.16,0x55616c,start+.46)
      temporary.beam(x,y+.12,z,x-s*4.82,y+3.21,z,.16,.16,0x6d7985,start+.49)
      const supplyX=x-s*4.3,supplyZ=z-s*4.8
      for(let k=0;k<8;k++){
        temporary.add(supplyX,y+.09+.16*(k%4),supplyZ+Math.floor(k/4)*.55,3.58,.132,.52,k%3===1?0xc58c4f:0x93613a,start+.06)
      }
      temporary.add(supplyX,y+.67,supplyZ+.29,3.63,.08,1.18,0xe4b471,start+.12)
    }
    hoarding.push({obj:temporary.bake(scene),start,end:25.15+f*.797,batch:temporary})
    const safety=new Batch()
    const glazingStart=25.25+f*.797
    for(let j=0;j<4;j++){
      const rot=j*PI/2, c=Math.cos(rot),s=Math.sin(rot)
      const x=j%2===0?(L+R)/2:j===1?R:L,z=j%2?(F+B)/2:j===0?F:B
      const len=j%2?depth:span, n=Math.round(len/1.66), w=len/n
      function place(batch,u,v,d,width,height,thick,color,time=0) {
        batch.add(x+c*u+s*d,y+v,z-s*u+c*d,width,height,thick,color,time,rot)
      }
      // Edge protection is stripped immediately ahead of glazing.
      place(safety,0,.26,-.17,len,.48,.1,f%3===0?0xef7627:0xd39235)
      place(safety,0,1.04,-.18,len,.076,.085,0xffad41)
      for(let i=0;i<=n;i+=2)place(safety,i*w-len/2,.61,-.18,.06,1.18,.068,0xcb8326)
      for(let i=0;i<n;i++){
        let p=(i+.5)*w-len/2, arrive=glazingStart+((j+i/n)/4)*.797
        const key=(f*4+j)*93+Math.floor(i/3)
        const tint=new T.Color().setRGB(random(),(i%3)/3,((Math.sin(key*328.9)*812.43)%1+1)%1*.79+random()*.21)
        place(glass,p,H/2,.055,w+.004,H,1,tint,arrive)
        let feature=i%3===0||i===n-1
        place(fins,p-w/2,H/2,.11,feature?.16:.069,H,feature?.37:.13,feature?0xc4c3b8:0x41525d,arrive)
        if(i===n-1)place(fins,len/2,H/2,.09,.18,H,.24,0xc4ccca,arrive)
        place(fins,p,H-.05,.13,w,.103,.19,0x374858,arrive)
        if(f===0||f===16||f===23||f===29)place(fins,p,H-.27,.19,w,.27,.37,0x9dabb0,arrive)
        if(f===0||f===16||f===23||f===29)place(caution,p,H-.45,.38,w,.095,.06,0xffde95,Math.max(49.5,arrive))
      }
      // Service entrances in the lift core.
      const facing=j%2?5:4.5, doorTime=14.5+f*.85+.76
      for(let a of [-2,2]){
        doors.add(c*a+s*facing,y+1.2,-s*a+c*facing,1.48,2.4,.09,0x3c4140,doorTime,rot)
        doors.add(c*a+s*(facing+.04),y+2.4,-s*a+c*(facing+.04),1.61,.16,.16,0x6f6f68,doorTime,rot)
      }
      doors.add(s*facing,y+H-.2,c*facing,j%2?9:10,.071,.086,0x625e59,doorTime,rot)
      for(let k=0;k<3;k++)place(strips,(k-1)*len*.29,2.57,-1.3,2.9,.11,.17,0xffd493,start+.73)
    }
    hoarding.push({obj:safety.bake(scene,false),start:start-.01,end:glazingStart})
    if([16,20,23,25].includes(f)){
      let x=f===16?-12.5:f===23?12.5:(L+R)/2,z=f===20?-11:f===25?11:(B+F)/2
      let w=f===16||f===23?4.45:span-.6,d=f===20||f===25?3.4:depth-.65
      let t=glazingStart+.83
      terraces.add(x,y+H+.2,z,w,.4,d,0xa3a8a8,t)
      for(let k=0;k<34;k++){
        const sx=x+(random()-.5)*(w-1.3),sz=z+(random()-.5)*(d-1.3)
        gardens.add(sx,y+H+.68,sz,1+random()*1.36,.6+random()*1.07,.97+random()*.98,k%2?0x496436:0x768a3f,t+.15,random()*3)
        if(k%9===0){
          terraces.add(sx,y+H+1.5,sz,.12,2.48,.12,0x544638,t+.16)
          for(let a=0;a<16;a++)gardens.add(sx+Math.cos(a*2.4)*.59,y+H+2.2+Math.sin(a)*.52,sz+Math.sin(a*2.4)*.62,1.66,1.61,1.61,[0x59712e,0x7c9642,0x465c27][a%3],t+.16,a)
        }
      }
    }
  }
  // Roof plant, louvered screen walls and asymmetric illuminated crown.
  for(let sign of [-1,1]) {
    roof.add(0,.52,sign*8.86,20,1.04,.33,0x8d999d)
    roof.add(sign*9.86,.52,0,.33,1.04,17.7,0x8e9697)
    for(let i=0;i<4;i++){
      let x=-5.7+i*3.8,z=sign*5.55
      roof.add(x,.82,z,3.2,1.64,3,0x919d9f)
      vents.add(x,1.65,z,2.64,.13,2.64,0x29363d)
      vents.add(x,1.77,z,.63,.2,.63,0x919a9e)
      for(let k=0;k<6;k++)roof.add(x,1.73,z,2.51,.052,.071,0x626b6d,0,k*PI/6)
    }
  }
  roof.add(0,2.4,0,12.3,4.8,6.9,0x40515e)
  for(let i=0;i<20;i++)roof.add(0,i*.244+.14,0,12.46,.078,7.2,0x93a0a1)
  roof.add(0,4.91,0,12.52,.18,7.3,0xb9c1c3)
  for(let side of [-1,1]){
    const high=side===1?5.8:7.5
    roof.add(side*8.9,high/2,0,.22,high,14.48,0x354c59)
    for(let i=0;i<22;i++)roof.add(side*8.92,high/2,-7.22+i*.69,.82,high,.116,0xb6c2c6)
    roof.add(side*8.9,high,0,.91,.24,14.61,0xced2d0)
  }
  const trim=new Batch(cube,new T.MeshBasicMaterial())
  for(let s of [-1,1]) {
    for(let i=0;i<32;i++){
      const x=-8.54+.55*i, h=6.61-x*.095
      roof.add(x,h/2,s*7.11,.55,h,.29,0x354855)
      roof.add(x,h/2,s*7.38,.12,h,.42,0xa19880)
      trim.add(x,h-.13,s*7.52,.56,.14,.21,0xffcf7e)
      if(i%3===1)trim.add(x,.71,s*7.56,.12,1.4,.12,0xffda98)
    }
    trim.add(s*8.92,(s===1?5.8:7.5)-.11,0,.97,.135,14.6,0xffd68a)
  }
  vents.add(-5.32,8.1,-1.3,.18,7.4,.18,0xa9acaa)
  vents.add(-5.32,11.8,-1.3,.11,2.62,.11,0xeeeeea)
  vents.add(-4.18,6.96,-1.3,.14,5.4,.14,0xa9acaa)
  const beacon=shape(crown,new T.SphereGeometry(.19),new T.MeshBasicMaterial({color:0xff2d0a}),-5.32,13.1,-1.3)
  trim.bake(crown,false)
  crown.position.y=H*30
  roof.bake(crown);vents.bake(crown)
  for(let b of [frame,decks,doors,fins,terraces,gardens]) b.bake(scene)
  glass.bake(scene,false,false)
  strips.mat=new T.MeshBasicMaterial({vertexColors:false})
  strips.bake(scene,false,false)
  caution.bake(scene,false,false)
  const lobby=new Batch(cube,steel)
  lobby.add(0,3.34,15,14.4,.32,4.51,0xa9b1ac,48)
  for(let x of [-6.8,6.8]){
    lobby.add(x,1.64,16.7,.24,3.27,.24,0xb3b7b1,48)
    lobby.add(x*.71,1.65,13.36,.72,3.3,.57,0xac8156,48)
  }
  lobby.add(0,.12,15,15,.25,4.7,0xbcbcb9,48)
  lobby.bake(scene)
  return function(t,coreY,night){
    core.visible=coreY>.001; core.scale.y=Math.max(.001,coreY); core.position.y=coreY/2
    forms.visible=coreY>1.83&&t<40.95; forms.position.y=coreY
    for(const b of [frame,decks,doors,glass,fins,terraces,gardens,caution,lobby,strips]) b.at(t)
    for(const item of hoarding){
      item.obj.visible=t>=item.start&&t<item.end
      if(item.obj.visible&&item.batch)item.batch.at(t)
    }
    cover.value=state(t).frameY
    trim.mat.color.setScalar(.84+night*3.32)
    beacon.material.color.setRGB(1+6*Math.max(0,Math.sin(t*6.8))**7,.033,.012)
    strips.mat.color.setScalar(.67+night*4.45)
    caution.mat.color.setScalar(.83+night*3.2)
    crown.visible=t>44.03
    crown.scale.y=Math.max(.0001,smooth(t,44.03,46.45))
  }
}
