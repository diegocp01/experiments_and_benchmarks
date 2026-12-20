import {reliefShader} from './pressing.js'
import * as T from 'three'
import {grid,mesh,group,batch,paint,mix,smooth,tau,saturate,tube} from './geometry.js'
import {wingMaterials,slatBounds,spoilerBounds} from './wing-skin.js'
import {lamp,pulses} from './lights.js'
import {finishShader} from './reflections.js'

const rootX=1.65, semiSpan=15.4, tipX=rootX+semiSpan
const span=x=>(x-rootX)/semiSpan
const leading=x=>-3.42+span(x)*7.37
const trailing=x=>4.77+span(x)*.79-.54*Math.sin(Math.PI*span(x))
const chord=x=>trailing(x)-leading(x)
const uProfile=t=>.5-.5*Math.cos(Math.PI*t)

// A continuous cambered airfoil, including both sides of the leading edge.
// Thickness is the local chord times a symmetrical four-digit NACA profile.
export function section(x,u,top=1){
  const eta=span(x), length=chord(x)
  const thickness=length*.53*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u*u*u-.1036*u**4)
  const camber=length*(.011*Math.sin(Math.PI*u)-.029*u)
  return [-.665+eta*1.48+camber+thickness*top,mix(leading(x),trailing(x),u)]
}

// Per-vertex hinge axis, role and track length let the complete wing share
// a handful of materials and draws. The same transform runs in the shadow pass.
const articulation=/* glsl */`
attribute vec4 actuator;
uniform vec4 controls;
void bendWing(in vec3 p,out vec3 displaced,out mat3 basis) {
  float role=actuator.z;
  float angle=0.;
  vec2 track=vec2(0.);
  if(role==1.) { // Fowler flaps
    angle=.615*controls.y;
    track=vec2(-.105,.071*actuator.w+.063)*controls.y;
  } else if(role==2.) { // leading-edge slats
    float travel=clamp(controls.y*1.23,0.,1.);
    angle=-.375*travel;
    track=vec2(-.027,-.064-.028*actuator.w)*travel;
  } else if(role==3.) { // aileron
    angle=.064*controls.y-.364*controls.z;
  } else if(role==4. || role==5.) { // spoilers
    angle=-1.015*max(controls.w,(role==5.)?max(controls.z,0.)*.476:0.);
  }
  float c=cos(angle),s=sin(angle);
  mat2 rot=mat2(c,s,-s,c);
  vec2 yz=actuator.xy+rot*(p.yz-actuator.xy)+track;
  // Piston and sleeve ends interpolate between the skin and movable panel.
  if(role==4.||role==5.) yz=mix(p.yz,yz,min(actuator.w,1.));
  float a=clamp((abs(p.x)-1.65)/15.4,0.,1.);
  float tilt=2.*a*controls.x/15.4*sign(p.x);
  float dx=tilt*(yz.x-(-.665+1.48*a));
  displaced=vec3(p.x-dx,yz.x+a*a*controls.x,yz.y);
  basis=mat3(1.,tilt,0.,-tilt*c,c,s,tilt*s,-s,c);
}`
function deform(material,uniform,hasNormals=true,light=null){
  const mat=material.clone()
  mat.onBeforeCompile=shader=>{
    shader.uniforms.controls=uniform
    shader.vertexShader=articulation+'\n'+shader.vertexShader
    if(hasNormals){
      if(light){
        finishShader(shader,light,.095,material.metalness>.5?.249:.26)
        reliefShader(shader,material.userData.gauge)
        shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          // The depot stencil ink, fastener recesses and panel seals break
          // up the much brighter and more reflective metal around them.
          if(metalness>.5){
            float jacket=smoothstep(.732,.74,vMapUv.y)+1.-smoothstep(.219,.244,vMapUv.y);
            float line=1.-smoothstep(.0,.024,abs(vMapUv.y-.734));
            metalnessFactor=mix(metalnessFactor,.278,jacket);
            roughnessFactor+=.049*jacket+.048*line;
          }
          float recess=1.-smoothstep(.12,.485,diffuseColor.r);
          roughnessFactor+=.25*recess;
          metalnessFactor*=1.-.86*recess;
        `)
      }
      shader.vertexShader=shader.vertexShader
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
          vec3 bent;mat3 bodyBasis;
          bendWing(position,bent,bodyBasis);
          objectNormal=normalize(bodyBasis*objectNormal);`)
        .replace('#include <begin_vertex>','vec3 transformed=bent;')
    }else{
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
        'vec3 transformed;mat3 bodyBasis;bendWing(position,transformed,bodyBasis);')
    }
  }
  mat.customProgramCacheKey=()=>light?'wing-skin-v2':hasNormals?'wing-structure':'wing-shadow-v1'
  return mat
}
function actuate(g,role=0,hinge=.727,side=0){
  const position=g.attributes.position
  const f=new Float32Array(4*position.count)
  if(role!==0) for(let i=0;i<position.count;i++){
    const x=Math.abs(position.getX(i)), [y,z]=section(x,hinge,side)
    f.set([y,z,role,chord(x)],4*i)
  }
  g.setAttribute('actuator',new T.BufferAttribute(f,4))
  return g
}

