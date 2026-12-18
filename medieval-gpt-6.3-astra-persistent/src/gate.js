import {C,M,MeshWriter} from './mesh.js';
import {sin,cos,unit,sub,add,mul,TAU,PI,tint,random,mix,cross,abs,hypot,smooth,lerp3} from './math.js';

const first=2.9,last=18.19;
export const deckHeight=z=>.044-(z-first)*.377;
const pitch=Math.atan(.377);

function rivet(g,x,y,z,r=.014,colour=0x8e816e) {
 g.rod([x,y,z-.005],[x,y,z+.002],r*1.38,0x594e3c,M.wrought,9);
 g.ball(x,y,z+.002,r,r,.61*r,colour,M.iron,9,5);
}
// A bent, welded bar. The two ends of the path are the round ends
// of the link, with nearly parallel sides between them.
function link(g,r,span,metal=0x847668,wire=.026,n=22) {
 const k=7;
 const cs=[];
 for(let j=0;j<=n;j++){
  const a=TAU*j/n,top=j<=n/2?1:-1;
  const len=span-r;
  const x=r*cos(a),y=r*sin(a)+top*len;
  cs.push([x,y,cos(a),sin(a)]);
 }
 // Two extra samples across the straight sections.
 cs.splice(n/2+1,0,[-r,-(span-r),-1,0]);
 cs[cs.length-1]=[r,-(span-r),1,0];cs.push(cs[0]);
 g.room((n+4)*(k+1));
 for(let j=0;j<cs.length;j++)for(let i=0;i<=k;i++){
  const [x,y,a,b]=cs[j],w=wire*(1.+.047*sin(3.791*j)+.113*(j===n/2+1));
  const f=TAU*i/k,N=[a*cos(f),b*cos(f),sin(f)];
  const p=add([x,y,0],mul(N,w));
  const idx=g.vertex(p,N,[f*wire,j/n*.734],tint(metal,.929+.103*cos(f)+.07*sin(j*2.013)),M.iron);
  if(i&&j)g.indices.push(idx-k-2,idx-1,idx,idx-k-2,idx,idx-k-1);
 }
}

// Solve y=c+a cosh((z-z0)/a) through the mounting pins. Arc length
// has an analytic inverse, so links interlock through the entire sag.
export function chainCurve(){
 const z1=3.686,z2=10.586,y1=6.277,y2=deckHeight(z2)+.613;
 const width=z2-z1,a=19.817;
 const z0=width/2-a*Math.asinh((y2-y1)/(2*a*Math.sinh(width/(2*a))));
 const u=-z0/a,c=y1-a*Math.cosh(u),initial=Math.sinh(u);
 const length=a*(Math.sinh((width-z0)/a)-initial);
 const count=Math.round(length/.288);
 function at(t) {
  const v=Math.asinh(t*length/a+initial);
  return {p:[0,c+a*Math.cosh(v),z1+z0+a*v],T:unit([0,Math.sinh(v),1])};
 }
 return {length,count,at};
}

function chain(g,s) {
 const {length,count,at}=chainCurve(),step=length/count;
 const wire=.027;
 const x=s*2.637;
 for(let i=0;i<count;i++){
  const {p,T}=at((i+.5)/count);
  const Y=mul(T,-1),X=[1,0,0],Z=cross(X,Y);
  p[0]=x;
  const turn=(i%2)*PI*.5+.113*sin(i*.937+s)+s*.146*cos(i*.556);
  g.frame(p,X,Y,Z,()=>g.at(0,0,0,turn,()=>{
   link(g,.094,step*.5+wire,tint(0x847a6c,.876+.129*sin(i*2.315)),wire,20);
  }));
 }
 const high=at(0).p,low=at(1).p;
 g.bevel(x,6.279,3.404,.473,.636,.497,0x746960,M.wrought,.037);
 for(let u of [-.151,.151])for(let v of [-.204,.204])
  rivet(g,x+u,6.279+v,3.653,.034);
 g.rod([x-.154,high[1],high[2]],[x+.154,high[1],high[2]],.045,C.iron,M.iron,14);
 for(let j of [-1,1]){
  g.bevel(x+.119*j,high[1],3.648,.062,.216,.279,C.iron,M.wrought,.022);
  g.ball(x+.157*j,high[1],high[2],.023,.059,.058,C.iron,M.iron,10,7);
 }
 g.cyl(2.31*s,low[1],low[2],.255,.251,.191,C.iron,M.wrought,19);
 g.rod([2.31*s,low[1],low[2]],[2.754*s,low[1],low[2]],.046,C.iron,M.wrought,15,.034);
 g.ball(2.752*s,low[1],low[2],.037,.069,.068,C.iron,M.iron,12,7);
}


