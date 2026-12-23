// Port Hercule prize giving. The stage is a permanent part of the circuit.
// The three animated rigs, medallions and showers are prepared only for a
// race that reaches the chequered flag. Replays never alter the finish order.
import {GRID} from '../car/teams.js'
import {HANDOFF,PLAYER} from '../sim.js'
import {PODIUM_AT} from '../story.js'
import {rostrum,places} from '../podium/rostrum.js'
import {fit} from '../podium/wardrobe.js'
import {preparation} from '../podium/loading.js'
import {pool} from '../podium/press.js'
import {awards} from '../podium/awards.js'
import {flags} from '../podium/standards.js'
import {bearing,pop,sparkling} from '../podium/sparkling.js'
import {createTrackStaff} from './staff.js'
import {root} from './mesh.js'
const {PI,cos,sin,min,max}=Math
const unit=x=>max(0,min(1,x))
const mix=(a,b,t)=>a+(b-a)*t
function ease(a,b,t){const f=unit((t-a)/(b-a));return f*f*(3-2*f)}
export function createPodium(g,town,apartment,staff){
 // The press row follows the podium, not the cars coasting along beneath
 // it. Its own palette feeds the same instanced staff renderer on demand.
 const guests=createTrackStaff(g,apartment),warm=preparation()
 const space=rostrum(g,town,guests),{stage,local,origin,angle}=space
 const fabric=flags(stage),winners=root(stage),flash=new Set(),roster=new Map()
 winners.name='Podium · classification';winners.visible=false;guests.root.visible=false
 let active=false,cast=[],ranking=[],hero=0,results='',showers,press,setup
 const makeCup=awards(),cups=[]
 // A jump directly to a ceremony frame is synchronous. During a race, spread
 // the same construction over the approach to the balcony to keep the flag
 // crossing and the following camera move responsive.
 function configure(sim,building){
   const actual=sim.cars.slice().sort((a,b)=>a.pos-b.pos).slice(0,3),code=actual.map(a=>a.id).join('-')
   if(results!==code){
     results=code
     hero=max(0,actual.findIndex(c=>c.id===sim.player.id))
     ranking=actual.map(c=>GRID[c.id])
     setup=prepare()
   }
   while(setup&&building){
     if(setup.next().done)setup=null
     if(!active)break
   }
 }
 function *prepare(){
   if(!showers){
     showers=sparkling(winners);warm.add(showers.group)
     yield
   }
   while(cups.length<3){
     cups.push(makeCup(cups.length))
     yield
   }
   if(!press){
     guests.seal();press=pool(guests,space.press)
     warm.add(guests.root)
     yield
   }
   winners.clear();winners.add(showers.group)
   let alt=0
   cast=[]
   for(const [i,team] of ranking.entries()){
     const variant=team.id===PLAYER?0:++alt%3,key=team.id+':'+variant
     let performer=roster.get(key)
     if(!performer){
       performer=apartment.podium({...team,variant,style:'trophy'})
       performer.variant=variant;roster.set(key,performer)
       fit(performer.actor,team,flash)
     }
     const {x,y,z}=places[i]
     performer.root.position.set(x,y,z)
     performer.root.name='P'+(i+1)+' · '+team.team+' '+team.number
     performer.palm.add(cups[i]);winners.add(performer.root)
     warm.add(performer.root)
     cast.push(performer)
     yield
   }
 }
 function shoot(camera,elapsed){
   let x,y,z,u,v,w,f
   const t=min(10,max(0,elapsed))
   // The single-driver shot can tighten in portrait. The wider shots
   // retain all three faces and open up room for the outside shoulders.
   const aspect=t<2.8?1.265:t<pop?.84:t<7.6?1.52:1.293
   const ratio=min(1,camera.aspect/aspect)
   const narrow=unit((.914-camera.aspect)/.465)
   const j=places[hero]
   if(t<2.8){
     // Open through the press onto the three cups as they rise.
     const k=t/2.8
     x=mix(1.784,-.861,k);y=mix(2.808,1.927,k);z=mix(-11.21,-7.618,k)
     u=0;v=mix(2.329,2.341,k);w=-.044;f=mix(31.13,37.16,k)
   }else if(t<pop){
     // A long lens holds the actual player. The ring and cap take the
     // upper third, the racing number stays within frame below them.
     const k=(t-2.8)/(pop-2.8)
     x=j.x+mix(-.768,.68,k);y=j.y+mix(1.804,1.669,k);z=j.z+mix(-3.586,-3.378,k)
     u=j.x+.066;v=j.y+1.856-.009*k;w=j.z-.064;f=29.487-1.311*k
   }else if(t<7.6){
     const k=(t-pop)/(7.6-pop)
     x=mix(-2.162,1.629,k);y=mix(1.503,2.124,k);z=mix(-4.183,-4.984,k)
     u=mix(-.376,.228,k);v=1.691-.139*k;w=-.018;f=mix(43.77,37.471,k)
     x*=1.-.42*narrow;z-=min(2.44,narrow*1.281*.5/camera.aspect)
     u*=1.-.43*narrow
   }else{
     const k=ease(7.128,10.26,t)
     x=mix(2.261,4.764,k);y=mix(2.856,5.94,k);z=mix(-7.881,-13.495,k)
     u=.168;v=2.294+.055*k;w=.11;f=37.764+1.819*k
   }
   const breath=.0021
   const eye=local(x+breath*sin(t*3.22),y+.0026*cos(t*4.07),z+.0041*cos(3.42*t))
   camera.position.copy(eye)
   camera.up.set(0,1,0)
   const target=local(u+.0029*sin(3.18*t),v+.0041*sin(t*3.02),w)
   camera.lookAt(target)
   const lens=camera.userData.prizeLens??={}
   lens.focus=eye.distanceTo(target)-(t<pop?.139:.244)
   lens.aperture=(t<2.8?6.86:t<pop?11.13:t<7.6?7.862:5.86)*ratio
   camera.fov=min(95,2*Math.atan(Math.tan(f*PI/360)/ratio)*180/PI)
   camera.near=.049;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
 }
 function update(ctx,elapsed=-1){
   const {camera,time,sim}=ctx
   active=elapsed>=0
   const qualified=sim.player.finish!=null&&sim.player.pos<=3
   const after=time-HANDOFF-sim.player.finish
   const preparing=qualified&&!active&&after>1.92&&after<PODIUM_AT
   if(active||qualified)configure(sim,active||preparing)
   warm.queue(camera,preparing)
   const distance=camera.position.distanceTo(origin)*min(1,Math.tan(camera.fov*.00872665)*1.65)
   fabric(time,distance)
   space.update(ctx,active,ranking)
   winners.visible=guests.root.visible=active
   if(!active){
     if(camera.userData.prizeLens)delete camera.userData.prizeLens
     return
   }
   const t=elapsed,open=t>=pop
   for(let i=0;i<3;i++){
     const h=cast[i],c=cups[i],offset=i===0?0:i===1?.213:.347
     const strength=ease(.39+offset,1.784+offset,t)
     h.root.rotation.y=bearing(i,t,open)
     h.setStyle(open?'spray':'trophy')
     h.update(t,strength)
     if(open){
        if(c.parent!==winners)winners.add(c)
        const {x,y,z}=places[i]
        c.position.set(x+(i===1?.596:-.604),y+.005,z-.488)
        c.rotation.set(0,PI+.044,0)
     }else{
        if(c.parent!==h.palm)h.palm.add(c)
        c.position.set(0,0,0);c.rotation.set(.012*cos(t*3),.137*sin(t*1.87),.027*sin(2.87*t))
     }
   }
   showers.update(cast,t)
   guests.update({...ctx,cars:[{position:local(.086*cos(t),1.639,-.088)}]})
   const pulse=press(t)
   for(const a of flash)a.value=pulse
 }
 const info=()=>({active,results,hero})
 return {stage,origin,angle,local,shoot,update,info,guests,space,duration:10,cast:()=>cast}
}
