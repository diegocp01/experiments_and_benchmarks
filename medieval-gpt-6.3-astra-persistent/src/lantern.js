import {C,M} from './mesh.js';
import {PI,TAU,cos,sin} from './math.js';

// A pierced metal lantern with folded rims and a bail in the plane
// through the fingers. Its wick is also the origin of the moving light.
export function stableLantern(g,rich){
 const tin=0x8e6333,dark=0x493730;
 g.mark(15);
 // A straight turned grip sits over a forged, hinged bail.
 g.rod([0,0,-.058],[0,0,.058],.021,0x795438,M.oak,rich?32:9);
 for(let s of [-1,1]){
  let last=[0,0,s*.055];
  g.rod(last,[0,0,s*.063],.023,0xac7a42,M.gold,rich?23:8);
  for(let i=1,n=rich?19:7;i<=n;i++){
   const a=PI*i/n;
   const p=[0,-.086+.086*cos(a),s*(.056+.028*sin(a)-.039*(i/n)**2)];
   g.rod(last,p,.0068,0x564039,M.iron,rich?9:6,.0068,false);
   g.ball(...p,.00693,.00693,.00693,0x7b583c,M.iron,rich?9:5,6);
   last=p;
  }
  g.ball(0,-.161,.038*s,.013,.014,.011,0xb8874f,M.gold,11,7);
 }
 const n=rich?24:8;
 const cap=(h,r,s,d,c,m)=>g.cyl(0,h,0,r,s,d,c,m,n);
 cap(-.171,.046,.038,.043,tin,M.gold);
 cap(-.154,.042,.044,.009,dark,M.iron);
 cap(-.208,.149,.048,.069,tin,M.gold);
 cap(-.241,.15,.15,.009,dark,M.iron);
 cap(-.25,.133,.135,.017,tin,M.gold);
 cap(-.475,.141,.137,.016,tin,M.gold);
 cap(-.487,.124,.146,.012,dark,M.iron);
 cap(-.499,.098,.123,.019,tin,M.gold);
 cap(-.511,.057,.097,.01,dark,M.iron);
 for(let j=0;j<8;j++){
  const a=TAU*j/8;
  g.at(.124*sin(a),-.362,.124*cos(a),a,()=>{
   g.box(0,0,0,.014,.217,.008,dark,M.iron);
   if(rich){
    for(let h of [-.101,.101])g.ball(0,h,.006,.005,.005,.004,C.brass,M.gold,8,4);
    for(let s of [-1,1])g.cyl(.0061*s,0,.004,.0021,.0021,.214,tin,M.gold,7);
    for(let s of [-1,1]){
     const path=t=>[.044*t,-.103*s+.041*t*s,-.019*t];
     g.rod(path(0),path(1),.0022,0x846242,M.iron,7);
     g.rod(path(1),[.087,-.103*s,-.036],.0022,0x91683b,M.iron,7);
    }
   }
  });
  if(rich)for(let k=0;k<3;k++){
   const a=TAU*(3*j+k)/24;
   g.at(.082*sin(a),-.197,.082*cos(a),a,()=>{
    g.tilt(0,0,.002,-.963,0,()=>{
     g.ball(0,0,0,.0063,.0092,.002,0x442415,M.iron,9,4);
     g.ball(0,0,.0017,.003,.006,.0013,0xe68a29,M.glow,8,4);
    });
   });
  }
 }
 if(rich)for(let [h,r] of [[-.467,.138],[-.495,.12],[-.25,.139],[-.234,.144],[-.193,.078],[-.176,.048]]){
  g.tilt(0,h,0,PI/2,0,()=>g.torus(0,0,0,r,.0034,0xc59755,M.gold,28,6));
 }
 cap(-.459,.057,.049,.017,tin,M.gold);
 cap(-.433,.032,.028,.052,0xf4cfa1,M.plain);
 g.cyl(0,-.402,0,.0021,.0022,.016,0x211b16,M.oak,6);
}
