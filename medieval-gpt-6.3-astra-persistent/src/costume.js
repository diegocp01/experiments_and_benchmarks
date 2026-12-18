import {mantle,hood,kerchief} from './tailor.js';
import {tabard} from './harness.js';
import {royalSleeve,clasp,agraffe} from './regalia.js';
import {forearm} from './hands.js';
import {folds,workSleeve} from './textiles.js';
import {M,C} from './mesh.js';
import {PI,TAU,sin,cos,abs,min,max,tint,unit,cross,sub,add,mul,lerp3,hash,mix,smooth,clamp} from './math.js';

const white=0xffffff;
// Tailored bands follow an elliptical cross-section. Rows specify height, radii,
// front offset, fold depth and a small rotation of the fabric around the body.
export function drape(g,rows,col,mat,n=18,foldCount=7) {
 if(g.detail&&(mat===M.cloth||mat===M.brocade)&&rows.length>3&&rows.at(-1)[0]-rows[0][0]>.111){
  g.detail(()=>folds(g,rows,col,mat,n,foldCount),()=>cut(g,rows,col,mat,n,foldCount));
 }else cut(g,rows,col,mat,n,foldCount);
}
function cut(g,rows,col,mat,n,folds){
 const p=(i,j)=>{
  let [y,r,d,z=0,k=0,shift=0]=rows[j];
  const a=i/n*TAU+(mat===M.skin?PI:0);
  const bulge=1+k*(.71*sin(a*folds+shift)+.32*cos((folds-2)*a+shift*.44));
  return [r*sin(a)*bulge,y+k*.038*cos(a*3),z+d*cos(a)*bulge];
 };
 g.room((n+1)*rows.length);
 for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
  const l=p(i-1,j),r=p(i+1,j);
  const dr=sub(r,l),dh=sub(p(i,min(j+1,rows.length-1)),p(i,max(j-1,0)));
  const normal=unit(cross(dr,dh));
  const circumference=mat===M.mail||mat===M.skin?PI*(rows[Math.floor(rows.length/2)][1]+rows[Math.floor(rows.length/2)][2]):1.34;
  let idx=g.vertex(p(i,j),normal,[i/n*circumference,rows[j][0]],col,mat);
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
export {kerchief as coif} from './tailor.js';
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
 drape(g,[[.035,.169,.137],[.123,.176,.141],[.194,.197,.162],[.299,.217,.173],[.361,.209,.154],[.408,.177,.137],[.45,.123,.097],[.47,.096,.081]],white,quilted?M.mail:M.iron,16);
 // Tucked inside the aventail, the padded collar fills the space below
 // the jaw without projecting past the links when the helmet turns.
 drape(g,[[.363,.179,.128],[.396,.152,.116],[.439,.124,.104],[.48,.097,.092]],0x473829,M.leather,24);
 g.mark(1,3);
 drape(g,[[-.348,.257,.204,0,.113],[-.292,.246,.197,0,.084],[-.181,.233,.171,0,.07],[-.064,.204,.162,0,.078],[.049,.173,.137,0,.03]],white,M.cloth,18,9);
 tabard(g,actor);
 g.mark(1);
 drape(g,[[.014,.196,.174],[.018,.199,.181],[.078,.191,.178],[.083,.18,.178]],0x442b20,M.leather,24);
 g.bevel(-.132,.002,.133,.111,.118,.067,0x654132,M.leather,.015);
 g.bevel(-.132,.034,.177,.124,.073,.025,0x795332,M.leather,.011);
 g.ball(-.129,.013,.193,.0074,.007,.0041,0xbe925b,M.gold,8,4);
 g.bevel(0,.051,.189,.071,.037,.019,C.brass,M.gold,.005);
 g.bevel(0,.051,.198,.052,.023,.005,0x503221,M.leather,.002);
 g.rod([-.026,.051,.2],[.014,.051,.201],.0029,C.brass,M.gold,5);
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
 g.cyl(0,.098,0,.183,.174,.049,C.dark,M.leather,26);
 if(role!=='smith')g.bevel(.011,.098,.173,.074,.048,.023,C.brass,M.gold,.003,.146);
 if(role!=='smith'&&role!=='monk')for(let j=0;j<5;j++)g.ball(0,.183+j*.047,.139+.022*sin(.36*j),.013,.012,.014,C.brass,M.gold,5,3);
 if(king){
  for(let s of [-1,1]){
   g.beam([s*.101,.39,.141],[s*.067,.134,.119],.034,.028,C.brass,M.gold);
   clasp(g,s);
   for(let j=0;j<=7;j++){
    let f=j/7;
    g.ball(s*(.07+.031*f),.151+.212*f,.14+f*.02,.005,.007,.005,C.linen,M.gold,5,3);
   }
  }
 }
}
export {glove,grip} from './hands.js';
export function sleeves(g,actor,i) {
 if(actor.style==='roll'){workSleeve(g,i,true);return}
 const courier=actor.role==='runner'&&actor.lamp;
 if(actor.style==='tend'||courier){
  // A single cut of linen spans both bones. The leather binding keeps
  // it out of the way of the raised lamp and loose straw.
  g.mark(5+i);
  folds(g,[[-.281,.034,.032],[-.273,.041,.04],[-.243,.043,.043],[-.211,.05,.046],
    [-.173,.056,.06,0,.043],[-.148,.068,.063,0,.046],[-.122,.062,.061,0,.037],
    [-.101,.071,.068,0,.074],[-.074,.074,.073,0,.045],[-.045,.071,.068,0,.061],
    [-.026,.075,.072,0,.037],[.001,.078,.076,0,.049],[.052,.074,.071,0,.055],
    [.079,.08,.077,0,.054],[.134,.082,.081,0,.034],[.179,.087,.086,0,.041],
    [.257,.088,.089,0,.044],[.299,.084,.086,0,.063],[.328,.079,.083,0,.046],
    [.354,.068,.064,0,.022],[.374,.043,.04],[.385,.021,.019],[.388,.002,.002]],courier?0x882d1c:0x938a71,M.jerkin,35,8);
  drape(g,[[-.269,.037,.042],[-.266,.046,.048],[-.257,.048,.048],[-.221,.052,.051],
   [-.193,.057,.054],[-.184,.061,.058],[-.178,.057,.055]],0x553725,M.leather,33);
  for(const [h,r] of [[-.257,.05],[-.192,.058]]){
   drape(g,[[h-.004,r-.002,r-.002],[h-.003,r,r],[h+.003,r,r],[h+.004,r-.002,r-.002]],0x956748,M.leather,26);
   g.ball(i?-r:r,h,0,.0038,.0053,.0053,C.brass,M.gold,10,6);
  }
  return;
 }
 const king=actor.role==='king',smith=actor.role==='smith',rich=king||actor.role==='noble'||actor.role==='bishop';
 const s=i?1:-1;
 const tone=actor.role==='prisoner'?0xcfc2a7:smith?0xebd7c0:white;
 g.mark(3+i,3);
 const servant=actor.role==='maid'||actor.role==='cook';
 const puff=rich?.108:servant?.087:actor.role==='villager'?.081:smith?.101:.093;
 drape(g,[[-.322,.072,.069,0,.086],[-.286,.078,.074,0,.11],[-.259,.09,.092,.002,.087],[-.236,.08,.077,0,.131],[-.171,.088,.084,0,.096,.285],[-.11,.089,.092,.004,.091],[-.04,puff-.007,puff,0,.111],[.013,puff,puff,0,.083],[.051,puff*.849,puff*.823,.001,.058],[.071,.053,.055,.004,.061],[.08,.042,.041,.003,.036],[.087,.027,.027,.002,.027],[.091,.014,.014,0,.019],[.092,.0005,.0005,0,.007]],tone,rich?M.brocade:M.cloth,20,6);
 if(rich) {
  g.mark(3+i);
  agraffe(g,s);
 }
 if(smith){
  forearm(g,i);
  // A pair of rolled linen folds with a narrow, grime-darkened edge.
  g.mark(5+i);
  drape(g,[[-.066,.073,.071,0,.04],[-.062,.082,.078,0,.065],[-.051,.092,.081,.004,.091],[-.038,.09,.086,.004,.094],[-.026,.08,.08,0,.108],[-.019,.089,.087,0,.126],[-.004,.091,.088,0,.135],[.009,.091,.083,0,.081],[.019,.083,.078,0,.049],[.037,.06,.061,0,.063]],0xb8a28a,M.cloth,29,8);
  drape(g,[[-.065,.079,.076,0,.043],[-.059,.084,.081,0,.061]],0x796454,M.cloth,28);
  // Oiled wrist bindings with folded seams and individual lacing holes.
  const core=0x53321f;
  drape(g,[[-.246,.036,.039],[-.24,.041,.045],[-.236,.042,.046],[-.23,.041,.045],[-.199,.049,.051],[-.174,.055,.056],[-.169,.057,.059],[-.163,.055,.057],[-.16,.052,.053]],core,M.leather,22,6);
  for(let y of [-.236,-.171]){
   const r=.043+.209*(y+.236);
   drape(g,[[y-.0024,r,r+.003],[y+.0024,r,r+.003]],0x996846,M.leather,24);
  }
  for(let j=0;j<5;j++){
   const y=-.229+j*.012,z=.0435+.186*(y+.229);
   for(let side of [-1,1]){
    g.ball(.009*side,y,z,.004,.004,.003,C.brass,M.iron,8,4);
    if(j<4)g.rod([.009*side,y,z+.002],[-.009*side,y+.012,z+.0037],.0018,0xa1754c,M.leather,5);
   }
  }
 }else{
  g.mark(5+i,3);
  drape(g,[[-.264,.044,.046,0,.036],[-.187,.051,.056,0,.064],[-.112,.073,.071,0,.091],[-.053,.082,.076,.001,.079],[.003,.074,.067,0,.061],[.053,.048,.049,0,.064],[.064,.021,.017,0,.064]],tone,rich?M.brocade:M.cloth,16);
  if(king){royalSleeve(g,i);return}
  if(rich){
   // Linen gathered around the wrist overlaps the lining of the
   // brocade sleeve, closing the gap when a rolled message is raised.
   g.mark(5+i);
   drape(g,[[-.298,.033,.034],[-.293,.038,.041,0,.082],[-.288,.036,.039,0,.093],
    [-.277,.043,.045,0,.109],[-.267,.039,.043,0,.092],[-.252,.049,.049,0,.062],
    [-.229,.04,.042]],0xd7b996,M.cloth,24,9);
   g.cyl(0,-.24,0,.051,.058,.012,0x402719,M.leather,22);
   g.mark(5+i,4);
   drape(g,[[-.261,.046,.051],[-.257,.059,.06,0,.031],[-.25,.058,.061],
    [-.244,.053,.057],[-.234,.058,.061],[-.201,.064,.066],[-.19,.061,.064],
    [-.18,.068,.071],[-.174,.064,.067],[-.171,.052,.051]],0xe0bc88,M.brocade,26,4);
   g.mark(5+i);
   for(const [h,rad] of [[-.251,.059],[-.243,.056],[-.188,.066],[-.179,.068]])
    g.cyl(0,h,0,rad+.003,rad+.003,.004,0xbd8a53,M.gold,21,false);
   return;
  }
  if(actor.role==='prisoner'||actor.role==='groom'||actor.role==='villager'||actor.role==='monk'||servant){
   drape(g,[[-.276,.037,.04],[-.27,.044,.047,0,.066],[-.262,.048,.052,0,.108],[-.256,.046,.049,0,.089],[-.237,.052,.054,0,.113],[-.207,.055,.057,0,.095],[-.2,.06,.067,0,.062],[-.197,.061,.064,0,.093],[-.19,.058,.062,0,.116],[-.18,.057,.056,0,.108]],0xb6a180,M.cloth,28,7);
   g.mark(5+i);
   for(let y of [-.261,-.199]){
    let w=y<-.2?.049:.063;
    drape(g,[[y-.0034,w,w+.003,0,.076],[y,w+.0009,w+.003,0,.097],[y+.003,w,w+.003,0,.081]],0x7c553c,M.cloth,28);
   }
   return;
  }
  g.mark(5+i,4);
  g.cyl(0,-.216,0,.067,.066,.075,rich?0xf8dfad:0xc5a98b,M.cloth,12);
  for(let h of [-.249,-.185])g.cyl(0,h,0,.069,.068,.012,0xc49f64,rich?M.gold:M.cloth,12);
 }
}
export function apron(g,smith) {
 const colour=smith?0x774832:0xdcc7a1,mat=smith?M.leather:M.cloth;
 const at=(u,v,off=0)=>{
  const y=mix(smith?-.507:-.568,smith?.386:.286,v);
  const top=smooth(.079,.244,y),hem=1.-smooth(-.411,.082,y);
  const wide=.178+.082*hem-.047*top;
  const depth=.173+.061*hem+.022*smooth(.134,.353,y)+(smith?0:.034*hem+.018*smooth(.11,.223,y));
  const wave=sin(7.991*u+7.44*y)+.453*sin(12.813*u-5.77*y+.427*sin(4.*u));
  const basin=.031*smooth(-.106,.054,y)*(1.-smooth(.084,.125,y));
  const gather=.0041*sin(91*y+2.31*wave)*smooth(.065,.121,y)*(1.-smooth(.157,.34,y));
  const height=y+.017*(1.-v)*sin(u*2.35)+.024*u*u*(1.-v)+.0051*cos(5*u+3.27*v)+.0093*top*abs(u);
  const X=wide*sin(u*1.074)+.012*hem*wave+.006*(1-top);
  return [X,height,depth+(.007+.012*hem)*wave+gather-basin+.027*hem+off+(.042+.055*hem)*(cos(u*1.451)-1.)];
 };
 g.mark(1);
 const n=smith?40:30,m=smith?41:34;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i*2/n-1,v=j/m,p=at(u,v);
  const N=unit(cross(sub(at(u+.003,v),at(u-.003,v)),sub(at(u,v+.002),at(u,v-.002))));
  const wear=.896+.131*hash(i,j,713)+.113*sin(u*4.+3.17*v)*cos(v*21.115+u)+.104*smooth(.88,1.,abs(u))-.216*smooth(.24,.01,v);
  const k=g.vertex(p,N,[u*.214,p[1]],tint(colour,wear),mat);
  if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
 }
 const edge=smith?0x4c2919:0xa08c72;
 const thread=smith?0xbb9768:0xe9d4ad;
 const seam=(P,Q,count)=>{
  for(let j=0;j<count;j++){
   const a=j/count,b=(j+1)/count;
   if(j%2===0)g.rod(P(a),P((j+2)/count),.0034,edge,mat,6);
   if(hash(j,813)>.053)g.rod(Q(a),Q(b-.0038),.00104,thread,mat,4);
  }
 };
 for(let f of [0,1])seam(t=>at(t*2-1,f,.001),t=>at(t*1.947-.973,f?.99:.012,.0027),f?28:48);
 for(let s of [-1,1]){
  seam(t=>at(s,t,.0017),t=>at(s*.948,t,.0027),84);
  // Separate narrow straps follow the shape of the shoulder.
  let base=at(s*.791,.973,.002);
  let list=smith?[base,[s*.105,.412,.143],[s*.115,.449,.113],[s*.112,.481,.069],
    [s*.107,.495,.024],[s*.105,.493,-.029],[s*.109,.478,-.083],[s*.156,.361,-.141],[s*.166,.107,-.09]]:
    [base,[s*.099,.321,.165],[s*.109,.362,.134],[s*.116,.391,.115],[s*.133,.442,.091]];
  for(let i=1;i<list.length;i++)g.beam(list[i-1],list[i],.031,.009,colour,mat);
  g.ball(...at(s*.811,.963,.009),.008,.008,.006,smith?C.brass:0x8d7152,M.iron,10,7);
  g.ball(...at(s*.811,.963,.014),.005,.005,.002,C.brass,M.gold,10,7);
 }
 if(smith){
  // Edge-stitched hanging pocket, buckled waist tape and a tie at the chest.
  const patch=(u,v)=>at(.061+.736*u,.298+.239*v,.004+.009*v+.009*sin(PI*u)*sin(PI*v));
  for(let j=0;j<=11;j++)for(let i=0;i<=10;i++){
   const u=i/10,v=j/11,p=patch(u,v);
   const k=g.vertex(p,unit(cross(sub(patch(u+.01,v),p),sub(patch(u,v+.01),p))),[u*.16,v*.211],0x633824,mat);
   if(i&&j)g.indices.push(k-12,k-11,k,k-12,k,k-1);
  }
  for(let h of [0,1]){
   seam(t=>patch(h,t),t=>patch(h?.947:.044,t),18);
   g.ball(...patch(h,.947),.007,.007,.005,C.brass,M.gold,9,5);
  }
  seam(t=>patch(t,1),t=>patch(t,.96),16);
  drape(g,[[.061,.202,.176],[.066,.208,.183],[.1,.207,.184],[.107,.203,.179]],0x472a1d,M.leather,32);
  for(let s of [-1,1]){
   g.bevel(-.031+s*.032,.087,.191,.008,.05,.009,0xaf7c47,M.gold,.002);
   g.bevel(-.031,.087+s*.025,.191,.068,.008,.009,0xb78e59,M.gold,.002);

  }
  g.rod([-.064,.087,.196],[-.015,.082,.187],.0035,C.iron,M.iron);
 }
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
// Narrow plaits curve back from the temples and cross behind the nape.
// Separate rings and wisps keep the silhouette soft in profile.
export function plaits(g,actor){
 const long=actor.outfit===2;
 g.mark(2,2);
 for(let s of [-1,1]){
  const center=f=>[s*(.115-.08*f*f-(long?0:.037*(1-smooth(.13,.49,f)))),
    .192-f*(long?.45:.269),.063-.187*Math.sin(f*1.71)-(long?0:.022)*(1-f)];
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
    return [s*((long?.094:.079)+.021*sin(f*3.32)+w*(long?.017:.008)),.187-f*(.142+.061*w),
     (long?.062:.051)-.035*f+.005*sin(10.*f+i)];
   });
   wisp(g,Q,[0,0,1],[s,0,0],white,.0014);
  }
 }
 if(long){
  drape(g,[[.186,.114,.119,-.015,.08],[.205,.127,.134,-.013,.092],[.249,.115,.117,-.021,.087],[.274,.087,.098,-.021,.123],[.291,.044,.062,-.018,.119],[.295,.005,.005,-.015]],white,M.fur,30);
  g.mark(2,3);
  drape(g,[[.192,.121,.137,-.01,.016],[.209,.132,.14,-.014,.027],[.228,.129,.13,-.02,.034]],0xcbbea0,M.cloth,27);
 }else kerchief(g,actor.role);
}

