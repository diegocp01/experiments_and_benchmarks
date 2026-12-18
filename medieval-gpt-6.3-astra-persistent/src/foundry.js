import {boulder} from './terrain.js';
import {M,C} from './mesh.js';
import {PI,TAU,cos,sin,tint,random,mix,yaw,hash,unit,sub,cross,add,mul,lerp3,smooth,clamp,abs} from './math.js';

// All tool dimensions are in metres. The cut face, contacts and sparks
// share a datum, even if the smith's body scale changes on a new cast.
export const work={face:1.171,thickness:.055,stock:-.456,heel:-.383,shaft:.357,hammer:.1305,jaws:.327};
export const strike=work.face+work.thickness;
export function swing(reach,size,lift,breath){
 const a=.023;
 const origin=(x,y,z)=>yaw([x+.222,y,z+.719],-a).map(v=>v/size);
 const hammer=origin(0,strike,0);
 // The unscaled origin of the handle passes through the palm.
 reach(1,hammer[0],hammer[1]+work.hammer+lift*.476,hammer[2]-work.shaft+lift*.022,
       14,-1.32*lift,.061*lift,0,.163);
 const pitch=.282+.045*breath,turn=.324+.043*breath;
 const contact=origin(work.stock,work.face+work.thickness*.5,0);
 const offset=yaw([0,-work.jaws*sin(pitch),work.jaws*cos(pitch)],turn);
 reach(0,...sub(contact,offset),15,pitch,turn,0,.21);
}

export function hammer(g,rich) {
 const z=work.shaft;
 g.mark(14);
 g.rod([0,0,-.127],[0,0,z+.067],.022,0xac7748,M.oak,rich?16:7,.018);
 if(rich){
  // Worn leather collar and an oval, tapered ash haft.
  for(let i=0;i<12;i++){
   const u=i*.014-.104;
   g.rod([0,0,u],[0,0,u+.015],.024+.001*cos(i*1.475),tint(0x633621,.946+.089*cos(i)),M.leather,13,.0232);
  }
  g.rod([0,0,-.143],[0,0,-.126],.027,0x84522e,M.oak,13,.026);
  g.rod([0,0,-.127],[0,0,-.109],.026,0x774422,M.oak,13,.022);
  for(let u of [-.109,.064,z-.091,z-.071])
   g.rod([0,0,u],[0,0,u+.012],.024,0x84705e,M.iron,14);
  // Broad octagonal face, swaged cheeks and narrow cross peen.
  for(const [y,dy,w,d,c,r] of [
   [-.119,.023,.106,.106,0xd5c6b6,.009],[-.085,.062,.099,.098,0x917961,.008],
   [-.007,.105,.092,.131,0x847465,.011],[.054,.038,.086,.097,0x615548,.008],
   [.083,.035,.089,.082,0x685c52,.009],[.106,.025,.113,.052,0xb2a899,.007],
   [.121,.017,.111,.023,0xc5beb0,.006]]){
   g.bevel(0,y,z,w,dy,d,c,M.wrought,r,.118);
  }
  g.rod([0,0,z+.064],[0,0,z+.069],.018,0x80684b,M.oak,12,.017);
  g.bevel(0,0,z+.07,.029,.005,.004,C.steel,M.iron,.002,0);
  for(let s of [-1,1]){
   g.rod([s*.046,0,z],[s*.048,0,z],.012,0x766654,M.iron,9,.014);
   g.ball(s*.048,0,z,.004,.008,.008,0x807569,M.wrought,11,7);
  }
 }else g.bevel(0,0,z,.104,.261,.121,C.iron,M.iron,.012,.214);
 // Scissor tongs, with broad opposing jaws tilted back to the bar's
 // horizontal faces. The fixed pivot runs through the cheeks in X.
 g.mark(15);
 const k=work.jaws;
 for(let s of [-1,1]){
  const pts=[[s*.006,-s*.021,-.133],[s*.006,-s*.018,-.054],[s*.008,-s*.017,.069],
   [s*.008,-s*.009,.132],[s*.008,0,.161],[s*.006,s*.023,.19],[0,s*.042,.236],
   [0,s*.042,.277],[0,s*.036*cos(.282),k+s*.036*sin(.282)]];
  for(let j=0;j+1<pts.length;j++){
   const r=[.009,.009,.009,.015,.016,.013,.009,.009,.012];
   g.rod(pts[j],pts[j+1],r[j],0x6e675e,M.wrought,rich?11:5,r[j+1]);
  }
  g.ball(s*.009,0,.161,.009,.024,.026,0x655e57,M.wrought,rich?12:7,7);
  g.tilt(0,0,k,-.282,0,()=>{
   const dy=.5*work.thickness+.0088;
   g.bevel(0,s*dy,0,.056,.018,.063,0x9c8c78,M.wrought,.004);
   if(rich)for(let j=-2;j<=2;j++)g.bevel(0,s*(dy-.009),j*.011,.041,.002,.003,0x7f756b,M.iron,.0007);
  });
 }
 g.rod([-.022,0,.161],[.022,0,.161],.011,C.iron,M.wrought,12,.012);
 for(let s of [-1,1])g.ball(.022*s,0,.161,.004,.013,.013,0xa5967f,M.iron,11,6);
}

