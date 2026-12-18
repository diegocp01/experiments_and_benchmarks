import {loam} from './mesh.js';
import {MeshWriter,M,C} from './mesh.js';
import {random,noise,fbm,TAU,cos,sin,smooth,mix,max,min,hypot,abs,floor,blend,tint} from './math.js';
import {boulder,terrainHeight,ground} from './terrain.js';

// Old cartway forks at the southern camp and winds to the outer parish.
export function lane(x,z){
 const south=abs(x+.12*z+sin(z*.25)*2.1+smooth(51,107,z)*(11*sin(z*.051)+z*.12));
 const east=abs(z-x+10+1.1*sin(x*.18)+smooth(54,120,x)*(9*sin(x*.053)+.16*x))*.7071;
 const byway=abs(hypot(x*.88,z)-91+3.48*sin(.119*x+.046*z));
 return min(south,east,byway*1.61);
}

export function country(x,z){
 const d=hypot(x,z);
 if(d<60)return terrainHeight(x,z);
 const fold=fbm(x*.012,z*.012,348,5);
 const field=fbm(x*.036,z*.036,5667,4);
 const high=smooth(143,348,d);
 const grass=5.4+8.5*fold+1.81*field+smooth(86,174,d)*(7.4+5.1*sin(z*.035-x*.021)+8*fold);
 const rill=smooth(0,3,lane(x,z));
 const close=grass+(.22*fbm(x*.42,z*.42,124,3)+.57*field)*rill;
 const foothills=close+high*(9.41+22*fold+8.26*field+13.5*sin(x*.0092+z*.016));
 if(d<144)return mix(ground(x,z),close,smooth(60,95,d));
 if(d<300)return foothills;
 const u=x+47*fold,v=z+93*fbm(z*.006,x*.006,41,4);
 const ridge=1.-abs(fbm(u*.004,v*.004,781,5)*1.63);
 const face=fbm(u*.018,v*.013,7,4);
 const spine=smooth(360,868,d);
 const peak=(.74+.39*ridge+.252*face+.42*sin(x*.007+z*.004)+.26*cos(z*.014-x*.011));
 return foothills+smooth(302,490,d)*(23+15*fold)+spine*(132*peak+49*ridge*ridge+37*fold+16*field);
}
function basin(w,g){
 const rim=w.bank,n=rim.length;
 // Share the exact last row of the high resolution terrain, even at the
 // corners of the former southern section. Never expose a vertical edge.
 const dirs=rim.map(([x,y,z])=>{const d=hypot(x,z);return [x/d,z/d,d]});
 for(let j=0;j<n;j+=34){
  let prev;
  for(let i=j;i<=j+34;i++){
   const [a,b,d]=dirs[i%n],row=[rim[i%n]];
   for(let k=1;k<=116;k++){
    let dist=k<=52?mix(d,100,k/52):k<=87?100+(k-52)*1.91:166.85+(k-87)*5;
    let x=dist*a,z=dist*b;
    let y=country(x,z);
    row.push([x,y,z]);
    if(!prev)continue;
    const A=prev[k-1],B=row[k-1],D=prev[k],F=row[k];
    const X=(A[0]+x)*.5,Z=(A[2]+z)*.5;
    const road=lane(X,Z)+.489*fbm(.49*X,.49*Z,618,2);
    let t=smooth(.93,3.64,road);
    let col=blend(0x635039,0x43492f,t);
    let f=fbm(X*.04,Z*.04,31,3);
    col=tint(col,.93+.32*f+.083*fbm(X*.17,Z*.17,642,2));
    let mat=t>.57?M.grass:M.dirt;
    if(dist>200){
     let scree=smooth(20,79,y-18*f);
     col=blend(0x25322b,0x65666a,scree);
     col=blend(col,0xb4bcc3,smooth(140,196,y+39*f+abs(D[1]-F[1])*1.97));
     mat=M.rock;
    }
    loam(g,A,D,F,B,col,mat,country);
   }
   prev=row;
  }
  g.flush();
 }
}
// The nearest parishes sit behind the guns. Only the first rows resolve
// pegs, window latches and ironwork. Use a second stream for the joinery
// so changing a shutter never moves a house, tree, or patch of undergrowth.
function slat(g,x,y,X,Y,depth,width,c,material=M.oak){
 const h=width/(2*hypot(X-x,Y-y)),u=(Y-y)*h,v=(x-X)*h;
 g.face([x-u,y-v,depth],[x+u,y+v,depth],[X+u,Y+v,depth],[X-u,Y-v,depth],c,material);
}
function roof(g,W,H,L,y,col,level,beam,lime,r){
 for(let s of [-1,1]){
  const l=W*.5+.48,z=s*(L*.5+.5);
  g.face([0,y+H,-z],[0,y+H,z],[s*l,y-.164,z],[s*l,y-.164,-z],col,M.slate);
  g.box(s*(l-.084),y-.204,0,.176,.184,2*abs(z),beam,M.oak);
  g.at(0,y,z,s===1?0:TAU/2,()=>{
   g.tri([-l,0,0],[l,0,0],[0,H,0],tint(lime,.822),M.plaster,[[0,0],[2*l,0],[l,H]]);
   g.box(0,.004,0,2*l,.241,.261,beam,M.oak);
   g.box(0,H*.517,.018,.177,H*.966,.147,beam,M.oak);
   for(let k of [-1,1])g.beam([k*l,-.157,.028],[0,H+.1,.028],.229,.215,beam,M.oak);
   if(level===0)return;
   // A dropped tie, queen posts and the two projecting purlins.
   const v=H*r(.471,.604),span=(1.-v/H)*l;
   g.box(0,v,.058,2*span,.137,.134,beam,M.oak,61);
   const knees=r()>.48;
   for(let k of [-1,1]){
    g.box(k*span,.95*v-.076,.124,.185,.176,.218,C.dark,M.oak,61);
    slat(g,k*span*.913,.088,k*span*.913,v,.063,.128,beam);
    if(knees)slat(g,k*(l-.337),.071,k*span*.907,v*.887,.078,.127,beam);
    else slat(g,k*span*.886,.076,k*(l-.56),H*.199,.065,.149,beam);
   }
   // Open hay hatch or closely spaced vertical ventilation slots.
   if(r()>.45||s===1&&level===2){
    const w=min(.699,span*.529),h=min(1.215,v-.18);
    g.box(0,.08+h/2,.117,w*2,h,.144,C.black,M.black,61);
    g.box(0,h+.068,.167,w*2+.258,.139,.193,C.dark,M.oak,61);
    g.box(0,.073,.182,w*2+.262,.119,.298,beam,M.oak,61);
    if(r()>.4){
     for(let k of [-1,1])slat(g,k*w*.494,.138,k*w*.494,h,.195,w*.969,tint(beam,1.276),M.plank);
     slat(g,-w*.831,.19,w*.765,h-.041,.21,.112,beam);
    }else{
     for(let k=-2;k<=2;k++)slat(g,k*w*.38,.129,k*w*.38,h,.192,.055,beam);
    }
   }
   if(level<2)return;
   for(let k=-3;k<=3;k++){
    g.box((l-.444)*k/3,-.159,-.236,.13,.192,.739,tint(beam,.784),M.oak,45);
   }
  });
 }
 g.box(0,y+H,0,.28,.24,L+1.15,tint(col,1.37),M.slate);
}
function doorstep(g,w,timber,style,level,r){
 const strap=0x494137;
 g.box(0,1.173,w+.148,1.211,2.612,.225,tint(timber,1.31),M.plank,61);
 if(level===0)return;
 g.box(0,2.531,w+.132,1.624,.233,.36,timber,M.oak,61);
 g.box(0,.035,w+.401,1.661,.253,.753,0x777065,M.stone,31);
 g.box(0,-.139,w+.932,1.914,.27,.397,0x69645b,M.stone,31);
 for(let s of [-1,1]){
  g.box(s*.662,1.245,w+.174,.124,2.439,.329,C.dark,M.oak,61);
  g.box(-.294,1.298+s*.795,w+.267,.651,.096,.027,strap,M.iron,17);
 }
 if(!style)return;
 const pitch=r(.297,.57);
 // Project the lean-to over the steps, with a pair of knee braces.
 g.tilt(0,2.969,w+.098,pitch,0,()=>{
  g.box(0,0,.563,1.984,.135,1.314,tint(0x635957,r(.79,1.158)),M.slate);
  g.box(0,-.045,1.226,2.037,.181,.117,timber,M.oak,61);
  for(let s of [-1,1])g.box(s*.815,-.098,.507,.108,.153,1.236,timber,M.oak);
 });
 for(let s of [-1,1])g.beam([s*.815,2.017,w+.076],[s*.815,2.876-.749*sin(pitch),w+.789],.137,.141,timber,M.oak);
 if(level<2)return;
 g.box(.436,1.169,w+.287,.116,.291,.051,strap,M.iron,61);
 g.box(.436,1.168,w+.33,.174,.071,.091,0xc28446,M.gold,61);
 for(let i=-2;i<=2;i++)slat(g,i*.202,.153,i*.202,2.434,w+.262,.018,C.black,M.black);
}
function casement(g,X,Y,z,lit,c,timber,paint,level,r){
 const half=r(.297,.392),high=r(.387,.529);
 const front=z+.194;
 const colour=lit?tint(c,r(.806,1.139)):0x788592;
 g.box(X,Y,z+.089,2*half+.19,2*high+.174,.201,C.dark,M.oak,61);
 if(level){
  g.face([X-half,Y-high,front],[X+half,Y-high,front],[X+half,Y+high,front],[X-half,Y+high,front],
   colour,lit?M.glass:M.unlit,0,0,1,1);
 }else g.box(X,Y,z+.182,2*half,2*high,.06,lit?colour:0x17130f,lit?M.glow:M.black,1);
 g.box(X,Y,front+.022,.057,high*2+.02,.064,timber,M.oak,13);
 g.box(X,Y-high-.097,front-.024,2*half+.389,.134,.427,C.dark,M.oak,61);
 if(!level)return;
 g.box(X,Y+high+.073,front-.053,2*half+.283,.124,.233,timber,M.oak,61);
 if(level===1&&r()>.467)return;
 for(let s of [-1,1]){
  const angle=r()<.131?r(1.69,2.94):r(.126,.817);
  g.at(X+s*(half+.054),Y,front+.019,-s*angle,()=>{
   const a=s*half*.54;
   g.box(a,0,0,half*1.069,high*2+.128,.057,paint,M.plank);
   for(let sign of [-1,1])g.box(a,sign*high*.736,.037,half*1.149,.082,.051,timber,M.oak,17);
   if(level>1)slat(g,0,-high*.731,2*a,high*.731,.041,.066,timber);
  });
 }
}
function house(g,w,r,x,z,theta,y,rise,wide,deep,ruin){
 const distance=hypot(x,z),level=distance<109?2:distance<141?1:0;
 const trim=random(floor(x*3817+z*47354));
 const paint=trim.pick([0x52482c,0x46524f,0x55271a,0x755132,0x896448]);
 const wattle=tint(r.pick([0xbeab8d,0x976d4b,0x937f67,0xb2a594,0x80756b]),trim(.639,1.056));
 const timber=r.pick([0x41291b,0x513528,0x67442a]);
 const slate=r.pick([0x724837,0x404450,0x383e46,0x62524a]);
 g.at(x,y,z,theta,()=>{
  g.box(0,-.891,0,wide+.22,3.8,deep+.22,0x77726b,M.stone);
  g.box(0,(rise+.89)*.5,0,wide,rise-.89,deep,wattle,M.plaster);
  const porch=trim()>.226;
  for(let q=0;q<4;q++){
   const l=(q%2?deep:wide)*.5;
   g.at(0,0,0,q*TAU/4,()=>{
    const h=(q%2?wide:deep)*.5;
    for(let sy of [1.034,3.042,rise-.184]){
     if(sy>rise)continue;
     g.box(0,sy,h+.05,l*2+.219,.169,.219,timber,M.oak);
    }
    for(let s of [-1,1]){
     g.box(s*l,(rise+1.)*.5,h,.214,rise-.86,.206,timber,M.oak);
     g.box(s*.763,(rise+1.)*.5,h,.129,rise-.86,.15,timber,M.oak);
     if(rise>5)g.beam([s*.783,3.11,h+.063],[s*(l-.09),rise-.19,h+.063],.127,.118,timber,M.oak);
    }
    if(q===0)doorstep(g,h,timber,porch,level,trim);
    let c=r.pick([0xffab53,0xffad62,0xff903f]);
    function pane(X,Y){
     const lit=r()<.71,dim=r()<.12;
     casement(g,X,Y,h,ruin||lit&&!dim,c,timber,paint,level,trim);
    }
    if(rise>5)pane(0,trim(4.142,4.436));
    const flip=trim.sign();
    if(q!==0||r()>.5)pane(flip*(.489*l+.423),trim(1.891,2.151));
    if(level){
     const k=-flip;
     if(trim()<.43&&q!==2){
      casement(g,k*(.489*l+.423),trim(1.918,2.164),h,trim()<.532,c,timber,paint,level,trim);
     }else{
      const a=k*(l-.083),b=k*.814;
      slat(g,b,1.09,a,2.993,h+.021,.156,timber);
      if(trim()>.461)slat(g,a,1.092,b,2.987,h+.032,.157,timber);
     }
     if(q!==0&&trim()>.46)slat(g,0,1.066,0,3.041,h+.07,.168,timber);
     if(q%2===1)for(let j=-2;j<=2;j++){
      slat(g,j*l*.428,rise-.123,j*l*.428,rise-.614,h+.085,.171,timber);
      if(level>1)g.box(j*l*.428,rise-.237,h+.208,.179,.151,.672,C.dark,M.oak,61);
     }
    }
   });
  }
  const pitch=wide*r(.44,.76);
  roof(g,wide,pitch,deep,rise,slate,level,timber,wattle,trim);
  const top=max(rise+pitch*.851+trim(.277,.91),rise+wide*.432);
  const flue=wide*trim(.207,.321)*trim.sign(),along=deep*trim(-.345,.374);
  const thickness=trim(.579,.857);
  g.box(flue,(rise+top)/2,along,thickness,top-rise,thickness,0x6a645d,M.stone,31);
  if(level){
   g.box(flue,top-.121,along,thickness+.169,.251,thickness+.169,0x484440,M.stone);
   g.box(flue,top+.042,along,thickness-.061,.126,thickness-.061,0x68625b,M.stone,31);
   g.box(flue,top+.107,along,thickness-.242,.016,thickness-.242,C.black,M.black,16);
  }
  if(ruin){
   const point=g.point(.3,rise+1,.131);
   w.fire(point,4.331,1.784,0,0,3);
   w.fire(g.point(-1.164,rise,.773),3.72,.821,0,0,3);
  }else if(r()<.224)w.smoke(g.point(flue,top+.072,along),1.03,.83);
 });
}
function parish(w,g,r,plots){
 const sites=[[-90,29],[-64,-88],[116,-47],[-29,120],[97,102],[-169,-126],[43,-153],[227,38],[18,211],[-216,83]];
 for(let [cx,cz] of sites){
  const many=hypot(cx,cz)<169?27:17;
  let count=0;
  for(let i=0;i<many*7&&count<many;i++){
   const x=cx+r(-26,26),z=cz+r(-26,26),d=hypot(x,z);
   if(d<79||lane(x,z)<4.91||plots.some(p=>(x-p[0])**2+(z-p[1])**2<9.6**2))continue;
   const y=country(x,z);
   if(abs(country(x+3,z)-country(x-3,z))>2.55||abs(country(x,z+3)-country(x,z-3))>2.55)continue;
   plots.push([x,z]);
   const a=Math.atan2(-x,-z)+r(-.21,.21);
   const church=count===0&&r()<.69;
   const h=r()<.46?3.44:r(5.482,6.441);
   house(g,w,r,x,z,a,y,h,r(4.62,6.2),r(5.21,7.47),!church&&r()<.058);
   if(church)g.at(x,y,z,a,()=>{
    g.box(.93,6.274,-1.192,4.01,14.534,4.014,0x938975,M.stone);
    for(let j=0;j<4;j++)g.at(.93,0,-1.192,j*TAU*.25,()=>{
     for(let s of [-1,1])g.box(s*.587,11.76,2.021,.58,1.53,.143,0xeaab55,M.glow);
     g.box(0,13.039,2.098,4.386,.398,.269,C.pale,M.stone);
    });
    g.cyl(.93,18.421,-1.192,3.096,.062,10.55,0x383844,M.slate,8);
    g.rod([.93,23.514,-1.192],[.93,25.539,-1.192],.075,C.brass,M.gold,5);
    g.box(.93,24.771,-1.192,1.116,.126,.158,C.brass,M.gold);
   });
   count++;
  }
  g.flush();
 }
}
// Timber fences, old pollard trees and low rubble give the road a metre scale.
function banks(w,g,r){
 for(let j=0;j<42;j++){
  let a=r(0,TAU),d=r(72,100),p=null;
  for(let i=0;i<r(6,19);i++){
   let t=a+i*2.402/d,x=d*sin(t),z=d*cos(t);
   if(lane(x,z)<3){p=null;continue}
   let y=country(x,z);
   g.rod([x,y-.396,z],[x+r(-.122,.13),y+r(.77,1.291),z+r(-.211,.169)],.107,C.dark,M.oak,6,.081);
   if(p&&r()<.86)for(let h of [.32,.801])g.beam([p[0],p[1]+h,p[2]],[x,y+h,z],.071,.148,0x634431,M.oak);
   p=[x,y,z];
  }
 }
 for(let i=0;i<3200;i++){
  let a=r(0,TAU),d=r(53,134),x=d*sin(a),z=d*cos(a);
  let road=lane(x,z);
  if(road<1.54||d<64&&z<43||fbm(x*.069,z*.068,70,3)<-.139)continue;
  let y=country(x,z)-.079;
  if(r()<.235){
   let size=r(.191,1.37)**2;
   boulder(g,r,x,y-.12,z,size,size*r(.521,1.066),size*r(.66,1.32),tint(0x737165,r(.59,1.03)),6);
  }else{
   let t=r(.32,.989),col=tint(0x717445,r(.69,1.113));
   for(let j=0;j<13;j++){
    let u=x+r(-.257,.265),v=z+r(-.252,.223);
    g.tri([u,y,v],[u+.068,y,v+.038],[u+r(-.162,.267),y+t*r(.34,1),v+r(-.24,.24)],col,M.grassBlade,[[0,0],[1,0],[.51,1]]);
   }
  }
 }
}
export function valley(w){
 w.districts=[];
 const g=new MeshWriter({chunk:geo=>w.districts.push(geo)});
 const r=random(110734),plots=[];
 basin(w,g);
 w.basinChunks=w.districts.length;
 parish(w,g,r,plots);
 banks(w,g,r);g.flush();
 w.plots=plots;w.trees=[];
 for(let k=0;k<29049;k++){
  let a=r(0,TAU),d=79+(k<3400?r(0,76):r(49,520)),x=d*sin(a),z=d*cos(a);
  const f=fbm(x*.025,z*.025,329,3);
  if(d>370||(d<96&&cos(a-.525)>.64)||lane(x,z)<2.721||f<r(-.531,.17)||plots.some(p=>(p[0]-x)**2+(p[1]-z)**2<27))continue;
  let h=r(4.13,14.77)*(1+.41*f);
  if(d<111)h*=mix(.49,.94,smooth(79,105,d));
  w.trees.push([x,country(x,z)-.39-max(0,d-159)*.007,z,h,r(0,TAU),r(.743,1.241)]);
 }
}
