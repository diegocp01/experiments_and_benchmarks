import * as T from 'three';
import {V,clamp,smooth} from './kit.js';
import {axis,trunk,legs,reach,hand,restArm,handBasis,fingerAim} from './people.js';

const {PI,cos,sin,atan2,exp}=Math;
// The real skeleton takes columns 0–53. Rigid equipment uses adjacent joints.
export const anchor={head:54,grip:55,monopod:56,belt:57,chest:58,hip:59,ground:60};
const mat=new T.Matrix4(),one=V(1,1,1),shift=V(),up=V(0,1,0);
const id=new T.Quaternion(),fix=new T.Quaternion();
const rotated=(q,x,y,z)=>V(x,y,z).applyQuaternion(q);
const local=(o,q,x,y,z)=>rotated(q,x,y,z).add(o);
function joint(a,k,p,q=id,scale=one){
  mat.compose(p,q,scale).toArray(a.row,k*16);
}

// Store the palette already multiplied by the inverse bind translations.
// The six larger, auxiliary sockets stay in actor space for the rigid props.
function pose(a,g){
  const {p,worldQ,rest,info}=g;
  for(let i=0;i<info.bones.length;i++){
    const key=info.bones[i],q=worldQ[key];
    shift.copy(rest[key]).applyQuaternion(q).negate().add(p[key]);
    joint(a,i,shift,q);
  }
  const q=worldQ.Head;
  joint(a,anchor.head,shift.lerpVectors(p.RightEye,p.LeftEye,.5),q);
  joint(a,anchor.belt,local(p.Hips,worldQ.Hips,0,.024,0),worldQ.Hips);
  joint(a,anchor.chest,local(p.Neck,worldQ.Spine2,0,-.161,0),worldQ.Spine2);
  joint(a,anchor.hip,local(p.Hips,worldQ.Hips,-.172,.01,-.036),worldQ.Hips);
  joint(a,anchor.ground,shift.set(0,0,0));
}

function legPose(g,stance,seat){
  if(!seat)return legs(g,stance);
  for(const [side,d] of [['Right',-1],['Left',1]]){
    const foot=side+'Foot';
    const p=g.rest[foot].clone();p.x*=.76;
    p.z+=.431+d*stance;
    reach(g,side,p,V(d*.15,.05,1),false);
    g.setQ(foot,axis(.019,.074*d,0),true);
    g.setQ(side+'ToeBase',axis());
  }
}

// Turn the shoulders partway, compensate in the neck, and let a passing car
// travel briefly beyond the most comfortable viewing angle before releasing it.
function follow(a,time,cars){
  let best=Infinity,target=0,pitch=.069,attention=0,lock=-1;
  const {position:p,fx,fz}=a;
  for(let i=0;i<cars.length;i++){
    const c=cars[i],dx=c.x-p.x,dz=c.z-p.z;
    const d2=dx*dx+dz*dz;
    if(d2<.21||d2>81*81)continue;
    const forward=fx*dx+fz*dz;
    if(forward<-.46*Math.sqrt(d2))continue;
    const cost=d2*(i===a.lock?.31:1);
    if(cost>=best)continue;
    best=cost;lock=i;
    const range=Math.sqrt(d2);
    target=clamp(atan2(dx*fz-dz*fx,forward),-1.13,1.13);
    pitch=clamp(atan2(p.y+(a.seat?.982:1.608)-c.y-.609,range),-.28,.56);
    attention=1-smooth(35,79,range);
  }
  const u=time+a.phase,dt=time-a.last;
  target=attention*target+.289*(1-attention)*sin(.664*u);
  const k=dt>0&&dt<.41?1-exp(-dt*(attention>.25?8.8:3.63)):1;
  a.yawAim+=k*(target-a.yawAim);
  a.tiltAim+=k*(pitch-a.tiltAim);
  a.interest+=k*(attention-a.interest);
  a.lock=lock;a.last=time;
}

// Solve toward a contact on the palm rather than a guessed wrist position.
function grip(g,side,p,q,dir,index,amount=.67,pole){
  const h=side+'Hand',d=side==='Right'?-1:1;
  const along=dir.applyQuaternion(q),across=index.applyQuaternion(q);
  const rotation=handBasis(g,side,along,across);
  const toPalm=g.rest[h+'Middle1'].clone().sub(g.rest[h]).applyQuaternion(rotation);
  reach(g,side,p.clone().sub(toPalm),pole??V(d*.71,-.94,-.36));
  hand(g,side,along,across,amount);
}

