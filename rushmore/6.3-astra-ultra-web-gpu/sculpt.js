// The four carvings share an anatomical coordinate system. Y = 0 passes through
// the pupils. Each set of transverse sections defines a different skull.
// Entries are height, half-width, centre depth, temple setback, roundness.
import {PI,abs,min,max,exp,sqrt,smooth,noise,fbm,clamp,sin,cos,mix,floor} from './math.js';
const sections=[
[[-9.9,.1,-6,2],[-9.2,1.9,-2.4,2],[-8.85,2.9,-.68,2.1],[-8.1,4.04,.22,2.9],[-7.38,4.94,.43,3.94],[-6.52,5.45,-.06,4.22],[-5.6,5.71,.12,4.15],[-4.8,5.83,.16,4.39],[-3.5,6.00,.13,4.48],[-1.8,6.15,.28,4.26],[-.6,6.09,.14,4.68],[.1,5.92,-.11,4.75],[1.5,5.95,.37,5.4],[2.8,5.91,.29,5.34],[4.8,5.72,-.04,5.27],[6.1,5.45,-.56,5.2],[7.6,4.97,-1.61,5],[8.7,3.8,-3,4.2],[9.5,1.5,-5,2],[9.7,0,-6,1]],
[[-9.45,0,-6,1],[-9.03,1.65,-2.6,2],[-8.61,2.48,-1.2,3],[-7.75,3.58,-.06,3.29],[-7.27,4.13,.01,3.68],[-6.45,4.7,-.26,3.8],[-5.4,5.04,.05,4.2],[-4.3,5.35,.11,4.43],[-3.12,5.62,.05,4.56],[-1.58,5.93,.39,4.38],[-.5,5.8,.19,4.34],[.33,5.68,-.04,4.5],[1.35,5.78,.4,5],[3,5.8,.29,5.3],[4.8,5.73,-.1,5.3],[6.7,5.46,-.91,5.2],[8,4.92,-2,4.74],[9.65,3.12,-4.15,3],[10.2,0,-6,1]],
[[-9.1,0,-5.8,1],[-8.8,1.8,-2.2,2.2],[-8.1,3.62,-.73,3.51],[-7.2,4.61,-.03,3.7],[-6.04,5.31,-.21,4],[-4.5,5.92,.1,4.1],[-3.3,6.22,.19,4.6],[-1.7,6.5,.41,4.72],[-.4,6.28,.2,4.8],[.5,6.12,.09,4.8],[1.57,6.06,.47,5.42],[3.2,5.91,.19,5.21],[5.63,5.79,-.52,5.4],[7.2,5.5,-1.2,5],[8.6,4.13,-2.94,4.2],[9.55,1.8,-5,2],[9.8,0,-6,1]],
[[-10.78,0,-6.1,1],[-10.35,2.1,-2,2.5],[-9.65,3,-.4,3],[-8.81,4.2,-.15,3.64],[-7.9,4.68,.3,4.1],[-6.9,4.98,-.21,4.49],[-5.63,5.16,.02,4.5],[-4.4,5.25,-.09,4.3],[-3.2,5.44,-.21,4.46],[-1.67,5.84,.28,4.68],[-.8,5.91,.14,4.6],[.38,5.59,-.15,4.7],[1.58,5.57,.4,5.12],[3.4,5.64,.32,5.3],[5.5,5.59,-.02,5.8],[7.2,5.4,-.66,5.44],[8.8,4.95,-2.09,4.62],[9.76,3.39,-3.63,3.5],[10.48,0,-6.4,1]]
];
// centres at the brow; yaw, lift, roll, horizontal and vertical scale
const poses=[
 [-20.85,1.42,11.94,.43,.036,-.035,1.087,1.094],
 [-6.83,2.09,4.55,.482,.131,-.137,1.017,1.033],
 [6.10,-3.25,-.41,.21,.078,-.031,1.025,.979],
 [20.56,-1.26,5.05,-.077,.021,.041,1.021,1.057]
];
const sq=x=>x*x, bell=x=>exp(-x*x), gauss=(x,y)=>exp(-x*x-y*y);
const cap=(x,y)=>sqrt(max(0,1-x*x-y*y));
function section(i,y){
 const s=sections[i];
 if(y<=s[0][0]||y>=s.at(-1)[0])return null;
 let j=1;
 while(y>s[j][0])j++;
 const a=s[j-1],b=s[j],l=s[max(j-2,0)],r=s[min(j+1,s.length-1)];
 const dy=b[0]-a[0],t=(y-a[0])/dy;
 return [1,2,3].map(k=>{
  const m=(b[k]-l[k])/(b[0]-l[0])*dy,n=(r[k]-a[k])/(r[0]-a[0])*dy;
  return mix(a[k],b[k],t*t*(3-2*t))+t*(1-t)*((1-t)*m-t*n);
 });
}
function eyes(i,x,y){
 const a=abs(x);
 const q=(a-[2.55,2.53,2.43,2.55][i])/[1.34,1.34,1.25,1.39][i];
 const line=y+[.091,.021,.082,.136][i]*q-[.019,.032,.009,.012][i]*x;
 const arch=1-sq(q);
 const bone=[1.04,1.22,1.18,1.05][i]-.257*sq(q-.06)+[.022,.103,.04,-.035][i]*q;
 let z=-1.04*gauss(q/1.35,(line-.12)/.94);
 // Superciliary arch, glabella and the vertical furrow over the nose.
 z+=[.914,.7,.88,1.02][i]*gauss((q+.1)/1.46,(line-bone)/.51);
 z+=[.22,.13,.28,.27][i]*gauss((a-.52)/.54,(y-1.3)/.84)-.063*gauss(x/.17,(y-1.5)/.66);
 if(abs(q)<1.56&&abs(line)<1.85){
  const h=[.393,.412,.359,.347][i], top=h*arch+.04-.05*q, bottom=-.31*arch-.018-.03*q;
  const inner=smooth(1.13,.84,abs(q));
  const slit=smooth(bottom-.06,bottom+.04,line)*smooth(top+.04,top-.06,line)*inner;
  // Eyeball held between two carved rims, with a deeply drilled pupil
  // and the small projecting wedge left across its upper edge.
  z+=.69*gauss(q/.94,(line+.015)/.67);
  z+=inner*(.17*bell((line-top-.11)/.154)-.22*bell((line-top-.31)/.105)
    +.19*bell((line-bottom+.095)/.13)-.18*bell((line-bottom+.32)/.133));
  z-=inner*(.28*bell((line-top)/.063)+.17*bell((line-bottom)/.06));
  const iris=sqrt(sq((q+.03-.09*Math.sign(x))/.315)+sq((line-.044)/.45));
  z-=slit*(.146+.584*smooth(1.04,.88,iris)+.45*smooth(.59,.43,iris));
  z+=slit*1.15*gauss((q+.01+.027*Math.sign(x))/.117,(line-.152)/.171);
  z-=.24*gauss((abs(q)-1)/.16,line/.176);
  // Secondary folds below the lower lid.
  z+=.21*gauss(q/1.07,(line+.87-.33*q*q)/.26);
  z-=.14*gauss(q/1.1,(line+1.08-.3*q*q)/.12);
 }
 return z;
}
function nose(i,x,y){
 const length=[3.57,3.42,3.06,3.81][i],u=-y/length;
 const a=abs(x+.035*u),w=[.88,.78,.99,.779][i];
 const t=clamp(u),bridge=.54+.175*t+.21*smooth(.6,.9,t);
 const taper=smooth(1.05,.769,u+.049*a*a)*smooth(-.39,-.06,u);
 const b=(a/w)/(bridge+.13);
 let z=(.69+[2.15,1.96,1.78,2.28][i]*t)*taper*(.62*bell(b*.59)+.38*bell(b*b*1.26));
 z+=.44*gauss(x/.68,(y-.41)/.86);
 z+=.734*gauss(x/(w*.716),(u-.827)/.139);
 z+=1.24*gauss((a-1.1*w)/(.512*w),(u-.841)/.129);
 z-=.248*gauss((a-1.68*w)/.169,(u-.91)/.13);
 z-=1.13*gauss((a-.91*w)/(.314*w),(u-.965+.048*a)/.051);
 z+=.46*gauss(a/.249,(u-1.015)/.1);
 return z;
}
function lowerFace(i,x,y){
 const a=abs(x),w=[2.54,2.21,2.48,2.51][i],line=[-5.14,-4.97,-5.34,-5.34][i];
 const q=a/w,mid=line-[.267,.135,.18,.069][i]*q*q+.087*bell((a-.49)/.39)-.022*x+(i===3?.095*q:0);
 const dy=y-mid,mask=smooth(1.16,.70,q);
 let z=.34*gauss(x/2.51,(y+4.39)/1.56);
 const lip=[1.04,1.15,.77,.97][i];
 z+=mask*lip*(.42*bell((dy-.179)/.23)+.49*bell((dy+.312)/.276)
  -.40*bell(dy/.081)-.078*bell((dy+.754)/.179));
 z-=.25*gauss((a-w)/.22,dy/.24);
 z+=.073*gauss((a-.31)/.154,(dy-.85)/.56)-.08*gauss(x/.18,(dy-.76)/.48);
 // Planes of the jowl, descending fold from the nostril and hollow of cheek.
 const naso=a-(1.24+.85*max(0,-y-3.1)**.68);
 z-=[.24,.18,.18,.26][i]*gauss(naso/.24,(y+4.39)/1.67);
 z+=.18*gauss((naso-.49)/.5,(y+4.21)/1.62);
 z+=[.44,.32,.54,.74][i]*gauss((a-3.63)/1.74,(y+1.9)/.98);
 z-=[.21,.43,.12,.72][i]*gauss((a-4.11)/1.14,(y+3.82)/1.53);
 z+=.36*gauss(a/1.94,(y+7.49)/.94);
 z-=.162*gauss((a-2.48)/.3,(y+5.92)/.64);
 return z;
}
function ornament(i,x,y,z){
 const a=abs(x);
 if(i===2){
  // Roosevelt's pince-nez, including the bridge over the nose.
  const lens=sqrt(sq((a-2.57)/1.91)+sq((y+.13)/1.59));
  z+=(.42*bell((lens-.977)/.046)+.14*bell((lens-1.02)/.079))*(.85-.24*clamp(y,-1,1));
  z+=.36*gauss(x/.81,(y-.44+.34*x*x)/.153);
  const q=a/3.73,dy=y+4.29+1.14*q*q+.11*sin(q*4.1);
  const stache=max(0,1-q**4-sq(dy/(.905+.372*q)));
  const sweep=a+.49*dy-.38*q*q+.091*sin(5*x+2*y);
  const beard=1.84-.74*q+1.27*sqrt(stache)-.23*bell(x/.36)
    +.084*sin(13*sweep)+.067*sin(26*sweep+2.4*dy)+.22*noise(x*2.3,y*1.1);
  z=mix(z,beard,smooth(0,.247,stache));
  z-=.21*gauss(x/.19,(y+3.95)/.49);
 }
 if(i===3){
  const line=-7.18+.344*a*a-.36*a+.26*sin(x*1.3+.4);
  const beard=smooth(line+.27,line-.24,y)+smooth(4.12,5.56,a)*smooth(1.9,-1.61,y);
  const curl=fbm(x*.99+.19*sin(3*y),y*.55,4);
  z+=min(1,beard)*(.81+.5*curl+.081*sin(8*x+1.55*y+sin(x*4+y))+.19*sin(3.24*x+.83*y+.12*x*x));
  z+=.175*gauss((x+2.42)/.195,(y+3.66)/.21);
 }
 return z;
}
function head(i,x,y,s){
 if(!s||abs(x)>s[0])return -70;
 const t=abs(x)/s[0];
 let z=s[1]-s[2]*(1-sqrt(1-t**[2.40,2.14,2.22,2.07][i]));
 z+=eyes(i,x,y)+nose(i,x,y)+lowerFace(i,x,y);
 z=ornament(i,x,y,z);
 // Temple planes and a few engraved stress lines.
 z-=.23*gauss((abs(x)-4.98)/.63,(y-.45)/1.04);
 for(let k=0;k<3;k++)z-=[.048,.088,.042,.095][i]*gauss((x+.26*k)/3.26,(y-2.48-.66*k-.031*x*x+.079*sin(x*2+k+i))/.072);
 if(i===0)z+=.26*gauss((abs(x)-3.78)/1.34,(y+5.32)/1.38);
 if(i===1)z+=.26*gauss(abs(x)/2.1,(y-4.36)/1.58)-.19*gauss((abs(x)-3.14)/.37,(y+4.85)/1.1);
 if(i===3)z-=.18*gauss((abs(x)-3.57)/.37,(y+4.09)/1.1);
 return z;
}
function hair(i,x,y){
 const a=abs(x),q=x/6.5;
 const wave=noise(x*1.15,y*.84);
 const line=[6.46,6.09,5.58,6.47][i]-[.004,.052,.05,.04][i]*x*x+.3*sin(x*.95+i)+.28*wave;
 const l=clamp((y-line)*.86);
 const side=smooth(4.7,5.96,a);
 const base=-3.65+1.7*sqrt(max(0,1-sq(x/6.5)-sq((y-6.3)/3.88)));
 const front=base+1.97-2.6*q*q-.32*max(0,y-7.1)**1.74;
 let z=-70;
 const extent=1-sq(x/6.53)-sq((y-5.62)/4.52);
 if(extent>0&&y>line-.7){
  const flow=y*.66-x*[.013,.308,.05,-.246][i]+[.028,.073,.061,.041][i]*x*x+.52*i;
  const twist=i===1? .85*sin(x*1.62+.7*y)+.42*sin(y*2+.8*x):0;
  const ridges=i===0?-.34*abs(sin(flow*2.53+.28*wave)):i===2?.17*noise(3*x,.9*y)+.12*sin(flow*5.76+.4*x):
      .36*sin(flow*3.33+twist)+.17*sin(flow*6+twist*.7);
  
  z=front+[.21,.52,.28,.27][i]*wave+ridges+.62*(i===3?sin(.59*x+.63):0)
    -1.5*smooth(.5,-.65,y-line)-1.7*smooth(.19,0,extent);
 }
 const curl=i===1,baseY=[2.85,.47,3.52,3.12][i];
 const b=(y-baseY)/[6.85,7.85,4.7,5.25][i];
 const lock=1-sq((a-5.76+.8*b*b)/(curl?2.07:1.63))-b*b;
 if(lock>0){
  const twist=y*.68+.62*x+.38*sin(x*1.98)+wave*.64;
  z=max(z,-6.09+3.49*sqrt(lock)+.43*wave+(curl?.69:.28)*sin(twist*4)+.135*sin(twist*8.2)+.38*l);
 }
 // The swept forelock, temple rolls and long wavy locks.
 if(i===0){
   let roll=cap((a-5.53-.065*y)/1.92,(y-3.1)/5.83);
   if(roll>0)z=max(z,-5.3+3.39*roll+.13*wave-.34*abs(sin(1.47*y+.128*x*x+.47*wave)));
   const band=cap((x+.46)/5.59,(y-7.61+.041*x*x)/1.74);
   if(band>0)z=max(z,-2.95+2.75*band+.16*wave);
   if(y<4.8&&a<4.6)z=-70;
 }else if(i===1){
   const arc=a+.65*sin(y*1.34+.54*x)+.19*wave;
   const mass=1-sq((arc-5.87)/1.96)-sq((y-.25)/7.28);
   if(mass>0)z=max(z,-5.72+3.83*sqrt(mass)+.38*sin(3.8*arc+.73*y)+.45*wave);
 }else if(i===3){
   const lock=cap((x-.8)/5.48,(y-7.17-.24*x+.088*x*x)/2.28);
   if(lock>0)z=max(z,-3.23+3.81*lock+.28*sin(3*y-.7*x+.21*x*x)+.15*wave);
 }
 // Elliptical helix, concha and lobule at the visible temple.
 const ear=sq((a-6.02-.15*y)/.96)+sq((y+1.05)/2.27);
 if(ear<1&&i!==1)z=max(z,-5.3+2.09*sqrt(1-ear)+.55*bell((ear-.6)/.19)-.58*bell(ear/.24));
 return z;
}
// Rasterize each turned relief into the same cutting field. Using a common
// envelope leaves no intersecting heads or hidden seams in the final mesh.
const step=.05,W=1401,H=891;
let depth,finish;
function layer(i){
 const [cx,cy,cz,yaw,pitch,roll,sx,sy]=poses[i];
 const co=cos(yaw),si=sin(yaw),cr=cos(roll),sr=sin(roll),cp=cos(pitch),sp=sin(pitch);
 const count=415;
 let row=new Float32Array(count*4),prev=row.slice();
 for(let j=0;j<=538;j++){
  const y=j*.042-11.75,s=section(i,y);
  for(let q=0;q<count;q++){
   const x=(q-(count-1)/2)*.04;
   const a=head(i,x,y,s),b=hair(i,x,y);
   let z=max(a,b),k=4*q;
   if(z< -30){row[k+2]=-99;continue}
   let tx=x*sx,ty=y*sy, tz=z*sx;
   const h=cp*ty+sp*tz;
   const d=cp*tz-sp*ty;
   const rx=co*tx+si*d;
   row[k]=(cx+cr*rx-sr*h+35)/step;row[k+1]=(cy+cr*h+sr*rx+30)/step;
   row[k+2]=cz+co*d-si*tx;row[k+3]=a>b?.99:.77;
   if(!q||!j)continue;
   triangle(prev,k-4,prev,k,row,k);triangle(prev,k-4,row,k,row,k-4);
  }
  let t=prev;prev=row;row=t;
 }
}
function triangle(A,i,B,j,C,k){
 let z=A[i+2],v=B[j+2],r=C[k+2];if(min(z,v,r)<-40)return;
 let x=A[i],y=A[i+1],u=B[j],w=B[j+1],s=C[k],t=C[k+1];
 let x0=max(0,Math.ceil(min(x,u,s))),x1=min(W-1,floor(max(x,u,s)));
 let y0=max(0,Math.ceil(min(y,w,t))),y1=min(H-1,floor(max(y,w,t)));
 let a=u-x,b=w-y,c=s-x,d=t-y,D=a*d-b*c;
 if(D<1e-7)return;
 for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
  let l=((px-x)*d-(py-y)*c)/D,m=((py-y)*a-(px-x)*b)/D;
  if(l<-.00001||m<-.00001||l+m>1.00001)continue;
  let id=py*W+px,f=z+l*(v-z)+m*(r-z);
  if(f>depth[id]){depth[id]=f;finish[id]=A[i+3]}
 }
}
// A series of ruled cuts below the chins. Each station stores height,
// followed by pairs of x and z coordinates, left to right.
function facets(rows,polish,rough=0){
 for(let j=1;j<rows.length;j++){
  const a=rows[j-1],b=rows[j];
  for(let k=1;k<a.length;k+=2){
   if(k===1)continue;
   const vert=(r,m)=>[(r[m]+35)/step,(r[0]+30)/step,r[m+1],polish];
   const l=vert(a,k-2),r=vert(a,k),u=vert(b,k-2),v=vert(b,k);
   triangle(l,0,r,0,u,0);triangle(u,0,r,0,v,0);
  }
 }
}
function drapery(){
 // Washington. Broad coat, rising lapels and the cravat emerging
 // from partially excavated granite.
 facets([
  [-27,-37,-8,-29,4,-23,6,-19,4,-9,-2],
  [-21,-37,-4,-29,10,-21,12,-16,9,-9,0],
  [-14,-34,-3,-28,9,-21,11,-16,8,-11,1],
  [-9,-30,-3,-26,7,-21,9.6,-17,7.4,-13,1.6],
  [-5,-30,-4,-26,6,-22,8.7,-17,6,-14,0],
  [2,-28,-6,-26,4,-22,6,-17,3,-14,-2]
 ],.64);
 facets([
  [-28,-28,-2,-23,3,-19,2,-15,0],
  [-24,-31,4,-26,10,-22,11,-18,7],
  [-20,-33,7,-27,12.7,-20,14,-18,11],
  [-15,-32,5,-27.8,11.4,-22,13.23,-19.5,10],
  [-10,-30,4,-27,9,-23.9,10.3,-22.8,9],
  [-7.8,-28.4,3,-26.3,7,-25,8.8,-24.6,7]
 ],.83);
 facets([
  [-23,-21,9,-17,11,-14,8,-11,5],
  [-18,-20,11,-17,12.1,-14,10.1,-9,3],
  [-13,-21,9,-17.7,11,-15,9.5,-11,2],
  [-9,-19.5,7,-17,9,-15.5,8,-13,2],
  [-6.2,-19,3,-16.5,5,-15,6,-14,1]
 ],.78);
 facets([
  [-17.3,-22,8,-20,13,-17,12.5,-15,10],
  [-14,-23,10,-21,13.6,-17.89,13.15,-15,11.33],
  [-11.4,-23,9,-20,11.74,-17,11.94,-15.5,9.1],
  [-10.15,-22,7,-19.3,9.4,-17.9,9.1,-17,7]
 ],.87);
 // Jefferson's neck and open collar.
 facets([
  [-21,-16,0,-8,4,-4,4,1,1,4,-3],
  [-16,-16,2,-10,6,-5,5,0,.9,4,-4],
  [-11,-15,1,-10,2.2,-6,3.1,-2,2.27,2,-3],
  [-6,-15,-2,-10,.9,-7,1.4,-3,.2,1,-4],
  [1,-14,-4,-10,-2,-7,.9,-3,-2,1,-6]
 ],.51);
 facets([
  [-19.5,-14,1,-9,6.8,-6,6,-4,3],
  [-13,-14,1.3,-11,5.2,-8,5.6,-6,2.2],
  [-8.3,-13,-3,-12.4,1.3,-11.34,3,-10.9,1]
 ],.69);
 // The two unfinished busts meet the bedrock after only a short cut.
 facets([
  [-29,-5,-6,1,-5,9,0,14,-2,24,-2,33,-6],
  [-23,-4,-4,2,0,9,4,16,5,25,3,30,-4],
  [-16,-4,1,2,1,9,1,17,4,24,3.2,29,-4],
  [-11,-2,-.6,3,-1.8,9,-1.4,17,1.9,23,2,28,-5],
  [-6,-1,-8,4,-6,10,-6,17,-1.5,22,-.2,27,-5],
  [-1,-1,-9,4,-8,12,-7,17,-2,22,-2,27,-7],
  [5,-1,-9,4,-8,12,-9,17,-6,22,-7,27,-8]
 ],.34);
}
function carve(){
 depth=new Float32Array(W*H).fill(-80);finish=new Float32Array(W*H);
 drapery();
 for(let i=0;i<4;i++)layer(i);
 // Cut steep side planes back to the parent stone at the perimeter of each relief.
 for(let r=0;r<2;r++){
  const inc=r?-1:1;
  for(let j=r?H-2:1;j>0&&j<H-1;j+=inc)for(let i=r?W-2:1;i>0&&i<W-1;i+=inc){
   let k=j*W+i;
   const slope=.169+.161*smooth(25,18,abs(i*step-35));
   let near=max(depth[k-inc],depth[k-inc*W],depth[k-inc*W-inc]-.414*slope);
   if(near-depth[k]>slope&&(finish[k]<.49||near-depth[k]>1.54)){depth[k]=near-slope;finish[k]=.37}
  }
 }
}
export function sculpt(x,y){
 if(!depth)carve();
 let a=(x+35)/step,b=(y+30)/step;
 if(a<0||b<0||a>=W-1||b>=H-1)return;
 let k=floor(b)*W+floor(a);a-=floor(a);b-=floor(b);
 let z=mix(mix(depth[k],depth[k+1],a),mix(depth[k+W],depth[k+W+1],a),b);
 if(z< -35)return;
 let polish=finish[k];
 if(x< -10&&y< -6&&polish>.62&&polish<.94){
  const q=x+18.1+.19*(y+13);
  const tie=smooth(4.9,2.73,abs(q))*smooth(-20,-16,y)*smooth(-7.5,-11,y);
  z+=tie*(.25*sin(y*2.45+.31*q+.12*q*q)+.21*sin(y*1.04-.47*q)+.052*noise(x*2,y));
  const cut=x+24.7+.46*(y+13);
  z-=(.83*bell(cut/.32)+.42*bell((cut+2.18)/.26))*smooth(-6,-11,y);
  z+=.28*bell((cut-.63)/.47);
  const edge=smooth(-17,-24,y+1.75*noise(x*.84,y*.63)+.21*x+4.5);
  z+=edge*(fbm(.53*x,.34*y,4)-.46);
  polish-=.41*edge;
 }
 if(y<-10&&polish<.65){
  const edge=smooth(-10,-14,y);
  const shoulders=2.03*gauss((x-21+.43*(y+18))/4.74,(y+18)/6.07)
     +1.2*gauss((x-7)/5.43,(y+15)/4.79);
  const vein=noise(x*.61+y*.205+.33*noise(x*.41,y*.25),y*.14);
  const ledge=.76*abs(vein)+.49*clamp(vein*12,-1,1);
  z+=edge*(shoulders+.53*ledge+.5*fbm(.33*x+.074*y,.14*y,4));
 }
 return [z,polish];
}
