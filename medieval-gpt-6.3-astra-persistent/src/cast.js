import {raiseCup} from './chalice.js';
import {restingBreath} from './linen.js';
import {wick} from './firebrand.js';
import {ironScale,bailWrist} from './palm.js';
import {knead,pastry} from './bakery.js';
import {fitting,bodyVisible,portraitBox,onFilm} from './visibility.js';
import {chamber,observerChamber,shareRoom} from './section.js';
import {swing,strike} from './foundry.js';
import {mount} from './equine.js';
import {installHeads} from './likeness.js';
import {attention} from './attention.js';
import {terrainHeight} from './terrain.js';
import {along,footTarget,stanceTime,hoofTarget} from './stride.js';
import * as T from '../vendor/three.module.min.js';
import {humanModel,horseModel} from './models.js';
import {random,mix,phase,TAU,PI,cos,sin,atan2,mod,min,max,clamp,abs,hypot,floor,distance,lerp3,smooth,tint} from './math.js';
import {trail} from './field.js';
import {trailRadius,footRoad,bridleRoad,gallopPhase} from './tracks.js';
import {warning} from './score.js';
import {counsel,court,decreeHand,playCounter} from './council.js';
import {interruption} from './feast.js';
const knight=new Set(['raider','guard']);
const tones={
 king:[0x90142b],bishop:[0x7c1e29],smith:[0xb5845f],guard:[0xb82735,0x922037,0x9e1428],raider:[0x204261,0x28495d,0x315468,0x273e58],
 maid:[0x4d6f6a,0x66537f,0x91322a],villager:[0x724338,0x406e5b,0x485376,0xaf7137,0x5b774a],monk:[0x5e3f2b],prisoner:[0x785e47,0x716154],
 runner:[0x8b3023],noble:[0x2c576b,0x305745,0x72446b,0x823146],cook:[0xc5b494,0xd2c4ae],minstrel:[0x9b6151],
 page:[0x50566f,0x8f2221],porter:[0x60715b,0x837557],groom:[0xac7443]
};
const steeds=[0x733c20,0x47352e,0xd6c6aa,0x826247];
export function init(actor,id,dyes,r) {
 const horse=actor.role==='horse';
 const col=horse?steeds[actor.coat||0]:r.pick(tones[actor.role]||[0x927955]);
 const skin=r.pick([0xd49a71,0xb57955,0xe2ac83,0xe3b58c,0xc08b62,0x966341]);
 const hair=actor.role==='king'?0x664632:actor.role==='bishop'?0xbcb8b0:r.pick([0x291c16,0x603c24,0x6e3d1f,0x30261e,0x755538,0x613019]);
 let trim=actor.role==='king'?0xf6d387:actor.role==='raider'?0xedcd88:r.pick([0xa87641,0xd1ab69,0xc19753,0xdfc6a1]);
 actor.dispatch=actor.court===1&&actor.role==='noble';
 const costume=actor.dispatch?0x2a4a47:actor.colour??col;
 const palettes=[0xffffff,skin,hair,costume,horse?0x244269:trim,r.pick([0x584335,0x342e2b,0x392f33]),r.pick([0xb5bcc1,0xb4a997,0xbdc1c1,0x9c9b97])];
 palettes.forEach((c,j)=>dyes.set([c>>16,(c>>8)&255,c&255,255],(id*7+j)*4));
 const size=horse?1:actor.style==='ride'?.988:actor.role==='king'?1.088:actor.role==='page'?.912:r(.924,1.048);
 actor.outfit=actor.dispatch?1:0;
 if(!actor.lamp&&!actor.standard&&!actor.carry){
  if(actor.style==='march')actor.outfit=(id*7+Math.floor(3.1*id/7))%3;
  else if(actor.style==='ride')actor.outfit=(id>>1)%2;
  else if(actor.role==='guard'&&actor.style==='watch')actor.outfit=id%2;
  else if(actor.role==='raider')actor.outfit=id%3;
 }
 if(actor.role==='villager'&&actor.style!=='sleep')actor.outfit=id%3;
 actor.id=id;actor.seed=r(0,TAU);actor.pace=r.int(20,32);actor.size=size;actor.offset=actor.offset??r();
 actor.feet=[];
 if(actor.route) {
  let lengths=[0];
  for(let i=1;i<actor.route.length;i++)lengths.push(lengths[i-1]+distance(actor.route[i-1],actor.route[i]));
  actor.lengths=lengths;actor.len=lengths.at(-1);
  actor.cycles=Math.max(2,Math.round(actor.len*2/(actor.stairs?1.086:1.47)));
 }
}
export function motion(actor,t) {
 const {style,p,a,band,route,len,trips,offset,seed}=actor;
 let point=p,angle=a,cycle=seed,walk=0,speed=0,horse=0,tread=0,sign=1;
 if(band){
  const itinerary=band.horse?bridleRoad:footRoad;
  const u=itinerary.angle(band.a+phase(t,band.rate));
  const lateral=sin(u*7+band.lane)*.069;
  point=trail(u,band.lane+lateral);
  const R=trailRadius(u,band.lane),dR=(trailRadius(u+.002,band.lane)-trailRadius(u-.002,band.lane))/.004;
  const dx=(R*cos(u)+dR*sin(u))/.78,dz=dR*cos(u)-R*sin(u);
  angle=atan2(dx,dz)+(band.rate<0?PI:0);
  if(band.horse) {
   speed=hypot(dx,dz)*itinerary.length/(40*hypot((38.443*cos(u)+dR*sin(u))/.78,dR*cos(u)-38.443*sin(u)));
   cycle=gallopPhase(t,band.a,u);
   horse=1;
  }else{
   walk=1;speed=itinerary.length/80*(1+band.lane/36);
   cycle=phase(t,139+(actor.id%7))+.543*seed+.173*sin(u*2+seed);
  }
 } else if(route) {
  let v=mod(t*trips/80+offset,1)*2;
  let f=v>1?2-v:v;sign=v<1?1:-1;
  // Coast to a stop, turn in place, then accelerate into the return.
  let a=clamp(.442*trips/40,.029,.12);
  let ease=k=>k<a?.5*k*k/a:k>1-a?1-a-.5*(1-k)**2/a:k-.5*a;
  let k=ease(f)/(1-a);
  point=along(actor,k);
  const l=along(actor,k-.184/len),d=along(actor,k+.184/len);
  let transition=smooth(-a*.81,a*.81,v-1);
  if(v<a)transition=1+smooth(-a*.81,a*.81,v);
  if(v>2-a)transition=1+smooth(-a*.81,a*.81,v-2);
  angle=atan2(d[0]-l[0],d[2]-l[2])+PI*transition;
  speed=len*2*trips/(80*(1-a));
  walk=smooth(0,a,min(f,1-f));
  const cycles=actor.cycles;
  cycle=TAU*cycles*(v<1?k:2-k)*.5+seed;
  if(actor.treads){tread=(route.length-1)*k;cycle=PI*tread;}
 }
 return {point,angle,cycle,walk,speed,horse,tread,sign};
}
const matrix=new T.Matrix4(),euler=new T.Euler();
const signAxes=[-1,1];
const root=new T.Matrix4();
const joints=Array.from({length:16},()=>new T.Matrix4());
export function poseWriter(data){
 let start=0;
 function bone(i,parent,x,y,z,rx=0,ry=0,rz=0){
  matrix.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ'));matrix.setPosition(x,y,z);
  let m=joints[i];m.multiplyMatrices(parent===-1?root:joints[parent],matrix);
  write(i);
 }
 function write(i){
  const v=joints[i].elements;let k=start+i*12;
  data[k]=v[0];data[k+1]=v[4];data[k+2]=v[8];data[k+3]=v[12];
  data[k+4]=v[1];data[k+5]=v[5];data[k+6]=v[9];data[k+7]=v[13];
  data[k+8]=v[2];data[k+9]=v[6];data[k+10]=v[10];data[k+11]=v[14];
 }
 function begin(actor,p,angle){
  start=actor.id*16*12;
  root.makeRotationY(angle);root.scale(temp.setScalar(actor.size));root.setPosition(...p);
 }
 // Solve the elbow in a plane chosen by an anatomical pole vector. A hand
 // carrying a prop has its own orientation, independent of the forearm.
 const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),inv=new T.Matrix4();
 const S=new T.Vector3(),E=new T.Vector3(),H=new T.Vector3(),D=new T.Vector3(),P=new T.Vector3();
 const actual=new T.Vector3(),bendAxis=new T.Matrix4();
 function segment(j,a,b,length,bend=0){
  y.copy(a).sub(b).normalize();
  z.set(1,0,0).cross(y).normalize();x.crossVectors(y,z);
  y.multiplyScalar(a.distanceTo(b)/length);
  matrix.makeBasis(x,y,z).setPosition(a);
  if(bend)matrix.multiply(bendAxis.makeRotationX(bend));
  joints[j].multiplyMatrices(root,matrix);write(j);
 }
 function reach(i,hx,hy,hz,slot=0,rx=0,ry=0,rz=0,flair=0) {
  const side=i?1:-1;
  inv.copy(root).invert().multiply(joints[1]);
  S.set(.216*side,.397,0).applyMatrix4(inv);
  H.set(hx,hy,hz);
  D.copy(H).sub(S);
  let d=clamp(D.length(),.09,.595);
  D.normalize();H.copy(S).addScaledVector(D,d);
  const L=.306,R=.291;
  let u=(d*d+L*L-R*R)/(2*d),h=Math.sqrt(max(0,L*L-u*u));
  P.set(side*(.54+flair),-1,-.41);
  P.addScaledVector(D,-P.dot(D)).normalize();
  E.copy(S).addScaledVector(D,u).addScaledVector(P,h);
  segment(3+i,S,E,L);segment(5+i,E,H,R);
  if(slot)bone(slot,-1,H.x,H.y,H.z,rx,ry,rz);
 }
 function leg(i,target) {
  // Solve the knee toward a point fixed on the floor, independent of pelvic roll.
  inv.copy(root).invert().multiply(joints[0]);
  const side=i?1:-1;
  S.set(side*.107,0,0).applyMatrix4(inv);
  H.set(target.x,target.y,target.z);
  D.copy(H).sub(S);
  let d=D.length();D.normalize();
  if(d>.846){d=.846;H.copy(S).addScaledVector(D,d)}
  P.set(side*.119,.03,1);
  P.addScaledVector(D,-P.dot(D)).normalize();
  E.copy(S).lerp(H,.5).addScaledVector(P,Math.sqrt(max(.000006,.423**2-d*d*.25)));
  segment(7+i,S,E,.423);
  segment(9+i,E,H,.423);
  bone(11+i,-1,H.x,H.y,H.z,target.pitch,target.turn,0);
 }
 function hoof(i,contact) {
  const front=i<2,side=i%2?1:-1,sign=front?1:-1;
  inv.copy(root).invert().multiply(joints[0]);
  S.set(side*.203,-.028,front?.582:-.573).applyMatrix4(inv);
  const {x,y,z,pitch,turn}=contact;
  // Solve the cannon to the fetlock. The foot matrix still reports
  // the same sole target and pitch, independent of the joint geometry.
  const ankle=.204,length=ankle*sin(pitch)-.062*cos(pitch);
  H.set(x+sin(turn)*length,y+ankle*cos(pitch)+.062*sin(pitch),z+cos(turn)*length);
  const L=front?.491:.496,R=front?.471:.476;
  // The scapula travels with the stride. Near contact, take the load
  // through the straightened limb instead of buckling the knee.
  const reach=H.z-S.z;
  S.z+=clamp(reach*.35,-.173,.173);
  const plane=(H.x-S.x)**2+(H.z-S.z)**2;
  const full=H.y+Math.sqrt(max(.246,(L+R-.003)**2-plane));
  const support=1.-smooth(.249,.576,H.y);
  S.y+=clamp(full-S.y,-.176,.134)*support;
  S.y=min(S.y,full);
  D.copy(H).sub(S);
  let d=D.length();D.normalize();
  const a=(L*L-R*R+d*d)/(2*d);
  const h=Math.sqrt(max(.000005,L*L-a*a));
  P.set(.067*side,0,sign);P.addScaledVector(D,-P.dot(D)).normalize();
  E.copy(S).addScaledVector(D,a).addScaledVector(P,h);
  segment(3+i,S,E,L,front?.065:-.158);
  segment(7+i,E,H,R,front?-.068:.165);
  const offset=(.352-ankle)*sin(pitch);
  bone(11+i,-1,H.x+sin(turn)*offset,H.y+(.352-ankle)*cos(pitch),H.z+cos(turn)*offset,pitch,turn);
 }
 function localPoint(part,x,y,z){
  inv.copy(root).invert().multiply(joints[part]);
  return actual.set(x,y,z).applyMatrix4(inv);
 }
 function relativePoint(part,x,y,z){
  inv.copy(joints[part]).invert();
  return actual.set(x,y,z).applyMatrix4(inv);
 }
 return {bone,begin,reach,leg,hoof,localPoint,relativePoint};
}
const temp=new T.Vector3();
// Fore knees and rear hocks bend in opposite directions. Solve the two upper segments
// toward a planted hoof in the stance phase and toward a lifted fetlock during recovery.
function canter(cycle,moving){
 return 1.19+moving*(-.085+.037*cos(cycle+.567)+.021*cos(2*cycle-.573));
}
export function horsePose(pose,actor,t,m){
 const {bone,hoof}=pose;
 const moving=m.horse,d=m.cycle;
 const sway=sin(phase(t,17)+actor.seed),pitch=-moving*.058*sin(d);
 const body=canter(d,moving)+.007*sway;
 bone(0,-1,0,body,0,pitch,0,.009*sway);
 const startled=moving?0:warning(t,m.point);
 const nose=(1-moving)*smooth(-.31,.893,sin(phase(t,11)+actor.seed*3))*(1-startled);
 const toss=(1-moving)*smooth(.672,.983,sin(phase(t,27)+actor.seed))*(1-nose);
 const neck=mix(.074*sway+moving*(.247+.112*sin(d+.193))-.166*toss,.677,nose)-startled*.146;
 const chew=.024*sin(phase(t,143)+actor.seed);
 bone(1,0,0,.124,.532,neck,.061*sway+.045*nose,0);
 bone(2,1,0,.664,.26,mix(.061+.094*sway+moving*(-.242+.061*cos(d))+.16*toss,.161+chew,nose),.073*sin(phase(t,29)+actor.seed));
 for(let i=0;i<4;i++){
  if(moving){
   hoof(i,hoofTarget(actor,m,i,motion));
  }else{
   const paw=phase(t,9)+actor.seed*2.9;
   const pawing=i===actor.id%2?smooth(.22,.95,sin(paw)):0;
   const height=.12*pawing*(.5+.5*sin(paw*6));
   const side=signAxes[i%2];
   hoof(i,{x:side*.204,y:.006+height,z:(i<2?.582:-.573)+side*.047+.138*pawing*cos(paw*6)+.062,turn:0,pitch:.34*height});
  }
 }
 let swish=.486*sin(phase(t,81)+actor.seed)*smooth(.31,.98,cos(phase(t,15)+actor.seed));
 bone(15,0,0,.183,-.869,.169*sway+moving*.416+abs(swish)*.177,.127*sway,.261*sway+swish);
}
export function humanPose(pose,actor,t,m,danger,lights){
 const {bone,reach}=pose;
 const {seed,size,pace,role,style,lamp,standard,carry}=actor;
 const {cycle,walk,speed}=m;
 let sway=sin(phase(t,pace)+seed),small=sin(phase(t,18)+seed*2.419),tick=sin(phase(t,55)+seed);
 let wave=sin(cycle),step=cos(cycle),ride=style==='ride',rest=style==='sleep';
 const sitting=style==='eat'||style==='sit'||style==='pray';
 const carryLoad=style==='carry'||carry;
 const diner=style==='eat'?interruption(actor,t):null;
 if(diner)danger=diner.strength;
 // Break up the wave of ducking along a rank. Each person has a
 // consistent response rather than changing their timing every frame.
 if(actor.band||style==='watch')danger*=.734+.26*sin(12.227*seed);
 let kneel=style==='kneel',lean=.038+.024*sway+.179*walk+.195*danger;
 let hip=.928+walk*(-.075+.051*cos(2*cycle-TAU*stanceTime(m)))-.082*danger+.004*small;
 if(actor.treads){hip=.832-.054*walk+.021*cos(2*cycle);lean+=.051}
 if(sitting){hip=.547;lean=.083+.043*sway+.094*danger}
 if(diner)lean+=.062*small+.052*sin(seed*2.39)+(.024+.142*sin(seed*32))*danger;
 if(kneel){hip=.523;lean=.235}
 if(ride){hip=canter(cycle,1)+.552+.034*cos(cycle*2);lean=.433+.103*cos(cycle-.286)}
 const mobileLegs=(actor.band&&!ride)||actor.route;
 const observing=mobileLegs||style==='watch'||ride||actor.camp;
 const gaze=observing?attention(actor,m,t):null;
 const recoil=gaze?.recoil||0;
 const startle=gaze?.flinch||0,run=smooth(1.32,3.14,speed);
 const exertion=walk*(.92+.08*sin(4*seed));
 const beat=cycle-PI*stanceTime(m);
 const load=exertion*cos(beat);
 const breath=sin(phase(t,19+actor.id%12)+3*seed)+.39*cos(phase(t,43)+seed);
 if(observing){
  if(!ride)hip-=.115*startle+.006*breath;
  lean+=.22*startle+.031*breath+walk*(.031*cos(2*beat-.38)-.066*(1-run));
  if(carryLoad)lean-=.081*walk;
 }
 let left,right;
 if(mobileLegs){
  left=footTarget(actor,m,0,motion);right=footTarget(actor,m,1,motion);
  for(const foot of [left,right]){
   const distance2=(abs(foot.x)-.107)**2+foot.z**2;
   const limit=foot.y+Math.sqrt(max(.431,.843**2-distance2));
   // Bend at the pelvis on a long downhill stride. Round the minimum to
   // avoid a visible hitch where the supporting leg changes.
   hip=min(hip,limit)-.0045*clamp(1-abs(hip-limit)/.045)**2;
  }
 }
 const meeting=actor.court!==undefined?counsel(actor,t):null;
 const hand=role==='king'?decreeHand(size,t):null;
 if(style==='council')lean=.245+.057*small+.127*danger-.147*meeting.attention+.054*meeting.focus;
 if(hand)lean=mix(lean,.475+.012*small,hand.reach);
 if(style==='chop')lean=.167+.096*tick;
 const roll=sin(phase(t,68)+seed);
 if(style==='plead')lean=.166+.044*small+.105*danger;
 if(style==='roll')lean=.33+.157*roll;
 if(style==='grind')lean=.273-.038*tick;
 if(style==='tend')lean=.167+.083*small;
 if(style==='stir')lean=.181+.042*tick;
 const blow=mod(t,1.25),lift=smooth(.171,.914,blow)*(1-smooth(.926,1.25,blow)**2)+.123*sin(PI*clamp(blow/.194));
 if(style==='smith')lean=.307-.323*lift;
 const decree=style==='council'?meeting.speaking*(.767+.239*small):0;
 const drink=style==='eat'||style==='toast'?smooth(.145,.974,sin(phase(t,actor.id%4+10)+seed*3.71))*(1-(diner?.strength||0))*(1-startle)*(1-(gaze?.focus||0)):0;
 const call=style==='call'?smooth(-.136,.857,sin(phase(t,15)+seed)):0;
 if(style==='warm')lean=.215+.108*small-.18*startle;
 if(style==='call')lean=.043+.096*call;
 lean-=.198*recoil;
 if(rest){hip=.113;lean=.018+.013*restingBreath(role==='page',t)}
 let twist=.058*small+.108*exertion*sin(beat+.351)+.036*load;
 if(observing)twist+=.243*gaze.yaw+.051*breath-.135*startle;
 if(gaze?.stone){
  twist+=.191*gaze.follow*gaze.yaw;
  lean-=.131*gaze.follow;
 }
 if(diner)twist+=.188*diner.turn+.114*sway*(1-drink);
 if(meeting)twist+=.246*meeting.look;
 if(hand)twist*=1-hand.reach;
 if(rest)twist=.014*sway;
 const balance=observing&&!ride?.018*small*(1-walk)+.019*load:0;
 bone(0,-1,balance,hip,rest?-.04:0,rest?-PI/2:0,-.38*twist-.038*exertion*sin(beat),.014*sway-.026*load);
 bone(1,0,0,.019,0,lean,twist,.021*small+.058*load+.039*startle);
 let pitch=.05+.067*sway+.118*danger;
 if(actor.treads&&lamp){
  // Glance toward the next landing before returning to the narrow steps.
  const up=smooth(16.471,21.989,m.tread)*(1.-smooth(25.731,29.516,m.tread));
  pitch+=walk*(m.sign>0?-.076-.427*up:.193);
 }
 if(style==='plead')pitch=-.264+.043*sway-.065*small;
 if(style==='pray'||kneel)pitch=.296+.126*small;
 if(style==='council'||style==='chop'||style==='smith'||style==='roll'||style==='grind'||style==='music'||style==='stir')pitch=.248+.064*tick;
 if(style==='council')pitch-=.238*decree;
 if(style==='eat'||style==='toast')pitch-=drink*(actor.food?.126:.248);
 if(style==='warm')pitch=.253+.083*tick;
 if(style==='tend')pitch=.04+.133*small-.162*danger;
 if(style==='call')pitch=-.116-.237*call;
 if(style==='roll')pitch=.091+.052*tick-.136*smooth(.26,.957,sway);
 if(style==='watch')pitch=-.144+.135*small-.213*danger;
 if(ride)pitch=-.193;
 if(rest)pitch=.014+.01*sway;
 let turn=(.256+.079*small)*sway*(1-.83*walk)+.157*danger;
 if(rest)turn=(role==='page'?-.322:.264)+.019*small;
 if(meeting){
  const {attention,focus,look}=meeting;
  turn=.783*look+(.091*sway+.073*small)*(1-.75*focus);
  pitch=mix(.26+.04*tick,.013-lean*.57+.047*sway,attention);
  pitch+=.089*focus+.034*decree*tick;
 }
 if(diner){
  turn=turn*(1.-.97*drink)+.824*diner.turn+.336*small*(1-drink)*(1-danger);
  pitch+=mix(.074*small+.108,.11-.159*sin(3*seed),danger)*(1-drink);
 }
 if(style==='toast')turn*=1.-.94*drink;
 if(style==='call')turn+=.69*sway*(1-call);
 if(observing){
  pitch+=gaze.nod-.17*walk-.039*breath+.259*startle-.075*danger;
  turn+=gaze.yaw*.81-.063*exertion*sin(beat)+.109*startle;
 }
 // Keep both pupils on a small moving target as the torso and shoulders
 // go through their own motion. The eyes take up the last few degrees.
 const neck=knight.has(role)?.489:rest?.539:role==='prisoner'?.491:role==='king'||role==='bishop'?.527:.51;
 let focus=0,target;
 actor.eyeX=0;actor.eyeY=0;actor.fixation=0;
 if(gaze?.stone){
  target=gaze.stone;focus=gaze.follow;
 }else if(actor.bedside&&t>47.401&&t<50.714){
  target=actor.bedside;
  focus=smooth(47.582,48.271,t)*(1.-smooth(49.456,50.714,t));
 }else if(style==='smith'){
  target=[actor.p[0]+.222,actor.p[1]+strike,actor.p[2]+.719];
  focus=.963;
 }else if(meeting&&meeting.focus>.0001){
  const token=playCounter(t),seat=court[actor.court];
  target=[actor.p[0]-seat[1]+token.x,actor.p[1]+1.116,actor.p[2]-seat[2]+court[0][2]+token.z];
  focus=meeting.focus;
 }
 if(target){
  const p=pose.relativePoint(1,...target);
  const x=p.x,y=p.y-neck,z=p.z-.017,R=hypot(x,z);
  const nod=atan2(-y,R)+Math.asin(clamp(.139/hypot(R,y),-.77,.77));
  const azimuth=atan2(x,z);
  const down=gaze?.stone?clamp(nod+.113+.027*tick,-.749,.466):clamp(nod-.179+.024*tick,-.473,.679);
  pitch=mix(pitch,down,focus);
  turn=mix(turn,clamp(.889*azimuth+.027*small,-1.161,1.161),focus);
 }
 // A watchman's padded collar sits inside the raised shoulders. The
 // base of his mail coif also follows this rest transform in the shader.
 const weighted=knight.has(role);
 if(weighted)pitch=clamp(pitch,-.826,.591);
 bone(2,1,0,neck,.017,pitch,turn,rest?.041:observing?-.038*load+.023*small-.106*startle:.012*sway);
 if(meeting&&meeting.attention>.01){
  // A saccade lands before the shoulders have finished turning. Transition
  // quickly between the map and a speaker, not through the empty glass.
  const peer=[actor.p[0]+meeting.peerX,actor.p[1]+1.56,actor.p[2]+meeting.peerZ];
  const weight=smooth(.373,.714,meeting.attention);
  if(target)target=lerp3(target,peer,weight);
  else target=peer;
  focus=max(focus,weight*.964);
 }
 if(gaze?.stone)focus=gaze.eyes;
 // The eyes lead the turn towards the sleeping page by a fraction
 // of a second. Keep the tray horizontal while the head turns.
 if(actor.bedside&&target)focus=smooth(47.401,47.519,t)*(1.-smooth(49.456,50.021,t));
 if(target){
  const p=pose.relativePoint(2,...target);
  const d=max(.26,hypot(p.x,p.y-.138,p.z-.084));
  actor.eyeX=focus*clamp(-2.39*p.x/d,-.651,.651);
  actor.eyeY=focus*clamp(-2.33*(p.y-.138)/d,gaze?.stone?-.351:-.49,.567);
  actor.fixation=focus;
 }else if(observing){
  actor.eyeX=-.352*gaze.yaw+.074*small;
  actor.eyeY=.429*gaze.nod+.039*tick;
  actor.fixation=clamp(.297+.641*gaze.focus);
 }else if(style==='plead'){
  actor.eyeX=-.41*small-.132;
  actor.eyeY=-.211+.124*sway;
  actor.fixation=.684;
 }else if(style==='roll'||style==='grind'||style==='stir'||style==='pray'||style==='kneel'){
  actor.eyeX=.146*sway;actor.eyeY=.482+.082*small;
  actor.fixation=.87;
 }
 bone(13,1,0,.451,-.105,.031+.107*walk-.239*ride+.071*tick,0,.035*small);
 for(let i=0;i<2;i++){
  const s=signAxes[i];
  let swing=s*exertion*sin(beat-.205);
  let ax=.059+swing*(.397+.202*run)+.087*small+.024*sway,az=s*(.154+.019*sway),elbow=-.306-exertion*(.149+.467*run)+.093*tick+.181*swing,ey=.07*swing;
  if(observing){
   az+=s*(.053*exertion+.21*startle);
   ax-=.344*startle;elbow-=.272*startle;
  }
  if(knight.has(role)&&!sitting&&i===0){ax=-.164+.112*sway+.161*swing-.373*startle;elbow=-.864+.093*small-.248*startle;az=-.164-.071*startle}
  if(style==='bless'||style==='plead'||kneel||style==='pray') {
   ax=-.693-.212*small;elbow=-1.449+.143*sway;az=-s*.311;
   if(style==='plead'||style==='bless'){ax-=.47+.36*sway;az=s*.724}
  }
  if(style==='music'){ax=i===0?-1.07:-.049;elbow=i===0?-1.342:-1.193-.254*tick;az=i===0?-.41:-.31}
  if(carryLoad||ride){ax=-.493;elbow=ride?-.69:-1.17;az=-s*.074}
  if(ride){ax+=.124*sin(cycle+.42)-.061*sway;elbow+=.168*cos(cycle+.13)-.077*small}
  if((lamp||standard)&&i===1){ax=-.37;elbow=-1.194;az=.096}
  if(style==='sit'){ax=-.241;elbow=-1.032;az=-s*.08}
  if(rest){ax=.066;elbow=-.176;az=.032*s}
  if(!carryLoad&&!ride&&!rest&&style!=='smith'&&!standard&&!lamp) {
   ax-=.736*danger;elbow-=.392*danger;
  }
  bone(3+i,1,s*.216,.397,0,ax,ey,az);
  bone(5+i,3+i,0,-.306,0,elbow);
  if(mobileLegs){
   pose.leg(i,i?right:left);
   continue;
  }
  let hipSide=s*.053,foot=0;
  const bend=Math.acos(clamp(Math.hypot(.074,hip-.105)/.846,.01,.9996));
  let leg=-atan2(s*.074,hip-.105)-bend,shin=2*bend;
  foot=-leg-shin;
  if(sitting){leg=-1.453;shin=1.489;foot=-.05;hipSide=.132*s}
  if(kneel){leg=-.14;shin=1.783;foot=-.086}
  if(ride){leg=-1.048;hipSide=s*.846;shin=1.281;foot=-.144}
  if(rest){leg=-.071;shin=.144;foot=.611;hipSide=s*.017}
  bone(7+i,0,s*.107,0,0,leg,0,hipSide);
  bone(9+i,7+i,0,-.423,0,shin);
  bone(11+i,9+i,0,-.423,0,foot);
 }
 if(style==='council'){
  const king=role==='king',prelate=role==='bishop';
  let urge=decree*(1.-danger);
  // The councillors follow the king's gesture, then lean back over the map.
  const table=(.986+(king?0:.01))/size;
  if(king){
   // The near edge is 423 mm ahead, with the tabletop slightly
   // below the chart. Keep the fingers planted as he leans and turns.
   reach(0,-.246/size,.927/size+.067,.389/size,13,0,-.108,0,.279);
   const f=hand.reach;
   // The hand opens as it reaches the counter. The thumb turns inward
   // on the way back. Let the elbow move back before the wrist settles.
   actor.bend=(1-f)*(.811-.288*urge+.107*small);
   reach(1,mix(.284+.047*sway-.057*urge,hand.x,f),mix(table+.122+.212*urge,hand.y,f),
    mix(.448+.055*urge,hand.z,f),14,mix(-1.121-.222*urge,hand.angle,f),
    (-.381-.084*sway)*(1-f),(-.217-.171*urge)*(1-f),.314);
   const marker=playCounter(t);
   bone(15,-1,marker.x/size,.946/size,marker.z/size);
  }else if(actor.dispatch){
   const lift=urge*(.833+.163*tick),sweep=.086*meeting.look;
   bone(14,-1,.019+.032*sway+sweep,1.077+.157*lift+.011*small,
     .361+.071*lift-.029*danger,-.169+.232*lift,.076+.09*small+sweep,.111+.217*lift+.054*sway);
   for(let i=0;i<2;i++){
    const p=pose.localPoint(14,(i?1:-1)*.126,-.024,-.032);
    reach(i,p.x,p.y,p.z,0,0,0,0,.175);
   }
  }else if(prelate){
   reach(0,-.071,1.115+.161*urge,.263+.072*urge);
   reach(1,.009,1.061+.143*urge,.251+.065*urge);
  }else{
   reach(0,-.193-.075*small,table+.08+.157*urge,.492+.013*sway);
   reach(1,.196-.204*urge,table+.058+.162*urge,.463+.116*urge);
  }
 }
 if(style==='smith')swing(reach,size,lift,small);
 if(style==='eat'){
  // Register the bare fingertips to the actual edge, even when
  // the stool is oblique to the board. Some guests brace as the
  // stone hits. Others lift that hand to shield their face.
  const C=cos(actor.a),S=sin(actor.a),side=C>0?1:-1;
  const shield=smooth(.017,.81,cos(seed*8))*danger;
  const dx=-side*(.272+.048*sin(seed*3.93));
  const dz=15.803-side*(.8455+.041+.017*cos(7*seed))-actor.p[2];
  const u=(C*dx-S*dz)/size,v=(S*dx+C*dz)/size;
  const a=(side>0?0:PI)-actor.a+.117*sin(7*seed);
  reach(0,u-.033*shield,.858/size+.067+.232*shield,v-.089*shield,13,
   -.516*shield,a+.181*shield,-.289*shield,.321);
  raiseCup(pose,actor,drink,small,sway,danger,diner.turn);
 }
 if(style==='chop'){
  reach(0,-.141,1.001/size+.025*sway,.476);
  reach(1,.069+.028*small,(1.003+.121*(1+sin(phase(t,98)+seed)))/size,.469+.067*tick);
 }
 if(style==='toast')raiseCup(pose,actor,drink,tick,sway,0,0);
 if(style==='warm'){
  let rub=smooth(.16,.876,small);
  for(let i=0;i<2;i++){
   const s=i?1:-1;
   reach(i,s*mix(.203+.053*tick,.052,rub),1.111+.095*small+.066*s*tick*rub+.16*startle,.574-.134*rub+.039*s*sway-.26*startle);
  }
 }
 if(actor.blaze&&style==='watch'){
  reach(1,.297-.313*recoil,1.064+.511*recoil+.034*small,.282+.105*recoil+.048*sway);
 }
 if(style==='call'){
  reach(1,.337+call*(.073+.169*tick),1.011+call*.794,.316+.014*small,0,0,0,0,.43);
 }
 if(style==='plead'){
  // The fingertips wrap around two stationary bars while the shoulders
  // lean and turn. One hand slides down slightly as the grip changes.
  for(let i=0;i<2;i++){
   const h=i?1.567+.018*tick:1.398+.073*small;
   const side=i?1:-1,z=actor.gate-actor.p[2];
   reach(i,side*(actor.bar+.039*ironScale)/size,h/size,(z-.081*ironScale)/size,0,0,0,0,.109);
   bone(i?14:15,-1,side*actor.bar/size,h/size,z/size);
  }
 }
 if(style==='roll'){
  const {y,z,turn}=knead(actor,roll);
  for(let i=0;i<2;i++)reach(i,(i?1:-1)*pastry.grip/size,y+.039/size,z-.081/size,0,0,0,0,.241);
  bone(14,-1,0,y,z);
  bone(15,-1,0,y,z,turn);
 }
 if(style==='grind'){
  let q=phase(t,73)+seed;
  reach(0,-.153/size,1.137/size,.517/size);
  reach(1,.042+.042*sin(q),1.308/size+.054*cos(q*2),(.581+.039*cos(q))/size,14,1.318+.118*cos(q),.291*sin(q),-.322);
 }
 if(style==='stir'){
  let q=phase(t,28)+seed;
  // Through the stew, just beneath the surface of the suspended pan.
  const slope=.446+.044*cos(q),dir=.097*sin(q);
  const y=.937/size+.894*sin(slope),z=(1.377+.091*cos(q))/size-.894*cos(slope)*cos(dir),x=.104*sin(q)-.894*cos(slope)*sin(dir);
  reach(0,x-.176*sin(dir),y+.176*sin(slope),z-.176*cos(slope),15,slope,dir,0);
  reach(1,x,y,z,14,slope,dir,0);
 }
 if(style==='music'){
  // Fingering follows the neck while the plucking hand crosses each course.
  let fret=.44+.205*sin(phase(t,25)+seed);
  let left=pose.localPoint(1,-.032-.425*fret,.328+.532*fret,.292);
  reach(0,left.x,left.y,left.z,0,0,0,0,.41);
  let right=pose.localPoint(1,.081+.043*sin(phase(t,128)),.183+.043*sin(phase(t,128)),.375);
  reach(1,right.x,right.y,right.z,0,0,0,0,.373);
 }
 if(knight.has(role))bone(15,5,0,-.207,0,.948+.071*wave*walk,.021,-.185);
 if(ride){
  for(let i=0;i<2;i++)reach(i,(i?1:-1)*.284,hip+.122+.033*sin(cycle),.409+.025*sway);
 }
 if(carryLoad){
  bone(14,1,0,.063,.399,-lean+.019,0,0);
  for(let i=0;i<2;i++){
   const side=i?1:-1;
   const palm=pose.localPoint(14,side*(role==='maid'?.276:.287),role==='maid'?-.053:-.051,role==='maid'?-.111:-.095);
   reach(i,palm.x,palm.y,palm.z,0,0,0,0,.059);
  }
 }
 if(style==='tend'){
  // Lift the enclosed lamp to check the horses. Break up and lay down
  // the bundle of straw on the far side of the rail with the other hand.
  const raise=smooth(-.566,.857,sin(phase(t,12)+seed));
  // The fingers curl around a horizontal grip. Limit the lift to a
  // reachable arc before placing the flame, cage and wrist together.
  const shoulder=pose.localPoint(1,-.216,.397,0);
  const u=shoulder.x,v=shoulder.y,w=shoulder.z;
  const x=-.712+.032*sway,y=1.631+.191*raise,z=.301+.042*small;
  const pitch=.066*sway,yaw=.24*small,roll=-.039-.057*tick;
  bone(15,-1,x,y,z,pitch,yaw,roll);
  const wrist=pose.localPoint(15,...bailWrist);
  const dx=wrist.x-u,dy=wrist.y-v,dz=wrist.z-w;
  const shorten=max(0,1.-.588/hypot(dx,dy,dz));
  bone(15,-1,x-shorten*dx,y-shorten*dy,z-shorten*dz,pitch,yaw,roll);
  reach(0,wrist.x-shorten*dx,wrist.y-shorten*dy,wrist.z-shorten*dz,0,0,0,0,-1.86);
  const brush=sin(phase(t,42)+seed);
  reach(1,.084-.124*sway,1.246/size+.055*brush,.613+.063*small,14,.147+.273*brush,.349*small,.028);
  lights.push({p:temp.set(0,-.408,0).applyMatrix4(joints[15]).toArray(),axis:temp.set(0,1,0).transformDirection(joints[15]).toArray(),seed,power:.594,enclosed:true});
 }else if(lamp||standard){
  const shoulder=pose.localPoint(1,.216,.397,0);
  const x=shoulder.x+.161+.023*small,y=shoulder.y-.203-.036*wave,z=shoulder.z+.368+.028*tick;
  if(role==='runner'&&lamp){
   // Draw the shaft upright near a newel or a wall bracket. The butt
   // must clear the rising treads in front of a climbing messenger.
   const close=actor.treads?1.:1.-smooth(-2.418,-1.526,m.point[0]);
   const pivot=actor.treads?1.-smooth(.061,1.536,min(m.tread,actor.route.length-1-m.tread)):0;
   const tx=mix(x,.262+.017*small-.076*pivot,close);
   const ty=mix(y,shoulder.y-.051-.02*wave-.092*pivot,close);
   const tz=mix(z,.389+.018*tick-.128*pivot,close);
   bone(14,-1,tx,ty,tz,mix(.118,.01,close)+.029*tick,0,mix(-.196,actor.treads?.056:.169,close)+.031*wave);
   const grip=pose.localPoint(14,.039*ironScale,0,-.081*ironScale);
   reach(1,grip.x,grip.y,grip.z);
  }else reach(1,x,y,z,14,.118+.036*tick,0,-.196+.046*wave);
  if(lamp)lights.push({p:temp.set(0,wick,0).applyMatrix4(joints[14]).toArray(),seed,power:.82});
 }
}

