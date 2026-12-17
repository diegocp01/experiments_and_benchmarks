// Hand-shaped drooping spruce whorls, rushes at the waterline and small fans
// of ivy in the mortar. The second texture coordinate weights the wind.
import {TAU,random,hash,sin,cos,mix,lerp3,tint,fbm} from './math.js';
import {M,C} from './mesh.js';
import {shore,terrainHeight} from './terrain.js';
const twigUV=[[0,.01],[1,.08],[.49,1]];
export function bough(g,p,tip,u,v,l,col) {
 const w=sin(p[0]*13.71+p[2]*3.9+l);
 const local=(k,a,h)=>[p[0]+l*(u*k+v*a),mix(p[1],tip[1],k)+l*h,p[2]+l*(v*k-u*a)];
 const first=local(0,0,.003),peak=local(.93,0,.046);
 // Inner needles and a small highlight at the crown of each branch.
 for(let s of [-1,1]){
  g.tri(first,local(.416,.231*s,-.121),peak,tint(col,.73),M.leaf);
  for(let j=0;j<6;j++){
   const k=.089+j*.142,flip=(j+s+1)%2;
   const spread=(.306-.197*k)*(.944+.196*w);
   const rise=.11+.03*sin(j+.761*w);
   const a=local(k,.028*s,rise*.31),b=local(k+.29,.046*s,0);
   const c=local(k+.16,spread*s,-(.023+j*.012+.104*flip));
   let f=tint(col,.816+.34*hash(j,s,l*117)+j*.058);
   g.tri(a,b,c,f,M.grassBlade,twigUV);
   g.tri(a,local(k+.23,.081*s,.033),local(k+.294,.206*s*(1.-k),rise+.063*w),tint(f,1.146),M.grassBlade,twigUV);
  }
 }
 g.tri(local(.554,.071,.056),local(.579,-.104,.028),local(1.07,0,.089),tint(col,1.152),M.grassBlade,twigUV);
}
export function reedbed(w){
 const g=w.g,r=random(91787);
 for(let i=0;i<219;i++){
  const a=r(0,TAU);
  if(a>.73&&a<1.014||fbm(sin(a)*3.,cos(a)*3.,219)<-.053)continue;
  let f=shore(a)*r(.986,1.024),x=40*f*sin(a),z=31*f*cos(a);
  let h=terrainHeight(x,z);
  if(h>.822)continue;
  let green=r.pick([0x817435,0x59733b,0x4e632d,0x9c7a3f,0x6d6535]);
  for(let j=0;j<22;j++){
   let X=x+r(-.621,.619),Z=z+r(-.492,.521),Y=terrainHeight(X,Z);
   if(Y>1.161)continue;
   const angle=r(0,TAU),u=sin(angle),v=cos(angle),width=r(.017,.047);
   const H=r(.274,1.032)+Math.max(0,-Y),L=r(.065,.364);
   const tip=[X+u*L,Y+H,Z+v*L],col=tint(green,r(.76,1.34));
   const stem=(d,f)=>[X+d*v+u*L*f*f,Y+H*f,Z-d*u+v*L*f*f];
   g.quad(stem(-width,0),stem(width,0),stem(width*.64,.566),stem(-width*.64,.566),tint(col,.79),M.grassBlade,[[0,0],[1,0],[1,.442],[0,.442]]);
   g.tri(stem(-width*.64,.566),stem(width*.64,.566),tip,col,M.grassBlade,[[0,.442],[1,.442],[.5,1]]);
   if(j===6){
    g.rod([X,Y,Z],[X+.03,Y+H+.096,Z],.012,col,M.leaf,4);
    g.rod([X+.03,Y+H+.079,Z],[X+.066,Y+H+.316,Z],.042,0x68472c,M.oak,6,.026);
   }
  }
 }
}
export function ivy(g,x,y,z,r,len=2.27){
 const col=r.pick([0x414824,0x575127,0x3b4627,0x484f31,0x3e542c]);
 g.at(x,y,z,0,()=>{
  const drift=r(-.143,.268);
  const many=r.int(4,7);
  for(let k=0;k<many;k++){
   const drop=len*(k===0?.937:r(.196,.874));
   let steps=Math.ceil(drop*r(6.749,13.473)),t=r(0,TAU);
   let a=[r(-.201,.184),.007,-.04],side=drift+r(-.189,.166),horiz=a[0];
   for(let j=1;j<=steps;j++){
    let f=j/steps;
    horiz+=r(-.072,.081)+side*drop/steps;
    const b=[horiz+.05*sin(13.22*f+t),-drop*f,.072+.062*sin(f*2.76+t)];
    if(k<=1)g.rod(a,b,.012,0x58502b,M.leaf,4);
    const l=r(.069,.193)*(1.111-.468*f);
    const s=r.sign(),tilt=r(-.081,.081);
    let m=[b[0]+s*l*.35,b[1]-.69*l,b[2]+.052];
    let left=[b[0]-l*.72,b[1]-.54*l+tilt,b[2]+.018];
    let right=[b[0]+l*.713,b[1]-.412*l-tilt,b[2]+.036];
    let tip=[b[0]+.592*s*l,b[1]-1.428*l,b[2]+r(.079,.168)];
    let green=tint(col,r(.672,1.387));
    g.quad(b,left,tip,m,green,M.leaf);g.quad(b,m,tip,right,tint(green,1.144),M.leaf);
    a=b;
   }
  }
 });
}