function sight(g,a,u,tv){
  const {p,worldQ}=g,q=worldQ.Head;
  const origin=local(p.RightEye,q,0,.0003,.0316);
  const at=(x,y,z)=>local(origin,q,x,y,z);
  joint(a,anchor.grip,origin,q);
  if(tv){
    grip(g,'Right',at(-.207,-.127,.201),q,V(.43,.24,1),up.clone(),.82);
    grip(g,'Left',at(-.061,-.098,.287),q,V(-1,.19,.21),V(.09,0,1),.62);
  }else{
    grip(g,'Right',at(-.084,-.042,.086),q,V(.23,.54,.81),V(.05,.79,-.405),.83,V(-.69,-1,-.172));
    grip(g,'Left',at(.021,-.091,.257),q,V(-.87,.128,.028),V(.013,.016,.967),.434);
    const foot=a.pin;
    const end=at(.001,-.081,.207).sub(foot);
    const len=end.length();
    fix.setFromUnitVectors(up,end.normalize());
    joint(a,anchor.monopod,foot,fix,shift.set(1,len,1));
  }
}
function command(g,a,u){
  const {p,worldQ}=g;
  const amount=smooth(-.587,.57,sin(1.185*u));
  const ready=local(p.Spine2,worldQ.Spine2,-.169,-.198,.197);
  const voice=local(p.Head,worldQ.Head,-.062,.028,.204);
  const radio=ready.lerp(voice,amount);
  const q=axis(.23-.47*amount,a.yawAim*.37,-.28+.17*amount);
  grip(g,'Right',local(radio,q,-.04,0,.018),q,V(.45,.17,1),up.clone(),.924);
  joint(a,anchor.grip,radio,q);
  restArm(g,'Left',.057*sin(u),.7);
}

function flag(g,a,u){
  const draw=smooth(0,1,a.unroll);
  const sw=sin(4.36*u+.31*sin(2.36*u)),st=cos(4.36*u);
  const post=V(-.263-draw*(.11+.102*st),g.p.Hips.y+.054+draw*(.41+.136*sw),.212+draw*(.10+.107*sw));
  const q=axis(.193+draw*(.136+.268*st),-.116+draw*(.28*sw-.134),draw*(.295+.47*sw)+.099);
  grip(g,'Right',local(post,q,-.027,0,.019),q,V(.53,.07,1),up.clone(),1.04);
  joint(a,anchor.grip,post,q);
  restArm(g,'Left',.14*sin(u),.61);
}

function inspect(g,a,u){
  const at=V(.041,g.p.Hips.y+.215+.03*sin(u),.291);
  const q=axis(1.08+.09*cos(1.34*u),a.yawAim*.187,-.137);
  joint(a,anchor.grip,at,q);
  grip(g,'Left',local(at,q,.124,-.053,-.016),q,V(-.82,.03,.27),up.clone(),.51);
  const tap=smooth(-.39,.63,sin(1.37*u));
  const point=local(at,q,-.030+.064*cos(3*u),.023+.053*sin(2.13*u),-.016-.061*(1-tap));
  const right=V(-.161,g.p.Hips.y+.026,.182).lerp(point,tap);
  grip(g,'Right',right,q,V(.81,.108,.47),V(.16,1,0),.51);
  if(tap>.85){
    const tip=local(point,q,.047,.015,.073);
    fingerAim(g,'Right','Index',[point.clone().lerp(tip,.38),point.clone().lerp(tip,.74),tip]);
  }
}

function headset(g,a,u){
  const mix=smooth(-.33,.536,sin(1.11*u));
  const ear=local(g.p.Head,g.worldQ.Head,-.122,.09,.013);
  const low=local(g.p.Hips,g.worldQ.Hips,-.191,.037,.139);
  const at=low.lerp(ear,mix);
  const q=axis(0,.132+a.yawAim*.46,-.061*mix);
  const swing=mix*PI*.824-.99;
  grip(g,'Right',at,q,V(.176,sin(swing),cos(swing)),V(.063,cos(swing),-sin(swing)),.265+.15*(1-mix));
  restArm(g,'Left',.101*sin(1.359*u),.68);
}

function point(g,a,u,win){
  const active=win?1:smooth(.167,.91,sin(1.031*u));
  const t=active*.983;
  const q=g.worldQ.Spine2;
  const at=local(g.p.Hips,q,.197+.039*active,.019+.201*t,.107+.401*t);
  const across=V(.26,.21,.95);
  if(win){
    at.set(.262+.108*sin(5.73*u),g.p.Hips.y+.812+.066*cos(4.966*u),.229);
    across.set(-1,.055,.231);
  }
  const angle=-1.329+t*(win?2.86:1.57);
  const direction=V(.12,sin(angle),cos(angle)).applyQuaternion(q);
  reach(g,'Left',at,V(.85,-.39,-.64));
  hand(g,'Left',direction,win?across:V(.05,cos(angle),-sin(angle)),win?.11:.35+t*.48);
  if(t>.073&&!win){
    const key='LeftHandIndex';
    for(let i=1;i<=3;i++)g.setQ(key+i,axis());
  }
  restArm(g,'Right',-.061*cos(u),.7);
}

