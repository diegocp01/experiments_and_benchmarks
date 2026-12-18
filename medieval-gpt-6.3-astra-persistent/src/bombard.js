// The besiegers' badge is cast into the metal. Build the relief on
// the curved mould itself so even the ends of the crescent touch it.
import {M,MeshWriter} from './mesh.js';
import {TAU,PI,cos,sin,unit,tint,random,mix,sub,cross,hypot} from './math.js';

const bronze=0x977553,gold=0xcba468,collar=0x624c37,iron=0x625f5b;
const width=y=>.498+(y-.392)*(.024/.525);
function relief(g){
 const p=(x,y,d)=>{
  const r=width(y)+d,a=x/.512;
  return [r*sin(a),y,r*cos(a)];
 };
 // Rounded edges become polished at the tips. Dark cast metal remains
 // in the valleys. Wrap the impressed line following the inner curve.
 const R=.119,c=.075,a=1.156,ri=hypot(R*cos(a)-c,R*sin(a));
 const alpha=Math.acos((R*cos(a)-c)/ri);
 function crescent(t,f){
  const b=a+t*(TAU-2*a),d=alpha+t*(TAU-2*alpha);
  const x=mix(R*cos(b),c+ri*cos(d),f),y=mix(R*sin(b),ri*sin(d),f);
  return p(x-.017,.654+y,-.002+Math.pow(Math.max(0,sin(PI*t)),.416)*(.006+.016*sin(PI*f)**.529));
 }
 const steps=40;
 for(let i=0;i<=steps;i++)for(let j=0;j<=8;j++){
  const t=.001+.998*i/steps,f=j/8;
  const du=sub(crescent(t+.0005,f),crescent(t-.0005,f));
  const dv=sub(crescent(t,Math.min(1,f+.003)),crescent(t,Math.max(0,f-.003)));
  const k=g.vertex(crescent(t,f),unit(cross(du,dv)),[.246*t,.078*f],tint(gold,.672+.422*sin(PI*f)),M.chased);
  if(i&&j)g.indices.push(k-10,k-1,k,k-10,k,k-9);
 }
 // Raised and bevelled eight-point star in the cup of the moon.
 const star=(i,f,h)=>{
  const r=(i%2?.023:i%4?.049:.073)*f;
  return p(.049+r*cos(i*PI/8),.653+r*sin(i*PI/8),h);
 };
 for(let i=0;i<16;i++){
  const mid=i%2===0;
  const edge=j=>star(j,.897,j%2===0?.012:.005);
  g.quad(star(i,1,-.003),star(i+1,1,-.003),edge(i+1),edge(i),bronze,M.chased);
  g.tri(edge(i),edge(i+1),star(0,0,.03),mid?gold:0xb38952,M.chased);
 }
}
function liftingRing(g){
 // Two lugs carry the head of a flattened iron ring. Leave an air gap
 // beneath the lower arc, including where it passes over a moulding.
 const clasp=0x91744e;
 g.ball(0,.702,.503,.12,.128,.049,collar,M.castBronze,32,14);
 g.torus(0,.704,.513,.104,.011,gold,M.chased,40,9);
 g.ball(0,.701,.546,.075,.073,.014,clasp,M.chased,24,11);
 for(let i=0;i<8;i++){
  const x=.089*cos(i*TAU/8),y=.703+.089*sin(i*TAU/8);
  g.ball(x,y,.533,.009,.009,.013,gold,M.chased,9,5);
 }
 g.at(0,.699,.594,PI/2,()=>g.torus(0,0,0,.066,.023,clasp,M.chased,32,11));
 g.torus(0,.554,.602,.147,.0245,iron,M.bail,58,12);
 for(let s of [-1,1]){
  g.at(.147*s,.554,.602,0,()=>g.tilt(0,0,0,PI/2,0,()=>{
   g.torus(0,0,0,.023,.008,clasp,M.bail,24,7);
  }));
 }
}
function ornament(g){
 const r=random(7257);
 for(let j=0;j<8;j++){
  g.at(0,0,0,TAU*j/8,()=>j%4===0?liftingRing(g):relief(g));
  g.at(0,0,0,TAU*(j+.5)/8,()=>{
   const A=(x,y,d)=>{
    const a=x/.512,z=width(y)+d;return [z*sin(a),y,z*cos(a)];
   };
   // Double palm leaf with a central vein and a punched dot.
   for(let s of [-1,1]){
    let last;
    for(let i=0;i<=31;i++){
     const t=i/31,y=.486+t*.339,x=.033*sin(t*PI);
     const next=[A(0,y,.0136),A(s*x*.617,y,.008),A(s*(.003+x),y,-.002)];
     if(last)for(let k=0;k<2;k++){
      const q=[last[k],last[k+1],next[k+1],next[k]];
      g.quad(...(s<0?q.reverse():q),k?bronze:0xb99666,M.chased);
     }
     last=next;
    }
   }
   g.ball(0,.654,.527,.017,.022,.016,collar,M.chased,16,7);
  });
 }
 for(let i=0;i<28;i++){
  const a=TAU*i/28;
  g.at(0,0,0,a,()=>{
   for(let [h,d] of [[-.34,.567],[.286,.523],[1.315,.636]]){
    const v=h+r(-.002,.002),s=r(.874,1.17);
    g.ball(0,v,d,.023*s,.023*s,.015*r(.926,1.1),tint(gold,r(.64,.962)),M.chased,14,7);
   }
  });
 }
}
// A single radial unwrap preserves the grain across cast shoulders.
// Keep the black throat, face of the lip and outside skin connected.
export function bombard(lip){
 const g=new MeshWriter();
 const profile=[
  [-.767,.006],[-.765,.098],[-.731,.256],[-.689,.381],[-.641,.457],
  [-.579,.502],[-.538,.521],[-.421,.539],[-.398,.56],[-.386,.564],
  [-.302,.57],[-.286,.558],[-.267,.537],[-.06,.506],[.183,.487],
  [.199,.498],[.211,.517],[.225,.521],[.356,.526],[.372,.522],[.392,.498],
  [.917,.522],[.953,.56],[1.156,.567],[1.193,.573],[1.215,.598],[1.239,.629],
  [1.266,.634],[1.367,.638],[1.381,.632],[1.404,.608],[lip,.592],
  [lip,.44],[1.409,.421],[1.397,.413],[1.353,.407],[.748,.386],[.596,.348],[.552,.307]
 ];
 const n=144;
 for(let k=1;k<profile.length;k++){
  const [a,u]=profile[k-1],[b,v]=profile[k],normal=unit([b-a,u-v,0]);
  const ring=a>=-.398&&b<=-.302||a>=.211&&b<=.372||a>=1.266&&b<=1.367;
  const colour=k>=34?0x39291d:ring?collar:bronze;
  for(let i=0;i<=n;i++){
   const phi=TAU*i/n,x=sin(phi),z=cos(phi);
   const N=[x*normal[0],normal[1],z*normal[0]];
   const q=g.vertex([x*u,a,z*u],N,[i/n,a],colour,M.castBronze);
   g.vertex([x*v,b,z*v],N,[i/n,b],colour,M.castBronze);
   if(i>0)g.indices.push(q-2,q,q+1,q-2,q+1,q-1);
  }
 }
 g.cyl(0,.544,0,.308,.309,.026,0x150e0a,M.black,52);
 for(const [y,r,t,c=gold] of [
  [-.402,.553,.024],[-.298,.561,.021],[.072,.49,.019,bronze],[.2,.513,.018],
  [.375,.521,.023],[.416,.503,.008,bronze],[.444,.502,.005],[.856,.521,.006],
  [.875,.522,.009,bronze],[.916,.524,.01],[.956,.555,.025],[1.009,.561,.006,collar],
  [1.171,.569,.009,bronze],[1.194,.566,.022],[1.266,.631,.019],[1.366,.635,.014],
  [1.411,.567,.004,collar],[1.411,.433,.006,bronze]
 ])g.tilt(0,y,0,PI/2,0,()=>g.torus(0,0,0,r,t,c,M.chased,120,10));
 ornament(g);
 for(let s of [-1,1]){
  g.rod([.43*s,0,0],[.928*s,0,0],.165,iron,M.wrought,48);
  g.rod([.454*s,0,0],[.566*s,0,0],.243,collar,M.castBronze,44,.223);
  g.rod([.544*s,0,0],[.563*s,0,0],.235,bronze,M.chased,44);
  g.rod([.89*s,0,0],[.963*s,0,0],.202,iron,M.wrought,46,.168);
  g.rod([.962*s,0,0],[.977*s,0,0],.139,collar,M.chased,38,.126);
  g.rod([.967*s,0,0],[.994*s,0,0],.057,iron,M.wrought,8,.048);
 }
 return g.geometry();
}