// Rebated drawbridge planks with split fibres at the exposed ends,
// and hammer-set nails above the four longitudinal beams.
function boards(g,r) {
 const step=(last-first)/42;
 for(let i=0;i<42;i++){
  const z=first+(i+.5)*step;
  const width=step/Math.cos(pitch)-r(.0037,.0091),length=r(5.159,5.275);
  g.tilt(0,deckHeight(z),z,pitch,0,()=>{
   const board=tint(C.oak,r(.881,1.223)),thick=r(.211,.232);
   const top=.034+r(-.004,.003);
   g.timber(0,top-thick/2,0,length,thick,width,board,r(.007,.017),.681);
   for(let s of [-1,1]){
    const k=s*length/2;
    for(let a=0;a<r.int(1,4);a++){
     const x=k-s*r(.019,.074),z=r(-.147,.147),l=r(.113,.524);
     g.tri([x,top+.0006,z],[x-s*l,top+.0007,z+r(-.014,.014)],[x-s*.115,top+.001,z+r(.006,.016)],0x3d2b20,M.oak);
    }
    for(let d of [.79,2.187])for(let j of [-1,1]){
     const x=s*d+r(-.036,.035),z=j*.098+r(-.022,.022);
     g.cyl(x,top,z,.021,.019,.002,0x3c2c21,M.wrought,8);
     g.tilt(x,top+.002,z,.013,r(-.116,.116),()=>{
      g.at(0,0,0,r(-.215,.273),()=>g.cyl(0,0,0,.014,.012,.007,tint(C.iron,r(.714,1.193)),M.wrought,5));
     });
    }
    if((i+1)%7===0)g.bevel(s*(length*.5-.017),-.071,0,.04,.199,.143,C.iron,M.wrought,.008);
   }
  });
 }
}