function carry(g,a,u){
  const lift=.041*cos(1.63*u);
  const origin=V(.047*sin(.94*u),g.p.Hips.y+.017+lift,.422);
  const q=axis(-.088+.042*sin(.92*u),.149*sin(.95*u),.105*cos(1.22*u));
  joint(a,anchor.grip,origin,q);
  for(const [s,d] of [['Left',1],['Right',-1]]){
    const y=d*.079;
    const palm=local(origin,q,d*.359,y,.016);
    grip(g,s,palm,q,V(-d*.169,d*.197,1),V(-d*.27,1,-.14),.408,V(d*.61,-1,-.43));
  }
}
function impact(g,a,u){
  // One knee low, the other set outward to clear the nut runner.
  const low=g.rest.RightFoot.clone();
  low.set(-.169,.203,-.274);
  reach(g,'Right',low,V(-.33,-.93,.68),false);
  g.setQ('RightFoot',axis(1.21,.026),true);
  g.setQ('RightToeBase',axis(-.29));
  const high=g.rest.LeftFoot.clone();high.x=.263;high.z=.226;
  reach(g,'Left',high,V(.573,.64,.588),false);
  g.setQ('LeftFoot',axis(.006,.436),true);g.setQ('LeftToeBase',axis());
  const engage=smooth(-.48,.69,sin(1.43*u));
  const origin=V(-.078+.034*engage,.487-.108*engage,.49+.088*engage);
  const q=axis(.206-.257*engage,-.133+.109*engage,.072-.08*engage);
  joint(a,anchor.grip,origin,q);
  grip(g,'Right',local(origin,q,-.034,-.096,-.037),q,V(.47,.17,1),V(0,1,.16),.878,V(-1,-.25,-.67));
  grip(g,'Left',local(origin,q,.088,-.018,.081),q,V(-.61,-.71,.32),V(-.68,.61,.11),.82,V(.84,-.41,-.48));
}
function jack(g,a,u){
  const load=smooth(.061,.947,sin(1.13*u));
  const o=V(0,.076,.824),q=axis(-.319-.133*load);
  joint(a,anchor.grip,o,q);
  for(const [side,d] of [['Right',-1],['Left',1]]){
    const palm=local(o,q,d*.176,1.136,.018);
    grip(g,side,palm,q,V(.12*d,-.36,1),V(-d,.06,.04),.992,V(d*.719,-.91,-.52));
  }
}

export function perform(a,g,t,cars,win){
  const interval=t-a.last;
  if(a.role==='flag'){
    const lift=a.waving?1:0;
    a.unroll=interval>=0&&interval<.84?clamp(a.unroll+Math.sign(lift-a.unroll)*interval*1.72):lift;
    a.row[252*4+3]=smooth(.047,.94,a.unroll);
  }
  follow(a,t,cars);
  const {role,phase,variant,yawAim,tiltAim,interest,seat}=a;
  const pit=role==='tyre'||role==='jack'||role==='gun';
  const u=t+phase,breath=sin(1.857*u),cam=role==='photographer'||role==='camera';
  const checking=role==='official'?smooth(-.39,.63,sin(1.37*u))*(1-interest):0;
  const yaw=yawAim*(pit?.243:cam?.91:1-checking*.86);
  const lean=(role==='gun'?.521:role==='tyre'?.103:role==='jack'?.21:cam?.113:seat?.114:.051)+.017*breath+.07*checking;
  const tilt=(pit?role==='gun'?.437:.243:tiltAim)-lean+checking*.628+.031*sin(1.71*u);
  const seatLift=role==='gun'?.472-g.rest.Hips.y:seat?seat+.081-g.rest.Hips.y:0;
  trunk(g,{lean,yaw:yaw*(cam?.59:.348),turn:yaw*(cam?.41:.647)+.034*cos(1.897*u),
    tilt,roll:.017*cos(1.49*u),sway:.012*cos(1.13*u),breath:.0086*breath,
    lift:seatLift-.008+.0037*breath,bend:.018*sin(.832*u),gaze:.043*sin(2.39*u)});
  if(role!=='gun')legPose(g,(pit?.147:.066)+.048*sin(phase),seat);
  if(role==='gun')impact(g,a,u);
  else if(role==='tyre')carry(g,a,u);
  else if(role==='jack')jack(g,a,u);
  else if(cam)sight(g,a,u,role==='camera');
  else if(role==='flag')flag(g,a,u);
  else if(role==='radio')command(g,a,u);
  else if(role==='official')inspect(g,a,u);
  else if(role==='headset')headset(g,a,u);
  else if(role==='crew'||variant%3===1)point(g,a,u,win&&role==='crew');
  else{
    restArm(g,'Right',.083*cos(1.201*u),.5+.24*breath);
    if(variant%3===0){
      const p=local(g.p.Hips,g.worldQ.Hips,.173,.022,.106);
      grip(g,'Left',p,g.worldQ.Hips,V(-.684,-.31,.44),V(.09,.83,.19),.271,V(.97,-.21,-.89));
    }else restArm(g,'Left',.109*sin(u),.57);
  }
  pose(a,g);
  const talk=role==='radio'||role==='headset';
  const expression=252*4;
  a.row[expression]=Math.max(0,cos(2.076*u))**172*g.info.ranges[0];
  a.row[expression+1]=(talk?.218+.16*sin(u*15.7):.048)*g.info.ranges[1];
  a.row[expression+2]=u;
}
