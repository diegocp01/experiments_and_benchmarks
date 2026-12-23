import {coverage} from './coverage.js'
import * as T from 'three'
import {sample,diff,balconyS} from './track.js'
import {at,pos,vec,yaw} from './world/mesh.js'
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export function ease(a,b,x){let u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const {sin,cos,PI}=Math,up=vec(0,1,0)
export const modes=['Helmet','Onboard','Chase','Front wing','Rear wing','Wheel','Trackside','Helicopter','Drone','Balcony','Free']
function qLook(eye,aim,upDir=up){
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,aim,upDir))
}
function angles(x,y,z=0){return new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))}
export function positionModel(m,c){
 const a=sample(c.s)
 m.root.position.copy(at(a,c.d,.005))
 m.root.rotation.set(Math.atan(a.grade),yaw(a)-c.yaw,Math.atan(a.bank),'YXZ')
}
export function anchorTerrace(m){
 const p=sample(balconyS)
 m.root.position.copy(at(p,-14.08,8.476,-.49));m.root.rotation.y=yaw(p)-PI/2+.392
 m.root.updateMatrixWorld()
}
const loc=(o,x,y,z)=>vec(x,y,z).applyQuaternion(o.quaternion).add(o.position)
// The first two knots stay in the moving car’s coordinate system even while
// the camera is well ahead of it. The last knots are expressed on the sprung
// chassis, passing through the opening inside the halo and into the lens.
const camKeys=[
 [19.06,-2.4,11,-76,0,.52,0,59],
 [19.47,-3.5,8.3,-54,0,.53,0,59],
 [19.85,-4.5,5.55,-30,0,.47,0,60],
 [20.15,-4.74,1.49,-10.9,0,.5,0,63],
 [20.39,-4.12,.17,-3.29,0,.52,0,64],
 [20.6,-3.37,.215,-.27,0,.48,.23,63],
 [20.77,-2.35,.25,1.15,-.34,.44,.05,62],
 [20.94,-1.63,.322,1.898,-.67,.426,.262,65],
 [21.14,-1.265,.421,2.177,-.728,.487,.832,68],
 [21.31,-1.081,.538,2.297,-.692,.53,1.102,70],
 [21.53,-.934,.857,2.607,-.15,.594,1.11,66],
 [21.75,-.515,1.187,2.968,-.098,.74,1.19,61],
 [21.96,-.18,1.418,2.25,0,.81,.37,59],
 [22.17,.152,1.46,1.204,0,.803,.158,58],
 [22.35,.345,1.327,.417,.019,.845,.067,58],
 [22.49,.249,1.205,-.008,.015,.848,.107,61],
 [22.62,.114,1.013,-.176,.0,.829,.096,62],
 [22.729,.061,.854,-.197,.0,.806,.128,63],
 [22.813,.034,.817,-.165,0,.805,.121,63],
 [22.898,.007,.811,-.101,0,.805,.113,65],
 [22.945,0,.809,-.066,0,.805,.103,65],
 [23.087,0,.805,.031,0,.805,.101,66],
 [23.30,0,.805,.105,0,.805,.081,66]]