export function drawbridge(w){
 const g=w.g,r=random(52681);
 boards(g,r);
 for(let s of [-1,1]){
  for(let x of [2.246,.79])
   g.joinery([s*x,deckHeight(first)-.357,first],[s*x,deckHeight(last)-.357,last],.336,.43,C.dark,.022);
  for(let i=0;i<7;i++){
   const t=3.53+i*2.351,y=deckHeight(t),x=2.31*s;
   const colour=tint(C.oak,r(.771,1.174));
   const radius=r(.206,.221);
   g.cyl(x,y*.5-3.833,t,.272,radius,y+9.944,colour,M.oak,16);
   // Cut head with end grain and a hoop to prevent splitting.
   g.cyl(x,y+1.128,t,radius,radius*.93,.069,colour,M.oak,16);
   g.cyl(x,y+1.169,t,radius*.922,radius*.893,.014,0x765443,M.oak,16);
   for(let j=0;j<4;j++)g.at(x,y+1.177,t,r(0,TAU),()=>{
    const l=r(.036,.136);
    g.tri([l,0,0],[.179,.0005,-.007],[.182,0,.008],C.dark,M.oak);
   });
   for(let h of [1.064,.777,.212,-.736]){
    const R=radius+.013+.006*(1.1-h);
    g.cyl(x,y+h,t,R,R,.087,0x655b4f,M.wrought,17,false);
    g.cyl(x,y+h+.041,t,R+.004,R+.003,.008,0x978573,M.iron,17,false);
    for(let j=0;j<7;j++)g.at(x,y+h,t,(j+r(-.06,.06))*TAU/7,()=>rivet(g,0,0,R,.009));
   }
   if(i===2||i===6){
    g.joinery([x,y+.761,t],[x-s*.319,y+1.146,t],.13,.134,colour);
    w.torch(x-s*.352,y+2.047,t,.84,false,8,.946);
   }
   if(i<6){
    const a=[x,y-3.182,t],b=[x,deckHeight(t+2.351)-.56,t+2.351];
    g.joinery(a,b,.183,.268,C.dark,.014);
    g.joinery([x,y-.699,t],[x,deckHeight(t+2.351)-2.927,t+2.351],.166,.182,colour,.014);
    g.rod([x-.153,y-2.258,t+1.063],[x+.161,y-2.258,t+1.063],.039,C.iron,M.iron,9);
   }
   if(s===1){
    g.timber(0,y-.671,t,5.309,.256,.277,tint(C.dark,1.247));
    for(const e of [-1,1])g.joinery([e*2.31,y-2.794,t],[e*.326,y-.726,t],.178,.211,C.dark);
   }
  }
  for(let h of [.931,.474])g.joinery([s*2.305,deckHeight(3.43)+h,3.43],[s*2.305,deckHeight(17.75)+h,17.75],h>.8?.179:.089,h>.8?.175:.127,tint(C.oak,h>.8?1.13:.79),.017);
  chain(g,s);
  w.person('guard',s*1.672,.058,2.433,s*.23,'watch');
 }
}


// Set a chamfered stone in cylindrical coordinates. The two radial ends
// meet their neighbours and the bedding joint remains visible at the back.
export function voussoirs(g,x,y,z,radius,width,depth,count,colour,material=M.rock,bevel=.017) {
 const r=random(Math.round(383*radius+14723*y+377*x)),cut=new MeshWriter();
 for(let i=0;i<count;i++){
  cut.clear();
  const key=i===Math.floor(count*.5);
  const t=PI/count,a=(i+.5)*t;
  const thick=width*(key?1.184:1)+r(-.009,.009);
  const R=radius+thick/2-(key?.029:0);
  const front=depth*(key?1.143:r(.973,1.027));
  cut.bevel(0,0,0,t*R-r(.004,.011),thick,front,colour,material,bevel*r(.774,1.276),.583);
  g.room(cut.count);
  const offset=g.count;
  const shade=tint(colour,r(.819,1.061)*(key?1.113:1.));
  const u=r(0,2.37),v=r(0,2.67);
  for(let j=0;j<cut.count;j++){
   const p=cut.coords.slice(3*j,3*j+3),n=cut.normals.slice(3*j,3*j+3);
   const q=a-p[0]/R,b=R+p[1];
   const T=[sin(q),-cos(q),0],N=[cos(q),sin(q),0];
   const pos=[x+cos(q)*b,y+sin(q)*b,z+p[2]];
   const normal=unit([n[0]*T[0]+n[1]*N[0],n[0]*T[1]+n[1]*N[1],n[2]]);
   g.vertex(pos,normal,[u+cut.uvs[j*2]*1.857,v+cut.uvs[j*2+1]*1.857],shade,material);
  }
  for(let j of cut.indices)g.indices.push(offset+j);
 }
}
export function reveals(g){
 const r=random(84015),rise=3.17;
 for(const [radius,w,z,d,col,n,chip] of [
  [2.506,.513,3.224,.646,C.pale,23,.026],
  [2.46,.092,3.474,.199,0xafa496,29,.015],
  [2.991,.121,3.334,.277,0x817964,27,.012],
  [2.379,.218,2.743,.535,0x928a78,17,.024]]){
  for(let s of [-1,1])for(let j=0;j<8;j++){
   const dy=rise/8;
   g.bevel((radius+w*.5)*s,(j+.5)*dy,z,w,dy-.007,d+r(-.017,.014),tint(col,r(.787,1.037)),M.rock,chip,.647);
  }
  voussoirs(g,0,rise,z,radius,w,d,n,col,M.rock,chip);
 }
 for(let s of [-1,1]){
  for(let [h,w,d] of [[.143,.725,.81],[.383,.681,.789],[2.848,.684,.74],[3.056,.741,.872]]){
   g.bevel(2.745*s,h,3.244,w,.194,d,tint(C.pale,r(.767,1.112)),M.rock,.026,.549);
  }
 }
 for(let i=-5;i<=5;i++)g.bevel(i*.673,6.442,3.229,.663,.285,.343,tint(C.pale,r(.81,1.113)),M.rock,.018);
}

