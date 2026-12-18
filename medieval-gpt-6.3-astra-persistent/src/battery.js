import {MeshWriter,M,C} from './mesh.js';
import {bombard} from './bombard.js';
import {sin,cos,PI,TAU,random,unit,add,mul,sub} from './math.js';

const lip=1.413;
const edge=0xa78753,iron=0x676057;

function bed(g,r){
 // Hardwood base on the field. The circular iron path under the
 // cheeks allows each carriage to traverse separately.
 for(let j=0;j<6;j++){
  const h=j*.348-.872;
  g.timber(h,.128,0,.339,.354,r(2.75,2.88),r.pick([C.dark,C.oak,0x855b41]),.029);
 }
 g.cyl(0,.326,0,1.012,.983,.052,0x453d34,M.wrought,72);
 g.tilt(0,.349,0,PI/2,0,()=>g.torus(0,0,0,.944,.022,iron,M.wrought,80,8));
 for(let s of [-1,1])for(let j=0;j<2;j++){
  const x=s*(.349+j*.477);
  for(let d of [-1,1]){
   g.bevel(x,.152,d*1.414,.155,.346,.108,iron,M.wrought,.013);
   g.bevel(x,.31,d*1.239,.155,.057,.424,0x55514b,M.wrought,.008);
   for(let h of [.076,.217])g.ball(x,h,d*1.468,.029,.029,.016,edge,M.wrought,10,5);
   g.rod([x,.318,d*1.114],[x,.365,d*1.114],.038,iron,M.wrought,6);
  }
 }
 for(let i=0;i<26;i++){
  const a=i*TAU/26;
  g.ball(.903*sin(a),.351,.903*cos(a),.016,.014,.016,edge,M.wrought,10,6);
 }
}
function carriage(){
 const g=new MeshWriter();
 // The axle is the moving origin. Both sockets, caps and cheeks
 // follow the yaw and recoil. The barrel alone elevates about X.
 for(let s of [-1,1]){
  const x=s*.724;
  g.timber(x,-.841,0,.325,.251,1.956,0x6f4e35,.021);
  g.timber(x,-.597,0,.278,.242,1.444,0x8a6039,.018);
  g.timber(x,-.348,0,.269,.269,1.102,0x735338,.018);
  for(let d of [-1,1]){
   g.timber(x,-.133,d*.368,.278,.201,.308,0x785238,.014);
   g.joinery([x,-.731,d*.853],[x,-.239,d*.463],.127,.133,C.oak,.014);
   g.bevel(x,-.844,d*.923,.341,.268,.121,iron,M.wrought,.008);
   g.bevel(s*.87,-.448,d*.358,.028,.736,.138,0x514939,M.wrought,.008);
   for(let i=0;i<4;i++){
    const h=-.755+i*.208;
    g.rod([s*.873,h,d*.358],[s*.909,h,d*.358],.037,0x7d694d,M.wrought,8,.033);
    g.ball(s*.909,h,d*.358,.009,.019,.019,edge,M.wrought,9,5);
   }
   g.bevel(x,-.048,.301*d,.31,.074,.205,iron,M.wrought,.009);
   g.cyl(x,.002,d*.31,.035,.034,.047,iron,M.wrought,6);
  }
  g.rod([s*.576,0,0],[s*.878,0,0],.213,0x524c43,M.wrought,48);
  g.at(x,0,0,PI/2,()=>{
   for(let i of [-1,1])g.torus(0,0,i*.142,.196,.016,0x927553,M.wrought,48,8);
   // Forged cap across the full width of the bearing.
   for(let j=0;j<24;j++){
    const P=(k,r,z)=>[r*cos(k*PI/24),r*sin(k*PI/24),z];
    g.quad(P(j,.241,.102),P(j+1,.241,.102),P(j+1,.241,-.102),P(j,.241,-.102),iron,M.wrought);
    for(let d of [-1,1])g.quad(P(j,.207,.102*d),P(j,.241,.102*d),P(j+1,.241,.102*d),P(j+1,.207,.102*d),iron,M.wrought);
   }
  });
  g.timber(0,-.864,s*.692,1.251,.201,.221,C.oak,.018);
  for(let j=0;j<5;j++)g.torus(x,-.842,(.616+j*.046)*s,.204,.023,0x9f7e4f,M.leather,23,7);
 }
 return g.geometry();
}
export function battery(w,x,y,z,angle,s){
 const g=w.g,r=random(1402),shape=bombard(lip),saddle=carriage();
 const stations=[];
 g.at(x,y,z,angle,()=>{
  for(let d of [-1,1]){
   const heading=d===1?.079:-.121;
   g.at(1.277*d,0,.29*d,heading,()=>{
    bed(g,r);
    const origin=g.point(0,1.318,0),scale=g.scale;
    const muzzle=g.point(0,1.318+lip*.96,lip*.28);
    const fire={p:muzzle.slice(),size:0,seed:3.171+2.226*d,kind:0};
    w.flames.push(fire);
    stations.push({shape,saddle,origin,angle:angle+heading,scale,fire,mortar:true,muzzle});
   },d===1?.916:1.014);
  }
  for(let j=0;j<11;j++){
   const row=j<6?0:1,k=row?j-6:j;
   g.at(-1.31+.463*(k+row*.5),.221+row*.354,-2.27+r(-.088,.091),r(0,TAU),()=>{
    g.ball(0,0,0,.229,.224,.231,r.pick([0x695b49,0x373633,0x49443d]),M.rock,25,15);
    g.torus(0,.217,0,.046,.011,C.iron,M.wrought,17,6);
   });
  }
  for(let side of [-1,1])g.timber(0,.113,-2.26+side*.234,3.13,.167,.127,C.dark,.02);
  for(let j=0;j<5;j++)beadAt(-2.23,.035+j*.06,-2.269,.403-j*.008);
  function beadAt(x,y,z,u){g.at(x,y,z,y*.51,()=>g.tilt(0,0,0,PI/2,0,()=>g.torus(0,0,0,u,.032,0xa57543,M.leather,36,9)))}
  g.rod([2.583,.092,-2.556],[2.213,1.119,.157],.047,C.pine,M.sawn,10);
  g.rod([2.583,.092,-2.556],[2.497,.289,-2.031],.153,0x3a342a,M.cloth,12,.12);
  w.torch(-.014,2.319,-1.817,.822,false,8,2.37);
 },s);
 return stations;
}
export function muzzleAt(station,shot){
 const delta=sub(shot.to,station.origin);
 delta[1]+=4.905*shot.plannedFlight**2;
 const direction=unit(delta);
 return add(station.origin,mul(direction,station.scale*lip));
}
