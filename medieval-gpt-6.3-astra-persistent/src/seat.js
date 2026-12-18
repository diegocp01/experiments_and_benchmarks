import {M,C} from './mesh.js';
import {PI,TAU,cos,sin,tint,unit,cross,sub,mix} from './math.js';

// The high seat shares the joinery of the choir and the colours of the
// house standard. Thin brass leaf follows raised edges on stained oak.
const oak=0x693b23,black=0x371e17,walnut=0x553019,burnished=0xb47b39,leaf=0xd6a151;
const velvet=0x821d2a,russet=0x631421;

function moulding(g,spring,r,h,z,profile,material){
 // A compass arc on each side of the centre line. Keeping the spring
 // vertical lets straight jambs meet the sloping section tangentially.
 const centre=(h*h-r*r)/(2*r),radius=centre+r;
 for(const s of [-1,1]){
  const point=([delta,offset],u)=>{
   const a=u*Math.acos(centre/(radius+delta));
   return [s*((radius+delta)*cos(a)-centre),spring+(radius+delta)*sin(a),z+offset];
  };
  for(let k=1;k<profile.length;k++){
   const a=profile[k-1],b=profile[k];
   const stroke=(v,w)=>g.quad(v[0],v[1],w[1],w[0],b[2],material,
    [[0,v[0][1]],[.033,v[1][1]],[.033,w[1][1]],[0,w[0][1]]]);
   const pair=t=>s>0?[point(a,t),point(b,t)]:[point(b,t),point(a,t)];
   let prev=pair(0);
   stroke(prev.map(p=>[p[0],.645,p[2]]),prev);
   for(let i=1;i<=23;i++){
    let next=pair(i/23);
    stroke(prev,next);prev=next;
   }
  }
 }
}

function upholsteredBack(g){
 // The two diagonals through each tack form a diamond of padding.
 // Change the tension tangentially near the stitch to catch raking light.
 const start=.649,spring=2.399,half=.637,reach=.931;
 const c=(reach**2-half**2)/(2*half),radius=half+c;
 const top=x=>spring+Math.sqrt(Math.max(0,radius*radius-(Math.abs(x)+c)**2));
 const pleat=(x,y)=>{
  const fx=x/.326,fy=(y-start)/.364;
  const h=fx+fy+.018*sin(23.54*x+10.11*y);
  const k=fx-fy+.017*cos(26.33*y-12.04*x);
  const a=Math.abs(sin(PI*h)),b=Math.abs(sin(PI*k));
  const pin=Math.exp(-(a*a+b*b)*6.4);
  const corner=(a*b)**.283;
  const light=.049*corner-.022*pin;
  const wrinkle=.0023*sin(212.*x+16*cos(y*32))*(1.-corner);
  const shade=Math.min(1,Math.min((half-Math.abs(x))*19,(top(x)-y)*12));
  return [.169+light+wrinkle,.617+.408*corner-.302*pin+.082*shade];
 };
 const pos=(x,y)=>[x,y,pleat(x,y)[0]];
 const nx=80,ny=102;
 g.room((nx+1)*(ny+1));
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const x=(2*i/nx-1)*half,y=mix(start,top(x),j/ny);
  const u=sub(pos(x+.003,y),pos(x-.003,y)),v=sub(pos(x,y+.003),pos(x,y-.003));
  const [z,k]=pleat(x,y);
  const l=g.vertex([x,y,z],unit(cross(u,v)),[x,y],tint(velvet,k),M.brocade);
  if(i&&j){const q=l-nx-2;g.indices.push(q,q+1,l,q,l,l-1)}
 }
 for(let j=1;j<14;j++)for(let i=-3;i<=3;i++){
  if((j+i)%2!==0)continue;
  const x=.163*i,y=start+j*.182;
  if(y+.096>top(x))continue;
  const u=pleat(x,y)[0];
  g.ball(x,y,u+.013,.019,.019,.012,burnished,M.gold,8,5);
  g.ball(x,y,u+.024,.009,.009,.006,leaf,M.gold,7,4);
 }
}

