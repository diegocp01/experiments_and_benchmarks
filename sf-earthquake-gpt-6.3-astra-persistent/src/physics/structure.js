import {clamp,mix,smooth,height,ground,STEP,N,station} from '../math.js'
import {FallingSection,intersectFace} from './frame.js'
import {breakRope,updateRopes} from './ropes.js'
import {installation,positionPole,updatePole} from './poles.js'
import {updateDividers} from './divider.js'
import {expose,lipHeight} from './lips.js'
import {openBraceBay,updateBraces} from './bracing.js'

import {boundaries,treadHeight,skinHeight} from './fracture.js'
export {boundaries}
export const laneIndex=x=>x<0?0:x<3.16?1:x<6.32?2:3
import {sin,cos,exp} from './scalars.js'
const {abs,min,max,sqrt,PI}=Math
const G=9.81,MASS=STEP*22.28*651,ARM=11.14,Inertia=MASS*(22.28**2+7.62**2)/12
const clampF=(x,b)=>max(-b,min(x,b))
const left=ground(-340),right=ground(1623),start=ground(0),south=start+84
export function quake(t){return smooth(18,21,t)*(.26+.74*smooth(20,22,t))*(1-.54*smooth(33,43,t))*(1+.222*sin(t*.75))}
export function cableHeight(s){
 const u=abs(s-640)
 if(u<640)return 83.05+142.6*(u/640)**2
 let v=clamp((u-640)/343)
 return 225.65-182*v+23*v*v
}
function makeNode(i){
 let s=station(i),base=height(s),rest=cableHeight(s)
 const length=rest-base-.17
 // Axial stiffness of a pair of suspenders in series with the compliant
 // saddle/deck connections. Stored as force per metre, preloaded at rest.
 const axial=1/(max(length,3)/1.19e9+1/1.47e7)
 return {i,s,base,y:base,x:0,r:0,vx:0,vy:0,vr:0,fx:0,fy:0,fr:0,left:1,right:1,breakL:0,breakR:0,
  tensionL:MASS*G*.5,tensionR:MASS*G*.5,axial,damper:.19*sqrt(axial*MASS*2),damageL:0,damageR:0,
  link:1,fall:0,splash:false,load:0,lat:0,ecc:0,poles:installation(i,s),stress:0,shock:0,rest,cy:rest,cx:0,ct:0,
  cvy:0,cvx:0,cvr:0,fcy:0,fcx:0,fcr:0,lamp:0,vlamp:0,median:0,dMedian:0,bend:0,sagX:0,sagZ:0,
  flex:smooth(-350,-180,s)*smooth(1692,1550,s)*(.07+.93*smooth(0,102,min(abs(s),abs(s-1280))))}
}
export class Span{
 constructor(emit){
 this.emit=emit;this.time=0;this.front=-343;this.finale=0;this.survived=0
 this.motion={height:20.6,width:74,speed:18.8,s0:321,start:23.19,peak:27.91}
 this.nodes=Array.from({length:N+1},(_,i)=>makeNode(i))
 this.panels=Array.from({length:N},(_,i)=>Array.from({length:4},(_,lane)=>({i,lane,s:station(i),base:height(station(i)+STEP*.5),drop:0,v:0,crack:0,open:0,split:0,tilt:0,failed:0,pose:null,body:-1,load:0,heat:0})))
 this.edges=Array.from({length:N},(_,i)=>[0,3].map(lane=>({i,lane,s:station(i),drop:0,tilt:0,crack:0,open:0,pose:null})))
 this.scars=[];this.weak=[];this.groups=[];this.ropes=[];this.breaks=[];this.openJoints=[];this.active=[];this.fractures=[]
 this.chains=[];this.fallingBins=Array.from({length:N},()=>[])
 this.braces=[];this.braceSerial=1;this.buckles=[];this.braceBins=Array.from({length:N},()=>[])
 this.frameBins=Array.from({length:N},()=>[])
 this.shoreFrames=[]
 for(let [s,l,n] of [[263,3,2],[466,1,2],[602,3,1],[717,2,2],[872,0,2],[952,3,2],[1110,1,3],[1187,0,3],[1343,2,2],[1480,1,2],[1534,3,1]]){
  for(let k=0;k<n;k++)this.weak.push(this.panels[ground(s)+k][l])}
 // Distress in the wearing course precedes any through-failure.
 for(let [s,l,k] of [[139,2,.54],[163,1,.51],[169,2,.86],[173,3,.71],[194,3,.56],[221,2,.53],[254,1,.64],[271,2,.81],[315,2,.77],[395,1,.73],[457,2,.71],[479,3,.55],[562,1,.62],[601,2,.83],[643,3,.61],[720,1,.67],[755,3,.67],[849,2,.65],[890,1,.41],[963,2,.64],[1011,3,.89],[1102,2,.69],[1137,3,.68],[1249,1,.69],[1315,3,.63],[1394,2,.74],[1459,2,.69],[1512,3,.59],[1551,2,.75],[1580,1,.65],[1600,2,.55]])this.scars.push({p:this.panels[ground(s)][l],strength:k,work:0})
 for(let f of this.scars)f.p.scar=true
 this.plan=[]
 // The fictional 8.2 event runs up the failed load path from Marin.
 // Damage thresholds vary at splices and across the wind locks.
 let i=start+1
 for(let k=0;i<south-2;k++){
  let j=min(south-2,i+([4,3,2,4,3,5,2,3,2,3,4,2][k%12]))
  this.schedule(i,j,33.6+(i-start-1)*STEP/10.95,1)
  i=j
 }
 for(let a=start-1;a>left;a-=4)this.schedule(max(left,a-4),a,34.05+(start-a-1)*.74,-1)
 this.plan.sort((a,b)=>a.time-b.time)
 this.lastHit=-10
 }
 schedule(i,j,time,pin,final=false){
 if(j<=i)return
 this.plan.push({i,j,time,pin,final,damaged:false,done:false,fatigue:0,load:0})
 }
 load(x,s,k){
 const i=ground(s),n=this.nodes[i],b=this.nodes[i+1];if(!b||!n||n.fall)return
 const u=(s-n.s)/STEP,local=x-mix(n.x,b.x,u)
 n.load+=k*(1-u);b.load+=k*u;n.ecc+=k*local*(1-u);b.ecc+=k*local*u
 const p=this.panels[i][laneIndex(local)]
 if(p.scar||p.critical)p.load+=k
 }
 patch(g,fx,fy,fz){
  if(!g.ok||fy<=0)return
  const n=this.nodes[g.i],b=this.nodes[g.i+1],p=this.panels[g.i][g.lane]
  if(p.pose){
   const section=this.groups[p.body]
   if(!section.frozen)section.force(g.i,g.v,g.local,-fx,-fy,-fz)
   return
  }
  const v=g.v,r=fy*v,l=fy-r
  n.load+=l;b.load+=r;n.ecc+=l*g.local;b.ecc+=r*g.local
  n.lat-=fx*(1-v);b.lat-=fx*v
  if(p.critical||p.scar)p.load+=fy
 }
 snap(i,side,t=this.time){
 const n=this.nodes[i],key=side<0?'left':'right'
 if(!n||!n[key]||n.s< -341||n.s>1621||i===start||i===south)return
 n[key]=0;n[side<0?'breakL':'breakR']=t||.001
 n.vr-=side*.061;n.vy-=.27
 let rope=breakRope(this,n,side)
 n[side<0?'ropeL':'ropeR']=rope
 this.ropes.push(rope)
 }
 warn(p){
 if(p.pose||p.warned)return
 p.warned=this.time||.001;this.fractures.push(p)
 const n=this.nodes[p.i]
 this.emit('fissure',n.x+(boundaries[p.lane]+boundaries[p.lane+1])*.5,n.y,-n.s,.37,{i:p.i,lane:p.lane})
 }
 fracture(p,pin=p.i%2?1:-1,tag='strip'){
 if(!p||p.pose)return
 this.warn(p)
 const n=this.nodes[p.i],j=p.lane
 openBraceBay(this,p.i,j===0?-1:1)
 const part=new FallingSection(this,p.i,p.i+1,boundaries[j],boundaries[j+1],j,pin,tag)
 expose(this,part.faces)
 this.groups.push(part);this.active.push(part)
 this.emit('crack',n.x+(boundaries[j]+boundaries[j+1])*.5,n.y,-p.s-STEP*.5,.77,{i:p.i,lane:j})
 }
 release(first,last=first+1,pin=1){
 if(first<left-1||last>right+2||last<=first)return
 let part=new FallingSection(this,first,last,-ARM,ARM,-1,pin)
 if(!part.faces.length)return
 expose(this,part.faces)
 this.groups.push(part);this.active.push(part)
 for(let i=first;i<last;i++){
 let template=this.panels[i].find(p=>p.body===this.groups.length-1)
 if(template)for(let e of this.edges[i]){e.pose=template.pose;e.body=template.body}
 }
 for(let i=first;i<=last;i++){
 let n=this.nodes[i]
 if(i<last)for(let p of this.panels[i])if(!p.warned){p.warned=this.time;this.fractures.push(p)}
 if(i===last&&pin===1||i===first&&pin===-1)continue
 this.snap(i,1);this.snap(i,-1)
 if(i>first&&i<last)n.fall=this.time||.001
 }
 const a=this.nodes[first],b=this.nodes[last]
 // link belongs to the interval [i-1,i]. Keep the outside floor
 // beams supported on both lips when removing the interior intervals.
 for(let i=first+1;i<=last;i++)this.nodes[i].link=0
 for(let n of [a,b])if(!n.link&&!this.nodes[n.i+1].link)n.fall=this.time||.001
 this.openJoints.push(first,last)
 this.emit('tear',a.x,a.y,-a.s,1,{i:first,last,mass:part.mass})
 if(pin===1&&a.s>=0)this.front=max(this.front,b.s)
 }
 aftershock(t){
 this.finale=t
 // A second front runs from the south tower. The last bank of road and
 // wind girders is held until the tower-side bearing actually gives way.
 for(let i=south+1;i<ground(1530);i+=3)
 this.schedule(i,min(i+3,ground(1530)),t+2.3+(i-south-1)*STEP/18,1,true)
 this.emit('aftershock',0,70,-1460,1)
 }
 coast(t){
 this.survived=t
 for(let i=ground(1530);i<right;i+=2)this.schedule(i,min(i+2,right),t+2.44+(i-ground(1530))*.31,1,true)
 for(let k of this.plan)if(!k.done&&!k.final&&k.time>t+3)k.time=t+3+(south-k.j)*.078
 }
 advanceFailure(dt,t,ps,player){
 if(ps>1428&&!this.finale)this.aftershock(t)
 if(ps>=1700&&player.contact&&!this.survived)this.coast(t)
 if(t>31){
 for(let k of this.plan){
 if(k.done||k.time-t>2.86)continue
 let life=t-k.time
 if(!k.damaged&&life> -2.35){
 k.damaged=true
 for(let i=k.i;i<k.j;i++){
  let row=this.panels[i]
  for(let p of row)this.warn(p)
 }
 }
 let total=0
 for(let i=k.i;i<k.j;i++){
 let n=this.nodes[i],f=k.pin>0?i-k.i:k.j-1-i
 total+=n.stress
 if(life> -1.38+f*.134){
 let sign=(i+k.i)%2?1:-1
 this.snap(i,sign)
 if(life>-.51+.125*f&&i>k.i)this.snap(i,-sign)
 }
 for(let p of this.panels[i])p.crack=max(p.crack,smooth(-2,-.2,life))
 }
 k.load=total/(k.j-k.i)
 if(life>-.68)k.fatigue+=dt*(.83+clamp(k.load*.084,0,1.55))
 if(k.fatigue>=.69||life>.26){k.done=true;this.release(k.i,k.j,k.pin)}
 }
 // The first two splices to pull apart in the travelling strain field.
 // Lock the loaded bay once, then let stress and fatigue determine rupture.
 if(t>=31.67&&!this.firstSplice){
   this.firstSplice=clamp(ground(ps+31),start+11,start+18)
 }
 // Frayed hangers yield from a combination of cyclic stress and shaking.
 for(let i=start+5;i<right;i++){
 const n=this.nodes[i]
 if(n.fall||!n.left||!n.right||n.s>ps+144||n.s<ps-40||n.i===south)continue
 if(t>=32&&((i===start+11||i===this.firstSplice)||(i===start+15&&t>33.2)||((i%8===4||i%13===6)&&t>32.8+(n.s-161)*.020))){
 const side=(i===start+11||i===this.firstSplice||i%2===0)?1:-1
 let key=side<0?'damageL':'damageR'
 n[key]+=dt*(1.21+clamp(n.stress,0,2.95))
 if(n[key]>.62)this.snap(i,side)
 }
 }
 }
 if(t>25)for(let f of this.scars){
 let p=f.p,ga=p.s-ps
 if(p.pose||p.crack>=f.strength||ga>160||ga< -90){p.load=0;continue}
 let n=this.nodes[p.i]
 let bend=Math.abs(this.nodes[p.i+1].r-n.r)*4.9+Math.abs(this.nodes[p.i+1].vy-n.vy)*.161
 f.work+=dt*smooth(165,62,ga)*smooth(25,27,t)*(.37+clamp(n.stress*.43+bend*.39+p.load/180000))
 if(f.work>.196){
 if(!p.warned)this.warn(p)
 p.crack=max(p.crack,f.strength*smooth(.196,1.48,f.work))
 if(!p.chipped&&p.crack>.355){
 p.chipped=true
 this.emit('spall',n.x+(boundaries[p.lane]+boundaries[p.lane+1])*.5,n.y,-p.s-STEP*.48,f.strength,{i:p.i,lane:p.lane})
 }
 }
 p.load=0
 }
 for(let p of this.weak){
 p.critical=true
 if(p.pose)continue
 const n=this.nodes[p.i],gap=p.s-ps
 if(gap<168&&t>25){
 let opportunity=smooth(168,98,gap)*smooth(25,30,t)
 let cycling=.93+clamp(n.stress*.45)+min(.21,p.load/230000)
 p.heat+=dt*cycling*opportunity
 p.crack=max(p.crack,clamp(p.heat*.249),smooth(149,49,gap)*smooth(26,33,t))
 if(p.crack>.035)this.warn(p)
 if(p.crack>.92)this.fracture(p)
 }
 p.load=0
 }
 const finalGap=ground(1586)
 if(this.finale){
 let row=this.panels[finalGap]
 for(let j=1;j<4;j++){
 let p=row[j]
 p.crack=max(p.crack,smooth(1444,1519,ps))
 if(p.crack>.21)this.warn(p)
 if(p.crack>=.995&&!p.pose)this.fracture(p,j===1?1:-1,j===1?'ramp':'strip')
 }
 }
 }
 step(dt,t,player){
 this.time=t
 if(t<=18&&!this.groups.length&&!this.ropes.length)return
 const ns=this.nodes,ps=-player.z
 this.advanceFailure(dt,t,ps,player)
 const end=this.finale?t-this.finale:0
 const mode=this.motion
 const q=quake(t),seismic=smooth(21,23.25,t),wave=smooth(mode.start,mode.peak,t)*smooth(34.38,29.64,t)
 const brokenBearing=smooth(30.68,33.8,t)*smooth(36.66,33.83,t)
 const crest=mode.s0-(t-25)*mode.speed
 const pulse=seismic*q
 const ramp=ground(1586)
 const unseated=this.finale?smooth(.24,2.93,end):0
 const joint=this.panels[ramp][2].pose?.16:1
 // Reduced-order modal seismic input. The cable and roadway are different
 // masses. The only vertical force across the gap is a tensile hanger force.
 for(let i=left-1;i<right+7;i++){
 let n=ns[i],s=n.s,a=ns[i-1],b=ns[i+1],dy=n.y-n.base,h=n.cy-n.rest
 const f=pulse*n.flex,sidewave=(1.18*sin(1.61*t+s*.012)+.39*sin(2.61*t-s*.021))
 let sway=f*sidewave
 let heave=f*(.475*sin(1.998*t+s*.019)+.28*cos(2.7*t-s*.035))
 let twist=f*(.045*sin(2.17*t-s*.039)+.043*sin(1.26*t+s*.018))
 let initial=sin(27*t-s*.116)*.016*q
 if(wave){
 let d=(s-crest)/mode.width
 // Travelling mode with a raised leading lobe and trough. The near side
 // attenuates as the wave transfers into the much stiffer north saddle.
 let near=smooth(164,249,s)
 heave+=wave*(mode.height*exp(-d*d)-2.49*exp(-((d+1.58)**2)))*(.028+.972*near)
 twist+=wave*.073*sin(s*.05+t*1.46)*near
 }
 if(brokenBearing&&s>0&&s<135){
   // Loss of the north wind lock excites a short antisymmetric mode
   // at the first crossbeam, just before the bearing pulls apart.
   let bending=brokenBearing*exp(-((s-64)**2)/962)
   heave+=bending*12.3
   twist+=bending*.143
   sway-=bending*2.43
 }
 if(end>0){
  let j=smooth(1370,1480,s)*smooth(1698,1630,s)*smooth(0,1.25,end)
  const blow=1-.69*smooth(2.74,5.72,end)
  heave+=j*blow*(.91*sin(s*.031-1.98*end)+.48*sin(2.4*end+s*.074))
  sway+=j*.88*sin(end*1.84+s*.045);twist+=j*.052*cos(s*.034+end*1.46)
  if(abs(i-ramp)<=4){
  const rise=[.04,.13,.38,.69,3.48,-2.89,-1.16,-.53,-.19]
  heave+=rise[i-ramp+4]*unseated
  }
 }
 if(i<left||i>=right+1)heave*=.26
 let held=n.left+n.right
 let roll0=n.r,ct=n.ct,cy=n.cy,cx=n.cx
 let torque=0,vertical=0,sideForce=0
 for(let sign=-1;sign<=1;sign+=2){
  const dx=cx-n.x,len=n.rest-n.base-.17
  const ext=cy-n.y-.17+sign*(ct-ARM*roll0)
  const real=sqrt(dx*dx+ext*ext),stretch=real-max(.5,len)
  const rate=n.cvy-n.vy+sign*(n.cvr-ARM*n.vr)
  const k=n.axial
  let force=(sign===-1?n.left:n.right)&&ext>0?clamp(MASS*G*.5+stretch*k+n.damper*rate,0,MASS*G*3.4):0
  if(i<left+1||i>=right||i===start||i===south)force=MASS*G*.5
  if(sign<0)n.tensionL=force;else n.tensionR=force
  const cs=force/max(.1,real)
  const fy=force===MASS*G*.5?force:cs*ext
  vertical+=fy;torque+=fy*sign*ARM;sideForce+=cs*dx
 }
 let ka=n.link&&!a.fall?1:0,kb=b.link&&!b.fall?1:0
 // When the south splice opens, the remaining northbound lane and the
 // two sidewalk trusses still carry a fraction of the cross-joint load.
 if(i===ramp)kb*=joint
 if(i===ramp+1)ka*=joint
 let lapY=ka*(a.y-a.base-dy)+kb*(b.y-b.base-dy),lapX=ka*(a.x-n.x)+kb*(b.x-n.x)
 let lapR=ka*(a.r-roll0)+kb*(b.r-roll0)
 let cyy=(a.cy-a.rest)+(b.cy-b.rest)-h*2,cxx=a.cx+b.cx-cx*2
 let dv=(vertical-MASS*G)/MASS
 n.stress=abs(dv)/G+abs(torque)/MASS/62+abs(lapY)*.41+abs(lapR)*8
 const anchor=(i<=left||i>=right||i===start||i===south)
 const trim=anchor?112:0
 const externalX=.023*q*sin(34*t-s*.046)
 const deflectionX=sway*.83+externalX
 let deckInertia=MASS+clamp(n.load/G,0,MASS*.47)
 n.fx=21*(deflectionX-n.x)-5*n.vx+24*lapX+(sideForce+n.lat)/deckInertia
 n.fy=(vertical-MASS*G-n.load)/deckInertia+22*lapY-.68*n.vy+trim*(heave-dy)-trim*.11*n.vy+initial*62
 n.fr=(torque-n.ecc)/Inertia+31*lapR-2*n.vr+trim*(twist-roll0)
 // Main cable modes, with feedback from live deck mass and moment.
 n.fcy=56*(heave-h)-9*n.cvy+31*cyy-.25*dv
 n.fcx=26*(sway*1.57-cx)-4.66*n.cvx+18*cxx-.58*sideForce/MASS
 n.fcr=37*(twist*ARM-ct)-7.21*n.cvr+18*(a.ct+b.ct-2*ct)-.068*torque/Inertia
 if(anchor){n.fcx-=134*cx;n.fcy-=121*h;n.fcr-=122*ct}
 if(n.fall){n.fx=n.fy=n.fr=0}
 n.load=n.ecc=n.lat=0
 }
 for(let i=left-1;i<right+7;i++){
 let n=ns[i]
 n.cvy+=dt*n.fcy;n.cy+=dt*n.cvy;n.cvx+=dt*n.fcx;n.cx+=dt*n.cvx;n.cvr+=dt*n.fcr;n.ct+=dt*n.cvr
 if(n.fall)continue
 n.vy+=dt*n.fy;n.y+=dt*n.vy;n.vx+=dt*n.fx;n.x+=dt*n.vx;n.vr+=dt*n.fr;n.r+=dt*n.vr
 const slack=clamp((n.y-n.base)-(n.cy-n.rest),0,2.4)
 n.sagX=seismic*min(1.37,(n.cy-n.y)*.021+.48*slack)*sin(t*2.87+n.s*.037)*q
 n.sagZ=n.sagX*.32
 let slide=n.median-n.bend
 n.dMedian+=dt*(-n.fx-(38*slide)-n.dMedian*8.5)
 n.median=clampF(n.median+n.dMedian*dt,.453)
 if(abs(slide)>.146)n.bend=clampF(n.bend+dt*slide*.53,.29)
 n.vlamp+=dt*(-n.fx*.126-8.66*n.lamp-.85*n.vlamp)
 n.lamp=clampF(n.lamp+n.vlamp*dt,.69)
 if(n.poles&&!this.edges[i][0].pose)for(let m of n.poles){
   if(m.chip>1080&&!m.broken){
    m.broken=true;m.released=t
    this.emit('joint',m.x,m.y+.48,m.z,clamp(.42+m.chip/17000),{i,fixture:true})
   }
   m.chip=0
   if(m.broken||m.wx||m.wz)updatePole(m,dt)
   positionPole(m,n)
 }
 }
 for(let i=this.active.length-1;i>=0;i--){
 let k=this.active[i]
 k.step(dt,this)
 if(k.lane<0){
  for(let j=k.first;j<k.last;j++){
    const n=ns[j],p=this.edges[j][0].pose
    if(n.poles&&p)for(let m of n.poles){
      if(m.broken||m.wx||m.wz)updatePole(m,dt)
      positionPole(m,n,p,dt)
    }
  }
  for(let j=k.first+1;j<k.last;j++){
    const n=ns[j],p=this.edges[j][0].pose
    if(p){n.x=p.x0;n.y=p.y0;n.r=p.uy0;n.vx=p.vx0;n.vy=p.vy0}
  }
 }
 if(k.frozen){
  if(k.shore&&k.ymax>-.5){
   this.shoreFrames.push(k)
   for(let q of k.faces){
    const p=q.pose
    p.vx0=p.vy0=p.vz0=p.vx1=p.vy1=p.vz1=p.vux0=p.vuy0=p.vuz0=p.vux1=p.vuy1=p.vuz1=0
   }
  }
  this.active.splice(i,1)
 }
 }
 if(this.braces.length)updateBraces(this,dt)
 if(this.chains.length)updateDividers(this,dt)
 this.indexFaces()
 updateRopes(this,dt,t,player)
 }
 indexFaces(){
 for(let cell of this.fallingBins)if(cell.length)cell.length=0
 for(let cell of this.frameBins)if(cell.length)cell.length=0
 this.addFaces(this.active)
 if(this.shoreFrames.length)this.addFaces(this.shoreFrames)
 }
 addFaces(groups){
 for(let k of groups){
   // Hanging beams and standards sweep across station boundaries. Index
   // the full height, separately from the thin bilinear road surface.
   if(k.lane<0)for(let j=k.first;j<k.last;j++){
     const e=this.edges[j][0],p=e.pose
     if(!p)continue
     const d=9.2+13.4*max(abs(p.uz0),abs(p.uz1))
     e.lo=min(p.z0,p.z1)-d;e.hi=max(p.z0,p.z1)+d
     const a=max(0,ground(-e.hi)),b=min(N-1,ground(-e.lo))
     for(let i=a;i<=b;i++)this.frameBins[i].push(e)
   }
   for(let p of k.faces){
     let a=max(0,ground(-p.pose.far)),b=min(N-1,ground(-p.pose.near))
     for(let i=a;i<=b;i++)this.fallingBins[i].push(p)
   }
 }
 }
 sample(x,s,out={},small=0){
 const i=ground(s)
 out.ok=false;out.y=-1000;out.vx=out.vy=out.vs=out.roll=out.pitch=out.dx=out.crack=0
 out.i=i;out.lane=-1;out.local=x;out.broken=false
 if(i<0||i>=N)return out
 const a=this.nodes[i],b=this.nodes[i+1],u=(s-a.s)/STEP
 let dx=mix(a.x,b.x,u),local=x-dx,l=laneIndex(local),p=this.panels[i][l]
 out.dx=dx;out.local=local;out.lane=l;out.v=u
 if(!p.pose&&abs(local)<9.54){
  let roll=mix(a.r,b.r,u),ya=a.y+local*a.r,yb=b.y+local*b.r
  let high=p.crack>.018&&small!==2?(small?skinHeight:treadHeight)(p,local,s-a.s):0
  if(p.exposed&&small!==2)high=max(high,lipHeight(p,local,s-a.s))
  out.y=mix(ya,yb,u)+high
  out.vx=mix(a.vx,b.vx,u);out.vy=mix(a.vy,b.vy,u)+local*mix(a.vr,b.vr,u)
  out.roll=roll;out.pitch=((yb-ya)-(b.x-a.x)*roll)/STEP;out.ok=out.y> -5;out.crack=p.crack
 }
 let faces=this.fallingBins[i]
 for(let j=0;j<faces.length;j++){
  let q=faces[j]
  intersectFace(q,x,-s,out,boundaries[q.lane],boundaries[q.lane+1],small)
 }
 return out
 }
}
