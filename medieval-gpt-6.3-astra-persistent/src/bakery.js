import {M,C} from './mesh.js';
import {PI,TAU,abs,cos,sin,smooth,tint,random,cross,sub,unit,max,min,clamp} from './math.js';

// Working dimensions are in metres. Only the spindle and hands follow
// joint 14. The barrel runs freely on joint 15 without winding the wrists.
export const pastry={board:.9305,thickness:.0226,radius:.051,centre:.557,travel:.098,grip:.251,bore:.021};
export function knead({size},stroke){
 const {board,thickness,radius,centre,travel}=pastry;
 const press=.00137*stroke*stroke;
 return {y:(board+thickness+press+radius)/size,z:(centre+stroke*travel)/size,
         turn:-stroke*travel/radius};
}

function turned(g,profile,mat,n){
 const circumference=TAU*Math.max(...profile.map(([x,r])=>r));
 let j=0;
 for(let [x,r,col] of profile){
  const A=profile[max(0,j-1)],B=profile[min(profile.length-1,j+1)];
  for(let i=0;i<=n;i++){
   const a=TAU*i/n,b=cos(a),c=sin(a);
   const normal=unit([A[1]-B[1],b*(B[0]-A[0]),c*(B[0]-A[0])]);
   const k=g.vertex([x,b*r,c*r],normal,[i/n*circumference,x],col,mat);
   if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
  j++;
 }
}
function mirror(end){return [...end].reverse().map(([x,...tail])=>[-x,...tail]).concat(end)}
export function rollingPin(g,actor,rich){
 const colour=0xc88750,band=0x976139,line=0x62351f,grip=0xac6a40;
 const {bore,radius}=pastry;
 g.at(0,0,0,0,()=>{
  g.mark(14);
  turned(g,mirror([[.179,bore,band],[.191,bore,grip],[.286,bore,grip],[.291,.0198,band],
   [.295,.0196,line],[.297,.0206,band],[.301,.0218,grip],[.304,.0224,grip],[.307,.022,band],
   [.308,.021,line],[.309,.021,line],[.311,.0224,grip],[.314,.0239,grip],
   [.319,.025,grip],[.322,.0241,grip],[.325,.021,grip],[.327,.016,band],[.328,.002,band],[.328,0,band]]),M.roller,rich?32:9);
  g.mark(15);
  turned(g,mirror([[.139,radius,colour],[.151,radius,colour],[.155,.0507,colour],
   [.156,.0494,line],[.157,.0507,band],[.158,radius,colour],[.159,.051,colour],
   [.16,.0496,line],[.161,.0508,band],[.163,.051,colour],[.166,.0507,colour],
   [.168,.0493,colour],[.17,.0464,colour],[.171,.0434,band],[.171,.039,band],
   [.172,.035,grip],[.173,.033,grip],[.174,.0319,line],[.175,.0324,grip],
   [.177,.0327,grip],[.179,.0329,colour],[.181,.0324,grip],[.183,.0314,grip],
   [.185,.0294,band],[.186,.0269,band],[.186,.0197,line]]),M.roller,rich?64:11);
 },1/actor.size);
}

// A pinched, folded perimeter around an elastic sheet. Keep the same
// UV chart on the top and lower lip so the flour in a crease stays put.
export function dough(g,x,y,z){
 const n=167,m=68;
 const point=(i,j)=>{
  const a=i/n*TAU,t=j/m;
  const contour=1.+.027*cos(3*a-.28)+.034*sin(a*5-.193)+.014*sin(a*9)+.008*cos(a*17.)*cos(a*11)+.006*cos(31*a);
  const s=sin(a),c=cos(a);
  const rim=smooth(.821,1.,t);
  const f=(.018*cos(13*a)+.012*sin(7*a+.14)+.013*cos(21*a+3.13*t))*rim;
  const r=t*(1+(contour-1)*t*t+f)-.067*smooth(.958,1.011,t);
  const X=.191*r*s,Z=.197*r*c;
  const groove=.0014*cos(.35+X*112.+Z*31.)*sin(Z*119.-X*68.)+.0027*sin(23*Z+17*X)*sin(67*X-113*Z);
  const h=.041-.007*t*t+groove*.63+.0032*r*sin(7*a-1.25)*sin(11*t)+rim*(.007*sin(13*a+.211*f)+.003*sin(29*a));
  const Y=h*(1.-smooth(.843,1.,t))-.0018*smooth(.98,1.,t);
  return [x+X,y+Y,z+Z];
 };
 g.room((m+1)*(n+1));
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const s=i%n,p=point(s,j);
  const dr=sub(point(s,j+.11),point(s,j-.11)),da=sub(point(s+.15,j),point(s-.15,j));
  const N=j===0?[0,1,0]:unit(cross(dr,da));
  const k=g.vertex(p,N,[p[0]-x,p[2]-z],tint(0xe8bf87,1.-.33*smooth(.939,1.,j/m)),M.dough);
  if(i&&j){
   g.indices.push(k-n-2,k-1,k);
   if(j>1)g.indices.push(k-n-2,k,k-n-1);
  }
 }
}

