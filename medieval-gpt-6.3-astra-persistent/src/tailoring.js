import {spaulder,skull,cheek} from './armourer.js';
import {chin,neckDefence,helmetDetails} from './harness.js';
import {strand} from './groom.js';
import {drape} from './costume.js';
import {M,C} from './mesh.js';
import {TAU,PI,cos,sin,hash,tint} from './math.js';
const white=0xffffff,hide=0x533725,edge=0x362219;

// Each strip follows the actual contour of its neighbour. Interleaved narrow
// bands give an edge a rolled highlight at grazing angles.
function binding(g,y,w,d,h,col,mat,off=0,n=18){
 drape(g,[[y,w*.966,d*.966,off],[y+.0027,w,d,off],[y+h-.003,w,d,off],[y+h,w*.974,d*.974,off]],col,mat,n);
}
function studs(g,y,w,d,r,col,n,off=0){
 for(let j=0;j<n;j++){
  const a=(j+.5)*TAU/n;
  g.ball(w*sin(a),y,d*cos(a)+off,r,r,r*.85,col,M.gold,6,4);
 }
}
function leather(g,y,w,d,h,off=0){
 binding(g,y,w,d,h,hide,M.leather,off,14);
 binding(g,y+.004,w+.0008,d+.0012,.006,edge,M.leather,off,14);
}
// Fluted crown, turned rim, wrapped cloth foundation, side pieces and
// overlapping neck mesh. Thin irregular tufts tie the plume to the wind.
export function helm(g,actor){
 const cloth=actor.outfit===2,rider=actor.style==='ride',broad=actor.outfit===1;
 neckDefence(g,actor);
 for(let s of [-1,1])g.detail(()=>chin(g,s,true),()=>chin(g,s,false));
 g.mark(2,6);
 const crown=[[.169,.131,.151],[.19,.133,.15],[.228,.124,.141],[.256,.107,.123],[.283,.083,.098],[.302,.054,.068],[.313,.023,.032],[.318,.002,.002]];
 if(cloth)drape(g,crown,white,M.mail,32);
 if(cloth){
  g.mark(2,3);drape(g,[[.173,.137,.156,0,.027],[.184,.14,.157,0,.046],[.201,.136,.155,0,.047],[.224,.128,.15,0,.022]],white,M.cloth,30);
  return;
 }
 const rim=broad?.211:.145;
 g.detail(()=>skull(g,actor,rim,true),()=>skull(g,actor,rim,false));
 g.mark(2);
 binding(g,.176,.145,.163,.017,rider?C.brass:0x67533c,rider?M.gold:M.iron,0,68);
 g.detail(()=>helmetDetails(g,actor,rim));
 if(!broad)for(let sign of [-1,1]){
  g.detail(()=>cheek(g,sign,true),()=>cheek(g,sign,false));
 }
 if(!rider&&actor.role!=='guard')return;
 g.mark(2);binding(g,.296,.048,.05,.022,0x886634,M.gold);
 g.mark(2,3);
 g.detail(()=>{
  // At 52 mm the bend at the crest can fill 400 pixels. Follow it
  // with continuous tufts, then split a few loose fibres from each.
  for(let j=0;j<112;j++){
   const a=j*2.4,k=hash(j,1892),l=hash(j,103),off=hash(j,641)-.5;
   const curl=u=>[
    .011*sin(a)+(.034*sin(a+1.6*u)+.044*off)*u+.012*cos(u*7.94+a)*u,
    .297+(.093+.041*k)*sin(u*2.771)-(.057+.031*l)*u+.013*sin(u*6.77+a)*u,
    -(.142+.124*k)*u*u-.024*u+.014*cos(a)+l*.012*sin(u*6.73+a)
   ];
   const width=(j<24?.0078:j<56?.0038:.00102)*(.68+.58*l);
   const dye=.416+.46*k;
   // Keep the guide perpendicular to the fall. With a fixed roll
   // axis the mesh folded back on itself at the top of some locks.
   const roll=.81*sin(a+.337);
   const axis=t=>[1,roll*sin(t*2.471),roll*cos(t*2.471)];
   strand(g,curl,axis,width,tint(white,dye),j,36,M.plume);
   for(let part=0;part<(j<56?2:1);part++){
    const seed=j+part*113+161,gate=hash(seed,133),s=part?-1:1;
    const angle=a+3.781*gate;
    const loose=t=>{
     const u=t*(.84+.19*hash(seed,411)),p=curl(u);
     const offset=(.0035+.011*gate)*t;
     p[0]+=s*(.44*width+offset*(.86+sin(angle+u*6.1)));
     p[1]+=offset*(.6+1.31*sin(angle*.79+u*3.2));
     p[2]+=offset*cos(angle+.69+u*8.61);
     return p;
    };
    strand(g,loose,axis,.000123+.000216*hash(seed,335),tint(white,dye*(.76+.56*gate)),seed,30,M.plume);
   }
  }
 },()=>{
 for(let j=0;j<11;j++){
  let a=j*2.4,k=hash(j,1892);
  const curl=u=>[.013*sin(a)+.04*sin(a+1.6*u)*u,.31+(.107+.033*k)*sin(u*2.71)-.026*u,-(.151+.085*k)*u*u-.02*u+.016*cos(a)];
  for(let i=0;i<6;i++){
   const q=i/6,h=(i+1)/6;
   g.rod(curl(q),curl(h),.012*(1-q*.81),tint(white,.63+.33*k),M.fur,5,.012*(1-h*.87));
  }
 }
 },'hair');
}
export function arm(g,actor,i){
 const side=i?1:-1,quilt=actor.outfit===2;
 g.mark(3+i,6);
 drape(g,[[-.342,.054,.057,-.007],[-.296,.077,.077],[-.244,.076,.089,0,.068],[-.199,.085,.087,0,.041],[-.108,.096,.098],[-.036,.102,.101],[.046,.078,.081],[.069,.049,.048],[.08,.012,.013],[.081,0,0]],0xafada5,M.mail,16);
 const brass=actor.outfit===1,trim=brass?C.brass:0x6b6760;
 if(!quilt)g.detail(()=>spaulder(g,actor,i,true),()=>spaulder(g,actor,i,false));
 g.mark(3+i);leather(g,-.245,.088,.092,.026);
 g.mark(5+i,6);
 g.ball(0,.001,-.007,.082,.081,.086,0xceccbc,quilt?M.mail:M.iron,15,8);
 drape(g,[[-.303,.038,.044],[-.265,.05,.056],[-.18,.055,.061],[-.096,.07,.075],[-.05,.072,.074],[.013,.066,.069]],white,quilt?M.mail:M.iron,16);
 g.mark(5+i);leather(g,-.088,.077,.081,.023);leather(g,-.218,.059,.063,.018);
 binding(g,-.275,.06,.063,.023,trim,brass?M.gold:M.iron);
 for(let y of [-.074,-.21])g.ball(side*(y<-.1?.058:.076),y,0,.007,.006,.008,C.brass,M.gold,6,4);
}
export function leg(g,actor,i,guard,showThigh){
 const s=i?1:-1,plate=guard&&actor.outfit!==2;
 if(showThigh){
  g.mark(7+i,5);
  drape(g,[[-.435,.067,.077],[-.407,.08,.092,.009,.069],[-.376,.084,.097,.006,.082,1.1],[-.352,.079,.092,.007,.086,1.4],[-.251,.089,.098,.01,.035],[-.11,.101,.129,0,.044],[-.026,.107,.131,-.007,.063],[.038,.091,.092,-.009,.049]],white,M.cloth,15,6);
 }
 if(!showThigh){g.mark(11+i);g.ball(0,-.021,.049,.073,.079,.143,0x40281e,M.oak,12,6);return}
 g.mark(9+i,5);
 drape(g,[[-.391,.051,.047],[-.24,.064,.077,-.006,.073],[-.129,.074,.09,-.014,.093,.7],[-.08,.067,.079,-.006,.086,-1.4],[-.049,.075,.083,0,.101],[.015,.074,.078,0,.053]],white,M.cloth,14,6);
 g.ball(0,.003,.007,.078,.083,.087,white,M.cloth,12,7);
 g.mark(9+i);
 drape(g,[[-.439,.058,.062],[-.391,.059,.062,0,.03],[-.359,.065,.064,-.004,.049],[-.346,.059,.066,-.006,.078],[-.311,.056,.063,-.01,.058],[-.235,.073,.083,-.015,.027],[-.162,.079,.093,-.014,.048],[-.138,.081,.096,-.012,.021]],0x4c301f,M.oak,15);
 leather(g,-.177,.085,.1,.042,-.012);leather(g,-.329,.065,.071,.023,-.009);
 if(plate){
  g.mark(9+i,6);
  g.ball(0,.006,.043,.092,.103,.067,0xb2b2ae,M.iron,16,9);
  g.ball(.08*s,-.001,.026,.018,.049,.064,0x686a6b,M.iron,10,6);
  drape(g,[[-.288,.073,.077,-.01],[-.243,.08,.086,-.012],[-.129,.084,.102,-.012],[-.08,.082,.093,-.008]],0x898b88,M.iron,16);
  g.mark(9+i);leather(g,-.112,.089,.103,.024,-.009);
  g.ball(.094*s,.01,.039,.007,.009,.009,C.brass,M.gold,6,4);
 }
 g.mark(11+i);
 // Front of the lasted shoe is wider at the ball of the foot. The toe is
 // swept up from the ground plane. Keep the sole on the IK contact plane.
 function shoe(y,w,b,d){
  return [y,w,(d-b)*.5,(b+d)*.5];
 }
 drape(g,[shoe(-.105,.069,-.092,.174),shoe(-.101,.077,-.096,.194),shoe(-.083,.079,-.097,.197),shoe(-.077,.076,-.094,.194)],0x291d17,M.oak,17);
 drape(g,[shoe(-.081,.075,-.095,.193),shoe(-.066,.073,-.087,.189),shoe(-.039,.071,-.084,.173),shoe(-.013,.068,-.079,.119),shoe(.017,.063,-.069,.08),shoe(.052,.06,-.066,.063),shoe(.056,.044,-.051,.054)],0x583622,M.oak,18);
 g.cyl(0,-.102,.047,.044,.046,.004,edge,M.leather,9);
 g.detail(()=>{
  g.mark(9+i);
  for(let j=0;j<5;j++){
   const y=-.249-j*.019;
   g.rod([-.021,y,.057],[.021,y-.019,.057],.003,0xa88961,M.oak,5);
   g.rod([.021,y,.057],[-.021,y-.019,.057],.003,0x927453,M.oak,5);
  }
  g.mark(11+i);g.ball(.065*s,-.038,.024,.005,.012,.016,0x987045,M.gold,6,4);
 });
}
