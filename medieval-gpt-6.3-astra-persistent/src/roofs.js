// A stone slate is bedded at the head and laps over the course below.
// Map one row of the scanned slates to each lap. A few slates share a
// single cut, while their separate grain, joints and roughness survive
// right up to the eye. The lip is real silhouette and casts a shadow.
import {M,C} from './mesh.js';
import {TAU,PI,random,cos,sin,hypot,tint,mix,max,sub,unit,cross,mul,add,distance,lerp3} from './math.js';

const pitch=4.58/27;
function weather(g,point){
 const [x,y,z]=g.point(point);
 return random(Math.round(x*7243+y*34393-z*9610));
}
function lap(g,r,col,a,b,c,d,lo,hi,span,tip=false){
 const row=r.int(0,26);
 const u=r(.17,4.37),v=pitch*(row+.911),top=v-pitch*.873;
 const width=span*r(.679,.844);
 const tone=r(.859,1.143),rock=tint(col,tone*r(.935,1.076),tone,tone*r(.932,1.044));
 if(tip)g.tri(a,b,c,rock,M.slate,[[u,v],[u+width,v],[u+width*.5,top]]);
 else g.quad(a,b,c,d,rock,M.slate,[[u,v],[u+width,v],[u+width,top],[u,top]]);
 // Dark, broken cleavage plane exposed at the lower edge.
 g.face(lo,hi,b,a,tint(rock,r(.382,.658)),M.rock,u,v);
}
export function slatePlane(g,A,B,C0,D,col=C.slate){
 const width=distance(A,B),end=distance(C0,D);
 const length=distance(lerp3(A,B,.5),lerp3(D,C0,.5));
 const normal=unit(cross(sub(B,A),sub(D,A)));
 const rows=max(2,Math.round(length/.243)),r=weather(g,A);
 function at(u,v,lift){
  const p=lerp3(lerp3(A,B,u),lerp3(D,C0,u),v);
  return add(p,mul(normal,lift));
 }
 for(let j=0;j<rows;j++){
  const v=j/rows,top=(j+1)/rows;
  const span=mix(width,end,v);
  const N=max(1,Math.round(span/r(.315,.441)));
  const count=top===1&&end<.001?max(1,Math.ceil(span/.421)):N;
  const tip=top===1&&end<.001;
  let start=0;
  for(let i=0;i<count;i++){
   const right=i+1===count?1:(i+r(.79,1.17))/count;
   const u0=start+.0016/span,u1=right-.0016/span;
   const v0=v-r(.011,.039)/length,v1=v0+r(-.013,.013)/length;
   const rise=r(.023,.046),edge=r(-.008,.008);
   lap(g,r,col,at(u0,v0,rise),at(u1,v1,rise+edge),at(u1,top,.005),at(u0,top,.005),
    at(u0,v0,-.006),at(u1,v1,-.006),span*(right-start),tip);
   start=right;
  }
 }
}

// On the turrets the number of slates falls with circumference. A short
// stagger prevents a vertical joint from running from ridge to cornice.
export function slateCone(g,y,r0,y1,r1,col=C.slate){
 const H=y1-y,R=r0-r1,L=hypot(H,R);
 const rows=max(2,Math.round(L/.243)),r=weather(g,[0,y,r0]);
 const point=(a,t,lift)=>{
  const radius=mix(r0,r1,t)+lift*H/L;
  return [sin(a)*radius,y+H*t+lift*R/L,cos(a)*radius];
 };
 for(let j=0;j<rows;j++){
  const t=j/rows,radius=mix(r0,r1,t),end=(j+1)/rows;
  const N=max(14,Math.round(TAU*radius/r(.322,.42)));
  const offset=r(0,TAU),bias=radius*(1-cos(PI/N));
  const wave=r(0,TAU);
  for(let i=0;i<N;i++){
   const a=offset+i*TAU/N+.001/radius,b=offset+(i+1)*TAU/N-.001/radius;
   const u=t-(r(.009,.037)+.011*sin(a*5+wave))/L,v=u+r(-.011,.011)/L;
   const rise=r(.023,.044)+bias;
   lap(g,r,col,point(a,u,rise),point(b,v,rise+r(-.008,.008)),
    point(b,end,bias+.006),point(a,end,bias+.006),point(a,u,-.006),point(b,v,-.006),TAU*radius/N);
  }
 }
}