function rosette(g,x,y,z,r,facets=18){
 // Lobed carved socket under the raised, worn perimeter of the flower.
 g.at(x,y,z,0,()=>{
  g.torus(0,0,0,r,r*.104,oak,M.oak,facets,6);
  g.torus(0,0,r*.077,r*.912,r*.041,burnished,M.gold,facets,5);
  const petal=(t,a)=>[r*t*.821*sin(a),r*t*.821*cos(a),r*(.068+.223*sin(t*PI))];
  for(let i=0;i<8;i++){
   const a=TAU*i/8;
   for(let s of [-1,1]){
    const edge=t=>{
     const p=petal(t,a+.344*s*sin(PI*t));
     p[2]-=.175*r*sin(PI*t);return p;
    };
    for(let j=0;j<5;j++){
     const t=j/5,u=t+.2;
     g.quad(petal(t,a),edge(t),edge(u),petal(u,a),s===1?burnished:oak,s===1?M.gold:M.oak);
    }
   }
  }
  g.ball(0,0,.116*r,.212*r,.212*r,.186*r,leaf,M.gold,10,5);
 });
}

function turned(g,x,z,profile,n=16){
 // Profile coordinates are measured from the top of the dais.
 g.room(profile.length*(n+1));
 for(let i=0;i<=n;i++){
  const a=TAU*i/n;
  for(let j=0;j<profile.length;j++){
   const [y,r,col,flute=0]=profile[j];
   const prev=profile[Math.max(0,j-1)],next=profile[Math.min(j+1,profile.length-1)];
   const radius=r+flute*sin(a*8);
   const height=next[0]-prev[0],width=next[1]-prev[1];
   const N=unit([height*sin(a),-width,height*cos(a)]);
   const mat=col===leaf||col===burnished?M.gold:M.oak;
   const k=g.vertex([x+radius*sin(a),y,z+radius*cos(a)],N,[a*.107,y],col,mat);
   if(i&&j){const h=k-profile.length;g.indices.push(h-1,k-1,k,h-1,k,h)}
  }
 }
}
function pinnacle(g,x,z,y,r,h){
 const profile=[
  [0,1.28,walnut],[.059,1.31,oak],[.11,1.07,burnished],[.148,.768,walnut],
  [.19,.916,leaf],[.207,.91,burnished],[.285,.56,oak],[.342,.569,black],
  [.395,.931,burnished],[.448,1.,leaf],[.517,.877,burnished],[.614,.474,burnished],
  [.663,.497,walnut],[.704,.627,leaf],[.753,.557,burnished],[.978,.091,burnished],[1,.003,leaf]
 ];
 turned(g,x,z,profile.map(([q,w,c])=>[y+q*h,r*w,c]));
}

