import {M,C} from './mesh.js';
import {PI,TAU,cos,sin,mix,lerp3,add,sub,mul,cross,unit,distance} from './math.js';
import {rein,reinBit} from './reins.js';
import {horseEye} from './muzzle.js';

// Centre lines measured on the fitted skull. Millimetres in joint space,
// followed by an approximate outward normal. The poll passes behind the
// ears. The cheek pieces pass outside the eye and meet the noseband.
const cheek=[
 [82,197,36,76,62,-17],[105,167,60,92,31,-11],[119,144,78,99,2,-15],
 [126,103,92,98,21,2],[134,68,102,99,14,2],[137,39,103,100,8,1],
 [137,1,116,100,0,4],[132,-37,136,97,-14,19],[120,-69,163,95,-15,27],
 [103,-98,205,93,-5,37],[92,-116,229,89,5,44],[86,-147,253,92,14,37],
 [83,-172,277,98,-8,17],[84,-198,295,86,-25,21],[89,-221,306,95,-7,7],
 [96,-241,322,99,-6,1],[97,-258,334,100,-6,3]
];
const throat=[
 [0,233,35,0,99,12],[32,227,35,38,92,6],[64,210,35,59,81,-2],
 [81,196,35,76,62,-17],[97,172,35,87,44,-21],[113,136,35,94,35,-5],
 [121,107,15,96,26,-9],[130,62,6,99,11,-10],[134,30,10,98,7,-19],
 [138,-50,13,99,0,-14],[135,-96,33,99,-13,-1],[128,-134,52,97,-25,1],
 [113,-171,70,90,-41,12],[86,-210,94,62,-78,-1],[48,-228,117,31,-92,-21],[0,-234,125,0,-94,-35]
];
const brow=[
 [0,67,258,0,24,97],[19,68,256,10,15,98],[41,69,253,18,15,97],
 [65,72,248,24,16,96],[89,76,234,58,48,66],[109,81,209,72,48,50],
 [119,87,178,87,42,26],[125,93,144,95,29,11],[130,99,109,98,21,2],
 [130,101,83,98,21,0],[122,106,57,96,26,-8],[120,107,18,96,26,-9]
];
const gold=0xac814e,brass=0x906139,edge=0x795237,walnut=0x44291c;
function strap(g,s,points,width,ride,offset=0,brads=[]){
 const steps=ride?2:4;
 const row=points.map(([x,y,z,u,v,w])=>[[s*x*.001,y*.001,z*.001],unit([u*s,v,w])]);
 const frames=[];
 const L=row.length-1;
 let arc=0;
 // Cubic Hermite interpolation scaled by segment lengths. Sweep a flat,
 // rounded section in the plane normal to the tangent of that curve.
 function delta(i,j){
  const a=row[Math.max(i-1,0)][0],b=row[Math.min(i+1,L)][0];
  return mul(unit(sub(b,a)),distance(row[j][0],row[j+1][0]));
 }
 for(let k=0;k<=steps*L;k++){
  const j=Math.min(L-1,Math.floor(k/steps)),u=k/steps-j;
  const [A,a]=row[j],[B,b]=row[j+1];
  const p=add(lerp3(A,B,u*u*(3-2*u)),mul(sub(mul(delta(j,j),1-u),mul(delta(j+1,j),u)),u*(1-u)));
  if(k)arc+=distance(frames[k-1].p,p);
  frames.push({p,out:unit(lerp3(a,b,u)),arc});
 }
 const crossSection=[[-1,-.0023,-.64,-.77],[-1,.0029,-.89,.58],[-.82,.0051,-.18,.98],
  [.82,.0051,.18,.98],[1,.0029,.89,.58],[1,-.0023,.64,-.77],[0,-.0034,0,-1],[-1,-.0023,-.64,-.77]];
 const last=frames.length-1;
 const at=(f,x,y)=>add(f.p,add(mul(f.axis,width*x),mul(f.N,y+offset)));
 for(let i=0;i<=last;i++){
  const f=frames[i];
  f.T=unit(sub(frames[Math.min(last,i+1)].p,frames[Math.max(0,i-1)].p));
  f.axis=unit(cross(f.out,f.T));f.N=cross(f.T,f.axis);
  for(let j=0;j<crossSection.length;j++){
   const [x,y,h,v]=crossSection[j],N=unit(add(mul(f.axis,h),mul(f.N,v)));
   const k=g.vertex(at(f,x,y),N,[x*width,f.arc],j===1||j===4?edge:walnut,M.leather);
   if(i&&j)g.indices.push(k-9,k-1,k,k-9,k,k-8);
  }
 }
 const frameAt=d=>{
  let i=1;
  while(i<last&&frames[i].arc<d)i++;
  const a=frames[i-1],b=frames[i],t=(d-a.arc)/(b.arc-a.arc);
  return {p:lerp3(a.p,b.p,t),T:unit(lerp3(a.T,b.T,t)),N:unit(lerp3(a.N,b.N,t)),axis:unit(lerp3(a.axis,b.axis,t))};
 };
 if(!ride||points!==throat){
  const pitch=ride?.012:.0063;
  for(let d=.002;d<arc-pitch;d+=pitch){
   const a=frameAt(d),b=frameAt(d+pitch*.652);
   for(let x of [-.73,.73])g.rod(at(a,x,.00523),at(b,x,.00523),ride?.00068:.00049,
    ride?0x95714c:0xbb9461,M.cloth,4,.00047,false);
  }
 }
 for(let ratio of brads){
  const f=frameAt(ratio*arc);
  g.frame(at(f,0,.005),f.T,f.axis,f.N,()=>{
   g.ball(0,0,0,.0061,.0061,.0022,brass,M.gold,10,4);
   g.ball(0,0,.0016,.0047,.0047,.0024,gold,M.gold,8,4);
  });
 }
 if(points!==cheek)return;
 // Buckled billet with a tongue and a folded end, just below the eye.
 const centre=frameAt(.409*arc);
 g.frame(at(centre,0,.0066),centre.T,centre.axis,centre.N,()=>{
  for(let d of [-1,1]){
   g.rod([-.012,.014*d,0],[.012,.014*d,0],.00197,gold,M.gold,7);
   g.rod([.0117*d,-.014,0],[.0117*d,.014,0],.0023,brass,M.gold,8);
  }
  g.rod([-.0117,0,-.002],[.014,0,.0031],.00138,gold,M.gold,7);
 });
}
export function bridle(g,ride){
 g.mark(2);
 for(let s of [-1,1]){
  horseEye(g,s,ride);
  strap(g,s,throat,.0097,ride);
  strap(g,s,cheek,.0117,ride,.0021,[.166,.46,.841,.913]);
  strap(g,s,brow,.013,ride,.0056,[.071,.234,.386,.545,.83]);
  g.at(s*.139,.098,.1,s*PI/2,()=>{
   g.torus(0,0,0,.018,.0034,brass,M.gold,20,6);
   g.ball(0,0,0,.017,.017,.0048,gold,M.gold,12,5);
   g.torus(0,0,.003,.012,.00145,gold,M.gold,18,4);
   for(let j=0;j<7;j++){
    const a=j*TAU/7;
    g.ball(.0082*cos(a),.0082*sin(a),.004,.0025,.0025,.0018,brass,M.gold,7,4);
   }
  });
  // Back edge of the bit ring carries the rein. Its lower front edge
  // joins the mouthpiece at the lip, the small ring holds the noseband.
  g.at(s*reinBit[0],reinBit[1]-.005,reinBit[2]+.032,s*PI/2,()=>{
   g.torus(0,0,0,.032,.0041,gold,M.gold,24,7);
   g.torus(.043*s,.055,-.005,.012,.0037,brass,M.gold,16,6);
   g.rod([.043*s,.055,-.005],[.039*s,.055,-.024],.0047,brass,M.gold,8);
  });
  g.rod([s*.099,-.305,.374],[s*.069,-.316,.381],.0054,C.iron,M.iron,10);
  if(ride){
   g.mark(0);
   rein(g,s);
   g.mark(2);
  }
 }
}