// Folded sheets around a roll, held down by short raised straps. The
// slight colour changes follow the sheets, not the faces of the roof.
export function ridge(g,a,b,radius,colour=0x77838d){
 const r=weather(g,a),length=distance(a,b),n=max(1,Math.round(length/1.18));
 g.rod(a,b,radius*.78,0x383b40,M.iron,8);
 for(let i=0;i<n;i++){
  const u=lerp3(a,b,i/n),v=lerp3(a,b,(i+1)/n);
  g.rod(u,v,radius,tint(colour,r(.812,1.047)),M.iron,8,radius*.931,false);
  g.rod(u,lerp3(u,v,.042),radius*1.172,0x585c59,M.iron,8,radius*1.137);
 }
}


// A recessed quatrefoil in the tympanum, built out in limestone rings.
export function blindRose(g,h,l,z,rich){
 const size=Math.min(.395,l*.23,h*.231);
 g.at(0,.353*h,z+.044,0,()=>{
  g.tilt(0,0,0,PI/2,0,()=>g.cyl(0,0,0,1,1,.144,0x332f2d,M.rock,18));
  g.torus(0,0,.063,1.059,.136,0x9c998a,M.rock,20,6);
  if(!rich)return;
  g.torus(0,0,.145,.913,.076,C.pale,M.rock,23,6);
  for(let i=0;i<4;i++){
   const angle=TAU*i/4;
   g.torus(.499*cos(angle),.499*sin(angle),.114,.379,.081,0xaaa999,M.rock,14,6);
  }
  g.ball(0,0,.172,.225,.225,.127,C.pale,M.rock,9,6);
 },size);
 if(!rich)return;
 for(let side of [-1,1]){
  g.beam([side*(l-.191),.013,z+.117],[0,h-.241,z+.117],.092,.139,0xb5b09b,M.rock);
  g.bevel(side*(l-.214),.052,z+.114,.348,.207,.32,C.stone,M.rock,.019);
 }
 g.bevel(0,.056,z+.089,1.624*l,.118,.197,0x9a9a8d,M.rock,.014);
}

// Lead aprons wrap the timber plate. Drip beads along the edge catch
// glancing skylight, with separate folded joints and pegs along the run.
export function fascia(g,length,depth){
 const a=length*.5;
 g.rod([-a,-.065,depth+.096],[a,-.065,depth+.096],.036,0x646e74,M.iron,7);
 const n=Math.ceil(length/1.35);
 for(let i=0;i<n;i++){
  const x=(i+.5)*length/n-a;
  g.box(x,-.011,depth+.101,.055,.192,.027,0x474b4c,M.iron);
  g.ball(x,-.025,depth+.118,.014,.016,.009,0x98794b,M.iron,6,4);
 }
}

export function finial(g,y,r){
 // The last slates tuck underneath a hammered collar and gilded neck.
 const low=Math.max(.148,.034*r+.105);
 const palette=[0x756144,0x826a3e,0x8f733b,0xb79256,0xca9a45,0xe0af56];
 for(const [a,b,ra,rb,k] of [
  [-.331,-.243,low+.088,low+.043,0],[-.244,-.218,low+.067,low+.062,2],
  [-.219,-.097,low+.047,.129,0],[-.098,-.064,.155,.159,3],
  [-.065,.018,.126,.098,1],[.018,.063,.097,.139,4],
  [.245,.321,.128,.09,4],[.321,.365,.099,.083,2],[.365,.71,.064,.004,5]
 ])g.cyl(0,y+(a+b)*.5,0,ra,rb,b-a,palette[k],M.gold,14);
 g.ball(0,y+.157,0,.17,.168,.17,palette[4],M.gold,16,9);
 g.cyl(0,y+.16,0,.177,.177,.026,0xf5cb74,M.gold,16);
}
