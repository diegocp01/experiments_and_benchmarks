import * as T from 'three';
import {batch,rectangle,tau} from './kit.js';

/** Clubmaster-style acetate frames with a wire lower rim, temple hinges
 * and a convex tinted lens. Lens positions follow each guest's eye spacing. */
export function shades(g,mats,color=0x231910,style=0){
  const b=batch('Polarised frames',mats);
  const e=g.rest.RightEye.clone().sub(g.rest.Head);
  const x=Math.abs(e.x)+.002,y=e.y-.002,z=e.z+.021;
  const rw=.0295,rh=style===1?.022:.0205;
  const glass=new T.SphereGeometry(1,20,12);
  for(const d of [-1,1]){
    b.at(d*x,y,z,.30*d,()=>{
      b.add(glass,'lens',style===2?0x593b27:0x172129,0,0,0,rw,rh,.0042);
      const ring=new T.TorusGeometry(rw,.00152,6,28);
      b.add(ring,'gold',0xc2a36d,0,0,0,1,rh/rw,1);
      const upper=new T.TorusGeometry(rw,.00245,6,20,Math.PI*1.06);
      b.add(upper,'paint',color,0,0,.0007,1.023,rh/rw,1);
      b.round('paint',color,d*.028,.008,0,.014,.009,.008,.002);
      b.ball('gold',0xe0c58e,d*.029,.009,.004,.0015,.0007,.0006);
    });
    b.tube('paint',color,[[d*(x+rw-.001),y+.008,z-.01],[d*.069,y+.008,z-.022],[d*.077,y+.005,z-.083],[d*.078,y+.006,z-.123],[d*.077,y-.015,z-.147]],.0028,14,6);
    b.round('paint',color,d*.069,y+.007,z-.03,.0055,.009,.033,.0021,-.19*d);
    b.box('gold',0xcaa061,d*.0719,y+.007,z-.028,.0025,.0033,.008,-.19*d);
    b.ball('gold',0xd3b989,d*.0734,y+.007,z-.035,.001,.001,.001);
    b.ball('paint',0xb99c88,d*.0095,y-.003,z-.007,.0025,.005,.0022);
  }
  b.tube('gold',0xb59760,[[-.009,y+.005,z],[0,y+.008,z+.005],[.009,y+.005,z]],.00175,7);
  b.finish(g.bones.Head);
}

export {watch} from './watch.js';

export function smartPhone(mats) {
  const b=batch('Phone · live race video',mats);
  b.round('metal',0x444348,0,0,0,.162,.078,.0097,.0043,0,undefined,2);
  b.round('paint',0x090a0c,0,0,-.0032,.161,.077,.004,.0018);
  rectangle(b,'phone',0xe9e9e9,0,0,-.00531,.128,.0715,Math.PI);
  for(let i of [-1,1])b.box('paint',0x16181c,i*.0715,0,-.0052,.013,.067,.0005);
  b.cyl('shine',0xea2c20,-.0714,0,-.00567,.0044,.0002,.0044,[Math.PI/2,0,0],18);
  b.torus('shine',0xd5d5d6,-.0714,0,-.0059,.006,.00066,[0,0,0],18);
  b.round('paint',0x121315,.0724,0,-.00576,.0043,.0149,.00086,.00037);
  b.cyl('lens',0x1a273d,.0724,.0047,-.0061,.00167,.00054,.00167,[Math.PI/2,0,0],12);
  for(const d of [-1,1]){
    b.box('metal',0x7a7e82,d*.0542,.039,0,.00131,.00042,.00571);
    b.box('metal',0x888c89,d*.0542,-.039,0,.00131,.00042,.00572);
  }
  b.round('paint',0x101114,.0001,.019,.0068,.025,.030,.006,.002);
  for(const [x,y] of [[-.005,.026],[.005,.019],[-.005,.013]]){
    b.cyl('inox',0x797878,x,y,.01,.0054,.002,.0054,[Math.PI/2,0,0],14);
    b.cyl('mirror',0x132431,x,y,.0117,.0046,.002,.0046,[Math.PI/2,0,0],14);
  }
  b.box('inox',0x999899,-.018,.0394,0,.019,.0015,.002);
  b.box('inox',0x999899,.012,.0394,0,.012,.0015,.002);
  return b.finish();
}

export function cap(g,mats) {
  const b=batch('Monaco team cap',mats),eye=g.rest.RightEye.clone().sub(g.rest.Head).y;
  b.at(0,eye+.034,.003,[-.093,0,0],()=>{
    const crown=new T.SphereGeometry(1,21,11,0,tau,0,Math.PI*.512);
    b.add(crown,'fabric',0xaf271e,0,0,0,.108,.112,.134);
    b.ball('paint',0x8e211c,0,.112,0,.007,.004,.007);
    const peak=new T.SphereGeometry(1,24,6);
    b.add(peak,'fabric',0xc0281f,0,-.012,.118,.093,.006,.089,[-.056,0,0]);
    for(const x of [-.044,.041])b.box('paint',0xf9eed4,x,-.006,.18,.017,.003,.025);
    b.box('paint',0xf0ede0,0,.039,.124,.082,.012,.005,[.24,0,-.18]);
    b.box('paint',0xf0ede0,-.012,.059,.113,.053,.009,.006,[.44,0,-.18]);
  });
  b.finish(g.bones.Head);
}

export function earrings(g,mats) {
  const b=batch('Rose gold pendants',mats),h=g.rest.RightEye.y-g.rest.Head.y;
  for(const d of [-1,1]){
    b.ball('gold',0xf3c079,.077*d,h-.033,.001,.0041,.0045,.0041);
    b.torus('gold',0xf3c085,.078*d,h-.044,.001,.011,.00145,[0,d*.54,0],20);
  }
  b.finish(g.bones.Head);
}