// A section perpendicular to +X, for the hammered stock and the horn.
// Rows hold X, centre height, two radii and corner exponent. Sample the
// slopes across adjacent rings to keep the taper continuous in highlights.
function taper(g,rows,material,colour,rough=0,n=24){
 g.room((n+1)*rows.length);
 const P=(i,j)=>{
  const [x,y,h,d,e=.83]=rows[i],a=j*TAU/n;
  const shape=t=>Math.sign(t)*Math.pow(abs(t),e);
  const chip=rough*(.0025*sin(a*5+i*1.677)+.0019*sin(a*3-i*2.47)+.00073*cos(7*a+2.7*i));
  return [x,y+shape(cos(a))*(h+chip),shape(sin(a))*(d+chip)];
 };
 const index=g.count;
 for(let i=0;i<rows.length;i++)for(let j=0;j<=n;j++){
  const p=P(i,j),around=sub(P(i,j+1),P(i,j-1));
  const along=sub(P(Math.min(rows.length-1,i+1),j),P(Math.max(0,i-1),j));
  let normal=unit(cross(around,along));
  const k=g.vertex(p,normal,[p[0],.287*j/n],tint(colour,1-.08*cos(j*TAU/n*3.+i)),material);
  if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
 }
 for(let i of [0,rows.length-1])for(let j=0;j<n;j++){
  const a=P(i,j),b=P(i,j+1);
  g.tri([rows[i][0],rows[i][1],0],i?a:b,i?b:a,colour,material);
 }
}

