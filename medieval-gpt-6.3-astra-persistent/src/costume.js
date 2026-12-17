import {M,C} from './mesh.js';
import {PI,TAU,sin,cos,abs,min,max,tint,unit,cross,sub,add,mul,lerp3,hash} from './math.js';

const white=0xffffff;
// Tailored bands follow an elliptical cross-section. Rows specify height, radii,
// front offset, fold depth and a small rotation of the fabric around the body.
export function drape(g,rows,col,mat,n=18,folds=7) {
 const p=(i,j)=>{
  let [y,r,d,z=0,k=0,shift=0]=rows[j];
  const a=i/n*TAU;
  const bulge=1+k*(.71*sin(a*folds+shift)+.32*cos((folds-2)*a+shift*.44));
  return [r*sin(a)*bulge,y+k*.038*cos(a*3),z+d*cos(a)*bulge];
 };
 g.room((n+1)*rows.length);
 for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
  const l=p(i-1,j),r=p(i+1,j);
  const dr=sub(r,l),dh=sub(p(i,min(j+1,rows.length-1)),p(i,max(j-1,0)));
  const normal=unit(cross(dr,dh));
  let idx=g.vertex(p(i,j),normal,[i/n*1.34,rows[j][0]],col,mat);
  if(i<n&&j<rows.length-1){
   let top=idx+n+1;
   g.indices.push(idx,idx+1,top+1,idx,top+1,top);
  }
 }
}
// Follow a curved lock with a smoothly transported cross-section. The texture
// runs along the bend, so a fine strand starts at the root and ends at the tip.
function lock(g,points,radii,col,n=6){
 let u=[1,0,0],h=0;
 for(let i=0;i<points.length;i++){
  const p=points[i],a=max(0,i-1),b=min(points.length-1,i+1);
  let dp=sub(points[b],points[a]),axis=unit(dp);
  if(i===0&&abs(axis[0])>.83)u=[0,1,0];
  const v=unit(cross(axis,u));
  u=unit(cross(v,axis));
  if(i)h+=Math.hypot(...sub(p,points[a]));
  const slope=(radii[a]-radii[b])/Math.hypot(...dp);
  for(let k=0;k<=n;k++){
   const t=TAU*k/n,r=add(mul(u,cos(t)),mul(v,sin(t)));
   const normal=unit(add(r,mul(axis,slope)));
   let j=g.vertex(add(p,mul(r,radii[i])),normal,[k/n*.156,h],col,M.fur);
   if(i!==points.length-1&&k<n)g.indices.push(j,j+1,j+n+2,j,j+n+2,j+n+1);
  }
 }
}
// Fine, individually tapered wisps follow the broad curls. The split ends
// break the silhouette without alpha sorting or a separate hair material.
function wisp(g,points,side,outward,col,width=.003){
 g.detail(()=>{
 const end=points.length-1;
 const n=cross(side,sub(points[end],points[0]));
 if(n[0]*outward[0]+n[1]*outward[1]+n[2]*outward[2]<0)side=mul(side,-1);
 let length=0;
 for(let j=0;j<=end;j++){
  const p=points[j],f=j/end;
  let r=width*(.18+.91*sin(.44+2.697*f));
  if(j)length+=Math.hypot(...sub(p,points[j-1]));
  const a=g.vertex(add(p,mul(side,-r)),outward,[0,length],col,M.fur);
  g.vertex(add(p,mul(side,r)),outward,[width*2,length],col,M.fur);
  if(j)g.indices.push(a-2,a-1,a+1,a-2,a+1,a);
 }
 });
}
export function coif(g,role){
 g.mark(2);
 // Folded linen ties under a gathered kerchief.
 drape(g,[[.172,.127,.139,-.025,.045],[.197,.139,.148,-.02,.081],[.244,.135,.14,-.019,.083,.17],[.284,.101,.123,-.024,.131,.272],[.312,.041,.049,-.047,.121,.332],[.314,.001,.001,-.047,0]],0xe4d8bd,M.cloth,26,8);
 drape(g,[[.173,.131,.147,-.021,.021],[.184,.134,.148,-.019,.026],[.195,.141,.153,-.016,.061],[.202,.134,.146,-.018,.067]],0xf0e2cc,M.cloth,24,6);
 for(let s of [-1,1]){
  let tie=[[s*.115,.191,.044],[s*.13,.144,.025],[s*.133,.091,-.005],[s*.127,.053,-.027],[s*.108,-.007,-.051],[s*.127,-.066,-.063]];
  for(let i=0;i<5;i++){
   let a=tie[i],b=tie[i+1];
   let fold=j=>[s*.005,0,.043+.012*sin(j*2.3)];
   g.quad(a,add(a,fold(i)),add(b,fold(i+1)),b,0xe2d7bf,M.cloth);
  }
 }
 if(role==='cook'){
  drape(g,[[.193,.141,.145,-.019,.066],[.212,.153,.159,-.013,.13],[.253,.159,.163,-.007,.128,.134],[.287,.143,.146,-.01,.112,.224],[.326,.096,.121,-.022,.12,.357],[.349,.032,.04,-.039,.08,.442],[.349,.001,.001,-.04,0]],0xeaddc2,M.cloth,32,11);
 }
}
export function holdCup(g,metal){
 const mat=metal?M.iron:M.skin,col=metal?0x8f8072:0xfde9d4;
 g.mark(14,metal?6:1);
 // The palm is beside the stem. Four articulated fingers curl around the
 // outside of the footed cup, with the thumb crossing on the near side.
 g.ball(.043,-.008,-.019,.029,.047,.046,col,mat,10,6);
 g.ball(.028,-.014,-.042,.031,.031,.031,col,mat,8,6);
 for(let j=0;j<4;j++){
  const y=.022-.0191*j,k=j===0?.007:0;
  const curve=[[.052,y,.003],[.035,y,.032+k],[-.002,y-.001,.039+k],[-.024,y+.001,.019+k],[-.028,y+.003,.004]];
  for(let i=1;i<curve.length;i++){
   const r=.0116-.0007*i-.00053*j;
   g.rod(curve[i-1],curve[i],r,col,mat,7,r-.0006);
   g.ball(...curve[i],r,r,r,col,mat,7,4);
  }
 }
 g.rod([.045,.018,-.014],[.016,.029,-.035],.017,col,mat,7,.014);
 g.rod([.016,.029,-.035],[-.018,.031,-.031],.015,col,mat,7,.012);
 g.ball(-.018,.031,-.031,.013,.012,.012,col,mat,7,4);
}
export function hairDetail(g,role,beard) {
 const king=role==='king',long=king||role==='minstrel'||role==='noble';
 g.mark(2,2);
 let count=king?25:17;
 for(let i=0;i<count;i++){
  const a=.926+i*(TAU-1.852)/(count-1),wave=hash(i,32)*.24-.121;
  let length=(long?.258:.157)+.048*hash(i,55)-.03*cos(a),P=[];
  for(let j=0;j<=8;j++){
   const f=j/8,q=a-.206*(1-f)*(1-f)+sin(f*7.32+i*2.5)*wave+.067*sin(f*10.7+i);
   const radius=.092+.046*sin(f*2.349)+.012*sin(8*f+i)*f;
   P.push([radius*sin(q),.268-length*f,(radius+.011)*cos(q)-f*f*.043]);
  }
  let k=(count>20?.81:1)*(.88+.22*hash(i,17));
  let radii=[.025,.034,.034,.033,.031,.027,.022,.014,.0011].map(r=>k*r);
  lock(g,P,radii,tint(white,.681+.308*hash(i,915)),7);
  const side=[cos(a),0,-sin(a)],outward=[sin(a),0,cos(a)];
  for(let strand=0;strand<(long?6:3);strand++){
   let b=(hash(i,strand,911)-.5)*1.887;
   const length=.034*hash(i,strand,367);
   const Q=P.map((p,j)=>{
    const f=j/8;
    const s=add(add(p,mul(side,radii[j]*b+.0047*sin(j*1.49+i*2.3+strand)+.011*b*f)),mul(outward,radii[j]*(1.05-.41*b*b)+.004*sin(f*8.72+i+strand)));
    s[1]-=length*f*f;
    return s;
   });
   const ash=king&&hash(i,strand,811)<.13;
   if(ash)g.mark(2);
   wisp(g,Q,side,outward,ash?0x907867:tint(white,.61+.39*hash(i,strand)),.0011+.0025*hash(i,strand,45));
   if(ash)g.mark(2,2);
  }
 }
 if(beard){
  let bottom=king?-.064:role==='bishop'?-.08:role==='smith'?-.01:-.028;
  drape(g,[[bottom,.012,.023,.112,.094],[bottom*.62,.047,.036,.099,.093],[.021,.072,.048,.091,.049],[.052,.086,.048,.081,.03],[.059,.074,.039,.079,.061]],0xddcebe,M.fur,16);
  for(let i=-9;i<=9;i++){
   let a=i*.149,s=sin(a),c=cos(a),k=abs(s);
   let root=[.102*s,.052+.071*k*k+.004*sin(i*23),.042+.074*c];
   let end=[.067*s+.011*sin(i*5.1),bottom+(.057-bottom)*k*k-.021*hash(i,27),.067+.05*c];
   let pts=[0,.16,.32,.49,.69,.863,1].map((f,j)=>{
    let p=lerp3(root,end,f),lift=.024*sin(f*PI);
    return [p[0]+lift*s+.005*cos(j*1.972+i*5),p[1],p[2]+lift*c+.004*sin(j+i*3)];
   });
   let radii=[.007,.016,.017,.017,.014,.009,.0006];
   lock(g,pts,radii,tint(white,.743+hash(i,345)*.286));
   const side=[c,0,-s],outward=[s,0,c];
   for(let h=0;h<(king?8:4);h++){
    let b=(hash(i,h,453)-.5)*1.916;
    let seed=hash(i,h,713),size=.016+.012*hash(i,h,613);
    let Q=pts.map((p,j)=>{
     let f=j/6,t=sin(f*10.9+i*7.15+21*seed);
     let v=add(add(p,mul(outward,radii[j]*(1.1-.47*b*b)+t*.004)),mul(side,.014*b+t*.005));
     v[1]+=size*(.6-f);
     return v;
    });
    const gray=king&&hash(i,h,555)<.164;
    if(gray)g.mark(2);
    wisp(g,Q,side,outward,gray?0x94796a:tint(white,.793+.244*seed),.0011+seed*.002);
    if(gray)g.mark(2,2);
   }
  }
  for(let s of [-1,1]){
   const line=[[.002*s,.089,.123],[.014*s,.087,.129],[.027*s,.084,.134],[.042*s,.076,.127],[.059*s,.063,.12],[.067*s,.05,.119],[.073*s,.043,.121]];
   lock(g,line,[.005,.009,.011,.012,.01,.008,.0006],0xefded2,8);
   for(let k=0;k<10;k++){
    let Q=line.map(([x,y,z],j)=>[x+.004*sin(j+k),y+.013*(hash(k,j>>2)-.5)+.002*sin(j*2.31+k)-j*.0006*k*.43,z+.004+.008*sin(j*.548)+.0015*sin(k*1.64)]);
    wisp(g,Q,[0,-s,0],[0,0,1],tint(white,.64+.35*hash(k,s)),.00178);
   }
  }
 }
}
export function armour(g,actor) {
 const enemy=actor.role==='raider', quilted=actor.outfit===2;
 // Overlapping spaulders, padded collar, surcoat and leather belt.
 g.mark(1,6);
 drape(g,[[.035,.169,.137],[.123,.176,.141],[.194,.197,.162],[.299,.217,.173],[.371,.212,.152],[.453,.169,.134],[.48,.139,.12]],white,quilted?M.mail:M.iron,16);
 for(let j=0;j<3;j++){
  let y=.401+j*.039;
  let w=.212-j*.032;
  drape(g,[[y-.026,w,.159-j*.018],[y-.022,w+.002,.165-j*.018],[y+.022,w-.022,.145-j*.019]],0xc3c1bc,M.iron,26);
 }
 g.mark(1,3);
 drape(g,[[-.348,.257,.204,0,.113],[-.292,.246,.197,0,.084],[-.181,.233,.171,0,.07],[-.064,.204,.162,0,.078],[.049,.173,.137,0,.03]],white,M.cloth,18,9);
 let ys=[.091,.156,.239,.336,.42];
 for(let j=0;j<4;j++) {
  const p=(u,i)=>[u*.103,ys[i],[.149,.161,.181,.179,.162][i]+.003*(j%2)];
  g.quad(p(-1,j),p(1,j),p(1,j+1),p(-1,j+1),0xffffff,M.cloth);
 }
 if(actor.outfit===1) {
  g.mark(1);
  for(let side of [-1,1]){
   g.rod([side*.119,.423,.117],[side*.055,.279,.201],.017,C.brass,M.gold,6);
   g.rod([side*.055,.279,.201],[0,.223,.206],.015,C.brass,M.gold,6);
  }
  g.ball(0,.216,.211,.032,.041,.015,C.gold,M.gold,9,6);
 }
 g.mark(1,4);
 g.box(0,.285,.184,.027,.149,.018,0xf1dbb7,M.gold);
 g.box(0,.308,.185,.109,.027,.021,0xf0d7ad,M.gold);
 for(let s of [-1,1]){
  g.mark(1);
  g.rod([s*.084,.414,.141],[s*.187,.392,.101],.016,C.dark,M.oak,6);
  g.ball(s*.131,.41,.131,.024,.024,.017,C.brass,M.gold,7,5);
 }
 g.mark(1);
 drape(g,[[.014,.196,.174],[.018,.199,.181],[.078,.191,.178],[.083,.18,.178]],0x442b20,M.oak,24);
 g.box(-.132,.002,.133,.111,.118,.067,0x6c452d,M.oak);
 g.box(-.132,.034,.177,.124,.073,.025,0x785232,M.oak);
 g.box(0,.051,.195,.071,.037,.025,C.brass,M.gold);
}
export function garb(g,actor,robe,gown,sitting) {
 const {role}=actor;
 const king=role==='king',fabric=king||role==='bishop'||role==='noble'?M.brocade:M.cloth;
 g.mark(1,3);
 let long=robe||gown;
 let bottom=robe?-.837:gown?-.812:-.299;
 if(!sitting){
  const main=long?.29:.228,dep=long?.204:.167;
  drape(g,[[bottom,main,.98*dep,0,.143],[bottom+.054,main,dep,0,.14,.04],...(long?[[-.638,.296,.241,0,.12,.16],[-.443,.273,.228,0,.117,.061],[-.315,.25,.198,0,.106,.11]]:[]),[-.208,.228,.187,0,.099,.19],[-.102,.216,.172,0,.082,.4],[.035,.194,.148,0,.065,.52],[.101,.171,.127,0,.054,.75]],white,fabric,26,9);
  g.mark(1,4);
  drape(g,[[bottom+.034,main+.003,dep+.005,0,.141,.015],[bottom+.063,main+.001,dep+.005,0,.138,.045]],king?0xf1d694:0xb9a083,king?M.gold:M.cloth,22,9);
 }
 g.mark(1,3);
 drape(g,[[-.036,.193,.144,0,.08],[.092,.171,.134,0,.076],[.161,.184,.122,0,.036],[.309,.214,.151,0,.063],[.379,.208,.152,0,.054],[.458,.16,.109,0,.059],[.478,.116,.105,0,.04]],white,fabric,26);
 g.mark(1);
 g.cyl(0,.098,0,.183,.174,.049,C.dark,M.oak,12);
 g.box(.011,.098,.173,.074,.048,.023,C.brass,M.gold);
 for(let j=0;j<5;j++)g.ball(0,.183+j*.047,.139+.022*sin(.36*j),.013,.012,.014,C.brass,M.gold,5,3);
 if(king){
  for(let s of [-1,1]){
   g.beam([s*.101,.39,.141],[s*.067,.134,.119],.034,.028,C.brass,M.gold);
   g.ball(s*.118,.392,.169,.042,.041,.022,C.gold,M.gold,12,7);
   g.ball(s*.118,.392,.186,.025,.025,.017,0x2c8081,M.gold,11,8);
   for(let j=0;j<12;j++){
    let a=TAU*j/12;
    g.ball(s*.118+.034*sin(a),.392+.034*cos(a),.185,.0052,.006,.0035,0xffecd0,M.plain,5,3);
   }
   for(let j=0;j<=7;j++){
    let f=j/7;
    g.ball(s*(.07+.031*f),.151+.212*f,.14+f*.02,.005,.007,.005,C.linen,M.gold,5,3);
   }
  }
 }
}
// A sloping band of ermine around the king's shoulders, with individually
// tapered dark tail markings, a cut pile edge and gold clasp chain.
export function mantle(g) {
 g.mark(1);
 const p=(a,v)=>{
  const edge=.008*sin(a*7)+.005*cos(a*11);
  let x=sin(a)*(.137+v*.156+edge);
  let z=cos(a)*(.123+v*.076+edge);
  let y=.511+.024*sin(PI*v)-v*(.091+.037*cos(a))+.011*cos(a*2);
  return [x,y,z];
 };
 let n=52;
 for(let i=0;i<n;i++){
  const a=TAU*i/n,b=TAU*(i+1)/n;
  const tint0=tint(0xf4efda,.931+.069*hash(i,71));
  for(let j=0;j<5;j++){
   g.quad(p(a,j*.2),p(b,j*.2),p(b,(j+1)*.2),p(a,(j+1)*.2),tint0,M.fur);
  }
  const l=p(a,1),h=p(b,1);
  g.quad(h,l,add(l,[0,-.009,0]),add(h,[0,-.009,0]),0xd8c9b2,M.fur);
  if(i%2===0){
   const k=i%4?.714:.274;
   const p0=p(a-.038,k),p1=p(a+.038,k),p2=p(a+.017,k+.194);
   const d=mul([sin(a),.81,cos(a)],.005);
   g.tri(add(p1,d),add(p0,d),add(p2,d),0x483529,M.fur);
  }
  for(let j=0;j<3;j++){
   let q=a+(b-a)*hash(i,j,179);
   const side=[cos(q),0,-sin(q)],out=[sin(q),.3,cos(q)];
   const line=[.61,.78,.912,1,1.044+hash(i,j)*.038].map((v,k)=>{
    let point=p(q+.027*sin(k+7*j+i),v);
    return add(point,mul(out,.0033+.0041*hash(k,i,j)));
   });
   wisp(g,line,side,unit(out),tint(0xf4ecd1,.811+.177*hash(i,j,52)),.002+.0029*hash(i,j,11));
  }
 }
 for(let j=0;j<=22;j++){
  let t=j/11-1;
  const y=.33+t*t*.059,z=.181-.012*t*t;
  g.ball(.119*t,y,z,.0078,.0071,.0079,j%2?C.gold:0xebdeba,j%2?M.gold:M.plain,7,4);
 }
 g.ball(0,.31,.184,.026,.036,.013,C.gold,M.gold,12,8);
 g.ball(0,.31,.193,.016,.026,.011,0x255560,M.gold,10,6);
}
export function glove(g,bone,isMetal,pointing=false){
 const side=bone===5?-1:1;
 const m=isMetal?M.iron:M.skin;
 g.mark(bone,isMetal?6:1);
 const tone=isMetal?0x918578:0xffecdd;
 g.ball(0,-.306,0,.033,.057,.049,tone,m,10,7);
 g.ball(.011*side,-.304,.026,.022,.041,.028,tone,m,8,5);
 for(let i=0;i<4;i++){
  const z=i*.022-.032,flex=pointing&&i===3?.048:pointing?.98:.569+.084*i;
  const length=[.061,.076,.082,.078][i];
  const end=[side*.006,-.338+.004*Math.abs(i-2),z];
  for(let j=0;j<3;j++){
   const a=flex*(.17+j*.826)+.024;
   const l=length*[.484,.291,.225][j];
   const next=[end[0]-.896*side*sin(a)*l,end[1]-cos(a)*l,end[2]+(i-1.5)*.057*l];
   const r=.0117-.0011*j-.0013*(i===0);
   g.rod(end,next,r,tone,m,7,r-.0006);
   g.ball(...next,r,r,r-.0004,tone,m,7,4);
   if(j===2&&!isMetal)g.ball(next[0]+.007*side*cos(a),next[1]-.007*sin(a),next[2],.0038,.0062,.0057,0xffe4ce,m,6,4);
   end.splice(0,3,...next);
  }
 }
 g.rod([.006*side,-.283,.03],[-.019*side,-.316,.054],.019,tone,m,7,.014);
 g.rod([-.019*side,-.315,.054],[-.032*side,-.342,.048],.014,tone,m,7,.012);
 g.ball(-.032*side,-.342,.048,.012,.013,.012,tone,m,6,4);
}
export function sleeves(g,actor,i) {
 const king=actor.role==='king',smith=actor.role==='smith',rich=king||actor.role==='noble'||actor.role==='bishop';
 const s=i?1:-1;
 const tone=actor.role==='prisoner'?0xcfc2a7:white;
 g.mark(3+i,3);
 const puff=rich?.108:actor.role==='villager'?.081:.093;
 drape(g,[[-.322,.072,.069,0,.086],[-.286,.078,.074,0,.11],[-.259,.09,.092,.002,.087],[-.236,.08,.077,0,.131],[-.171,.088,.084,0,.096,.285],[-.11,.089,.092,.004,.091],[-.04,puff-.007,puff,0,.111],[.013,puff,puff,0,.083],[.058,puff*.781,puff*.717,.001,.058],[.089,.047,.058,.007,.123],[.097,.009,.012,0,.131]],tone,rich?M.brocade:M.cloth,20,6);
 if(rich) {
  g.mark(3+i);
  for(let y of [-.151,-.13])g.cyl(0,y,0,.097,.101,.008,C.brass,M.gold,12,false);
  for(let d of [-1,1])g.rod([s*.039,.079,.021*d],[s*.127,-.029,.043*d],.008,C.gold,M.gold,5);
  g.ball(s*.136,-.024,0,.011,.026,.027,C.gold,M.gold,7,4);
  g.ball(s*.147,-.024,0,.008,.014,.014,0x841424,M.glass,6,4);
 }
 g.mark(5+i,smith?1:3);
 drape(g,[[-.264,.044,.046,0,.036],[-.187,.051,.056,0,.064],[-.112,.073,.071,0,.091],[-.053,.082,.076,.001,.079],[.003,.074,.067,0,.061],[.053,.048,.049,0,.064],[.064,.021,.017,0,.064]],tone,smith?M.skin:rich?M.brocade:M.cloth,16);
 g.mark(5+i,3);
 if(smith){
  for(let j=0;j<3;j++)g.cyl(0,.023-j*.036,0,.084+j*.003,.086+j*.003,.044,0xf6dfcd,M.cloth,11);
  g.mark(5+i);g.cyl(0,-.193,0,.056,.07,.089,0x623d26,M.oak,10);
  for(let h of [-.225,-.163])g.cyl(0,h,0,.061,.065,.012,C.dark,M.oak,10);
 }else{
  g.mark(5+i,4);
  g.cyl(0,-.216,0,.067,.066,.075,rich?0xf8dfad:0xc5a98b,M.cloth,12);
  for(let h of [-.249,-.185])g.cyl(0,h,0,.069,.068,.012,0xc49f64,rich?M.gold:M.cloth,12);
  if(king)for(let k=0;k<10;k++){
   let a=TAU*k/10;
   g.mark(5+i);g.ball(.066*sin(a),-.218,.066*cos(a),.01,.017,.01,k%2?C.gold:C.red,M.gold,6,4);
  }
 }
}
export function apron(g,smith) {
 const leather=smith?0x6c3925:0xebdbbf;
 const n=12;
 const bounds=[[-.475,.209,.209],[-.366,.208,.201],[-.174,.188,.184],[.083,.159,.154],[.181,.129,.148],[.329,.126,.178],[.381,.118,.166]];
 const panel=(i,j)=>{
  let [y,w,d]=bounds[j],u=2*i/n-1;
  return [u*w,y+.012*cos(6*u),d+.023+.009*sin(u*11+.7*j)-u*u*.049];
 };
 g.mark(1);
 for(let j=0;j<bounds.length-1;j++)for(let i=0;i<n;i++){
  const hem=i===0||i===n-1;
  g.quad(panel(i,j),panel(i+1,j),panel(i+1,j+1),panel(i,j+1),hem?tint(leather,.77):leather,M.cloth);
 }
 for(let s of [-1,1]){
  g.beam([s*.104,.363,.166],[s*.088,.49,.073],.033,.019,leather,M.cloth);
  g.ball(s*.103,.339,.171,.014,.014,.011,C.brass,M.gold,6,4);
 }
 g.cyl(0,.091,0,.206,.204,.041,smith?0x482919:0xc3aa8e,M.oak,15);
 if(smith)g.box(.096,.1,.183,.053,.044,.011,C.brass,M.gold);
}
export function mitre(g){
 // Two stiff textile panels set into a gilt circlet and a pair of silk
 // lappets. The embroidery follows the curvature of the folded panels.
 g.mark(2);
 for(const s of [-1,1]){
  const panel=(u,v,l=0)=>[u*.15*(1-.119*v),.211+v*(.277-.125*Math.abs(u)),
   s*((.059+.069*(1-u*u))*(1-.51*v)+l)];
  for(let i=-10;i<10;i++){
   for(let j=0;j<7;j++){
    const u=i/10,v=j/7;
    g.quad(panel(u,v),panel(u+.1,v),panel(u+.1,v+1/7),panel(u,v+1/7),
     Math.abs(i+.5)<1||j===1?C.gold:0xf2dfb7,Math.abs(i+.5)<1?M.gold:M.cloth);
   }
   g.rod(panel(i/10,1),panel((i+1)/10,1),.008,C.gold,M.gold,6);
   if(i%2===0)g.ball(...panel(i/10,.944,.003),.005,.005,.005,C.linen,M.plain,6,4);
  }
  for(let j=-1;j<1;j++)g.rod(panel(.45*j,.55,.004),panel(.45*(j+1),.55,.004),.009,C.gold,M.gold,7);
  g.ball(...panel(0,.55,.011),.023,.023,.011,C.gold,M.gold,10,6);
  g.ball(...panel(0,.55,.02),.014,.017,.009,C.wine,M.gold,10,5);
  g.beam([s*.058,.256,-.091],[s*.105,-.121,-.207],.061,.012,0xe0ba79,M.brocade);
 }
 drape(g,[[.201,.142,.134],[.217,.151,.147],[.273,.146,.139],[.277,.135,.129]],C.gold,M.gold,25);
 for(let i=0;i<20;i++){
  const q=i*TAU/20;
  g.ball(.15*sin(q),.245,.143*cos(q),.009,.012,.009,i%2?0xf8e9ca:C.wine,M.gold,7,4);
 }
}
export function royalCrown(g) {
 g.mark(2);
 g.cyl(0,.245,0,.152,.156,.068,0xb78a43,M.gold,36);
 g.ball(0,.276,0,.146,.068,.152,C.wine,M.cloth,28,10);
 for(let h of [.216,.278])g.cyl(0,h,0,.156,.159,.012,C.gold,M.gold,24);
 for(let i=0;i<12;i++)g.at(0,.244,0,TAU*i/12,()=>{
  const tall=i%2===0,l=tall?.131:.093;
  g.tri([-.045,.028,.15],[.043,.028,.15],[0,l,.164],C.gold,M.gold);
  g.rod([-.036,.027,.154],[0,l,.164],.009,C.gold,M.gold,6);
  g.rod([.036,.027,.154],[0,l,.164],.009,C.gold,M.gold,6);
  if(tall)for(let s of [-1,1])g.rod([0,l-.046,.162],[s*.027,l-.023,.161],.011,C.brass,M.gold,6,.004);
  g.ball(0,l,.163,.012,.015,.012,C.gold,M.gold,8,5);
  g.ball(0,0,.153,.027,.029,.014,0xeebb63,M.gold,8,5);
  g.ball(0,0,.164,.017,.019,.011,tall?0x9c1022:0x15575b,M.gold,10,6);
  g.ball(-.005,.01,.172,.0028,.0035,.0015,C.linen,M.plain,5,3);
  g.ball(.041,0,.152,.008,.008,.009,C.linen,M.plain,6,4);
 });
}
export function grip(g,i,slot=i?14:15){
 // Fingers and thumb wrap around the prop axis, including the moving wrist.
 const side=i?1:-1;
 g.mark(slot,1);
 g.ball(.027*side,.003,.001,.034,.048,.062,white,M.skin,8,5);
 for(let j=0;j<4;j++){
  let z=(j-1.5)*.023;
  g.rod([.039*side,.031,z],[-.026*side,.036,z],.014,0xecc9ae,M.skin,7,.012);
  g.rod([-.026*side,.036,z],[-.035*side,-.018,z],.013,0xfcd8b6,M.skin,6,.011);
 }
 g.rod([.032*side,-.037,.029],[-.031*side,-.026,.008],.02,0xffedc9,M.skin,7,.013);
}

