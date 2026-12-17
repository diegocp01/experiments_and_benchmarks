// The alarm bell pivots on a timber axle. A second shorter pendulum models
// the weight inside it. Both are driven by exactly the strikes in the score.
import {MeshWriter,M,C} from './mesh.js';
import {bells,relative} from './score.js';
import {sin,cos,PI,smooth} from './math.js';
const centre=[0,31.788,2.164];
export function bellFrame(w){
 const g=w.g;
 g.at(...centre,0,()=>{
  g.box(0,-1.617,-.28,2.466,.19,1.835,C.shadow);
  g.box(0,-1.466,-.28,2.504,.12,1.911,C.pale);
  g.box(0,.265,-.26,2.4,.189,1.669,C.dark,M.oak);
  for(let s of [-1,1]){
   g.beam([s*.96,-2.428,-.939],[s*.96,-1.675,.311],.155,.164,C.dark,M.oak);
   g.box(s*.99,-1.818,.277,.221,.233,.213,C.oak,M.oak);
   for(let z of [-.563,.489]){
    g.box(s*1.056,-.618,z,.147,1.583,.149,C.oak,M.oak);
    for(let y of [-1.303,.037])g.box(s*1.056,y,z,.208,.109,.196,C.brass,M.gold);
   }
   g.beam([s*1.059,-.386,.496],[s*.588,.198,.49],.118,.125,C.dark,M.oak);
   g.beam([s*1.359,.236,.66],[0,.986,.66],.164,.178,C.ridge,M.stone);
   g.face([s*1.379,.244,.66],[s*1.379,.244,-1.266],[0,.977,-1.266],[0,.977,.66],C.slate,M.slate);
   g.tri([0,.92,.589],[s*1.256,.268,.589],[0,.268,.589],C.oak,M.oak);
  }
  g.rod([0,.99,-1.25],[0,.99,.687],.081,C.ridge,M.iron,9);
  g.box(0,.583,.612,.122,.512,.118,C.dark,M.oak);
  g.ball(0,.539,.712,.116,.116,.092,C.brass,M.gold,12,7);
  g.rod([0,0,-1.22],[0,0,.71],.102,C.iron,M.iron,10);
  g.box(0,.072,.557,.284,.341,.153,C.dark,M.oak);
  g.ball(0,0,.699,.084,.084,.044,C.brass,M.gold,10,5);
  w.light(g.point(0,-.729,-.677),1.72,2.82,.35,.053);
 });
}
export function bellPose(t){
 let angle=0,tongue=0;
 for(let i=0;i<bells.length;i++){
  const u=relative(t,bells[i]);
  if(u<-.5||u>1.738)continue;
  const force=(i%2===0?1:-1)*smooth(-.5,-.053,u)*(1-smooth(.106,1.738,u));
  angle+=force*.694*cos(u*4.142+.161);
  tongue-=force*.438*cos(u*6.482-.086);
 }
 return [angle,tongue];
}
export function hangBell(pipe){
 const g=new MeshWriter();
 g.box(0,-.029,0,1.014,.176,.218,C.dark,M.oak);
 for(let s of [-1,1]){
  g.box(.322*s,-.072,0,.054,.225,.236,C.brass,M.gold);
  g.torus(s*.127,-.155,0,.097,.032,0xac7533,M.gold);
 }
 const lip=0xefbb65,bronze=0xbd8646;
 const profile=[[-1.113,.572],[-1.059,.586],[-1.026,.565],[-.972,.491],[-.867,.437],[-.707,.385],[-.523,.358],[-.374,.349],[-.302,.297],[-.252,.21],[-.242,.062]];
 for(let i=1;i<profile.length;i++){
  let [y0,r]=profile[i-1],[y1,R]=profile[i];
  g.cyl(0,(y0+y1)/2,0,r,R,y1-y0,i<3?lip:bronze,M.gold,32,i===profile.length-1);
  if(i===1||i===3||i===5||i===7){
   g.cyl(0,y1+.008,0,R+.014,R+.014,.025,lip,M.gold,32,false);
  }
 }
 g.cyl(0,-.774,0,.495,.238,.68,0x744825,M.gold,24,false);
 g.cyl(0,-1.114,0,.576,.495,.011,0x945b26,M.gold,28,false);
 for(let i=0;i<12;i++)g.at(0,-.524,0,i*PI/6,()=>{
  g.ball(0,0,.359,.021,.063,.016,lip,M.gold,6,4);
  g.ball(0,-.06,.368,.046,.023,.019,lip,M.gold,6,4);
 });
 const shell=pipe.addSolid(g.geometry(),{BELL:1});
 shell.position.set(...centre);
 g.clear();
 g.cyl(0,-.409,0,.036,.042,.77,C.iron,M.iron,9);
 g.ball(0,-.806,0,.124,.143,.124,C.iron,M.iron,14,8);
 g.cyl(0,-.98,0,.068,.04,.194,C.brass,M.gold,10);
 const tongue=pipe.addSolid(g.geometry(),{BELL:1});
 return t=>{
  let [a,b]=bellPose(t);
  shell.rotation.z=a;shell.updateMatrix();
  tongue.position.set(.283*sin(a),centre[1]-.283*cos(a),centre[2]);
  tongue.rotation.z=a+b;tongue.updateMatrix();
 };
}
