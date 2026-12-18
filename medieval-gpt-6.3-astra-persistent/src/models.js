import {chalice,morsel} from './chalice.js';
import {rollingPin,pastry} from './bakery.js';
import {pointingHand,rollingHand,bars,ironScale,lanternHand} from './palm.js';
import {cradle,ridingGlove,heft,bracedPalm,signet} from './hands.js';
import {salver} from './setting.js';
import {firebrand} from './firebrand.js';
import {stableLantern} from './lantern.js';
import {sheaf} from './straw.js';
import {heater} from './harness.js';
import {compactGroom} from './visibility.js';
import {hammer} from './foundry.js';
import {circlet,ermine,cap,livery} from './regalia.js';
import {cloak} from './textiles.js';
import {groom,cropped} from './groom.js';
import {rein} from './reins.js';
import {horseTack} from './tack.js';
import {steed} from './steeds.js';
import {helm,arm,leg} from './tailoring.js';
import {face} from './portrait.js';
import {token,warrant} from './treasury.js';
import {cowl,scapular} from './tailor.js';
import {plaits,collar,drape,hairDetail,coif,garb,armour,glove,sleeves,apron,grip,mitre} from './costume.js';
// Joint-local geometry for the cast. All colours marked with a palette index are per person.
import {MeshWriter,M,C} from './mesh.js';
import {PI,TAU,sin,cos,tint} from './math.js';
import {crate} from './props.js';
const W=0xffffff;
function frustum(g,y,z,r,d,R,D,h,col,m,n=10,off=0){
 for(let i=0;i<n;i++){
  let a=i*TAU/n,b=(i+1)*TAU/n;
  const A=[r*sin(a),y,z+d*cos(a)],B=[r*sin(b),y,z+d*cos(b)],C0=[R*sin(b),y+h,z+off+D*cos(b)],D0=[R*sin(a),y+h,z+off+D*cos(a)];
  g.quad(A,B,C0,D0,col,m,[[.16*i,0],[.16*(i+1),0],[.16*(i+1),h],[.16*i,h]]);
  if(R)g.tri(D0,C0,[0,y+h,z+off],col,m);
 }
}
function head(g,actor,rich,portraits){
 const {role}=actor;
 const guard=role==='guard'||role==='raider';
 const woman=['villager','maid','cook'].includes(role);
 const n=rich?12:7;
 const ball=(x,y,z,a,b,d,col,m)=>g.ball(x,y,z,a,b,d,col,m,rich?9:6,rich?6:4);
 if(rich)g.detail(()=>{if(!portraits)face(g,actor)},()=>{
  g.mark(2,1);
  g.ball(0,.132,.012,.101,.136,.115,W,M.skin,11,9);
  g.rod([0,.1,.139],[0,.152,.12],.015,0xf7ddd2,M.skin,6,.008);
  g.mark(2);
  for(let s of [-1,1]){
   g.ball(.038*s,.142,.12,.011,.005,.003,0x654332,M.plain,5,3);
   g.rod([.021*s,.162,.124],[.065*s,.163,.096],.0046,0x58372b,M.fur,4,.0016);
  }
 },'portrait');
 else {g.mark(2,1);ball(0,.133,.012,.116,.145,.124,W,M.skin)}
 if(guard&&rich){
  helm(g,actor);
  if(actor.veteran&&portraits)g.detail(()=>cropped(g,actor,portraits),null,'hair');
  return;
 }
 if(guard){
  g.mark(2,6);
  ball(0,.026,-.027,.138,.151,.132,0xc4c0bb,M.iron);
  if(actor.outfit===1){
   // Flared brim and low crown. The mounted company wears a brass band.
   g.cyl(0,.163,0,.242,.156,.048,0xd9d1c5,M.iron,n*2);
   g.cyl(0,.223,0,.156,.14,.093,W,M.iron,n);
   g.cyl(0,.295,0,.14,.014,.072,W,M.iron,n);
   g.mark(2);g.cyl(0,.138,0,.244,.241,.015,actor.style==='ride'?C.gold:C.iron,M.iron,n*2);
   if(rich){
    g.cyl(0,.19,0,.159,.16,.016,C.brass,M.gold,16);
    for(let s of [-1,1])g.rod([s*.113,.128,.011],[s*.061,.011,.073],.013,C.dark,M.oak,5);
   }
   g.mark(2,3);
   if(actor.style==='ride')for(let i=0;i<4;i++){
    g.rod([0,.307,0],[.033*(i-2),.422+.054*sin(i*2),-.248],.036,W,M.cloth,5,.012);
   }
   return;
  }else if(actor.outfit===2){
   ball(0,.129,-.046,.168,.172,.122,0xc1bdbc,M.mail);
   g.cyl(0,.198,0,.142,.148,.069,0xdfddd9,M.mail,n);
   g.cyl(0,.252,0,.151,.125,.059,0xc6bebe,M.mail,n);
   g.cyl(0,.295,0,.13,.056,.043,0xd5c9c3,M.mail,n);
   g.mark(2,3);
   g.cyl(0,.212,0,.157,.156,.043,W,M.cloth,n);
   if(rich){
    for(let s of [-1,1])g.rod([s*.119,.157,-.041],[s*.142,-.091,.043],.071,0x6b6c71,M.mail,7,.081);
    g.cyl(0,.023,0,.142,.112,.058,0x625f58,M.mail,13);
   }
   return;
  }
  g.cyl(0,.219,0,.158,.091,.094,W,M.iron,n);
  g.cyl(0,.297,0,.097,.009,.079,W,M.iron,n);
  if(rich) {
   drape(g,[[.162,.152,.155],[.194,.152,.155],[.247,.132,.136],[.284,.092,.107],[.32,.015,.022]],0xf5eddd,M.iron,14);
   g.mark(2);
   g.cyl(0,.174,0,.166,.167,.016,C.brass,M.gold,14);
   for(let i=0;i<11;i++)g.ball(.153*sin(TAU*i/11),.196,.154*cos(TAU*i/11),.009,.009,.009,C.brass,M.gold,5,3);
   g.mark(2,6);
  }
  g.cyl(0,.179,0,.176,.163,.038,tint(W,.83),M.iron,n);
  if(rich){
   g.box(0,.13,.154,.029,.113,.022,0xe1d5bb,M.iron);
   for(let s of [-1,1])g.box(s*.109,.095,.076,.036,.161,.067,0xc4c2bf,M.iron);
  }
  if(role==='guard'){
   g.mark(2,3);g.rod([0,.281,-.015],[0,.448,-.19],.051,W,M.cloth,6,.024);
   g.rod([0,.435,-.155],[0,.364,-.329],.045,W,M.cloth,6,.009);
  }
 }else{
  g.mark(2,2);
  const beard=['noble','smith','king','prisoner','bishop','groom','monk','porter'].includes(role);
  function shortHair(){
  g.mark(2,2);
  // The gathered linen cap has a narrower interior above the temples.
  if(woman)ball(0,.201,-.023,.108,.081,.106,W,M.fur);
  else ball(0,.213,-.018,.128,.109,.133,W,M.fur);
  ball(0,.126,-.073,.123,.153,.093,W,M.fur);
  if(rich)for(let s of [-1,1])ball(.091*s,.159,.012,woman?.025:.039,woman?.061:.085,.072,W,M.fur);
  if(beard&&(!rich||portraits))frustum(g,-.026,.094,.045,.054,.105,.064,.114,W,M.fur,6,-.015);
  }
  if(rich&&portraits)g.detail(()=>groom(g,actor,portraits),shortHair,'hair');
  else {
   shortHair();
   if(rich&&!woman)hairDetail(g,role,beard);
  }
  if(role==='king'&&rich)circlet(g);
  if(role==='king'&&!rich){
   g.mark(2);
   g.cyl(0,.251,0,.153,.159,.084,C.gold,M.gold,n);
   for(let j=0;j<9;j++){
    let a=TAU*j/9,x=.146*sin(a),z=.146*cos(a);
    g.cyl(x,.349,z,.049,.006,j===0?.156:.123,C.gold,M.gold,5);
    if(rich)g.ball(x,.408,z,.018,.018,.018,C.gold,M.gold,6,4);
   }
   g.ball(0,.263,.158,.035,.044,.017,0xbc1827,M.glow,6,4);
  }
  if(woman){
   g.mark(2);
   if(rich&&actor.outfit)plaits(g,actor);else if(rich)coif(g,role);else ball(0,.226,-.054,.138,.117,.167,C.linen,M.cloth);
   if(!rich||!actor.outfit)ball(0,.139,-.125,.113,.104,.072,0xc7b597,M.cloth);
   if(!rich&&role==='cook')ball(0,.311,0,.151,.099,.161,0xf1e5cb,M.cloth);
  }
  if(rich&&role==='noble')cap(g,actor);
  else if(role==='noble'||role==='minstrel'){
   g.mark(2,3);ball(.022,.268,-.01,.157,.073,.141,W,M.cloth);
   g.mark(2);g.cyl(0,.229,0,.135,.144,.025,C.brass,M.gold,9);
  }
  if(role==='bishop'&&rich)mitre(g);
  if(role==='bishop'&&!rich){
   g.mark(2);
   g.cyl(0,.367,0,.119,.055,.25,0xf3d5a0,M.cloth,6);
   g.cyl(0,.285,0,.137,.139,.07,C.brass,M.gold,8);
   g.box(0,.391,.092,.023,.158,.021,C.gold,M.gold);
  }
  if(role==='monk'){
   if(rich)cowl(g,actor.style==='bless');
   else {
    g.mark(2,3);
    ball(0,.131,-.066,.163,.21,.168,W,M.cloth);
   }
  }
 }
}
function shield(g,enemy,rich,kind) {
 let col=enemy?0x2a5770:0xa8242b;
 g.at(-.053,-.041,.116,-.619,()=>{
  if(kind===2){
   g.tilt(0,0,.012,PI/2,0,()=>{
    g.cyl(0,0,0,.303,.298,.036,0x765434,M.plank,rich?18:9);
    g.cyl(0,.027,0,.294,.288,.024,col,M.plank,rich?18:9);
   });
   g.torus(0,0,.031,.298,.016,C.iron,M.iron,rich?18:9,4);
   g.ball(0,0,.041,.097,.097,.082,C.steel,M.iron,8,5);
   if(rich)for(let i=0;i<10;i++)g.ball(.264*cos(i*PI/5),.264*sin(i*PI/5),.047,.014,.014,.009,C.brass,M.gold,6,4);
   return;
  }
  if(rich){heater(g,enemy);return}
  const outline=[[-.264,.331],[.264,.331],[.227,-.073],[.128,-.236],[0,-.368],[-.128,-.236],[-.227,-.073]];
  for(let i=0;i<outline.length;i++){
   let [x,y]=outline[i],[a,b]=outline[(i+1)%outline.length];
   g.tri([x,y,0],[a,b,0],[0,.049,.084],col,M.plank);
  }
 });
}
export function humanModel(actor,rich,portraits=false) {
 const g=new MeshWriter({actor:true}),{role,style,carry,standard,lamp}=actor;
 // The two closer levels share the same vertex buffers. Only the index
 // lists differ. This preserves clothing, silhouette and pose at the switch.
 const alternate=[];
 g.detail=(close,middle,kind)=>{
  const start=g.indices.length;
  if(kind==='hair')g.groomRibbons=[];
  if(kind==='hand')g.reducedHand=[];
  close();
  const end=g.indices.length;
  if(middle){
   const b=g.bone,p=g.palette;
   middle();g.mark(b,p);
  }
  const replace=kind==='hand'?g.reducedHand:g.indices.splice(end);
  if(kind==='hand')delete g.reducedHand;
  const medium=kind==='portrait'?[]:kind==='hair'?compactGroom(g.indices,start,end,g.groomRibbons):replace;
  if(kind==='hair')delete g.groomRibbons;
  alternate.push({start,end,replace,medium});
 };
 const guard=role==='guard'||role==='raider',king=role==='king',robe=king||role==='bishop'||role==='monk';
 const gown=['maid','cook','villager'].includes(role);
 const sit=['sit','eat','pray','ride','kneel','sleep'].includes(style);
 const n=rich?10:6;
 if(king){
  // The moving map counter has its own joint. Compensating for the king's
  // stature keeps its scale identical to the carved pieces on the table.
  g.mark(15);
  g.at(0,0,0,0,()=>{
   token(g,0,0,true,true,rich);
  },1/actor.size);
 }
 g.mark(1,3);
 if(rich){if(guard)armour(g,actor);else garb(g,actor,robe,gown,sit)}
 else {
 frustum(g,-.08,0,.198,.137,.16,.112,.22,W,M.cloth,n);
 frustum(g,.115,0,.166,.113,.232,.152,.269,W,M.cloth,n);
 frustum(g,.384,0,.234,.152,.124,.109,.098,W,M.cloth,n);

 g.mark(1,3);
 if(!sit||style==='sleep') {
  let h=robe?.814:gown?.718:.28;
  frustum(g,-h,0,robe?.332:gown?.298:.231,robe||gown?.251:.169,.171,.122,h+.11,W,M.cloth,n);
  if(rich&&h>.4){
   g.mark(1,4);
   frustum(g,-h+.051,0,.333,.261,.33,.26,.048,W,M.cloth,n);
  }
 }
 g.mark(1);
 g.cyl(0,.089,0,.176,.174,.077,C.dark,M.oak,n);
 if(rich)g.box(0,.093,.172,.092,.057,.02,C.brass,M.gold);
 if(guard){
  g.mark(1,6);
  frustum(g,.139,-.012,.187,.151,.233,.177,.276,W,M.iron,n);
  g.mark(1,3);
  g.box(0,.181,.159,.246,.442,.034,W,M.cloth);
  if(rich){
   g.mark(1,4);g.box(0,.255,.181,.047,.192,.018,W,M.cloth);
   g.box(0,.293,.179,.131,.047,.017,W,M.cloth);
  }
 }
 }
 g.mark(1,1);
 if(guard&&rich){
  // The lower jaw and throat are already part of the portrait. A padded
  // gorget finishes under the moving coif, clear of the spinning jaw.
  g.mark(1);
  drape(g,[[.409,.107,.094],[.448,.101,.092],[.466,.073,.068],[.48,.067,.057]],0x442e21,M.leather,16);
 }else if(rich&&portraits){
  const s=gown?.877:1;
  drape(g,[[.408,.163*s,.121,-.004,.019],[.445,.123*s,.099,-.006,.03],[.486,.084*s,.074,-.002,.022],[.518,.071*s,.067,-.002,.019],[.55,.067*s,.064,.001,.015],[.568,.064*s,.061,.003,.011],[.581,.057*s,.056,.003,.018]],0xbdb8b7,M.skin,32,5);
 }else g.cyl(0,.502,0,gown?.071:.082,gown?.059:.069,.151,W,M.skin,n);
 if(robe||role==='noble'){
  g.mark(1,4);
  if(rich&&king)ermine(g);
  else if(rich&&(role==='noble'||role==='bishop'))livery(g,actor);
  else if(rich)scapular(g,actor.style==='bless');
  else g.cyl(0,.442,0,.221,.147,.096,W,M.cloth,n);
 }
 if((king||(guard&&actor.outfit!==2)||role==='runner'||role==='noble')&&(!sit||style==='ride')) {
  // His mantle is clasped to the shoulders. Binding it directly to
  // the chest frees joint 13 for the wrist bearing his weight.
  if(rich&&king)g.tilt(0,.451,-.105,.031,0,()=>cloak(g,actor));
  else if(rich)cloak(g,actor);else {
  g.mark(king?1:13,3);
  let count=6;
  for(let i=0;i<count;i++){
   let a=i/count-.5,b=(i+1)/count-.5,d=king?1.241:style==='ride'?.713:.836;
   const point=(u,v)=>[u*(.399+v*.243),(king?.451:0)-d*v+v*.026*sin(24*u),(king?-.124:-.019)-.036*cos(u*29)-v*.153-.066*sin(PI*v)];
   let rows=rich?5:1;
   for(let j=0;j<rows;j++)g.quad(point(a,j/rows),point(b,j/rows),point(b,(j+1)/rows),point(a,(j+1)/rows),king?0xe1bab3:0xbeb9ae,M.cloth);
   if(rich){
    g.mark(13,4);
    g.quad(point(a,.929),point(b,.929),point(b,.963),point(a,.963),0xc59255,M.gold);
    g.mark(13,3);
   }
  }
  }
  if(king&&!rich){
   g.mark(1);
   for(let i=0;i<7;i++)g.ball((i-3)*.07,.48,.033-.064*cos(i*1.02),.073,.08,.081,0xffefd2,M.fur,7,4);
  }
 }
 if(rich&&(role==='smith'||role==='cook'||role==='maid'))apron(g,role==='smith');
 else if(role==='smith'||role==='cook'||role==='maid'){
  g.mark(1);
  let color=role==='smith'?0x65351f:0xefdfbb;
  g.box(0,.228,.164,.256,.437,.046,color,M.cloth);
  g.quad([-.211,-.399,.194],[.211,-.399,.194],[.173,.087,.168],[-.173,.087,.168],color,M.cloth);
 }
 if(rich&&style!=='sleep')collar(g,actor);
 g.at(0,.013,0,0,()=>head(g,actor,rich,portraits),role==='page'?.953:.906);
 for(let i=0;i<2;i++){
  let s=i?1:-1;
  if(rich){if(guard)arm(g,actor,i);else sleeves(g,actor,i)}
  else {
  g.mark(3+i,guard?6:3);
  g.cyl(0,-.144,0,.085,.104,.354,W,guard?M.iron:M.cloth,n);
  if(rich||guard)g.ball(0,-.014,0,.115,.114,.114,W,guard?M.iron:M.cloth,n,rich?5:3);
  if(guard&&rich){
   g.cyl(0,-.218,0,.096,.099,.117,0xc1b395,M.mail,n);
   g.cyl(0,-.295,0,.104,.095,.065,0xc7c4c3,M.iron,n);
   g.mark(5+i,6);
   g.cyl(0,-.135,0,.069,.093,.168,0xf9e6c9,actor.outfit===2?M.mail:M.iron,n);
   g.mark(5+i);
   for(let y of [-.058,-.197])g.cyl(0,y,0,.09+y*.062,.095+y*.062,.022,C.dark,M.oak,n);
  }
  g.mark(5+i,guard?6:3);
  g.cyl(0,-.122,0,.059,.084,.287,W,guard?M.iron:M.cloth,n);
  g.mark(5+i,4);
  g.cyl(0,-.24,0,.062,.072,.061,W,M.cloth,n);
  }
  g.mark(5+i,1);
  if(rich&&i&&(lamp&&role==='runner'||style==='eat'||style==='toast')){
   g.at(0,0,0,0,()=>g.detail(()=>bars(g,1,true,true),()=>bars(g,1,false,true)),ironScale);
  }
  else if(rich&&(standard||lamp)&&style!=='tend'&&i)g.tilt(0,0,0,-PI/2,0,()=>grip(g,i));
  else if(style==='carry'||carry){
   const support=role==='maid'?cradle:heft;
   if(rich)g.detail(()=>support(g,i,true),()=>support(g,i,false));
   else support(g,i,false);
  }
  else if(rich&&style==='tend'&&!i)g.detail(()=>lanternHand(g),()=>lanternHand(g,false));
  else if(rich&&(role==='smith'||style==='tend'||style==='stir'||(style==='grind'&&i)))grip(g,i);
  else if(rich&&style==='plead'){
   g.at(0,0,0,0,()=>g.detail(()=>bars(g,s),()=>bars(g,s,false)),ironScale/actor.size);
  }
  else if(rich&&style==='roll'){
   g.at(0,0,0,0,()=>g.detail(
    ()=>rollingHand(g,s,pastry.grip,pastry.bore),
    ()=>rollingHand(g,s,pastry.grip,pastry.bore,false)
   ),1/actor.size);
  }
  else if(rich&&actor.dispatch){
   g.frame([s*.119,0,0],[0,-s,0],[0,0,1],[-s,0,0],()=>grip(g,i,14));
  }
  else if(rich&&king&&i)pointingHand(g,signet);
  else if(rich&&(king||style==='eat'))g.at(0,-.067,0,0,()=>bracedPalm(g,king||role==='noble'));
  else if(rich&&style==='ride')g.detail(()=>ridingGlove(g,i),null,'hand');
  else if(rich)g.detail(()=>glove(g,5+i,guard),null,'hand');
  else g.ball(0,-.298,0,.062,.083,.061,guard?0xb59b79:W,M.skin,n,3);
  if(rich&&style!=='sleep'){leg(g,actor,i,guard,(!robe&&!gown)||sit);continue}
  if(!robe&&!gown||sit||actor.route) {
   g.mark(7+i,5);
   g.cyl(0,-.199,0,.087,.117,.443,W,M.cloth,n);
  }
  g.mark(9+i,5);
  g.cyl(0,-.126,0,.082,.087,.274,W,M.cloth,n);
  if(style==='sleep'){
   g.cyl(0,-.325,0,.058,.081,.229,0xb0a18b,M.cloth,n);
   g.mark(11+i);
   g.ball(0,-.012,.049,.063,.067,.126,0xcebaa1,M.cloth,n,5);
   continue;
  }
  g.mark(9+i);
  g.cyl(0,-.291,0,.063,.087,.269,0x492b1e,M.oak,n);
  if(rich) {
   g.cyl(0,-.181,0,.091,.092,.054,0x67412d,M.oak,7);
   g.cyl(0,-.224,0,.087,.089,.021,C.dark,M.oak,8);
   g.ball(s*.081,-.214,.027,.008,.012,.026,C.brass,M.gold,5,3);
  }
  g.mark(11+i);
  g.ball(0,-.017,.047,.084,.087,.144,0x492f23,M.oak,n,rich?5:3);
  if(rich)g.box(0,-.082,.054,.148,.046,.232,0x271b16,M.oak);
 }
 if(guard&&!sit&&!carry&&style!=='warm'){
  g.mark(15);shield(g,role==='raider',rich,actor.outfit);
 }
 if(role==='smith')hammer(g,rich);
 if(actor.dispatch)warrant(g,rich);
 if(style==='eat'||style==='toast'){
  const prop=actor.food?morsel:chalice;
  if(rich)g.detail(()=>prop(g,true),()=>prop(g,false));
  else prop(g,false);
 }
 if(style==='roll')rollingPin(g,actor,rich);
 if(style==='grind'){
  g.mark(14);
  g.rod([0,0,-.153],[0,0,.242],.024,0xb7966d,M.stone,10,.036);
  g.ball(0,0,.21,.049,.051,.061,C.pale,M.stone);
 }
 if(style==='stir'){
  g.mark(14);
  g.rod([0,0,-.343],[0,0,.908],.022,C.oak,M.oak,9,.018);
  g.ball(0,0,.893,.072,.042,.109,C.pine,M.oak);
 }
 if(style==='carry'||carry) {
  g.mark(14);
  if(role==='maid') {
   if(rich)g.detail(()=>salver(g,true),()=>salver(g,false));
   else salver(g,false);
  }else {
   crate(g,0,-.013,0,.468);
   if(rich)g.detail(()=>{
    for(let side of [-1,1]){
     for(let h of [.025,.339])for(let x of [-.214,.214]){
      g.ball(x,h,side*.232,.0068,.0068,.0038,C.iron,M.iron,7,4);
     }
     for(let j=-2;j<=2;j++){
      g.bevel(j*.081,.179,side*.211,.08,.256,.008,
       tint(C.pine,.775+.14*sin(2.2*j)),M.sawn,.0021,.566);
     }
    }
   },()=>{});
  }
 }
 if(style==='music'){
  g.mark(1);
  // The pear-shaped soundboard lies against the player's chest. Build
  // strings, bridge, inlaid rosette and tuning pegs in instrument space.
  g.tilt(.081,.183,.315,0,.674,()=>{
   g.ball(0,-.025,-.086,.187,.239,.134,0x85462b,M.oak,rich?18:9,8);
   g.ball(0,.117,-.071,.143,.174,.101,0x985634,M.oak,rich?16:8,7);
   g.ball(0,0,.001,.184,.243,.028,0xd4944e,M.oak,rich?24:10,7);
   g.beam([0,.136,-.024],[0,.888,-.072],.079,.056,C.dark,M.oak);
   g.beam([0,.158,.019],[0,.876,-.034],.076,.014,0x452519,M.oak);
   g.rod([0,.033,.023],[0,.033,.034],.052,0x221509,M.black,14);
   g.box(0,-.129,.034,.163,.019,.027,C.dark,M.oak);
   if(rich){
    g.torus(0,.033,.033,.059,.006,C.brass,M.gold,18,5);
    for(let i=0;i<8;i++){
     let p=i=>[.049*sin(i*.7854),.033+.049*cos(i*.7854),.035];
     g.rod(p(i),p(i+3),.003,0xefc17d,M.oak,4);
    }
    for(let i=0;i<12;i++){
     const y=.176+.054*i;
     g.box(0,y,.04-y*.074,.079,.004,.007,0xce9956,M.gold);
    }
    for(let i=-3;i<3;i++)g.rod([.014*(i+.5),-.129,.052],[.01*(i+.5),.85,-.013],.0018,0xe7b570,M.gold,4);
    g.beam([0,.848,-.064],[0,.941,-.161],.082,.061,C.oak,M.oak);
    for(let j=0;j<3;j++)for(let side of [-1,1]){
     const h=.872+j*.029,d=-.084-j*.033;
     g.rod([.034*side,h,d],[.068*side,h,d],.007,C.dark,M.oak,5);
     g.ball(.068*side,h,d,.013,.013,.021,C.dark,M.oak,7,4);
    }
   }
  });
 }
 if(style==='tend'){
  stableLantern(g,rich);
  g.mark(14);
  sheaf(g,rich);
 }else if(standard){
  g.mark(14);
  g.cyl(0,.723,0,.024,.023,2.937,C.oak,M.oak,9);
  g.cyl(0,2.207,0,.071,.004,.219,C.gold,M.gold,6);
  for(let j=0;j<5;j++){
   const a=j/5,b=(j+1)/5;
   const p=(u,v)=>[.184*u+.113*sin(u*7),2.052-.23*u-.873*(1-v),-1.392*u];
   g.quad(p(a,0),p(b,0),p(b,1),p(a,1),W,M.enemy,[[a,0],[b,0],[b,1],[a,1]]);
  }
 }else if(lamp){
  if(rich)g.detail(()=>firebrand(g,true),()=>firebrand(g,false));
  else firebrand(g,false);
 }
 const geo=g.geometry();
 if(alternate.length){
  const indices=key=>{
   const ids=[];
   let from=0;
   for(const a of alternate){
    for(let i=from;i<a.start;i++)ids.push(g.indices[i]);
    for(let i of a[key])ids.push(i);
    from=a.end;
   }
   for(let i=from;i<g.indices.length;i++)ids.push(g.indices[i]);
   return ids;
  };
  geo.userData.middle=indices('replace');
  if(portraits)geo.userData.profile=indices('medium');
 }
 return geo;
}
export function horseModel(actor,rich,skinned=false){
 if(rich&&skinned)return horseTack(actor);
 const g=new MeshWriter({actor:true}),n=rich?11:7;
 function ball(x,y,z,w,h,d,c=W,m=M.fur){g.ball(x,y,z,w,h,d,c,m,n,rich?7:4)}
 if(rich)steed(g,actor);
 else{
 g.mark(0,3);
 ball(0,.008,0,.361,.42,.954);
 ball(0,.016,.555,.336,.437,.434);
 ball(0,.03,-.571,.36,.45,.451);
 g.mark(1,3);
 g.rod([0,0,0],[0,.68,.269],.278,W,M.fur,n,.15);
 ball(0,.129,-.009,.302,.283,.333);
 g.mark(1,2);
 for(let j=0;j<7;j++)ball(0,.147+j*.094,-.212+j*.064,.087,.144,.093);
 g.mark(2,3);
 ball(0,.016,.096,.174,.256,.225);
 g.rod([0,-.046,.161],[0,-.326,.412],.154,W,M.fur,n,.103);
 g.mark(2,2);
 ball(0,-.324,.398,.135,.119,.124);
 g.mark(2);
 for(let s of [-1,1]){
  g.rod([s*.088,.147,.067],[s*.132,.39,.071],.066,C.dark,M.fur,6,.015);
  ball(.142*s,.03,.215,.026,.028,.027,0x110e0c,M.plain);
  if(rich)ball(.158*s,.04,.232,.0046,.004,.0054,0xfde7b8,M.plain);
  if(rich)ball(.066*s,-.322,.495,.022,.017,.037,0x160d09,M.plain);
  g.rod([s*.161,.127,.012],[s*.119,-.206,.344],.022,C.dark,M.oak,5);
  g.torus(s*.122,-.216,.366,.062,.013,C.brass,M.gold,7,4);
 }
 g.rod([0,-.223,.301],[0,-.194,.268],.153,C.dark,M.oak,n);
 for(let i=0;i<4;i++) {
  const sign=i<2?1:-1;
  const wide=i>1?.168:.124;
  g.mark(3+i,3);
  g.rod([0,.047,0],[0,-.472,-sign*.076],wide,W,M.fur,n,.076);
  if(rich)ball(0,-.046,0,wide*1.2,.251,wide*1.38);
  g.mark(7+i,3);
  g.rod([0,0,0],[0,-.386,sign*.049],.078,W,M.fur,n,.046);
  ball(0,0,0,.088,.097,.097);
  g.mark(11+i,3);
  g.rod([0,.012,0],[0,-.28,.048],.053,W,M.fur,7,.047);
  g.mark(11+i,2);
  g.cyl(0,-.29,.062,.081,.061,.124,W,M.iron,7);
 }
 g.mark(15,2);
 g.rod([0,.014,0],[.016,-.678,-.233],.119,W,M.fur,8,.064);
 if(rich)for(let j=0;j<10;j++){
  let a=TAU*j/10;
  g.rod([.051*cos(a),-.04,-.029],[.073*cos(a),-.838-.14*sin(a*3),-.311+.057*sin(a)],.036,0xc2a583,M.fur,5,.013);
 }
 g.rod([.013,-.558,-.221],[0,-.971,-.323],.089,W,M.fur,7,.029);
 }
 if(actor.style==='gallop'){
  g.mark(0,4);
  for(let s of [-1,1]){
   g.quad([s*.385,-.279,-.526],[s*.385,-.269,.364],[s*.353,.285,.348],[s*.36,.263,-.524],W,M.cloth);
   g.quad([s*.356,.263,-.524],[s*.353,.285,.348],[0,.464,.338],[0,.464,-.517],W,M.cloth);
   g.mark(0);
   g.box(s*.382,-.229,-.079,.025,.037,.893,C.brass,M.gold);
   if(rich) {
    g.box(s*.384,.023,-.054,.019,.493,.066,C.oak,M.oak);
    g.torus(s*.392,-.12,.037,.096,.011,C.brass,M.gold,9,4);
    g.at(s*.394,.001,-.322,s*PI/2,()=>{
     g.quad([-.129,-.184,0],[.128,-.184,0],[.128,.136,0],[-.129,.136,0],0xffffff,M.enemy,[[0,0],[1,0],[1,1],[0,1]]);
    });
   }
   if(rich){
    // End weights blend the rider's seat and the moving bridle in the vertex stage.
    rein(g,s,true);
    for(let j=0;j<12;j++){
     const z=-.493+j*.068;
     g.ball(s*.399,-.227,z,.009,.011,.011,0xc29252,M.gold,6,4);
    }
    g.rod([s*.317,.306,-.036],[s*.409,-.109,.086],.019,0x563626,M.oak,6);
    g.tilt(s*.408,-.162,.111,0,PI/2,()=>g.torus(0,0,0,.097,.012,0x8c7355,M.iron,12,5));
   }else g.rod([s*.153,.519,.413],[s*.172,.544,1.12],.012,C.dark,M.oak,5);
   g.mark(0,4);
  }
  g.mark(0);
  ball(0,.426,-.081,.314,.116,.39,C.oak,M.oak);
  ball(0,.51,-.4,.301,.144,.109,C.dark,M.oak);
 }
 return g.geometry();
}