export function bakeboard(g,x,y,z){
 const board=y+pastry.board;
 g.timber(x+.007,board-.0145,z+.014,.894,.029,.522,0xb88452,.007,.52,M.board);
 dough(g,x,board,z);
 const r=random(18344);
 for(let group=0;group<32;group++){
  const a=r(-.395,.386),b=r(-.217,.237),w=r(.012,.068),count=r.int(13,35);
  for(let j=0;j<count;j++){
   const distance=w*r(),angle=r(0,TAU);
   const u=a+distance*sin(angle),v=b+distance*cos(angle);
   if(abs(u)>.412||abs(v-.014)>.239||u*u+v*v<.0334)continue;
   const d=r(.00056,.0031)*(1+.83*(1.-distance/w));
   g.ball(x+u,board+.00036,z+v,d,.364*d,d*.679,tint(0xf2e4c6,r(.872,1.024)),M.plaster,5,3);
  }
 }
}

// Constrain the contact region to the underside of the barrel and push
// a low ridge of displaced dough ahead of the rolling surface.
export const flatten=`
 if(abs(pigment.a*255.-102.)<.1){
  vec3 d=p-pin.xyz;
  float mask=1.-smoothstep(.151,.176,abs(d.x));
  float r=pin.w;
  float gap=sqrt(max(.000003,r*r-d.z*d.z));
  float target=-gap-.00024;
  float band=exp(-pow(abs(abs(d.z)-.061)/.021,2.));
  float bulge=band*.0047*smoothstep(-.073,-.058,d.y);
  float change=target-d.y-bulge;
  float blend=1.-smoothstep(-.001,.005,change);
  float lim=target-(bulge+d.y);
  p.y+=mask*(bulge+min(0.,lim)-.0013*pow(max(0.,1.-abs(lim)/.0052),2.));
  vec3 surface=vec3(.0,1.,-d.z/gap);
  N=normalize(mix(N,normalize(surface),mask*blend));
 }
`;

export const pantrySurface=`
 if(mat==102||mat==103||mat==104){
   vec2 q=tex*.547+vec2(.372,-.14);
   vec4 smudge=cloud(q*4.76);
   vec4 film=cloud(q*11.73+.091*smudge.gb);
   vec4 dust=cloud(q*51.55+.053*film.rg);
   float coating=smudge.g*.364+film.b*.42+dust.a*.216;
   float flour=smoothstep(.436,.703,coating);
   float pore=smoothstep(.61,.796,dust.r+.17*(film.a-.5));
   vec3 powder=vec3(.887,.811,.692)*(1.-.217*pore);
   if(mat==102){
    float pits=pow(smoothstep(.67,.819,.717*dust.r+.283*film.g),3.);
    vec3 raw=baseTint*(.947+.103*smudge.r-.21*pits+.211*(film.g-.52));
    rgb=mix(raw,powder,flour*.84);
    grain=1.-.23*pits+.156*(dust.g-.5);
    microAO=.622+.378*smoothstep(-.074,-.058,p.y-pin.y);
    rough=.668+.219*flour;
    n=perturb(N,(film.gr-.5)*.219+(dust.rg-.5)*.391,dx,dy,tx,ty);
    float r=length(p.yz-pin.yz);
    float shadow=(1.-smoothstep(pin.w,pin.w+.041,r))*(1.-smoothstep(.167,.207,abs(p.x-pin.x)));
    microAO*=1.-.688*shadow;
    grain*=1.-.383*shadow;
   }else{
    float powdering=.0;
    if(mat==103){
     // The UVs rotate with the barrel, including the rubbed polish.
     float ends=smoothstep(.14,.189,abs(tex.y));
     float groove=smoothstep(.17,.473,dot(baseTint,vec3(.13,.64,.22)));
     powdering=(.137+.757*flour)*groove*(1.-.862*ends);
     grain=.911+.13*grain;
     rough=.397+.37*powdering;
    }else{
     float radius=length(p.xz-vec2(pin.x,14.674));
     float wipe=smoothstep(.166,.214,radius)*(1.-smoothstep(.199,.404,radius));
     float flourDust=smoothstep(.406,.711,coating+.19*wipe);
     powdering=flourDust*(.23+.688*wipe)*smoothstep(.1,.9,N.y);
    }
    rgb=mix(rgb,powder,powdering);
    grain=mix(grain,1.05-.081*pore,powdering);
    n=normalize(mix(n,perturb(N,(dust.rg-.5)*.393,dx,dy,tx,ty),powdering));
   }
 }
`;
