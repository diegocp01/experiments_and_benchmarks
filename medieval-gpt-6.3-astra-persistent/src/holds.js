import {M,C} from './mesh.js';
import {PI,TAU,sin,cos,random,tint} from './math.js';
import {ivy} from './vegetation.js';
import {lancet,arrowWindow,tapestry} from './masonry.js';

// Enclose the south range, stair and abbey. The inner face of the wall
// sits beyond the projecting beams of the three furnished storeys.
export function closeKeep(w){
 const g=w.g,r=random(348130);
 w.section('south curtain and abbey tracery',()=>{
  g.box(0,9.23,20.372,29.42,20.914,1.128,0x8e8a81,M.stone);
  for(const y of [1.28,7.12,12.31,18.98,19.446]){
   g.box(0,y,20.61,29.52,.336,1.136,y<1.8?0x6e6c5e:C.stone,M.stone);
   g.box(0,y+.187,20.67,29.5,.087,1.11,C.pale,M.stone);
  }
  // Dressed base with a battered stone skirt descending into the moat.
  g.box(0,.07,20.59,29.93,2.506,1.955,0x65645c,M.stone);
  for(let i=-5;i<=5;i++) {
   const x=i*2.35;
   arrowWindow(w,x,4.63+r(-.05,.05),20.94,i===-2||i===3);
   if(i%2===0){
    for(const s of [-1,1])lancet(w,x+s*.49,13.89,20.94,.651,3.17,r()>.23,true);
    g.tilt(x,17.36,21.052,PI/2,0,()=>g.torus(0,0,0,.421,.103,0xada593,M.stone,16,6));
    g.cyl(x,12.89,21.106,.112,.112,.813,C.shadow,M.stone,8);
    lancet(w,x,8.611,20.94,.889,2.468,i!==-4);
   }else{
    if(i===-3||i===3)tapestry(w,x,17.749,21.554,1.661,5.94);
    if(i===-1||i===1||Math.abs(i)===5)ivy(g,x,18.88,21.063,r,r(2.09,7.81));
    g.box(x,9.77,21.071,1.021,18.657,.829,0x8b887e,M.stone);
    g.box(x,4.12,21.384,1.436,8.946,1.141,0x797970,M.stone);
    for(let y of [1.338,8.535,12.304,18.292]){
     g.box(x,y,21.376,1.322+(y<9?.361:0),.279,y<9?1.521:.837,C.stone,M.stone);
     g.box(x,y+.162,21.292,1.289,.099,y<9?1.517:.782,C.pale,M.stone);
    }
    if(i===1||i===-5||i===3)w.torch(x,11.399,22.207,.947,true,10);
   }
  }
  for(let i=-12;i<=12;i++){
   let x=i*1.116;
   for(let k=0;k<3;k++)g.box(x,18.643+.247*k,21.117+.094*k,.43+.09*k,.293,.321+.204*k,0xa8a190,M.stone);
   if(r()<.34)ivy(g,x,7.12,21.251,r,r(.87,3.66));
  }
  g.box(0,19.691,20.247,29.631,.254,2.423,C.stone,M.stone);
  // Chapel's south rose, leaded lancets and transept buttresses.
  g.box(0,24.494,1.244,17.658,8.308,.617,0x99978c,M.stone);
  for(let i=-3;i<=3;i++){
   let x=2.21*i;
   if(i===0){
    g.tilt(0,24.519,1.599,PI/2,0,()=>{
     g.torus(0,0,0,1.465,.161,C.pale,M.stone,32,7);
     g.torus(0,0,0,1.241,.053,C.shadow,M.stone,32,6);
    });
    const uv=a=>[.5+.48*cos(a),.5+.48*sin(a)],p=a=>[1.423*cos(a),24.519+1.423*sin(a),1.602];
    for(let j=0;j<40;j++){
     let a=TAU*j/40,b=TAU*(j+1)/40;
     g.tri([0,24.519,1.602],p(a),p(b),0xe8b080,M.stain,[[.5,.5],uv(a),uv(b)]);
    }
    w.light([0,24.51,1.935],4.85,5.7,.38);
   }else{
    lancet(w,x,21.965,1.557,1.096,4.37,i!==-2,true);
    if(Math.abs(i)===3||Math.abs(i)===1){
     let u=x+Math.sign(i)*1.06;
     g.box(u,24.38,1.754,.51,8.161,.749,C.stone,M.stone);
     for(let y of [21.484,26.57,28.19])g.box(u,y,1.785,.687,.17,.951,C.pale,M.stone);
    }
   }
  }
  g.box(0,21.422,1.619,17.47,.236,.47,C.pale,M.stone);
  g.box(0,28.291,1.664,17.6,.298,.518,C.pale,M.stone);
  g.box(0,-4.168,42.757,49.661,4.016,.571,0x46382e,M.rock);
 });
}
