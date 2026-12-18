// A bent, timbered passage connects the cellar stairs to the outer tunnel.
import {C,M} from './mesh.js';
import {TAU,PI,random,sin,cos,tint} from './math.js';
import {boulder} from './terrain.js';
import {crate,cask,sack} from './props.js';

const y=-5.906;
export function underpass(w){
 const g=w.g,r=random(3758);
 g.box(-11.84,y-.32,16.64,5.24,.636,5.54,C.shadow,M.pave);
 g.box(-14.21,-2.371,16.424,.592,7.423,6.362,0x736955,M.stone);
 g.box(-11.93,-2.371,14.13,5.36,7.423,.512,C.shadow);
 g.box(-11.86,-2.371,19.46,5.197,7.423,.545,C.shadow);
 g.box(-9.418,-.286,16.866,.496,3.207,5.241,C.stone);
 // Extend the cellar floor and soffit all the way into the east return.
 // Their overlap is deliberately stepped below the finished floor.
 g.box(-4.045,y-.34,16.816,11.738,.679,3.566,0x80786a,M.pave);
 g.box(-4.228,y+2.026,15.126,11.979,4.065,.467,C.shadow);
 g.box(-5.594,y+2.027,18.547,8.095,4.069,.446,C.shadow);
 g.box(-4.038,-1.589,16.817,11.596,.632,3.994,0x4b4540,M.rock);
 g.box(0,y-.427,27.702,3.349,.849,21.89,0x726350,M.pave);
 g.box(0,-1.599,27.937,3.797,.761,21.45,0x594438,M.rock);
 g.box(-1.759,y+2.017,28.387,.571,4.076,20.178,0x675d51,M.stone);
 g.box(1.759,y+2.017,28.387,.571,4.076,20.178,0x675d51,M.stone);
 for(let x of [-8.614,-5.048]){
  g.at(x,y,16.814,PI*.5,()=>{
   g.arch(0,0,0,2.732,3.361,.295,.691,C.shadow,M.stone);
   w.torch(.958,2.32,.731,.873,true,6.91);
  });
 }
 w.torch(-12.716,y+2.389,14.861,.977,true,8.937);
 // The outer strata hide the underside of the moat from within the opening.
 g.box(0,y-1.79,27.401,5.66,2.448,22.5,0x3b3430,M.rock);
 g.box(0,-1.016,27.188,5.347,1.264,23.944,0x49433b,M.rock);
 for(let i=0;i<9;i++){
  let z=16.351+i*2.721;
  if(i===0)g.box(1.761,y+2.017,z+.352,.547,4.078,3.604,C.shadow,M.stone);
  for(let s of [-1,1]){
   if(!(i===0&&s===-1))g.box(1.43*s,y+1.944,z,.221,3.922,.303,0x664128,M.oak);
   g.beam([s*1.442,y+2.537,z],[s*.517,y+3.714,z],.189,.197,0x755238,M.oak);
   if(i||s>0)g.box(1.444*s,y+.34,z,.264,.118,.351,C.iron,M.iron);
   if(i>1||s>0&&i)g.box(1.44*s,y+.317,z-1.359,.119,.151,2.831,0x5d4530,M.oak);
  }
  g.box(0,y+3.783,z,3.253,.334,.381,C.oak,M.oak);
  if(i>0&&i%2){
   g.at(-1.436,y,z,PI/2,()=>w.torch(0,2.427,.397,.91,true,10.823));
  }
  if(i===3||i===6)cask(g,-.947,y,z+1.063,.886);
  if(i===2||i===5)crate(g,-.939,y,z+.77,.735,.132);
  if(i===5||i===7)sack(g,-1.033,y,z+1.531,.826);
 }
 // Soft return from the damp facing wall opposite each wall basket.
 for(let z of [18.787,24.216,29.824,35.276])w.light([1.227,y+1.954,z+.53],3.418,5.197,.38);
 for(let i=0;i<93;i++){
  let z=r(18.846,37.337);
  for(let Y of [y-.773,-1.319]){
   let s=r(.276,.794);
   boulder(g,r,1.844,Y,z,s*.773,s*.996,s*1.271,r.pick([0x7a563e,0x665743,0x57483c,0x524d46]),5);
  }
  let s=r(.043,.189);
  boulder(g,r,r(1.049,1.577),y-.036,z,s*.691,s*.639,s*1.486,0x5b5352,5);
  // Hanging roots and calcite among the beams.
  let h=r(.072,.521),x=r(-1.34,1.31);
  g.rod([x,y+3.971,z],[x+.072,y+3.929-h,z+.031],h*.184,tint(0xa08c68,r(.42,1.16)),M.rock,5,.007);
 }
 // Two separate lanes let the messenger pass the supply carrier.
 const line=x=>[[-9.21,y,16.819-x],[-2.16,y,16.819-x],[x-.41,y,16.974-x],[x,y,18.617],[x,y,28.719],[x,y,35.054],[x,y,39.401]];
 w.person('runner',0,y,0,0,'route',{route:line(.558),trips:4,lamp:true,offset:.061});
 w.person('porter',0,y,0,0,'route',{route:line(-.218),trips:2,carry:true,offset:.196});
}
