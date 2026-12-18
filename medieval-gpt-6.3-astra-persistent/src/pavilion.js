// Cloth in local metres. A bolt keeps its own warp/weft orientation through
// the turn of the eaves and down a wall. Sample the shared grid only once.
import {M,C} from './mesh.js';
import {TAU,PI,sin,cos,tint,random,lerp3,sub,cross,unit,mix,smooth} from './math.js';
import {terrainHeight} from './terrain.js';
import {sack,cask,crate} from './props.js';

function panel(g,U,V,fn,dye,lo=0,hi=2.2){
 const row=U+1,p=[];
 g.room(row*(V+1));
 for(let y=0;y<=V;y++)for(let x=0;x<=U;x++)p.push(fn(x/U,y/V));
 const off=g.count;
 for(let y=0;y<=V;y++)for(let x=0;x<=U;x++){
  const i=y*row+x;
  const a=sub(p[x<U?i+1:i],p[x?i-1:i]);
  const b=sub(p[y<V?i+row:i],p[y?i-row:i]);
  g.vertex(p[i],unit(cross(a,b)),[x/U,mix(lo,hi,y/V)],dye,M.canvas);
  const n=off+i;
  if(x<U&&y<V)g.indices.push(n,n+1,n+1+row,n,n+1+row,n+row);
 }
}
function stay(g,floor,a,x,z,r){
 const h=floor(x,z),pin=[x,h+.109,z],loop=lerp3(a,pin,.81);
 const mid=lerp3(a,pin,.37);mid[1]-=r(.014,.067);
 g.rod(a,mid,.013,0xa5895e,M.oak,5,.012,false);
 g.rod(mid,pin,.012,0x987d56,M.oak,5,.012,false);
 g.rod([x*.986,h-.142,z*.986],[x*1.012,h+.211,z*1.012],.036,0x735338,M.oak,6,.043);
 g.rod([loop[0]-.058,loop[1]+.013,loop[2]],[loop[0]+.073,loop[1]-.013,loop[2]],.026,C.dark,M.oak,6);
}
function marquee(w,r,floor,blue,dye){
 const g=w.g,n=r.pick([10,12,12,14]),step=TAU/n;
 const H=r(3.941,4.896),e=r(1.968,2.446),R=r(2.143,2.423);
 const iron=blue?C.brass:C.iron, ox=r(-.121,.12),oz=r(-.161,.119);
 const welt=blue?0x8b6133:0x664037;
 const pegs=[];
 for(let j=0;j<n;j++){
  let a=step*j,d=R+r(-.038,.038),x=sin(a),z=cos(a);
  let extra=r(.196,.386),b=[x*(d+extra),0,z*(d+extra)];
  b[1]=floor(b[0],b[2])-.045;
  let top=[x*d,e+r(-.072,.083),z*d];
  pegs.push({b,top});
  g.rod([x*d*.94,floor(x*d*.94,z*d*.94)-.09,z*d*.94],top,.036,C.dark,M.oak,6,.031);
  if(j&&j%2===1){
   stay(g,floor,top,x*(R+.869),z*(R+.869),r);
   g.ball(top[0],top[1]+.019,top[2],.047,.074,.047,iron,M.iron,6,4);
  }
 }
 for(let j=0;j<n;j++){
  const A=pegs[j],B=pegs[(j+1)%n],alpha=step*(j+.5);
  const sx=sin(alpha),sz=cos(alpha),k=r(0,TAU);
  const fabric=tint(dye,r(.902,1.04)),sag=r(.04,.119),dent=r(.061,.144);
  const radial=(a,d,y=0)=>[a[0]+sx*d,a[1]+y,a[2]+sz*d];
  function eave(u){
   return radial(lerp3(A.top,B.top,u),-dent*.34*sin(PI*u),-sag*sin(PI*u));
  }
  // Gather each door leaf from a broad attachment to a narrow tie.
  const door=j===0||j===n-1;
  function wall(u,v){
   let t=u;
   if(door){
    let w=(.52+.469*Math.exp(-((v-.448)**2)*14.31))*(1.-smooth(.56,1,v))*.908;
    t=j===0?mix(u,1,w):mix(u,0,w);
   }
   const h=sin(PI*v),lo=lerp3(A.b,B.b,t);
   const freq=door?31.1:14.6;
   const flutter=.046*sin(freq*u+sin(v*4.17+k))+.018*cos(27.13*u+v*3.71+k);
   const drape=sin(u*PI)*((door?.071:-dent)*h+flutter*(1-v)*(door?2.16:1.)+.014*sin(18.*v+u*4.));
   return radial(lerp3(lo,eave(t),v),drape,.021*sin(PI*u)*sin(39*v+u*17)*h);
  }
  panel(g,door?14:9,11,wall,fabric);
  if(door){
   const tie=wall(.5,.446);
   g.rod(wall(0,.46),[tie[0]+sx*.099,tie[1]+.004,tie[2]+sz*.099],.033,welt,M.cloth,6);
   g.rod(tie,[tie[0]+sx*.066,tie[1]-.397,tie[2]+sz*.066],.018,welt,M.cloth,5);
  }
  function canopy(u,v){
   const hem=eave(u);
   const h=sin(v*PI),a=sin(PI*u);
   const tip=[ox+.084*sin(step*(u+j)),H,oz+.084*cos(step*(u+j))];
   const folds=.027*sin(18.84*u+.51*sin(7.*v+k))+.013*cos(u*34.7-v*4.+k);
   let p=lerp3(hem,tip,v);
   const drift=h*(-.16+a*(-.076+folds)),theta=step*(j+u);
   return [p[0]+drift*sin(theta),p[1]+h*(-.131+a*(folds-.064))+.009,p[2]+drift*cos(theta)];
  }
  panel(g,9,10,canopy,tint(fabric,j%2&&blue?.748:.973),3.,6.);
  const val=(u,v)=>{
   const span=sin(PI*u);
   const p=eave(u),theta=step*(j+u),d=.047+v*.042+.016*sin(u*20.842+k)*v*span;
   return [p[0]+d*sin(theta),p[1]+.029-v*(.167+.104*span+.043*span*sin(PI*5*u)),p[2]+d*cos(theta)];
  };
  panel(g,13,3,val,tint(welt,r(.827,1.203)),-2.,-1.);
  let last=val(0,0);
  for(let i=1;i<=4;i++){
   let q=val(i*.25,0);g.rod(last,q,.026,welt,M.cloth,5,.026,false);last=q;
  }
  let a=canopy(0,0);
  for(let i=1;i<=5;i++){
   let b=canopy(0,i*.2);g.rod(a,b,.014,0xa38359,M.oak,5,.014,false);a=b;
  }
 }
 g.rod([0,-.19,0],[ox,H+.05,oz],.086,C.oak,M.oak,8,.049);
 g.cyl(ox,H+.029,oz,.234,.095,.179,iron,M.iron,12);
 if(blue)w.pennant(ox,H+.076,oz,1.639,1.498,true);
 else g.ball(ox,H+.16,oz,.092,.129,.092,iron,M.gold,9,5);
}
function wedge(w,r,floor,dye){
 const g=w.g,H=r(2.512,3.243),W=r(1.654,2.022),D=r(1.94,2.168);
 const lean=r(-.12,.097),sag=r(.141,.303);
 const roof=(s,u,t)=>{
  const z=mix(-D,D,u),a=sin(PI*u),h=sin(t*PI),k=sin(23*u+5.*t+z);
  const x=s*(W*(1.-t)-.163*h+.046*h*sin(u*7.703)+h*.048*sin(9.4*t+u*23.161)+.035*a*k*(1-t))+lean*t;
  const y=mix(floor(s*W,z)-.092,H-sag*a,t)-h*(.107+.028*k)+.037*sin(20.*u)*a*(1-t);
  return [x,y,z];
 };
 for(let s of [-1,1]){
  const z=s*D;
  const base=[.074,floor(0,z)-.203,z],tip=[lean,H+.079,z];
  g.rod(base,tip,.074,C.dark,M.oak,7,.044);
  g.rod([lean,H-.016,z],tip,.07,C.iron,M.iron,6);
  for(let j=0;j<5;j++){
   panel(g,6,12,(u,t)=>roof(s,(j+u)/5,t),tint(dye,r(.902,1.061)),0.,2.9);
   const heel=roof(s,j/4,.075);
   stay(g,floor,heel,s*(W+.43),heel[2],r);
  }
  if(s===1)panel(g,11,9,(u,t)=>{
   let p=lerp3(roof(-1,0,t),roof(1,0,t),u);
   p[2]+=.087*sin(PI*u)*sin(PI*t);return p;
  },tint(dye,.873));
  panel(g,9,14,(u,t)=>{
   const end=roof(s,1,t);
   const gathering=1.-.341*(1.-smooth(.44,.83,t))-.411*Math.exp(-((t-.341)**2)*16.);
   const p=lerp3(end,[lean,H*t,D],(1-u)*gathering);
   p[2]+=(.138+.071*sin(u*20.2+t*2))*sin(PI*t)*(1-u);
   return p;
  },tint(dye,.948));
 }
 for(let i=0;i<6;i++)g.rod(roof(1,i/6,1),roof(1,(i+1)/6,1),.019,0x84623e,M.oak,6,.019,false);
}

