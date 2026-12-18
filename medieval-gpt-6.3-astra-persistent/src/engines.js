// Six animated timber engines and one burnt wreck. Their cradles share
// the scene's projectile coordinates. The stone, flame and arm can all be
// sought or scrubbed independently of the last displayed frame.
import {MeshWriter,M,C} from './mesh.js';
import {PI,TAU,sin,cos,tint,random,lerp3} from './math.js';
import {terrainHeight} from './terrain.js';
import {wheel,lashing,pin} from './wrights.js';
const oak=0x906644,dark=0x544332,iron=0x605752,edge=0x9b846d,rope=0xc09a65;
export const loadPoint=[0,1.854,-4.241],hinge=[0,-.502,1.431];
function band(g,x,y,z,w,h,d){
 g.bevel(x,y,z,w,h,d,iron,M.wrought,.009,.63);
}
function base(g,seed){
 const r=random(seed);
 for(const s of [-1,1]){
  g.timber(s*1.22,.863,-.062,.33,.447,6.071,tint(oak,r(.82,1.103)),.029);
  for(const end of [-1,1]){
   const z=end*1.952;
   wheel(g,1.698*s,.869,z,.866);
   const X=1.228*s;
   for(const a of [end*2.731,z]){
    band(g,X,.867,a,.395,.476,.198);
    pin(g,X,1.106,a);
   }
   const A=[X,.942,2.421*end],B=[s*.987,3.667,0];
   g.joinery(A,B,.268,.319,tint(oak,r(.92,1.29)),.016);
   const D=lerp3(A,B,.55);
   g.joinery([s*.985,1.123,.083*end],D,.171,.188,dark,.014);
   g.tilt(...lerp3(A,B,.233),-.719*end,0,()=>{
    band(g,0,0,0,.342,.166,.391);
    for(const d of [-1,1])g.ball(.167*d,0,0,.042,.051,.045,edge,M.wrought,7,4);
   });
   lashing(g,[X,.872,2.98*end],[s*1.03,3.827,end*.143],.057,.029);
   g.tilt(X,.827,2.912*end,PI*.5,0,()=>g.torus(0,.019,0,.247,.027,rope,M.leather,16,6));
   g.tilt(1.285*s,.893,end*3.068,0,.15,()=>g.torus(0,0,0,.114,.026,iron,M.wrought,13,5));
  }
  const x=s*.982;
  g.timber(x,2.39,0,.336,3.135,.406,dark,.023);
  for(const y of [1.198,2.806,3.279,3.855])band(g,x,y,0,.391,.124,.485);
  g.bevel(1.175*s,3.517,0,.109,.903,.539,iron,M.wrought,.026);
  for(const z of [-.173,.173])for(const h of [3.198,3.862]){
   g.rod([1.197*s,h,z],[1.288*s,h,z],.046,edge,M.wrought,7,.036);
  }
  // A short blue livery panel hangs in the lee of the forward brace.
  g.at(x,0,0,s*PI/2,()=>{
   g.rod([-.457,2.823,.246],[.457,2.823,.246],.036,edge,M.wrought,9);
   for(let j=0;j<14;j++){
    const a=j/14,b=(j+1)/14;
    const p=(u,v)=>[(2*u-1)*.378,2.826-(1-v)*(1.341-.209*Math.abs(u*2-1)),.267+.026*cos(u*5*PI+.311*v)];
    g.quad(p(a,0),p(b,0),p(b,1),p(a,1),0xcfc0a3,M.enemy,[[a,0],[b,0],[b,1],[a,1]]);
   }
  });
 }
 for(let k=0;k<11;k++){
  const z=-2.615+.517*k;
  g.timber(0,.871,z,2.513+r(-.043,.053),.198,.497,tint(oak,r(.72,1.12)),.018);
  for(const s of [-1,1])pin(g,.851*s,.969,z,.039);
 }
 for(const end of [-1,1]){
  g.rod([-1.685,.871,end*1.952],[1.685,.871,end*1.952],.151,dark,M.oak,12);
  g.timber(0,.598,end*2.641,2.843,.233,.286,dark,.018);
 }
 g.rod([-1.453,3.58,0],[1.453,3.58,0],.182,iron,M.wrought,13);
 for(const s of [-1,1]){
  g.at(0,3.58,0,s*PI*.5,()=>{
   g.rod([0,0,1.123],[0,0,1.368],.298,iron,M.wrought,18,.271);
   g.torus(0,0,1.342,.255,.032,edge,M.wrought,18,5);
   g.rod([0,0,1.383],[0,0,1.512],.149,edge,M.wrought,8,.138);
   for(let j=0;j<7;j++)g.torus(0,0,.443+.055*j,.199,.033,tint(rope,.924+.092*cos(j)),M.leather,13,5);
   g.rod([0,-.177,1.478],[0,.232,1.478],.022,iron,M.wrought,6);
  });
  g.joinery([.94*s,1.003,-2.49],[.9*s,1.648,-2.49],.205,.215,dark,.011);
 }
 // Winding drum, hemp and handles, worn through to bare wood at the ends.
 g.rod([-1.538,1.429,-2.487],[1.539,1.429,-2.487],.133,oak,M.oak,13);
 g.at(0,1.429,-2.487,PI/2,()=>{
  for(let i=0;i<16;i++)g.torus(0,0,.059*i-.474,.167,.034,tint(rope,r(.8,1)),M.leather,14,5);
  for(let s of [-1,1]){
   g.rod([0,0,.503*s],[0,0,.591*s],.283,iron,M.wrought,16);
   g.tilt(0,0,s*1.219,0,s*.861,()=>g.cyl(0,0,0,.051,.051,1.007,oak,M.sawn,9));
  }
 });
}
function scoop(g){
 // Hammered inner liner, reinforcing cage, lip and riveted cheek plates.
 const radii=[[.114,-.294],[.289,-.283],[.452,-.197],[.554,-.023],[.578,.079],[.553,.118],[.503,.103],[.481,-.013],[.377,-.137],[.226,-.202],[.003,-.205]];
 const n=28;
 const p=(a,[r,h])=>[r*cos(a),h+.011*sin(a*7.4)*r,1.083*r*sin(a)];
 for(let j=0;j<n;j++){
  const a=j*TAU/n,b=(j+1)*TAU/n;
  for(let i=1;i<radii.length;i++){
   const A=radii[i-1],B=radii[i];
   const color=i===5?edge:i>6?0x392b23:i===2?dark:iron;
   g.face(p(a,A),p(b,A),p(b,B),p(a,B),tint(color,.954+.038*cos(j*7)),M.wrought);
  }
  const t=(a+b)*.5;
  g.ball(...p(t,[.569,.041]),.026,.026,.026,edge,M.wrought,6,4);
  if(j%4===0){
   for(let k=1;k<=3;k++)g.rod(p(a,radii[k-1]),p(a,radii[k]),.023,edge,M.wrought,6);
  }
 }
 g.cyl(0,-.263,0,.169,.153,.105,iron,M.wrought,14);
}
function beam(g){
 const p=[0,1.568,-4.116];
 g.joinery([0,0,0],p,.291,.318,0xb38a54,.022);
 g.joinery([0,.026,-.038],hinge,.39,.405,oak,.024);
 g.rod([-.454,0,0],[.454,0,0],.381,dark,M.oak,18);
 for(const s of [-1,1])g.at(0,0,0,PI/2*s,()=>{
  g.torus(0,0,.366,.357,.047,iron,M.wrought,21,6);
  g.rod([0,0,.373],[0,0,.471],.272,iron,M.wrought,16);
 });
 const len=Math.hypot(p[1],p[2]);
 g.tilt(0,0,0,Math.atan2(p[1],-p[2]),0,()=>{
  for(let i=0;i<2;i++){
   const z=-len*(i?.84:.276);
   for(let k=0;k<7;k++)g.torus(0,0,z+k*.044,.192,.025,i?0x957041:rope,M.leather,14,5);
  }
  for(let d of [.533,1.318,2.669,3.809]){
   band(g,0,0,-d,.343,.349,.123);
   pin(g,0,.181,-d,.043);
  }
  for(const s of [-1,1]){
   g.rod([s*.118,.211,-.371],[s*.148,.193,-2.671],.021,edge,M.wrought,6);
   lashing(g,[s*.493,-.087,0],[s*.159,-.081,-3.926],.13,.026,0x91744b,13);
  }
 });
 g.rod([-.63,hinge[1],hinge[2]],[.63,hinge[1],hinge[2]],.076,iron,M.wrought,12);
 g.at(0,1.829,-4.241,0,()=>scoop(g));
}
function hanging(){
 const g=new MeshWriter();
 for(let i=0;i<4;i++){
  g.timber(0,-.391-i*.176,0,1.328,.184,.93,tint(oak,.87+.122*cos(i*2.31)),.018);
 }
 for(const s of [-1,1]){
  const x=.49*s;
  band(g,x,-.649,0,.113,.762,.995);
  g.rod([x,.027,0],[x,-.483,.369],.061,iron,M.wrought,8);
  g.rod([x,.027,0],[x,-.483,-.369],.061,iron,M.wrought,8);
  g.at(x,0,0,PI/2,()=>g.torus(0,0,0,.114,.052,edge,M.wrought,12,6));
  for(const u of [-1,1])for(let i=0;i<3;i++)g.ball(x,-.414-i*.24,.489*u,.037,.037,.025,edge,M.wrought,7,4);
 }
 return g.geometry();
}
export function engine(w,x,z,s,a,ruined=false){
 const y=terrainHeight(x,z)-.031,g=w.g;
 g.at(x,y,z,a,()=>{
  base(g,Math.round(x*811+z*311));
  if(ruined){
   g.tilt(.211,3.541,0,-.588,.713,()=>beam(g));
   w.fire(g.point(0,.941,.623),4.328*s,1.973*s,52*s,11.712,3);
   w.fire(g.point(.247,1.854,-.514),3.22*s);
  }else{
   const figure=new MeshWriter();beam(figure);
   const origin=g.point(0,3.58,0);
   const centre=g.point(0,3.58+loadPoint[1],loadPoint[2]);
   w.fire(centre.slice(),.781*s);
   w.carts.push({origin,angle:a,scale:s,shape:figure.geometry(),counter:hanging(),fire:w.flames.at(-1)});
   w.flyers.push(centre);
   w.torch(1.586,2.419,2.197,.82,false,7,2.48);
  }
 },s);
}

