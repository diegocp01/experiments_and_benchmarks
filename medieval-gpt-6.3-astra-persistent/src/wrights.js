// Wheelwright's work. The felloe is a ring of mortised timber segments.
// A narrow continuous tyre runs over their joints and mushrooms slightly on
// both edges. The timber grain follows each spoke and each segment.
import {M,C} from './mesh.js';
import {TAU,PI,cos,sin,lerp3,tint} from './math.js';
const wrought=0x69605a,lip=0x93816d;
export function pin(g,x,y,z,r=.045){
 g.cyl(x,y,z,r,r*.94,r*.454,wrought,M.wrought,8);
 g.cyl(x,y+r*.345,z,r*.694,r*.612,r*.331,lip,M.wrought,6);
}
export function wheel(g,x,y,z,r=.723,n=10){
 const rim=r*.896;
 const s=x<0?-1:1;
 g.at(x,y,z,PI/2*s,()=>{
  const offset=.071+sin(x*23.441+z*78.27)*.213;
  const span=TAU/n;
  for(let i=0;i<n;i++){
   const angle=offset+i*span;
   g.tilt(0,0,0,0,angle,()=>{
    g.joinery([0,.128*r,.003],[0,.857*r,-.018],r*.089,r*.091,0xa47b52,.008);
    g.timber(0,.247*r,0,r*.126,.224*r,.115*r,C.oak,.012);
    const a=.811*r,b=.97*r;
    const X=(u,v,w)=>[sin(u*(span*.5-.0014))*v,cos(u*(span*.5-.0014))*v,w*.098*r];
    const color=tint(0x9b6941,.911+.091*cos(i*7.04+x));
    for(let side of [-1,1]){
     g.face(X(side,a,-1),X(side,a,1),X(side,b,1),X(side,b,-1),C.dark,M.oak);
    }
    for(let k=0;k<3;k++){
     const u=2*k/3-1,v=2*(k+1)/3-1;
     for(let side of [-1,1])g.face(X(u,a,side),X(v,a,side),X(v,b,side),X(u,b,side),color,M.oak,.478*i+k*r*span*.31,.371);
     g.face(X(u,a,-1),X(v,a,-1),X(v,a,1),X(u,a,1),tint(color,.84),M.oak);
     g.face(X(u,b,-1),X(v,b,-1),X(v,b,1),X(u,b,1),C.dark,M.oak);
    }
    if(i%2===0)g.bevel(0,.896*r,.094*r,.131*r,.186*r,.038*r,wrought,M.wrought,.008);
    g.rod([0,rim,.093*r],[0,rim,.128*r],.036*r,lip,M.wrought,7,.028*r);
   });
  }
  const H=(u,q,v)=>[sin(u)*q*r,cos(u)*q*r,v*r];
  const rings=[[.952,-.096],[.973,-.117],[1.003,-.086],[1.006,.087],[.979,.118],[.952,.091]];
  for(let j=0;j<3*n;j++){
   const a=j*TAU/(3*n),b=(j+1)*TAU/(3*n);
   for(let i=1;i<rings.length;i++){
    const A=rings[i-1],B=rings[i];
    g.face(H(a,...A),H(b,...A),H(b,...B),H(a,...B),i===3?wrought:lip,M.wrought,j*.21);
   }
  }
  g.rod([0,0,-.218*r],[0,0,.226*r],.235*r,C.oak,M.oak,14,.207*r);
  for(let d of [-.205,.146,.215])g.torus(0,0,d*r,.219*r,.026*r,wrought,M.wrought,16,5);
  g.rod([0,0,.215*r],[0,0,.306*r],.156*r,lip,M.wrought,12,.13*r);
  g.rod([0,0,.281*r],[0,0,.363*r],.084*r,wrought,M.wrought,7,.083*r);
  g.tilt(0,0,.338*r,0,.861,()=>g.cyl(0,0,0,.023*r,.017*r,.251*r,lip,M.wrought,7));
 });
}
// A little slack gives weight to the unsupported centre of the rope.
export function lashing(g,a,b,dip,r=.023,colour=0xa88252,n=7) {
 let last=a;
 for(let j=1;j<=n;j++){
  const f=j/n,p=lerp3(a,b,f);
  p[1]-=dip*4*f*(1-f);
  g.rod(last,p,r,tint(colour,1-.082*(j%2)),M.leather,6,r,false);
  last=p;
 }
}