export function pavilion(w,x,z,s,a,blue){
 const g=w.g,r=random(Math.floor((x+73.511)*96833+(z+82.621)*201));
 g.at(x,terrainHeight(x,z)-.035,z,a,()=>{
  const floor=(x,z)=>{
   const p=g.point(x,0,z);
   return (terrainHeight(p[0],p[2])-p[1])/g.scale;
  };
  const dye=blue?r.pick([0x3e5158,0x425465,0x314454,0x354655]):r.pick([0xbcaa8c,0xc4b592,0x988362,0xa4906e,0x987f5a,0xb8a07d]);
  const family=blue||s>1.209;
  if(family)marquee(w,r,floor,blue,dye);else wedge(w,r,floor,dye);
  crate(g,-.87,floor(-.87,.67)-.07,.67,.681,.174,0x795332);
  sack(g,-.948,floor(-.948,.67)+.48,.75,.624);
  if(family)cask(g,1.319,floor(1.319,.31)-.067,.31,.936,0x6b4931);
  // The ember lives in an iron brazier resting on three splayed legs.
  const bx=family?.618:.46,bz=family?1.927:1.639,base=floor(bx,bz);
  g.at(bx,base,bz,0,()=>{
   for(let j=0;j<3;j++){
    const h=TAU*j/3;
    g.rod([sin(h)*.246,-.063,cos(h)*.246],[sin(h)*.141,.461,cos(h)*.141],.024,C.iron,M.iron,5);
   }
   g.cyl(0,.461,0,.102,.237,.238,C.iron,M.iron,10);
   g.cyl(0,.58,0,.24,.24,.046,C.brass,M.iron,10);
   g.cyl(0,.609,0,.194,.206,.041,0xac4112,M.ember,10);
   w.light(g.point(0,.795,0),6.744*s,5.36,.138);
   w.fire(g.point(0,.615,0),.58*s);
  });
 },s);
}