// Narrow plaits curve back from the temples and cross behind the nape.
// Separate rings and wisps keep the silhouette soft in profile.
export function plaits(g,actor){
 const long=actor.outfit===2;
 g.mark(2,2);
 for(let s of [-1,1]){
  const center=f=>[s*(.115-.08*f*f),.192-f*(long?.45:.269),.063-.187*Math.sin(f*1.71)];
  for(let j=0;j<3;j++){
   const P=[],r=[];
   for(let k=0;k<28;k++){
    const f=k/27,a=TAU*j/3+f*TAU*(long?6.66:4.16);
    const p=center(f);
    P.push([p[0]+.014*cos(a),p[1],p[2]+.014*sin(a)]);
    r.push(k===27?.001:.017*(1.-.31*f));
   }
   lock(g,P,r,tint(white,.858+.16*hash(j,s)),6);
  }
  g.mark(2,4);g.cyl(...center(.899),.029,.028,.024,0xc19b72,M.cloth,11);
  g.mark(2,2);
  for(let i=0;i<9;i++){
   let w=hash(i,s,412);
   const Q=Array.from({length:12},(_,j)=>{
    let f=j/11;
    return [s*(.094+.023*sin(f*3.32)+w*.017),.187-f*(.142+.061*w),.062-.035*f+.005*sin(10.*f+i)];
   });
   wisp(g,Q,[0,0,1],[s,0,0],white,.0014);
  }
 }
 if(long){
  drape(g,[[.186,.114,.119,-.015,.08],[.205,.127,.134,-.013,.092],[.249,.115,.117,-.021,.087],[.274,.087,.098,-.021,.123],[.291,.044,.062,-.018,.119],[.295,.005,.005,-.015]],white,M.fur,30);
  g.mark(2,3);
  drape(g,[[.192,.121,.137,-.01,.016],[.209,.132,.14,-.014,.027],[.228,.129,.13,-.02,.034]],0xcbbea0,M.cloth,27);
 }else{
  g.mark(2);
  drape(g,[[.184,.123,.148,-.012,.043],[.221,.138,.166,-.032,.064],[.274,.128,.153,-.054,.074],[.313,.088,.136,-.071,.107],[.319,.009,.019,-.088]],0x97846b,M.cloth,24);
 }
}