export function collar(g,actor){
 const woman=['villager','maid','cook'].includes(actor.role);
 const messenger=actor.role==='runner'||actor.role==='porter';
 if(actor.role==='smith'){
  // Gather the linen at the neck into a split standing collar. The tie
  // passes through two eyelets and falls under the top of the apron.
  g.mark(1);
  const collar=0x96785f;
  const P=(u,f)=>[(.099+.047*f)*sin(u),.502-.07*f-.034*(1.-f)*cos(u)+.004*sin(7*u),(.089+.039*f)*cos(u)-.003];
  const n=32;
  for(let i=0;i<n;i++){
   const a=.108+(TAU-.216)*i/n,b=.108+(TAU-.216)*(i+1)/n;
   for(let j=0;j<6;j++)g.quad(P(a,j/6),P(a,(j+1)/6),P(b,(j+1)/6),P(b,j/6),tint(collar,.89+.091*sin(a*9.3)),M.cloth);
   g.rod(P(a,0),P(b,0),.0028,0x50392c,M.leather,6);
  }
  for(let s of [-1,1]){
   for(let i=0;i<3;i++){
    const start=[s*(.033-.006*i),.449-i*.019,.123+.015*i];
    const end=[-s*(.035-.008*i),.435-i*.019,.14+.018*i];
    g.ball(...start,.0056,.0051,.004,C.brass,M.iron,8,5);
    g.rod(start,end,.0029,0x67412f,M.leather,6);
   }
  }
  return;
 }
 if(actor.style==='tend'){hood(g);return}
 if(!woman&&!messenger&&actor.role!=='prisoner')return;
 mantle(g,actor);
 if(messenger){
  for(let s of [-1,1])g.rod([s*.099,.44,.082],[s*.175,.072,.105],.012,0x41291c,M.oak,6);
  g.box(.145,.04,.124,.103,.106,.087,0x684328,M.oak);
  g.box(.145,.064,.17,.113,.062,.026,0x916041,M.oak);
  g.ball(.146,.047,.182,.012,.011,.008,C.brass,M.gold,6,4);
 }
}