export function portcullis(g) {
 const r=random(214897);
 // A forged grille suspended between two separate tracks. The tenons,
 // iron cross straps and pyramidal teeth remain visible from the inside.
 for(let i=-6;i<=6;i++){
  const x=i*.349;
  const y=2.839+.036*cos(i*1.82)+r(-.016,.012);
  g.timber(x,y+1.489,2.44,.145,3.055,.157,tint(0x604931,r(.773,1.128)),.014);
  g.bevel(x,y+.085,2.44,.172,.263,.179,0x776c5d,M.wrought,.012);
  for(let d of [-1,1])g.rod([x,y+.088,2.44],[x,y+.088,2.44+.104*d],.019,C.iron,M.iron,8);
  for(let v of [y+.23,y+.018])g.bevel(x,v,2.44,.184,.038,.19,0x8f816f,M.iron,.006);
  const bottom=y-.419+r(-.021,.027);
  g.at(x,0,2.44,PI*.25,()=>{
   g.cyl(0,(bottom+y)/2-.013,0,.009,.131,y-bottom-.021,tint(0x93887d,r(.74,1.11)),M.wrought,4,false);
   g.cyl(0,y-.023,0,.131,.12,.021,C.iron,M.iron,4,false);
  });
 }
 for(let i=0;i<5;i++){
  const y=3.284+i*.47;
  g.timber(0,y,2.44,4.813,.138,.143,0x67513a,.012);
  for(let d of [-1,1]){
   const z=2.44+.086*d;
   g.bevel(0,y,z,4.816,.089,.031,0x86796a,M.iron,.007);
   for(let k=-6;k<=6;k++){
    g.at(k*.349,y,z,d>0?0:PI,()=>{
     g.bevel(0,0,.016,.079,.087,.021,0x796653,M.wrought,.004);
     rivet(g,0,0,.027,.017,0xb6a383);
    });
   }
  }
 }
 for(let s of [-1,1]){
  g.bevel(s*2.463,1.641,2.41,.113,3.335,.482,0x817870,M.wrought,.017);
  g.at(s*2.327,0,.49,-s*PI*.5,()=>{
   g.bevel(0,1.593,-.042,3.58,3.17,.184,0x30251e,M.oak,.026);
   for(let i=0;i<13;i++)g.timber(.275*(i-6),1.621,.072,.271,3.18,.079,tint(C.oak,r(.686,1.121)),.012);
   for(let i=0;i<3;i++){
    const h=.344+i*1.237;
    g.bevel(0,h,.129,3.661,.166,.048,C.iron,M.wrought,.012);
    for(let k=-6;k<=6;k++)rivet(g,k*.277,h,.158,.027);
   }
   for(let i of [-1,1]){
    g.joinery([1.56*i,1.652,.128],[-1.518*i,1.535+1.133*i,.144],.098,.137,C.dark,.016);
    g.bevel(1.571*i,1.603,.154,.108,3.131,.029,C.iron,M.wrought,.006);
    for(let k=0;k<8;k++)rivet(g,1.571*i,.243+.389*k,.174,.021);
   }
   g.bevel(-1.331,1.188,.153,.354,.477,.085,C.iron,M.wrought,.014);
   g.ball(-1.331,1.282,.197,.057,.058,.047,C.iron,M.iron,13,8);
   g.torus(-1.331,1.139,.23,.15,.024,0x978573,M.iron,25,9);
  });
 }
}