function speech(a,t){
 const {style,seed,id}=a;
 let urge=0;
 if(style==='council')urge=counsel(a,t).speaking;
 if(style==='call')urge=smooth(-.136,.857,sin(phase(t,15)+seed));
 if(style==='eat'||style==='toast')urge=1-smooth(-.37,.21,sin(phase(t,id%4+10)+seed*3.71));
 if(style==='pray'||style==='plead')urge=.54;
 if(style==='watch'||style==='march')urge=smooth(.59,.953,sin(phase(t,9+id%6)+seed))*.814;
 if(!urge)return 0;
 return urge*smooth(-.54,.8,sin(phase(t,49)+seed)*.55+.47)*(
   .41+.23*cos(phase(t,226)+seed)+.12*sin(phase(t,283))+.09*sin(phase(t,137)+seed));
}
function contactShadows(pipe,count){
 const g=new T.InstancedBufferGeometry(),base=new T.PlaneGeometry(1,1);
 g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
 const points=new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage);
 const dim=new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('foot',points);g.setAttribute('extent',dim);
 const mat=new T.ShaderMaterial({
  glslVersion:T.GLSL3,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`in vec4 foot,extent;out vec2 tex;
   void main(){
    tex=uv*2.-1.;
    float c=cos(foot.w),s=sin(foot.w);
    vec2 st=position.xy*extent.xy;
    vec3 q=vec3(c*st.x+s*st.y,0.,c*st.y-s*st.x);
    q.y=.036+dot(q.xz,extent.zw);
    gl_Position=projectionMatrix*viewMatrix*vec4(foot.xyz+q,1.);
   }`,
  fragmentShader:`in vec2 tex;out vec4 fragColor;
   void main(){fragColor=vec4(.004,.002,.001,.6*pow(max(0.,1.-dot(tex,tex)),2.6));}`
 });
 let mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=3;pipe.fx.add(mesh);let i=0;
 mesh.layers.set(2);
 return {
  add(p,a,horse,slopeX=0,slopeZ=0){
   points.setXYZW(i,...p,a);dim.setXYZW(i,horse?1.514:1.114,horse?3.27:1.319,slopeX,slopeZ);i++;
  },
  commit(){g.instanceCount=i;i=0;points.needsUpdate=true;dim.needsUpdate=true}
 };
}
function groupFor(pipe,group,uniforms,rich,source=null,profile=false) {
 const agent=group[0],count=group.length;
 const base=source||(agent.role==='horse'?horseModel(agent,rich,!!pipe.equine):humanModel(agent,rich,pipe.head));
 let g=new T.InstancedBufferGeometry();
 if(source)g.setIndex(profile?base.userData.profile:base.userData.middle);else g.index=base.index;
 for(let key of Object.keys(base.attributes))g.setAttribute(key,base.attributes[key]);
 const data=new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('personData',data);g.instanceCount=0;
 let m=new T.Mesh(g);m.frustumCulled=false;
 // Keep *every* actor in the moon shadow map. The small silhouette there
 // can use the lighter model even for a close camera. Each of the
 // cropped interior lamps uses the same silhouettes as the middle distance.
 let sunGeo=null;
 if(!rich){
  sunGeo=new T.InstancedBufferGeometry();sunGeo.index=base.index;
  for(let key of Object.keys(base.attributes))sunGeo.setAttribute(key,base.attributes[key]);
  const ids=new T.InstancedBufferAttribute(new Float32Array(4*count),4);
  group.forEach((a,i)=>ids.setXYZW(i,a.id,+(a.role==='horse'),0,0));
  sunGeo.setAttribute('personData',ids);sunGeo.instanceCount=count;
 }
 pipe.addSolid(g,{PEOPLE:1},uniforms,m,true,rich&&!profile&&(source||!base.userData.middle)?group:null,sunGeo);
 return {g,data,mesh:m,base};
}
export function cast(w,pipe) {
 const actors=w.cast,n=actors.length;
 const bones=new Float32Array(n*16*12),dyes=new Uint8Array(n*7*4);
 w.transforms=bones;
 const poseTex=new T.DataTexture(bones,16*3,n,T.RGBAFormat,T.FloatType);
 const dyeTex=new T.DataTexture(dyes,7,n,T.RGBAFormat,T.UnsignedByteType);
 const uniforms={bones:{value:poseTex},dyes:{value:dyeTex}};
 const groups=new Map(),r=random(7133),shadow=contactShadows(pipe,n);
 const pose=poseWriter(bones),{bone,begin}=pose;
 actors.forEach((a,i)=>{
  init(a,i,dyes,r);
  const id=[a.role,a.style,a.outfit,+!!a.food,+!!a.carry,+!!a.lamp,+!!a.standard,+!!a.veteran].join('-');
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(a);
 });
 const heads=installHeads(pipe,actors,uniforms);
 const herd=mount(pipe,actors,uniforms);
 const batches=[];
 for(let group of groups.values()){
  const near=groupFor(pipe,group,uniforms,true);
  const mid=near.base.userData.middle?groupFor(pipe,group,uniforms,true,near.base):null;
  const profile=near.base.userData.profile?groupFor(pipe,group,uniforms,true,near.base,true):null;
  delete near.base.userData.middle;
  delete near.base.userData.profile;
  const far=groupFor(pipe,group,uniforms,false);
  const boxes=group[0].role==='horse'?null:fitting(near.base);
  batches.push({near,mid,far,profile,group,boxes,levels:[near,profile,mid,far].filter(Boolean)});
 }
 dyeTex.needsUpdate=true;
 const frustum=new T.Frustum(),expanded=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere();
 return t=>{
  const lights=[],eye=pipe.camera.position;
  const camera=pipe.camera;
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const zoom=clamp(.509525/Math.tan(camera.fov*Math.PI/360),.879,2.31);
  const portrait=(pipe.mobile?8.83:12.91)*zoom;
  const outer=34*Math.min(pipe.film?1.823:1.235,zoom);
  const detail=(pipe.film?8.767:pipe.mobile?2.931:3.471)*zoom;
  // At 1080p a face measures about 38 pixels at the second break.
  // The offline camera keeps the denser expression mesh through it.
  const faceMid=(pipe.film?Infinity:pipe.mobile?5.19:6.72)*zoom;
  const faceNear=(pipe.mobile?2.633:3.06)*zoom;
  const inside=pipe.indoors?.();
  const observer=pipe.raw||camera.userData.opening?-2:observerChamber(eye.x,eye.y,eye.z);
  let planes=frustum.planes;
  if(!inside){
   vp.copy(camera.projectionMatrix);
   vp.elements[0]*=.9;vp.elements[5]*=.9;
   planes=expanded.setFromProjectionMatrix(vp.multiply(camera.matrixWorldInverse)).planes;
  }
  for(const {near,mid,far,profile,group,boxes,levels} of batches) {
   for(let b of levels)b.g.instanceCount=0;
   for(let actor of group) {
    const movement=motion(actor,t),p=movement.point,horse=actor.role==='horse';
    let d=(p[0]-eye.x)**2+(p[1]-eye.y)**2+(p[2]-eye.z)**2;
    bounds.center.set(p[0],p[1]+1,p[2]);
    bounds.radius=actor.standard?3.68:horse?2.593:actor.style==='ride'?2.261:actor.style==='sleep'?2.54:1.764;
    let visible=frustum.intersectsSphere(bounds);
    if(!inside&&!visible&&p[1]>-2){
     // Reflect position across the moat to test the mirrored camera too.
     bounds.center.y*=-1;
     visible=expanded.intersectsSphere(bounds);
    }
    begin(actor,p,movement.angle);
    if(horse)horsePose(pose,actor,t,movement);
    else humanPose(pose,actor,t,movement,warning(t,p),lights);
    const place=actor.band?-1:chamber(p[0],p[1]+.62,p[2]);
    const inSight=observer===-2||shareRoom(observer,eye,place,p,horse);
    if(visible&&inSight&&!(inside&&actor.band)){
     const range=actor.role==='cook'||actor.role==='smith'||actor.role==='maid'||actor.style==='ride'||horse?
      Math.max(detail,4.39*zoom):detail;
     const batch=d>outer**2?far:mid&&d>portrait**2?mid:profile&&d>range**2&&actor.role!=='king'&&!pipe.allDetail?profile:near;
     const full=batch===near,faces=(full||batch===profile)&&!horse;
     const mouth=faces?speech(actor,t):0;
     const offset=actor.id*192;
     if(faces&&(pipe.raw||onFilm(portraitBox,bones,offset,planes,!inside))){
      const facialDetail=pipe.film||actor.role==='king'?full:d<faceNear*faceNear;
      heads?.add(actor,mouth,facialDetail,d>faceMid*faceMid);
     }
     if(!boxes||pipe.raw||batch===far||bodyVisible(boxes,bones,offset,planes,!inside)){
      batch.data.setXYZW(batch.g.instanceCount++,actor.id,+horse,actor.bend?-actor.bend:+(actor.style==='sleep'),mouth);
     }
     if(horse&&batch===near)herd?.add(actor);
    }
    if(!['sleep','ride'].includes(actor.style)&&!actor.stairs){
     if(actor.band){
      const x=p[0],z=p[2];
      shadow.add(p,movement.angle,horse,terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5));
     }else shadow.add(p,movement.angle,horse);
    }
   }
   for(let b of levels){
    b.mesh.visible=b.g.instanceCount>0;
    if(b.mesh.visible)b.data.needsUpdate=true;
   }
  }
  heads?.commit();herd?.commit();shadow.commit();
  poseTex.needsUpdate=true;
  return lights;
 };
}
