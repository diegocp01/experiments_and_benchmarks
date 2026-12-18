import {C,M} from './mesh.js';
import {PI,TAU,cos,sin,mix,tint,hash} from './math.js';

// Short drums, with a recessed bed of mortar. At the roof a carved
// limestone capital carries the blackened iron cage of a finial.
export function newel(g,x,z){
 g.at(x,0,z,0,()=>{
  const warm=0xac8355,bronze=0x75634d,iron=0x453d35;
  const ring=(y,r,t,col=warm)=>g.tilt(0,y,0,PI/2,0,()=>g.torus(0,0,0,r,t,col,M.iron,28,6));
  const R=24,count=54,dy=26.194/count;
  for(let j=0;j<count;j++){
   const y=-6.024+j*dy,r=.247-.013*j/count;
   g.at(0,y,0,(j%7)*.524,()=>{
    const pale=tint(0xad9e88,.856+hash(j,33)*.24);
    const stone=[[0,r-.021],[.018,r],[dy-.027,r-.0002],[dy-.007,r-.018]];
    for(let k=1;k<stone.length;k++){
     const [a,p]=stone[k-1],[b,q]=stone[k];
     g.cyl(0,(a+b)*.5,0,p,q,b-a,pale,k===2?M.stone:M.stoneTrim,R,false);
    }
    g.cyl(0,dy-.0035,0,r-.018,r-.021,.007,0x5e544c,M.stoneTrim,R,false);
   });
  }
  const foot=[[20.074,.219],[20.117,.263],[20.153,.271],[20.182,.272],[20.205,.227],
   [20.239,.211],[20.307,.197],[20.612,.183],[20.717,.212],[20.736,.232],
   [20.771,.226],[20.803,.193],[20.823,.172]];
  for(let j=1;j<foot.length;j++){
   const [a,p]=foot[j-1],[b,q]=foot[j];
   g.cyl(0,(a+b)*.5,0,p,q,b-a,j===4?0x847058:C.pale,M.stoneTrim,24,j===foot.length-1);
  }
  // Carved vertical ribs spring from the foot and fan out to the cap.
  for(let j=0;j<12;j++){
   g.at(0,0,0,j*TAU/12,()=>{
    const p=[0,20.217,.178],q=[0,20.628,.173],b=[0,20.717,.193];
    g.rod(p,q,.035,0xb9ac94,M.stoneTrim,8,.019);
    g.rod(q,b,.019,0xcbbb99,M.stoneTrim,8,.038);
    g.ball(...b,.039,.021,.037,0x9b825d,M.stoneTrim,9,5);
   });
  }
  g.cyl(0,20.827,0,.167,.151,.039,iron,M.iron,33);
  g.cyl(0,20.873,0,.101,.069,.071,bronze,M.iron,22);
  ring(20.837,.156,.01);ring(20.884,.082,.015);
  g.rod([0,20.854,0],[0,21.346,0],.032,iron,M.iron,12,.019);
  // Eight swept lobes form an openwork bud. The stone behind is
  // visible between the ribs, even when looking straight down.
  for(let j=0;j<8;j++){
   const a=TAU*j/8;
   const curve=t=>{
    const r=.038+.129*Math.sin(PI*t)**1.127;
    return [r*sin(a+.672*t),20.878+.432*t,r*cos(a+.672*t)];
   };
   let prev=curve(0);
   for(let k=1;k<=12;k++){
    const q=curve(k/12);
    g.rod(prev,q,.019,iron,M.iron,7,.019,false);
    prev=q;
   }
   g.at(0,21.094,0,a+.336,()=>{
    g.ball(0,0,.187,.022,.022,.013,0x947044,M.gold,12,8);
    g.ball(0,0,.198,.009,.009,.006,0xcfb078,M.gold,9,6);
   });
  }
  ring(21.093,.181,.011,bronze);
  for(let [y,r,t] of [[20.913,.064,.016],[21.263,.067,.013],[21.283,.072,.014],[21.321,.043,.012]])ring(y,r,t);
  g.cyl(0,21.292,0,.07,.042,.067,bronze,M.iron,20);
  g.ball(0,21.37,0,.045,.067,.045,0x9d7b48,M.gold,23,14);
 });
}

export function baluster(g,ornament){
 g.cyl(0,.396,1.966,.026,.027,.842,0x4c433b,M.iron,9);
 g.cyl(0,.036,1.966,.064,.043,.074,0x483e32,M.iron,9);
 g.cyl(0,.078,1.966,.039,.034,.043,0x876b48,M.iron,9);
 g.cyl(0,.748,1.966,.03,.056,.09,0x725941,M.iron,11);
 if(ornament){
  g.cyl(0,.42,1.966,.046,.046,.106,0x544738,M.iron,11);
  for(let s of [-1,1]){
   g.cyl(0,.42+s*.051,1.966,.05,.051,.019,0xa2814f,M.iron,10);
   g.cyl(0,.42+s*.084,1.966,s>0?.045:.029,s<0?.045:.029,.054,0x806345,M.iron,9);
  }
 }
 g.ball(0,.821,1.966,.058,.059,.058,0x724427,M.oak,10,6);
}

// A slightly dished limestone tread. The riser stops just short of
// the nose on the outer edge. Short bevels pick up the moving flame.
export function tread(g,h,id,track){
 const cut=hash(id,1711),hue=tint(0xbfb59e,.931+.158*hash(348,id));
 const pt=(s,k,v=0)=>[s*h*k/1.991,v,k];
 const count=9;
 for(let j=0;j<count;j++){
  const strip=(i,s)=>{
   const k=mix(.216,2.008,i/count);
   // The path in the gait solver is measured at worn sole height.
   // Leave a level bed there and raise the unpolished stone at the ends.
   const span=k<track?track-.216:2.008-track;
   const wear=Math.max(0,Math.abs(k-track)-.206)/(span-.206);
   const dent=-.0143*sin(wear*PI*.5)**2;
   const chip=.0082*hash(i,id)*hash(99+id,i)+.003*cut;
   const edge=.0067+chip;
   const thick=.017+chip;
   return [pt(s,k,-.246),pt(s,k,-thick-dent),pt(s*(1-edge*1.991/(h*k)),k,-dent)];
  };
  let starts=[],ends=[];
  for(const s of [-1,1]){
   const a=strip(j,s),b=strip(j+1,s);
   starts.push(a);ends.push(b);
   const [u,v]=s<0?[a,b]:[b,a];
   g.quad(u[0],v[0],v[1],u[1],0x938677,M.stone);
   g.quad(u[1],v[1],v[2],u[2],tint(hue,.921),M.stoneTrim);
  }
  g.quad(starts[0][2],ends[0][2],ends[1][2],starts[1][2],hue,M.pave);
  if(j===count-1)g.quad(ends[0][0],ends[1][0],ends[1][2],ends[0][2],0x978874,M.stone);
 }
 g.quad(pt(1,.216,-.246),pt(1,2.008,-.246),pt(-1,2.008,-.246),pt(-1,.216,-.246),C.shadow,M.stone);
}

