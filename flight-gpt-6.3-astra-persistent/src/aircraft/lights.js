import * as T from 'three'
import { group, mesh, texture, smooth } from './geometry.js'

let glowMap
const flash=(phase,start,duration)=>smooth((phase-start)*182)*smooth((start+duration-phase)*78)
export const pulses=t=>{
  const phase=(t*.898)%1
  return {
    beacon:flash(phase,.075,.113),
    strobe:flash(phase,.57,.054)+flash(phase,.707,.055)
  }
}

export function lamp(parent,position,color,radius=.047,glow=.62,covered=false){
  if(!glowMap){
    glowMap=texture(96,96,(c,w,h)=>{
      const g=c.createRadialGradient(48,48,0,48,48,48)
      g.addColorStop(0,'rgba(255,255,255,1)')
      g.addColorStop(.092,'rgba(255,255,255,.73)')
      g.addColorStop(.17,'rgba(255,255,255,.31)')
      g.addColorStop(.38,'rgba(255,255,255,.093)')
      g.addColorStop(1,'rgba(255,255,255,0)')
      c.fillStyle=g;c.fillRect(0,0,w,h)
    })
  }
  const base=group(parent,...position)
  const mat=covered?new T.MeshStandardMaterial({
    color:0x737f85,roughness:.189,metalness:.53,emissive:color,emissiveIntensity:0
  }):new T.MeshBasicMaterial({color})
  const lens=mesh(base,new T.SphereGeometry(radius,covered?16:9,covered?10:6),mat)
  if(covered)lens.scale.set(1.22,.967,.79)
  lens.castShadow=lens.receiveShadow=false
  const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
  halo.scale.set(glow,glow,1)
  halo.material.sizeAttenuation=true
  base.add(halo)
  const original=mat.color.clone()
  return {base,update(level){
    halo.visible=level>.01
    halo.material.opacity=Math.min(1,level)
    if(covered)mat.emissiveIntensity=4.3*level
    else mat.color.copy(original).multiplyScalar(.065+6*level)
  }}
}

// Diffuse landing and taxi-lamp illumination on the local airfield plane.
// Project each cone from the actual mount in the pitched and banked airframe.
// Only the heading remains in the ground mesh transform. Contact darkening
// and the directional shadow belong to the pavement shader.
export function landingLights(parent){
  const uniform={
    mounts:{value:Array.from({length:3},()=>new T.Vector3())},
    axes:{value:Array.from({length:3},()=>new T.Vector3())},
    gain:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms:uniform,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 ground;
      void main(){
        ground=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 mounts[3],axes[3];
      uniform float gain;
      varying vec3 ground;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 incident=vec3(0.);
        for(int i=0;i<3;i++){
          vec3 ray=ground-mounts[i];
          float inv=inversesqrt(dot(ray,ray)+.002);
          float cone=clamp(dot(ray,axes[i])*inv,0.,1.);
          float incidence=max(.0,mounts[i].y*inv);
          float narrow=exp((cone-1.)*(i==2?116.:202.));
          float broad=exp((cone-1.)*45.);
          float intensity=(i==2?31.:222.)*(.94*narrow+.06*broad);
          incident+=vec3(1.,.716,.456)*intensity*incidence*inv*inv;
        }
        float fade=(1.-smoothstep(12.,16.,abs(ground.x)))*(1.-smoothstep(64.,87.,-ground.z));
        gl_FragColor=vec4(incident*gain*fade,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const geo=new T.PlaneGeometry(32,88).rotateX(-Math.PI*.5).translate(0,0,-44)
  const glow=new T.Mesh(geo,material)
  parent.add(glow)
  glow.name='Landing and nose light spill'
  glow.visible=false
  glow.renderOrder=3
  const tilt=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ')
  return (s,view)=>{
    const h=s.y-(s.surfaceHeight??0)
    uniform.gain.value=smooth((s.gear-.76)/.24)*(1-smooth((h-6)/22))
    glow.visible=uniform.gain.value>.001&&s.surfaceHeight>-1&&s.phase!=='crash'&&view!=='passenger'
    if(!glow.visible)return
    tilt.setFromEuler(angles.set(s.pitch,0,-s.bank))
    for(let i=0;i<3;i++){
      const sign= i===2 ? 0 : i===0 ? -1 : 1
      const origin=uniform.mounts.value[i],axis=uniform.axes.value[i]
      if(i===2){
        origin.set(0,-2.36,-11.377)
        axis.set(0,-.143,-1)
      }else{
        origin.set(sign*2.708,-1.244,-2.636)
        axis.set(-sign*.034,-.111,-1)
      }
      origin.applyQuaternion(tilt);origin.y+=h
      axis.normalize().applyQuaternion(tilt)
    }
    glow.quaternion.copy(tilt).invert()
    glow.position.set(0,.016-h,0).applyQuaternion(glow.quaternion)
  }
}
