import * as T from 'three'
import {Simulation,DT,CONTROL} from './sim.js'
import {ground,height,station,clamp,STEP} from './math.js'
import {boundaries} from './span.js'
import {box,carBox} from './physics/contact.js'
import {blockPoint,blocks} from './physics/divider.js'
import {basis} from './physics/damage.js'
import {poseAt} from './physics/frame.js'
export const scenes={
 morning:['Friday commute',2.6],cabin:['Interior and mirrors',5.2,-1.245,-.06],console:['Spill and phone',22.63,-.96,-.61],
 aerial:['Suspended span',7,[201,211,229],[-304,-69,-839],44],under:['Truss detail',5,[18,53,-141],[0,70,-30],55],
 rumble:['First motion',19.65],brakes:['Brake wave',23.4],
 wave:['Roadway wave',26.8],cable:['Suspender failure',32.32,[14.9,83.7,-163.3],[10.5,85.4,-167.9],49],
 traffic:['Collision',25.87,[10.94,77.3,-133],[7.4,77,-140],51],
 divider:['Divider impact',24.85,[2.57,75.85,-1257.82],[.1,74.72,-1262.38],47],
 chips:['Broken barrier',26.1,[1.13,74.98,-1260.45],[0,74.53,-1262.12],40],
 broken:['Asphalt fracture',34,[5.49,78.8,-166.3],[5.97,76.5,-170.1],54],
 lip:['Exposed deck',35.06,[6.25,79.86,-256.55],[7,77.67,-264],47],
 collapse:['Unzipping deck',36.42,[-49,97,-152],[0,47,-46],52],
 fall:['Detached panel',35.77,[41,82,-104],[3,53,-36],49],
 water:['Ocean impact',38.55,[65,19,-82],[0,15,-46],54],
 final:['South approach',27.6],crash:['Crash and retry',33],ending:['Safe ground',28]
}
export function sampleScene(key){
 const sim=new Simulation(),info=scenes[key]||scenes.morning
 let p=sim.player
 while(sim.time<Math.min(info[1],CONTROL)-DT*.5)sim.step()
 const place=(s,x,v)=>{
   let g=sim.span.sample(x,s)
   Object.assign(p,{x,z:-s,y:g.y,pitch:g.pitch,roll:g.roll,yaw:0,vx:g.vx,vy:g.vy,vs:v,speed:v})
   basis(p)
 }
 function clear(s,distance=62){for(let a of sim.traffic)if(Math.abs(a.z+s)<distance)a.offstage=true}
 if(key==='final'||key==='ending'){
   let s=key==='final'?1395:1665;clear(s,206);place(s,4.73,24)
 }else if(key==='divider'||key==='chips'){
   clear(1260,37);place(1260,1.85,20);p.vx=-10.6
 }else if(key==='crash'||key==='fall'){
   let s=key==='fall'?42:-137;clear(s,11);place(s,4.55,0);p.gear=0
 }
 if(key==='crash')sim.span.release(ground(-137))
 while(sim.time<info[1]-DT*.5)sim.step(key==='final'?{gas:.32}:key==='ending'?{gas:.1}:key==='fall'?{hand:true}:{})
 return sim
}
export function debugView(scene){
 let root=document.getElementById('dev'),msg=document.createElement('div'),bar=document.createElement('div')
 root.append(msg,bar)
 bar.innerHTML='<select aria-label="Test scene">'+Object.keys(scenes).map(k=>'<option value="'+k+'">'+scenes[k][0]+'</option>').join('')+'</select>'+[['load','Go'],['pause','Play / Pause'],['step','+1'],['slow','½'],['fast','2×'],['free','Fly'],['wire','Contacts'],['quake','Shake'],['cable','Cable'],['lane','Lane'],['deck','Deck'],['crash','Hit'],['splash','Splash']].map(([k,label])=>'<button data-act="'+k+'">'+label+'</button>').join('')
 root.hidden=true
 let active=false
 bar.addEventListener('pointerdown',e=>e.stopPropagation())
 bar.addEventListener('click',e=>{
 let b=window.bigOne,act=e.target.dataset.act,s=b.inspect()
 if(!act)return
 if(act==='load')b.scene(bar.querySelector('select').value)
 else if(act==='pause')b.pause(!s.paused)
 else if(act==='step')b.step()
 else if(act==='slow'||act==='fast')b.speed(b.rate*(act==='slow'?.5:2))
 else if(act==='free')b.toggleFree()
 else if(act==='wire')b.wire(!active)
 else b.trigger(act)
 e.target.blur()
 })
 let attrP=new T.BufferAttribute(new Float32Array(180000),3).setUsage(T.DynamicDrawUsage)
 let attrC=new T.BufferAttribute(new Float32Array(180000),3).setUsage(T.DynamicDrawUsage)
 let g=new T.BufferGeometry();g.setAttribute('position',attrP);g.setAttribute('color',attrC)
 let lines=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,depthTest:false,transparent:true,opacity:.83,toneMapped:false}))
 lines.name='Contact and support overlay';lines.frustumCulled=false;lines.visible=false;lines.renderOrder=1e6;scene.add(lines)
 let count=0,clr=new T.Color()
 function line(a,b,c){
 if(count+2>attrP.count)return;clr.set(c);for(let v of [a,b]){attrP.setXYZ(count,...v);attrC.setXYZ(count,clr.r,clr.g,clr.b);count++}
 }
 const proxy=box(),xyz=o=>[o.x,o.y,o.z]
 function car(a){
 const shape=carBox(a,proxy)
 let verts=[],[w,h,l]=shape.size,o=new T.Euler(a.pitch,a.yaw,a.roll,'YXZ')
 for(let y of [-h,h])for(let [x,z] of [[-w,-l],[w,-l],[w,l],[-w,l]]){
 let v=new T.Vector3(x,y,z).applyEuler(o);verts.push([shape.x+v.x,shape.y+v.y,shape.z+v.z])
 }
 for(let k=0;k<4;k++){let c=a.damage>.15?0xff713d:a.contact?0x72f6d0:0xffda60;line(verts[k],verts[(k+1)%4],c);line(verts[4+k],verts[4+(k+1)%4],c);line(verts[k],verts[k+4],c)}
 for(let w of a.wheels){
 if(!w.surface.ok)continue
 const x=w.wx,z=-w.ws,y=w.surface.y
 line([x,y,z],[x,y+Math.min(3,w.force/(a.m*3)),z],w.contact?0x12ff39:0xff4927)
 line([x-.17,y,z],[x+.17,y,z],0xfeffff)
 }
 }
 return {
 set(v){active=v;lines.visible=v},
 update(debug,state,stats,speed){
 root.hidden=!debug
 if(debug){
 let p=state.player
 msg.textContent='DEV    '+state.time.toFixed(3)+' s   '+(1000/stats.frameMs).toFixed(1)+' fps   '+stats.physicsMs.toFixed(2)+' ms sim   '+stats.renderMs.toFixed(2)+' ms CPU draw   '+stats.draws+' calls   '+Math.round(stats.tris/1000)+'k tris\n'+state.view+'   x '+p.x.toFixed(2)+'   s '+(-p.z).toFixed(1)+'   '+p.speed.toFixed(2)+' m/s   wheels '+p.wheels.map(w=>w.contact?Math.round(w.force)+' N':'—').join(' / ')+'   '+speed+'×\nF fly    W A S D move    Q E height    Shift boost    P pause    . step    [ ] rate    \` hide'
 }
 if(!active)return
 count=0
 let s=-state.camera.position.z
 for(let a of state.traffic)if(!a.offstage&&!a.wet&&Math.abs(a.z+s)<120)car(a)
 car(state.player)
 for(let i=ground(s-160);i<ground(s+160);i++){
 let row=state.span.panels[i];if(!row)continue
 for(let panel of row){
 let a=state.span.nodes[i],b=state.span.nodes[i+1],l=panel.lane,c=panel.failed?0xff453b:panel.crack?0xffd529:0x38c3ff
 let points=[[a,boundaries[l]],[a,boundaries[l+1]],[b,boundaries[l+1]],[b,boundaries[l]]].map(([node,x])=>panel.pose?xyz(poseAt(panel.pose,x,node===a?0:1,{})):[node.x+x,node.y+x*node.r,-node.s])
 for(let j=0;j<4;j++)line(points[j],points[(j+1)%4],c)
 }
 if(state.span.nodes[i].chain){
  for(let j=0;j<blocks;j++){
   let h=state.span.nodes[i].chain.blocks[j].level===2?.266:.735
   line(xyz(blockPoint(state.span,i,j,h,{})),xyz(blockPoint(state.span,i,j+1,h,{})),0xe195ff)
  }
 }
 }
 for(let k of state.span.active)if(Math.abs(station(k.first)-s)<190){
   for(let b of k.bars)line(xyz(b.a),xyz(b.b),0xffa345)
 }
 for(let row of state.span.ropes)if(Math.abs(station(row.i)-s)<170){
   for(let h of row.segments)for(let k=1;k<h.points.length;k++)line(xyz(h.points[k-1]),xyz(h.points[k]),0xc5d0ff)
 }
 for(let contact of state.contacts){
   const q=contact.point
   if(Math.abs(q[2]+s)>170)continue
   line(q,q.map((x,i)=>x-contact.normal[i]*Math.min(6,.35+contact.impulse/4000)),0xff004e)
   line([q[0]-.13,q[1],q[2]],[q[0]+.13,q[1],q[2]],0xfff028)
 }
 attrP.clearUpdateRanges();attrC.clearUpdateRanges();attrP.addUpdateRange(0,count*3);attrC.addUpdateRange(0,count*3)
 attrP.needsUpdate=attrC.needsUpdate=true;g.setDrawRange(0,count)
 }
 }
}