function block(g,r){
 // Adzed oak stump, shrunk-on iron bands, bent edges and square dogs.
 g.cyl(0,.326,0,.422,.367,.679,C.dark,M.oak,30);
 let n=34;
 for(let i=0;i<n;i++){
  g.at(0,0,0,TAU*(i+.02*sin(i))/n,()=>{
   const bark=tint(C.oak,r(.491,.899)),len=r(.625,.684);
   const a=[0,-.016,.404],b=[0,len,.347];
   g.beam(a,b,r(.058,.071),r(.033,.061),bark,M.oak);
   for(let j=0;j<4;j++){
    const x=r(-.029,.029),y=r(.02,.462),z=.429-.084*y;
    g.rod([x,y,z],[x+r(-.014,.014),y+.153,z-.013],.0032,tint(bark,r(.51,1.2)),M.oak,5,r(.0021,.006));
   }
  });
 }
 g.cyl(0,.67,0,.371,.37,.023,0x92724c,M.oak,34);
 for(let h of [.124,.541]){
  const R=.439-.08*h;
  for(let a of [-.041,0,.041]){
   const radius=R+(a?-.003:.001);
   g.cyl(0,h+a,0,radius+.001,radius-.003,a?.009:.076,a?0x91887e:0x6b645c,M.wrought,36,false);
  }
  for(let i=0;i<15;i++)g.at(0,0,0,(TAU*i+.37)/15,()=>{
   g.ball(0,h,R-.003,.012,.012,.009,0x8b7a6c,M.iron,10,6);
  });
 }
 for(let s of [-1,1])for(let z of [-1,1]){
  g.bevel(s*.209,.713,z*.211,.036,.113,.04,0x5e4733,M.iron,.005);
  g.bevel(s*.209,.762,z*.189,.036,.028,.084,0x84705c,M.iron,.008);
  g.ball(s*.21,.773,z*.197,.019,.012,.019,0x9a8a78,M.wrought,8,4);
 }
}
function waist(g) {
 const shape=[
  [.683,.326,.191,.015,.34],[.699,.343,.191,.014,.32],[.724,.341,.18,.019,.29],
  [.743,.324,.178,.021,.29],[.779,.22,.149,.024,.53],[.827,.169,.128,.025,.65],
  [.879,.155,.121,.026,.68],[.925,.168,.127,.029,.61],[.963,.208,.135,.031,.54],
  [.996,.295,.153,.012,.41],[1.024,.347,.157,.006,.34],
  [1.042,.376,.166,0,.27],[1.107,.382,.168,-.001,.245],[1.119,.372,.164,-.002,.247]
 ];
 const P=(i,j)=>{
  const [y,w,d,x,n]=shape[j],a=TAU*i/56;
  const pow=v=>Math.sign(v)*Math.pow(abs(v),n);
  const uneven=.0031*sin(9*a+36.14*y)+.0041*cos(4*a-37.113*y);
  return [x+(w+uneven)*pow(sin(a)),y,(d+uneven)*pow(cos(a))];
 };
 g.room(57*shape.length);
 for(let i=0;i<=56;i++)for(let j=0;j<shape.length;j++){
  const p=P(i,j),du=sub(P(i+1,j),P(i-1,j));
  const normal=unit(cross(du,sub(P(i,Math.min(shape.length-1,j+1)),P(i,Math.max(0,j-1)))));
  const k=g.vertex(p,normal,[i/29,p[1]],tint(0x797266,.911+.079*cos(TAU*i/4.67+j*1.41)),M.wrought);
  const l=k-shape.length;
  if(i&&j)g.indices.push(l-1,k-1,k,l-1,k,l);
 }
}
export function anvil(w,x,y,z) {
 const g=w.g,r=random(73138),{face,thickness}=work;
 g.at(x,y,z,0,()=>{
  block(g,r);
  waist(g);
  // A hardy hole is cut through the heel. The continuous top and tiny
  // bevel at the hole keep the working face flush with the billet.
  const side=work.heel,cut=-.311,edge=.027;
  const deck=(a,b,c,d)=>g.bevel((a+b)/2,face-.031,(c+d)/2,b-a,.062,d-c,0xbdb4a3,M.wrought,.0036,.523);
  deck(cut+edge,.364,-.163,.163);deck(side,cut-edge,-.163,.163);
  deck(cut-edge,cut+edge,-.163,.061);
  deck(cut-edge,cut+edge,.115,.163);
  g.bevel(cut,1.11,.088,.055,.013,.055,C.black,M.black,.0009);
  taper(g,[[.317,1.052,.113,.162,.41],[.371,1.054,.116,.158,.47],[.394,1.052,.104,.14,.66],
    [.426,1.049,.093,.122,.78],[.511,1.054,.083,.095,.84],[.61,1.081,.064,.063,.92],
    [.716,1.104,.041,.039,.94],[.803,1.132,.016,.017,.97],[.816,1.134,.009,.01],
    [.82,1.134,.002,.002]],M.wrought,0xa19789,.741,32);
  const mid=face+thickness/2;
  taper(g,[[-.528,mid,.022,.034,.42],[-.523,mid,.0275,.038,.31],[-.482,mid,.0275,.04,.245],
    [-.397,mid,.0275,.041,.25],[-.224,mid,.0276,.04,.24],[-.134,mid,.027,.043,.21],
    [-.047,mid,.0272,.043,.241],[.047,mid,.0273,.044,.217],[.116,mid-.002,.025,.039,.241],
    [.16,mid-.004,.023,.033,.242],[.196,mid-.009,.018,.028,.264],[.234,mid-.016,.011,.022,.27],
    [.252,mid-.019,.007,.014,.303],[.257,mid-.02,.004,.01,.354]],M.billet,0xcb8867,.206);
  // Oxide scale settles under the work. Keep the hardy hole open.
  for(let i=0;i<303;i++){
   const x=r(-.383,.373),z=r(.031,.16)*r.sign(),s=r(.00067,.0082);
   if(abs(x-cut)<.031&&abs(z-.088)<.034)continue;
   g.at(x,face+.0005,z,r(0,PI),()=>{
    const clr=r()<.043?0xc34516:tint(0x352f2c,r(.35,1.68));
    const m=clr===0xc34516?M.glow:M.wrought;
    g.tri([0,s*.49,s],[-s,0,-s],[1.71*s,.0014,0],clr,m);
    if(i%4===0)g.tri([0,s*.49,s],[1.71*s,.0014,0],[s,.0007,s*1.639],clr,m);
   });
  }
  for(let i=0;i<23;i++){
   let x=r(-.27,.28),len=r(.004,.024);
   g.rod([x,face-.004,.162],[x+len,face-.009,.164],.0013,0x4d423a,M.wrought,4,.003);
  }
 });
 w.light([x,y+1.314,z],.972,2.31);
 w.anvil=[x,y+strike,z];
}