function standard(g,s){
 const x=s*.841;
 g.timber(x,1.512,0,.227,3.028,.269,oak,.018,.31);
 for(let j of [-1,0,1]){
  const p=x+j*.079;
  turned(g,p,.132,[[.317,.048,black],[.43,.064,oak],[.57,.038,burnished],
   [.64,.039,walnut],[.669,.032,leaf],[2.519,.034,oak],[2.547,.036,burnished],
   [2.598,.051,walnut],[2.613,.058,oak],[2.642,.039,leaf],[2.744,.037,black]],10);
 }
 for(let [height,w,t,col] of [[.089,.361,.179,walnut],[.197,.32,.035,burnished],
  [.282,.294,.126,oak],[.391,.273,.062,black],[2.716,.297,.084,walnut],[2.777,.341,.037,burnished],
  [2.82,.377,.048,oak],[2.864,.34,.03,leaf],[3.242,.321,.058,walnut],[3.297,.369,.037,burnished]]){
  g.bevel(x,height,.037,w,t,w+.119,col,col===burnished||col===leaf?M.gold:M.sawn,.009);
 }
 g.timber(x,3.071,.062,.261,.391,.34,black,.006);
 rosette(g,x,3.061,.239,.109);
 for(let i of [-1,1])pinnacle(g,x+.115*i,.137,3.306,.033,.243);
 pinnacle(g,x,.023,3.302,.112,.647);
 // The arm has an inserted cloth pad, a turned support and a carved
 // scroll at the far end. The corresponding foot sits under the load.
 const post=.887;
 g.timber(s*.757,.468,.536,.153,.869,.826,walnut,.024);
 g.timber(s*.743,.796,.587,.162,.158,1.188,oak,.019);
 g.bevel(s*.743,.889,.611,.172,.081,.728,russet,M.brocade,.031);
 for(let j=0;j<3;j++){
  const y=.576+j*.049;
  g.box(s*.743,y,.562,.186,.017,.916,j===1?burnished:oak,j===1?M.gold:M.sawn);
 }
 turned(g,s*.741,post,[[0,.131,black],[.084,.127,oak],[.113,.131,burnished],
  [.159,.084,walnut],[.448,.093,walnut],[.482,.116,oak],[.511,.116,burnished],
  [.539,.12,black],[.646,.093,oak],[.671,.096,burnished],[.69,.129,oak],[.753,.117,black]]);
 g.bevel(s*.742,.811,1.094,.231,.208,.249,oak,M.sawn,.029);
 rosette(g,s*.742,.818,1.219,.089,20);
 g.at(s*.837,.797,1.115,s*PI*.5,()=>rosette(g,0,0,0,.095));
 pinnacle(g,s*.742,1.088,.892,.052,.156);
}

export function highSeat(g,y){
 const centre=-4.27;
 g.at(centre,y+.267,10.957,0,()=>{
  g.timber(0,.304,.457,1.514,.459,.898,walnut,.026);
  for(const [h,l,w,c] of [[.062,.081,1.617,black],[.128,.032,1.578,burnished],
    [.179,.056,1.566,oak],[.444,.054,1.609,oak],[.488,.02,1.59,burnished]]){
   g.bevel(0,h,.464,w,l,.997,c,c===burnished?M.gold:M.sawn,.011);
  }
  for(let i=-3;i<=3;i++)rosette(g,i*.173,.309,.923,.073,16);
  g.bevel(0,.588,.536,1.391,.171,.953,velvet,M.brocade,.069,.073);
  for(const h of [.551,.626])g.rod([-.634,h,1.013],[.634,h,1.013],.007,burnished,M.gold,8);
  g.timber(0,1.562,.021,1.604,2.221,.247,walnut,.021);
  g.timber(0,2.882,.009,1.593,.571,.239,black,.021);
  g.tri([-.79,3.148,.112],[.793,3.148,.112],[0,3.604,.112],oak,M.oak);
  upholsteredBack(g);
  moulding(g,2.399,.622,.94,.168,[
   [-.017,-.085,black],[-.017,.031,walnut],[0,.058,oak],[.017,.051,oak],[.022,.018,black],
   [.045,.014,walnut],[.066,.053,oak],[.097,.059,oak],[.102,.035,walnut],
   [.123,.039,oak],[.145,.075,oak],[.177,.057,walnut],[.184,-.084,black]
  ],M.oak);
  moulding(g,2.399,.622,.94,.168,[[-.009,.049,burnished],[.001,.067,leaf],[.009,.059,burnished],
   [.012,.052,burnished]],M.gold);
  moulding(g,2.399,.622,.94,.168,[[.09,.058,burnished],[.095,.068,leaf],[.099,.053,burnished]],M.gold);
  for(let s of [-1,1]){
   standard(g,s);
   rosette(g,s*.603,3.017,.147,.093);
   for(let i=0;i<11;i++){
    let u=i/10;
    const c=(.94*.94-.622*.622)/1.244,r=.713+c;
    const a=Math.acos(c/r)*u;
    if(i!==10)g.ball(s*(r*cos(a)-c),2.399+r*sin(a),.235,.012,.013,.011,burnished,M.gold,6,4);
   }
  }
  rosette(g,0,3.413,.259,.117,26);
  pinnacle(g,0,.164,3.521,.087,.415);
 });
}