function spline(keys,t){
 let i=0;while(i<keys.length-2&&keys[i+1][0]<t)i++
 const a=keys[i],b=keys[i+1],p=keys[i-1]||a,n=keys[i+2]||b
 const h=b[0]-a[0],u=clamp((t-a[0])/h)
 return a.map((x,j)=>x+(b[j]-x)*u*u*(3-2*u)+u*(1-u)*h*((1-u)*(b[j]-p[j])/(b[0]-p[0])-u*(n[j]-a[j])/(n[0]-a[0])))
}
// A spectator anticipates the note before the approaching car is visible.
// The two passing pairs cross this particular balcony at 4.67 / 4.88 and
// 11.67 / 11.98. First look with the unaided eye, then lean over the rail.
// Time, yaw, depression, magnification, forward lean, roll.
const spectatorGlance=[
 [0,.43,.235,1,0,0],[1.3,.446,.247,1,.007,-.002],
 [2.63,.423,.219,1,.013,.005],[3.36,.378,.236,1,.016,.003],
 [4.121,.296,.28,1.008,.042,-.007],[4.416,.225,.333,1.031,.108,-.014],
 [4.59,.183,.376,1.059,.171,-.008],[4.796,.217,.39,1.083,.195,.005],
 [5.057,.391,.327,1.091,.105,.008],[5.43,.572,.228,1.097,.035,.009],
 [5.986,.691,.188,1.152,.065,-.004],[6.97,.584,.178,1.117,.017,-.009],
 [8.39,.214,.112,1.064,0,.009],[9.17,.11,.126,1.057,.026,.008],
 [10.041,-.192,.222,1.157,.26,-.003],[10.987,-1.038,.335,1.344,.943,-.022],
 // Catch both cars on approach, then pan at the angular velocity of
 // the trailing car as it arrives directly below the rail.
 [11.278,-1.327,.336,1.495,1.106,-.016],[11.455,-1.259,.384,1.593,1.139,-.006],
 [11.605,-1.09,.463,1.678,1.152,.009],[11.728,-.938,.502,1.811,1.15,.018],
 [11.822,-.793,.541,1.997,1.133,.022],[11.913,-.585,.58,2.16,1.114,.032],
 [12,-.252,.591,2.243,1.078,.039],[12.098,.144,.535,2.279,1.022,.034],
 [12.201,.431,.428,2.3,.96,.027],[12.334,.673,.312,2.286,.871,.019],
 [12.647,.918,.203,2.136,.679,.007],
 [13.299,.98,.152,1.755,.447,-.011],[14.444,.798,.113,1.173,.123,.001],
 [15.33,.565,.173,1.037,.005,-.004],[16.715,.438,.231,1,0,.001],
 [17.64,.409,.245,1,0,0],[18,.395,.251,1,0,0]
]
export class Director{
 constructor(cam,terrace,hero){
  this.cam=cam;this.bal=terrace.root;this.hero=hero
  this.freeSpeed=22;this.freePos=vec();this.cornerView=true;this.reset()
 }
 reset(){
   this.mode=0;this.rear=false;this.lookX=0;this.lookY=0;this.zoom=1;this.lean=0;this.cut=null;this.glance=null;this.manual=false;this.shoulder=0;this.roll=0
 }
 change(i){
  this.mode=(i+modes.length)%modes.length;this.lookX=this.lookY=0;this.zoom=1
  if(this.mode===10){
    const e=new T.Euler().setFromQuaternion(this.cam.quaternion,'YXZ')
    this.freePos.copy(this.cam.position);this.lookX=e.y;this.lookY=e.x
  }
 }
 takeView(){
   // A drag takes over the current pose without snapping back to the
   // opening direction or inheriting more automated movement.
   const g=this.glance
   if(g){
     this.lookX=g[1]-.43;this.lookY=.235-g[2];this.zoom=g[3];this.lean=g[4];this.shoulder=g[6];this.roll=g[5]
     this.glance=null
   }
   this.manual=true
 }
 look(dx,dy){
   this.takeView()
   this.lookX+=dx*.004/this.zoom;this.lookY=clamp(this.lookY+dy*.004/this.zoom,-1.5,1.5)
 }
 dolly(d){this.takeView();this.zoom=clamp(this.zoom*Math.exp(-d*.0015),.72,12)}
 update(sim,dt=0,input={},replaying=false){
  const cam=this.cam,t=sim.time+1e-9,c=sim.player,m=this.hero.root,bal=this.bal
  const mode=this.rear?4:this.mode
  const a=sample(c.s),cockpit=mode===0
  const local=(x,y,z)=>loc(m,x,y,z)
  // Use the upcoming arc for the driver's gaze. Unlike a steering-only
  // camera, a quick opposite-lock correction won't whip the view away
  // from the exit. The pose is deterministic even after a replay seek.
  const seated=cockpit&&this.cornerView?ease(23.01,23.28,t):0
  let gaze=0,grade=0
  if(seated){
   const reach=clamp(7.2+c.v*.355,8,35)
   const near=sample(c.s+reach*.53),far=sample(c.s+reach)
   const bend=(p,d)=>((p.x-a.x)*a.rx+(p.z-a.z)*a.rz)/d
   const curve=.32*bend(near,reach*.53)+.68*bend(far,reach)
   const weight=seated*ease(1,9,c.v)/(1+Math.abs(this.lookX)*3)
   gaze=weight*.247*Math.tanh(curve*2.55)
   grade=weight*clamp(((far.y-a.y)/reach-a.grade)*.65,-.04,.04)
  }
  const eye=()=>this.hero.eye.clone().add(vec(.021*seated+.099*gaze,.041*seated,-.014*seated)).applyQuaternion(m.quaternion).add(m.position)
  const head=()=>m.quaternion.clone().multiply(angles(-.139+seated*.028+grade+c.pitch*.65+clamp(c.ax*.00055,-.028,.018),-c.steer*(.34-.21*seated)-gaze,-c.roll*.75-clamp(c.ay*.0006,-.024,.024)-gaze*.092))
  const pose=(p,q,f=66)=>{cam.position.copy(p);cam.quaternion.copy(q);cam.fov=f}
  const aim=(p,target,f,upDir=up)=>pose(p,qLook(p,target,upDir),f)
  if(!this.glance&&dt>0){
   this.roll*=Math.exp(-dt*4)
   this.shoulder*=Math.exp(-dt*2)
   this.lean*=Math.exp(-dt*Math.min(1,Math.abs(this.lookX)*.34))
  }
  const offset=angles(this.lookY,this.lookX)
  const balcony=time=>{
   const passive=!replaying&&mode===0&&!this.manual&&!this.lookX&&!this.lookY&&this.zoom===1
   const glance=this.glance=passive?spline(spectatorGlance,time):null
   if(glance&&cam.aspect<1.16){
     // Pass the pan to the second car earlier on tall screens, where the
     // pair would otherwise leave opposite sides of the frame together.
     const narrow=1-ease(.46,1.16,cam.aspect)
     glance[1]-=.198*narrow*ease(11.29,11.612,time)*(1-ease(11.72,12.014,time))
     glance[3]*=1-.198*narrow*ease(10.35,11.45,time)*(1-ease(11.68,12.26,time))
   }
   const down=glance?glance[2]:clamp(.235-this.lookY,-1.4,1.52)
   const zoom=glance?glance[3]:this.zoom
   const lean=clamp(ease(.51,1.32,down)*.98+(glance?glance[4]:this.lean)+ease(1,5,zoom)*.19,0,1.2)
   if(glance)glance[6]=-.103*ease(3.53,4.635,time)*(1-ease(4.85,5.711,time))
   // Step to the open side of the table before each lean. This also
   // protects an interactive steep downward look from the crystal rims.
   const slip=-.184*ease(.296,.505,lean)
   // In portrait step back from the table, then join the same open lane
   // alongside it when leaning over the parapet.
   const stepBack=(1-ease(.46,1.11,cam.aspect))*(1-ease(.11,.88,lean))
   const shoulder=glance?glance[6]:this.shoulder
   const p=loc(bal,
     .13+slip+shoulder+.016*sin(time*.83)-.028*stepBack,
     1.672+.012*sin(time*1.81)-lean*.068+.174*stepBack-shoulder*.353,
     .632-lean+.01*cos(time*1.03)+.81*stepBack)
   const pan=(glance?glance[1]:this.lookX+.43)-.079*stepBack
   const q=bal.quaternion.clone().multiply(angles(-down+.003*sin(time*.97),pan+.004*sin(time*.64),(glance?glance[5]:this.roll)+.0019*sin(time*.79)))
   return {p,q,f:62/zoom}
  }
  if(!replaying&&mode!==10&&t<18||mode===9){
    const {p,q,f}=balcony(t)
    this.cut={p,q,f};pose(p,q,f)
  }else if(!replaying&&mode!==10&&t<23.3){
    const start=this.cut||balcony(18);this.glance=null
    const [_,x,y,z,u,v,w,f]=spline(camKeys,t)
    const body=this.hero.body
    const sprung=ease(21.57,22.09,t)
    const fixed=(a,b,c)=>{
      const dp=vec(a,b,c)
      if(sprung)dp.lerp(loc(body,a,b,c),sprung)
      return dp.applyQuaternion(m.quaternion).add(m.position)
    }
    const intercept=fixed(x,y,z)
    const move=ease(18.095,19.35,t),fall=ease(18.83,20.06,t)
    // Exit along the open side of the window table, then bank right.
    // The second bend moves inside the crown of the palm at -175 m.
    const lip=loc(bal,.025+1.895*move,1.597,-8.16)
    const p=start.p.clone().lerp(lip,move).lerp(intercept,fall)
    const target=fixed(u,v,w)
    let q=start.q.clone().slerp(qLook(p,target),ease(18,19.065,t))
    const bank=.069*Math.sin(PI*ease(18.4,19.94,t))-.053*Math.sin(PI*ease(20.17,21.56,t))+.097*Math.sin(PI*ease(21.69,22.795,t))
    q.multiply(angles(0,0,bank))
    if(t>22.78){
      const rotate=ease(22.823,23.093,t)
      // The lens is at Z=-.073. Continue around the same vertical axis,
      // with an eased yaw and no cut between external and internal poses.
      const a=Math.atan2(Math.max(0,x-u),Math.min(-.025,z-w))
      const b=Math.atan2(v-y,Math.hypot(x-u,z-w))
      const facing=m.quaternion.clone().multiply(body.quaternion).multiply(angles(b*(1-rotate)-.14*rotate,a+(2*PI-a)*rotate,.084*Math.sin(PI*rotate)))
      q.slerp(facing,ease(22.78,22.84,t))
    }
    const settle=ease(23.046,23.132,t)
    pose(p.lerp(eye(),settle),q.slerp(head(),settle),T.MathUtils.lerp(start.f,f,ease(18,19.3,t)))
  }else{
   if(mode===0){
    const p=eye().add(vec(clamp(c.ay*.0004,-.022,.022),.0017*sin(t*85)*c.v/80+c.kerb*.008,clamp(c.ax*.0007,-.018,.01)).applyQuaternion(m.quaternion))
    pose(p,head())
   }else if(mode===1)aim(local(0,1.21,.396),local(0,.29,-2.44),61)
   else if(mode===2||mode===6||mode===7||mode===8)coverage(mode,c,t,m,aim,local)
   else if(mode===3)aim(local(.08,.28,-2.93),local(.08,.16,-12),70)
   else if(mode===4)aim(local(0,1.13,2.49),local(0,.5,10),62)
   else if(mode===5)aim(local(-1.09,.44,1.43),local(-.61,.41,-1.3),78)
   else if(mode===10){
     pose(this.freePos,offset)
     const step=this.freeSpeed*dt*(input.fast?4:1)
     this.freePos.addScaledVector(vec(input.steer||0,0,(input.brake||0)-(input.throttle||0)).applyQuaternion(offset),step)
     this.freePos.y+=(input.vertical||0)*step;cam.position.copy(this.freePos)
   }
   if(mode!==10)cam.quaternion.multiply(offset)
   cam.fov/=this.zoom
  }
  cam.near=.021-.018*ease(22.72,22.88,t)*(1-ease(23,23.28,t))
  if(cam.aspect<1.21){
   const expand=Math.pow(1.21/Math.max(.412,cam.aspect),mode===6?.96:.57)
   cam.fov=360/PI*Math.atan(Math.tan(cam.fov*PI/360)*expand)
  }
  cam.fov=clamp(cam.fov,3,110)
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
}