// House Vesper's hart in beaten brass. Antlers project beyond the disk
// and cast short shadows on the red enamel below.
export function seal(g) {
 g.at(0,6.302,3.681,0,()=>{
  g.rod([0,0,-.26],[0,0,-.016],.594,0x524535,M.wrought,39,.602);
  g.rod([0,0,-.024],[0,0,.012],.556,0x962633,M.iron,41,.551);
  g.torus(0,0,0,.569,.049,0xb19153,M.gold,44,9);
  g.torus(0,0,.016,.509,.014,0xd29854,M.gold,48,6);
  g.torus(0,0,.031,.602,.009,0xb08543,M.gold,48,6);
  for(let i=0;i<32;i++){
   const a=TAU*i/32;
   g.ball(.561*cos(a),.561*sin(a),.047,.017,.017,.012,i%2?C.gold:0x715136,M.gold,9,5);
  }
  const colour=0xd8b576;
  g.ball(0,-.149,.038,.103,.117,.083,0x996f38,M.gold,18,12);
  g.ball(0,-.237,.092,.067,.145,.064,0xd9b676,M.gold,19,12);
  g.ball(0,-.332,.142,.059,.057,.054,C.brass,M.gold,17,10);
  g.ball(0,-.334,.18,.047,.028,.017,C.dark,M.wrought,12,9);
  for(let s of [-1,1]){
   g.tilt(.132*s,-.094,.054,0,-s*.718,()=>{
    g.ball(0,0,0,.039,.091,.044,C.gold,M.gold,14,7);
    g.ball(0,.007,.021,.026,.061,.032,0x886438,M.gold,11,7);
   });
   g.ball(s*.073,-.191,.109,.021,.017,.018,0x342718,M.iron,12,8);
   g.rod([s*.038,-.174,.11],[s*.109,-.154,.084],.014,C.gold,M.gold,8,.026);
   const tine=P=>{
    for(let i=1;i<P.length;i++){
     const a=P[i-1],b=P[i];
     g.rod([a[0]*s,a[1],a[2]],[b[0]*s,b[1],b[2]],a[3],colour,M.gold,9,b[3]);
     if(i<P.length-1)g.ball(b[0]*s,b[1],b[2],b[3],b[3],b[3],colour,M.gold,8,5);
    }
   };
   tine([[.059,-.094,.056,.031],[.114,.002,.064,.029],[.216,.042,.077,.024],[.319,.104,.083,.021],[.38,.202,.091,.017],[.401,.282,.119,.002]]);
   tine([[.108,-.014,.063,.021],[.084,.104,.094,.017],[.104,.212,.136,.004]]);
   tine([[.18,.027,.078,.018],[.216,.167,.061,.013],[.207,.282,.08,.001]]);
   tine([[.26,.066,.081,.021],[.307,.182,.105,.019],[.294,.245,.103,.016],[.326,.335,.116,.003]]);
   tine([[.316,.101,.079,.018],[.416,.151,.093,.013],[.465,.225,.134,.001]]);
  }
  for(let i=0;i<8;i++)g.tilt(0,.304,.037,0,i*PI/4,()=>{
   g.rod([0,0,0],[0,i%2?.079:.131,0],.029,C.gold,M.gold,6,.002);
  });
  g.ball(0,.304,.054,.039,.039,.032,0xffdd98,M.gold,16,8);
 });
}
