import * as T from 'three'
import {preload} from './kit'
import {state,teams} from './timing'
import {car} from './car'
import {venue} from './venue'
import {place,pt,path} from './track'
import {compose} from './camera'
import {lights,optics} from './optics'
import {graphics} from './hud'
import {controls} from './replay'
const $=s=>document.getElementById(s)
async function boot(){
 const q=new URLSearchParams(location.search), film=q.has('film')
 const width=Number(q.get('w'))||(film?1920:Math.min(1920,Math.max(960,Math.round($('screen').clientWidth*devicePixelRatio))))
 const height=Math.round(width*9/16)
 const renderer=new T.WebGLRenderer({canvas:$('track'),antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:film})
 renderer.setSize(width,height,false)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,width/height,.075,560),prior=cam.clone()
 await preload(teams)
 const illuminate=lights(scene,renderer,film)
 const arena=await venue(scene)
 // Render the track from cockpit height to capture actual barriers, stands and tree reflections.
 const probeS=42
 arena(probeS);illuminate(probeS)
 const env=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType})
 const probe=new T.CubeCamera(.12,520,env)
 probe.position.copy(pt(probeS,0,1.1));probe.update(renderer,scene)
 const cars=teams.map((t,i)=>{let c=car(t);scene.add(c);return c})
 const finishes=[]
 for(const c of cars)c.traverse(o=>{
  if(!o.isMesh||!o.material.isMeshStandardMaterial||o.material.roughness>.46||o.material.map&&!o.material.userData.pod)return
  o.material.envMap=env.texture;o.material.envMapIntensity=.94
  finishes.push(o.material)
 })
 const render=optics(renderer,width,height,film)
 const hud=$('hud')
 hud.width=width;hud.height=height
 const ctx=hud.getContext('2d')
 const draw=(t,free,listen)=>{
  const st=state(t),move=state(Math.min(t,72.06))
  if(t>72.06)Object.assign(st,{d:move.d,pack:move.pack})
  const sample=Math.min(t,72.06),dt=.08
  const lo=state(Math.max(0,sample-dt)),hi=state(sample+dt)
  const section=path(st.d)
  for(const m of finishes)m.envMapRotation.y=section.yaw-path(probeS).yaw
  for(let i=0;i<5;i++){
   const p=st.pack[i],obj=cars[i]
   obj.visible=p.show
   const sim=Math.min(t,72.06)
   obj.speed=(hi.pack[i].s-lo.pack[i].s)/(hi.t-lo.t)
   obj.longitudinal=sample<dt?11:(hi.pack[i].s+lo.pack[i].s-2*p.s)/(dt*dt)
   const drift=(hi.pack[i].x-lo.pack[i].x)/(hi.pack[i].s-lo.pack[i].s)
   place(obj,p.s,p.x,0,-drift)
   obj.steer=path(p.s+1.61).yaw-path(p.s-1.55).yaw
   obj.lateral=obj.steer*obj.speed**2/3.16
   obj.update(p.s,Math.min(t,72.06),i)
  }
  arena(st.d,free);illuminate(st.d)
  const frame=compose(cam,st,free)
  listen?.(st,cam,cars,free)
  const last=compose(prior,state(Math.max(0,t-1/60)),free)
  if(last.cut!==frame.cut||t>72.06)frame.shutter=0
  render(scene,cam,prior,frame,t)
  ctx.clearRect(0,0,width,height)
  if(film)ctx.drawImage(renderer.domElement,0,0)
  if(!q.has('clean'))graphics(ctx,st)
  return st
 }
 draw(0)
 $('loading').remove()
 if(film){
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  window.gpu=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
  window.frame=(t,quality=.963)=>{draw(t);return hud.toDataURL('image/jpeg',quality).slice(23)}
 }else controls(draw,$)
}
boot().catch(e=>{console.error(e.stack);$('loading').textContent='Could not load replay. '+e.message})
