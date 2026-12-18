import {M,C} from './mesh.js';
import {PI,TAU,cos,sin,mix,smooth,tint,random} from './math.js';
import {barRadius,ironScale} from './palm.js';
import {turn,edging} from './setting.js';

// The drinking bowl has a spherical interior. The intersection with
// a horizontal plane is a disk of constant radius in any attitude.
// This makes the wine meet the inside wall at every angle of the sip.
const drop=.022,R=.064,centre=.142;
const disc=Math.sqrt(R*R-drop*drop);
export const rimHeight=centre+drop,rimWidth=disc+.0028,sipAngle=2*Math.atan(drop/disc);
export const wineLevel=`
  if(fabric==113){
   vec3 up=normalize(b[1].xyz);
   // Project the local disk into the free surface by the shortest
   // rotation between the stem and gravity. The axial offset fixes volume.
   vec3 arm=cross(vec3(0.,1.,0.),up);
   vec3 r=p-vec3(0.,${centre},0.);
   vec3 turn=cross(arm,r);
   p+=turn+cross(arm,turn)/(1.+up.y);
   N=up;
  }
`;

export function chalice(g,fine){
 const n=fine?36:14;
 const dark=0x645043,alloy=0x987343,light=0xe6b36b;
 g.mark(14);
 const stem=[[-.08,.052],[-.077,.058],[-.072,.058],[-.067,.053],[-.063,.044],[-.058,.039],
  [-.054,.027],[-.05,.026],[-.047,barRadius],[.059,barRadius],[.064,.025],
  [.07,.032],[.078,.031],[.083,.037]];
 for(let j=0;j<=12;j++){
  const t=-1.032+1.385*j/12;
  stem.push([centre+.067*sin(t),.067*cos(t)]);
 }
 stem.push([rimHeight,disc]);
 for(let j=1;j<=12;j++){
  const t=mix(Math.asin(drop/R),-PI*.5,j/12);
  stem.push([centre+R*sin(t),Math.max(.0001,R*cos(t))]);
 }
 turn(g,stem,n,alloy,M.wrought);
 g.cyl(0,-.079,0,.052,.052,.002,dark,M.wrought,n);
 edging(g,rimHeight,rimWidth,.00295,light,M.gold,n);
 edging(g,.14,.067,.0019,light,M.gold,n);
 edging(g,.073,.032,.00269,C.brass,M.gold,n);
 if(fine){
  for(const [y,r,t] of [[-.075,.057,.002],[-.063,.045,.0019],[-.049,.025,.0017],
   [.064,.025,.0018],[.082,.036,.0021],[.135,.067,.0014],[.151,.066,.00123]]){
   edging(g,y,r,t,light,M.gold,n);
  }
  const flute=(a,t)=>{
   const y=mix(.088,.133,t),rad=Math.sqrt(.067**2-(y-centre)**2)+.00073;
   return [rad*sin(a),y,rad*cos(a)];
  };
  for(let j=0;j<15;j++){
   const a=j*TAU/15;
   let prev=flute(a,0);
   for(let i=1;i<=7;i++){
    const q=flute(a+.048*sin(i*PI/7),i/7);
    g.rod(prev,q,.00167,light,M.gold,5,.00164,false);prev=q;
   }
   g.at(0,0,0,a,()=>{
    g.ball(0,.146,.067,.0031,.0031,.00197,0xc59b5d,M.gold,7,4);
    g.tilt(.007,.114,.0617,-.409,0,()=>g.ball(0,0,0,.0069,.0127,.0038,dark,M.wrought,7,5));
   });
  }
 }
 g.cyl(0,centre-drop,0,disc,disc+.00032,.00089,0x57151e,M.wineLevel,n);
}

// A small piece torn from the loaf, pressed flatter under the fingertips.
export function morsel(g,fine){
 g.mark(14);
 const n=fine?23:10;
 const profile=[[-.056,.0003],[-.053,.013],[-.045,.021],[-.033,barRadius],
  [.04,barRadius],[.062,.021],[.071,.029],[.081,.03],[.102,.021],[.106,.002]];
 const crumb=(a,y,r)=>{
  const twist=.0026*sin(4*a+y*93)+.0031*cos(3*a-117*y);
  const top=smooth(.053,.081,y);
  return [y+.0042*top*cos(a*9.)+.0022*top*sin(a*3),r+twist*(top+.021)];
 };
 turn(g,profile,n,0xc17232,M.crust,crumb);
 if(fine){
  const rand=random(6119);
  for(let i=0;i<49;i++){
   const a=rand(0,TAU),r=rand(.003,.022),s=rand(.0023,.0069);
   g.ball(r*cos(a),.1046-r*r*14,r*sin(a),s,s*.774,s*.971,
    tint(0xf3d29b,rand(.74,1.07)),M.crust,7,4);
  }
 }
}

// Put the rim at the lip first, then solve back through the palm and
// forearm. The shoulders determine the angle of the elbow in the lift.
export function raiseCup(pose,actor,lift,small,sway,danger,turn){
 const {reach,bone,localPoint}=pose;
 const {size,food,style}=actor;
 const seated=style==='eat';
 const lips=actor.lip?localPoint(2,...actor.lip):localPoint(2,0,.069,.122+.004*cos(actor.id*6.477));
 const pitch=food?-.999*lift:-sipAngle*lift;
 const yaw=.042+lift*.118+.024*small;
 const height=food?.103:rimHeight;
 const radius=food?.019:rimWidth;
 const dy=height*cos(pitch)+radius*sin(pitch);
 const dz=height*sin(pitch)-radius*cos(pitch);
 const start=seated?(1.014+.038*danger)/size:1.176;
 const x=mix(seated?.238:.259,lips.x-dz*sin(yaw),lift);
 const y=mix(start+.019*sway,lips.y-dy,lift)+.058*sin(PI*lift);
 const z=mix(seated?.437:.338,lips.z-dz*cos(yaw),lift)+.041*sin(PI*lift);
 bone(14,-1,x,y,z,pitch,yaw,(1.-lift)*(.022*small+.067*turn));
 const grip=localPoint(14,.039*ironScale,0,-.081*ironScale);
 reach(1,grip.x,grip.y,grip.z,0,0,0,0,.371);
}