// Slag bank and riveted hood. Make the core brightest under the charcoal,
// with only a few visibly incandescent tips facing the room.
export function firebox(w,y){
 const {g}=w,r=random(76119);
 g.at(4.26,y,11.57,0,()=>{
  g.bevel(0,.424,-.112,2.89,.838,1.306,0x55463b,M.stone,.036);
  for(let j=0;j<4;j++)for(let k=0;k<8;k++){
   const x=(k-3.5)*.377;
   g.bevel(x,.125+.215*j,.51,.376,.211,.257,tint(0x865d44,r(.67,1.12)),M.rock,r(.008,.019),.694);
  }
  g.bevel(0,.906,0,2.986,.134,1.223,0x413e37,M.wrought,.024,.692);
  g.bevel(0,.964,.59,3.057,.107,.102,0x433a33,M.wrought,.013,.532);
  for(let k=-7;k<=7;k++)g.ball(.206*k,.967,.641,.01,.011,.006,C.iron,M.iron,8,4);
  for(let j=0;j<3;j++)for(let i=0;i<15;i++){
   let x=-1.347+i*.19,z=.186+.128*j;
   const s=r(.024,.051);
   boulder(g,r,x,.985+r(-.012,.009),z,s,s*r(.795,1.26),s,tint(0x55372a,r(.31,.956)),6,M.cinder);
  }
  for(let i=0;i<394;i++){
   const x=r(-1.323,1.323),z=r(-.47,.473),s=r(.025,.103);
   const f=smooth(.523,.093,abs(z))*smooth(1.387,.91,abs(x));
   const h=.984+.079*f+r(-.047,.026);
   boulder(g,r,x,h,z,s,s*r(.455,.923),s*r(.731,1.073),
    tint(0xe5693a,r(.29,.824)+.19*f),r.int(5,8),M.cinder);
  }
  for(let s of [-1,1]){
   // The two cheeks screen the side walls.
   for(let k=0;k<3;k++)for(let i=0;i<3;i++)
    g.bevel(s*1.394,1.045+.139*k,-.432+i*.353,.217,.143,.349,tint(0x724f3f,r(.65,1.17)),M.rock,.017,.793);
   for(let i=0;i<4;i++){
    let p=[s*(1.074-.156*i),1.073+r(.014,.038),.141],q=[s*(1.407+.179*i),1.32+r(.018,.216),1.134];
    g.rod(p,lerp3(p,q,.235),.017,0xd74a13,M.cinder,8);
    g.rod(lerp3(p,q,.228),q,.016,tint(0x6d5341,r(.68,.958)),M.wrought,9);
   }
   for(let j=0;j<2;j++)g.rod([s*1.49,1.539,-.419+.493*j],[s*1.591,1.923,-.419+.95*j],.027,C.iron,M.wrought,9);
   g.quad([1.64*s,1.992,-.82],[s*1.64,1.992,.639],[s*.861,3.19,-.31],[s*.861,3.19,-.846],0x44372f,M.wrought);
  }
  g.bevel(0,1.935,.627,3.388,.141,.119,0x725647,M.wrought,.012);
  g.bevel(0,3.213,-.308,1.857,.101,.142,0x624537,M.wrought,.011);
  const p=(t,h)=>[t*mix(1.649,.868,h),mix(1.974,3.232,h),mix(.644,-.31,h)];
  for(let k=0;k<12;k++){
   const t=k/6-1;
   g.quad(p(t,0),p(t+1/6,0),p(t+1/6,1),p(t,1),tint(0x5f544a,r(.691,.981)),M.wrought);
  }
  for(let k=-4;k<=4;k++){
   const t=k*.25;
   g.beam(p(t,0),p(t,1),.033,.028,0x705645,M.wrought);
   for(let j=0;j<9;j++){
    const [x,h,z]=p(t,.104*j+.055);
    g.ball(x,h+.011,z+.014,.011,.011,.011,0x867767,M.iron,8,5);
   }
   g.ball(t*1.64,1.941,.695,.016,.018,.01,0x928272,M.iron,9,6);
  }
 });
}