export function makeWing(parent,sign,m){
  const root=group(parent)
  root.name=sign<0?'Port wing':'Starboard wing'
  if(!m.wing)m.wing=wingMaterials(m)
  const {pressure,aluminium,tips,edge,underside,spoilerBack}=m.wing
  const drive={value:new T.Vector4()}
  const add=(geom,material,role=0,hinge=.727,side=0)=>mesh(root,actuate(geom,role,hinge,side),material)
  const skin=(a,b,p0,p1,face,mat,role=0,hinge=.727,nu=12,nv=6,bias=0)=>{
    const geom=grid(nu,nv,(u,v)=>{
      const x=mix(a,b,u),p=mix(p0,p1,v)
      const [y,z]=section(x,p,face)
      return [sign*x,y+bias,z,span(sign>0&&p0===.549?a+b-x:x),p]
    },sign*face>0)
    add(geom,mat,role,hinge,role>=4?1:0)
  }
  const closure=(a,b,p,role=0,hinge=.727)=>{
    add(grid(10,1,(u,v)=>{
      const x=mix(a,b,u)
      return [sign*x,...section(x,p,2*v-1)]
    }),edge,role,hinge)
  }
  const endcap=(x,p0,p1,role,hinge)=>{
    add(grid(10,1,(u,v)=>{
      const p=mix(p0,p1,uProfile(u))
      return [sign*x,...section(x,p,v*2-1)]
    }),edge,role,hinge)
  }
  // Fixed wing box. Darkened skin directly beneath each hinged spoiler.
  skin(rootX,tipX,.128,.549,1,pressure,0,0,38,11)
  // Turn the artwork within each symmetric section for the opposite
  // wing. Hinge lines remain at their stations and both sets of stencils
  // read from inside the aircraft without duplicating the 4K skin.
  const rail=[rootX,...spoilerBounds,16.48,tipX]
  for(let j=1;j<rail.length;j++)
    skin(rail[j-1],rail[j],.549,.729,1,pressure,0,0,Math.ceil(2.45*(rail[j]-rail[j-1])),4)
  skin(rootX,tipX,.128,.729,-1,underside,0,0,28,11)
  closure(rootX,tipX,.128)
  closure(rootX,tipX,.729)
  for(const [a,b] of [[rootX,2.24],[16.48,tipX]]){
    skin(a,b,.729,1,1,pressure,0,0,3)
    skin(a,b,.729,1,-1,underside,0,0,3)
    endcap(a===rootX?b:a,.729,1,0)
  }
  // Five curved slats wrapping around the nose of the wing. The short
  // fixed sections either side of the engine mount remain faired.
  for(let i=1;i<slatBounds.length;i++){
    const a=slatBounds[i-1],b=slatBounds[i]
    const role=(i===1||i===3||i===slatBounds.length-1)?0:2
    const at=(u,v)=>{
      const x=mix(a+.003,b-.003,u),f=2*v-1,p=.126*f*f
      const [y,z]=section(x,p,f<0?-1:1)
      return [sign*x,y,z,span(sign>0?a+b-x:x),v]
    }
    // An analytic tangent at the rolled nose avoids a false ridge in
    // the sun's reflection. Across the skin the sections bow a fraction
    // of a degree between the track fittings and the external seals.
    const steps=role===0?5:14,turns=34
    const g=grid(steps,turns,at,sign>0),n=g.attributes.normal
    const X=new T.Vector3(),Y=new T.Vector3(),tmp=new T.Vector3()
    for(let j=0;j<=turns;j++)for(let k=0;k<=steps;k++){
      const u=k/steps,v=j/turns
      X.fromArray(at(u+.001,v)).sub(tmp.fromArray(at(u-.001,v)))
      Y.fromArray(at(u,v+.0003)).sub(tmp.fromArray(at(u,v-.0003)))
      X.cross(Y).multiplyScalar(-sign).normalize()
      const twist=.0036*Math.sin(tau*(u*2.04+.617*i))+.0024*Math.sin(tau*(u*4.5+v*.647+i*.175))
      const shoulder=.0039*Math.sin(tau*u)*Math.cos(tau*(u-.45*v))
      X.y+=twist*X.z
      X.z-=twist*X.y
      X.x+=sign*shoulder
      X.normalize()
      n.setXYZ(j*(steps+1)+k,X.x,X.y,X.z)
    }
    add(g,aluminium,role,.11)
    closure(a,b,.126,role,.11)
    endcap(a,0,.126,role,.11)
    endcap(b,0,.126,role,.11)
    if(role===2)for(const u of [.18,.82]){
      const x=mix(a,b,u),[y,z]=section(x,.125,0)
      add(new T.BoxGeometry(.045,.048,.341).translate(sign*x,y-.028,z-.082),edge)
    }
  }
  // Inboard/outboard flap and outboard roll surface.
  for(const [a,b,role] of [[2.24,6.26,1],[6.26,13.3,1],[13.3,16.48,3]]){
    skin(a+.008,b-.008,.733,1,1,pressure,role)
    skin(a+.008,b-.008,.733,1,-1,underside,role)
    closure(a,b,.733,role)
    endcap(a,.733,1,role);endcap(b,.733,1,role)
  }
  const panels=spoilerBounds
  for(let i=0;i<5;i++){
    const a=panels[i]+.011,b=panels[i+1]-.011,role=i?5:4
    const hinge=.549
    skin(a,b,hinge,.749,1,pressure,role,hinge,5,4,.016)
    add(grid(6,5,(u,v)=>{
      const x=mix(a,b,u),[y,z]=section(x,mix(hinge,.749,v),1)
      return [sign*x,y-.011,z,u,v]
    },sign<0),spoilerBack,role,hinge,1)
    // Actuator feet stay fixed to the pressure box while their polished
    // ends follow the rising spoiler. Two short outboard hinges prevent the
    // panels from reading as floating sheets at full deployment.
    for(const [t,span] of [[.18,.048],[.46,.081],[.81,.048]]){
      const x=mix(a,b,t),[y0,z0]=section(x,.693,1),[y1,z1]=section(x,.623,1)
      for(const [u0,u1,rx,mat] of [[.0,.64,span,edge],[.64,1,.65*span,underside]]){
        const g=grid(3,7,(u,v)=>{
          const q=mix(u0,u1,u)
          return [sign*x+rx*Math.cos(tau*v),mix(y0-.043,y1-.057,q)+rx*.59*Math.sin(tau*v),mix(z0,z1,q)]
        })
        const part=add(g,mat,role,hinge,1)
        const attrs=part.geometry.attributes.actuator
        for(let j=0;j<attrs.count;j++)attrs.setW(j,mix(u0,u1,(j%4)/3))
      }
    }
    add(grid(5,1,(u,v)=>{
      const x=mix(a,b,u),[y,z]=section(x,.749,1)
      return [sign*x,y-.011+.027*v,z]
    }),edge,role,hinge,1)
  }
  // Underslung canoe fairings following the flap-track carriages.
  for(const x of [5.02,8.25,12.19]){
    const C=chord(x), last=1+.619/C
    for(const [a,b,role] of [[.526,.728,0],[.732,last,1]]){
      add(grid(14,14,(u,v)=>{
        const p=mix(a,b,u),dist=role===0?1-u:u
        const rad=role===0?Math.sqrt(1-dist*dist):1-.17*dist-.83*Math.pow(dist,2.94)
        const underside=section(x,Math.min(1,p),-1)[0]
        const cy=underside-.184*(role?1:rad)-.164*Math.max(0,p-1)*C
        return [sign*x+.163*rad*Math.sin(tau*v),cy+.212*rad*Math.cos(tau*v),leading(x)+p*C]
      }),underside,role,.727)
      const p=role===0?.727:.732,[y,z]=section(x,p,-1)
      add(grid(8,1,(u,v)=>[sign*x+v*.162*Math.sin(tau*u),y-.184+v*.212*Math.cos(tau*u),z]),edge,role,.727)
    }
    const [y,z]=section(x,.713,-1)
    add(new T.BoxGeometry(.152,.133,.12+C*.104).translate(sign*x,y-.151,z+C*.034),edge)
  }
  // The tip rotates continuously from flat wing to vertical foil. Its first
  // ring shares the tip section, eliminating a daylight gap at grazing angles.
  function tip(u,t,top){
    const rise=2.16*(u-.138*(1-Math.exp(-7*u)))/.862
    const x=tipX+.85*(u*.69+.31*(1-Math.exp(-8*u)))
    const angle=Math.atan2(2.51*(1-.966*Math.exp(-7*u)),.85*(.69+2.48*Math.exp(-8*u)))
    const [y0,z0]=section(tipX,t,0)
    const offset=(section(tipX,t,top)[0]-y0)*(1-.647*u)
    const z=z0+(1.75-1.16*t)*u
    // Convex cover over the two light modules in the leading-edge notch.
    const cover=smooth((u-.067)/.034)*smooth((.253-u)/.038)*smooth(1-t/.128)
    return [sign*(x-offset*Math.sin(angle)),y0+rise+offset*Math.cos(angle),z-.034*cover,t,1-rise/2.16]
  }
  for(const top of [-1,1])add(grid(46,22,(u,v)=>tip(u,uProfile(v),top),sign*top>0),tips)
  add(grid(1,22,(u,v)=>tip(1,uProfile(v),2*u-1),sign<0),edge)
  // Static discharge wicks and their reinforced ferrules, set into the
  // trailing edge. These structures inherit the foil's bending transform.
  for(const u of [.432,.684,.936]){
    const [x,y,z]=tip(u,.99,0)
    for(const [z0,z1,r] of [[-.043,.049,.0095],[.047,.207,.0038],[.201,.22,.0052]]){
      add(grid(2,6,(a,b)=>[x+r*Math.sin(tau*b),y+r*Math.cos(tau*b)+a*.0021,z+mix(z0,z1,a)]),edge)
    }
  }
  // Rigid parts are batched only after assigning hinge metadata.
  batch(root)
  const depth=deform(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),drive,false)
  for(const part of root.children){
    part.material=deform(part.material,drive,true,
      part.material===pressure||part.material===aluminium?m.light:null)
    part.customDepthMaterial=depth
    part.geometry.computeBoundingSphere()
    part.geometry.boundingSphere.radius+=1.1
  }
  const markers=[.124,.197].map((u,i)=>{
    const [x,y,z]=tip(u,.008,.94)
    const bulb=lamp(root,[x-sign*.007,y+.004,z-.009],i?0xfff8e4:sign<0?0xff240f:0x11f79d,
      i?.024:.027,i?1.42:.49,true)
    return {x:x-sign*.007,y:y+.004,bulb}
  })
  let flex=0, rate=0,prev=-1
  return {root,drive,update(s,dt){
    const t=s.t??0,roll=sign*(s.aileron??0), spoiler=s.spoilers??0
    const flight=saturate((s.speed??82)/62)*(1-.89*spoiler)
    const calm=.024*Math.sin(t*1.96+sign*.412)+.01*Math.sin(t*5.13-sign*.6)
    const turbulence=(s.vibration??0)*.19*(Math.sin(11.8*t)+.49*Math.sin(17.1*t))
    const load=Math.min(1.78,Math.max(-.14,s.gLoad??1))
    const target=flight*(.273*load+calm+turbulence-.071*roll)
    if(prev<0 || Math.abs(t-prev)>.22 || t<prev){flex=target;rate=0}
    else for(let remaining=Math.min(dt,.11);remaining>0;remaining-=1/120){
      const step=Math.min(remaining,1/120)
      rate+=((target-flex)*94-rate*5.9)*step
      flex+=rate*step
    }
    prev=t
    drive.value.set(flex,s.flaps??0,roll,spoiler)
    for(let i=0;i<2;i++){
      const {x,y,bulb}=markers[i]
      bulb.base.position.x=x-sign*2*flex*(y-.815)/semiSpan
      bulb.base.position.y=y+flex
      bulb.update(i?pulses(t).strobe:.69)
    }
    return flex
  }}
}