export function collar(g,actor){
 const woman=['villager','maid','cook'].includes(actor.role);
 const messenger=actor.role==='runner'||actor.role==='porter';
 if(!woman&&!messenger)return;
 g.mark(1);
 const cloth=woman?[0xbab098,0x9b8266,0x736555][actor.outfit]:0x5f4838;
 const p=(a,f)=>[(.112+.149*f)*sin(a),.509-.102*f-.111*f*Math.pow(.5+.5*cos(a),3)+.009*sin(5*a+f*4),(.112+.119*f)*cos(a)];
 const surf=(j,k)=>p(j*TAU/32,k/5);
 for(let j=0;j<32;j++){
  for(let k=0;k<5;k++){
   g.quad(surf(j,k),surf(j+1,k),surf(j+1,k+1),surf(j,k+1),tint(cloth,.91+.11*hash(j,7)),M.cloth);
  }
  g.rod(surf(j,5),surf(j+1,5),.005,tint(cloth,.63),M.cloth,5);
 }
 g.tilt(0,.318,.229,PI/2,0,()=>g.torus(0,0,0,.026,.005,0xbf9464,M.gold,14,5));
 if(messenger){
  for(let s of [-1,1])g.rod([s*.099,.44,.082],[s*.175,.072,.105],.012,0x41291c,M.oak,6);
  g.box(.145,.04,.124,.103,.106,.087,0x684328,M.oak);
  g.box(.145,.064,.17,.113,.062,.026,0x916041,M.oak);
  g.ball(.146,.047,.182,.012,.011,.008,C.brass,M.gold,6,4);
 }
}
