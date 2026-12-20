import * as T from 'three';
import {Bench,group,panel,graphite,gray,ash,ink,silver,rubber} from './parts.js';
import {legends} from './glareshield.js';
import {rounded} from './surfaces.js';
import {mesh,mat,rng} from '../util.js';

function cable(group,coordinates,material,radius){
  const path=new T.CatmullRomCurve3(coordinates.map(([x,y,z])=>new T.Vector3(x,y,z)));
  return mesh(group,new T.TubeGeometry(path,32,radius,8,false),material);
}
export function chairs(root,mats){
  const seam=mat(0x262931,.83,.026);
  for(const side of [-1,1]){
    const s=group(root,.534*side,-.276,0);
    const rails=new Bench(group(root,.534*side,0,0),mats);
    const b=new Bench(s,mats);
    rounded(s,mats,'wool',0x84898c,0,-.565,.03,.521,.144,.538,.047);
    rounded(s,mats,'wrap',0x272c34,0,-.194,.319,.557,1.008,.147,.055,.115);
    rounded(s,mats,'wool',0x838582,0,-.199,.208,.435,.756,.125,.047,.108);
    rounded(s,mats,'wrap',0x373b40,0,.202,.244,.349,.249,.151,.052,.081);
    rounded(s,mats,'wool',0x777a7c,0,.207,.172,.311,.208,.044,.02,.072);
    for(let d of [-1,1]){
      rails.block('resin',graphite,.126*d,-1.204,.013,.057,.124,.848,.037);
      rails.block('alloy',silver,.126*d,-1.247,.032,.078,.021,.936,.061);
      rails.block('rubber',ink,.126*d,-1.237,-.258,.044,.016,.413,.062);
      // Bolsters, wing pads and an armrest hinge with a silver retainer.
      rounded(s,mats,'wrap',0x393e45,.22*d,-.218,.161,.096,.666,.142,.045,.112,d*-.249);
      rounded(s,mats,'wrap',0x292b31,.249*d,-.332,.033,.074,.072,.417,.022);
      b.pin('resin',ink,.269*d,-.33,.187,.052,.034,2,28);
      b.pin('alloy',0x8e8c86,.285*d,-.33,.187,.033,.009,2,28);
      b.pin('resin',graphite,.291*d,-.33,.187,.018,.004,2,22);
      b.block('resin',ink,.295*d,-.33,.187,.002,.006,.022,.08,.623);
      for(let k=0;k<5;k++)b.block('resin',0x53595e,.249*d,-.322,-.146+k*.01,.076,.007,.003);
      b.block('coat',0x41464d,.126*d,.054,.136,.056,.04,.03,.131);
      b.block('rubber',ink,.126*d,.054,.119,.047,.015,.009,.09);
      cable(s,[[.192*d,-.511,-.207],[.234*d,-.523,-.164],[.254*d,-.532,-.121],[.252*d,-.53,.18]],seam,.00223);
      cable(s,[[.256*d,-.486,.102],[.253*d,-.296,.119],[.255*d,-.016,.151],[.228*d,.101,.185]],seam,.0024);
      b.block('resin',graphite,.228*d,.134,.225,.033,.052,.077,.118);
      b.pin('alloy',silver,.231*d,.151,.188,.009,.012,0,14);
    }
    const tag=legends(.078,.025,340,'#191d22',({text})=>{
      text(0,.004,'PACIFIC    •    PX-8',.0067);text(0,-.005,side===1?'FIRST OFFICER':'CAPTAIN',.0055);
    });
    panel(s,0,.055,.131,.078,.025,0xffffff,tag).rotation.x=.112;
    b.flush();rails.flush();
  }
}
export function rearPlate(root,mats){
  const side=group(root,0,0,1.396,0,Math.PI),b=new Bench(side,mats);
  const items=['FLIGHT CONT','NAV','STANDBY','DME','VHF','RAD ALT','HYD A','L PACK','FUEL','GEN','IRS','REC','AUDIO','BLEED','WIPER','LIGHTS','DEICE','AC BUS','WINDOW','FIRE'];
  const map=legends(.722,.901,1536,'#3c4248',({text,rect,line})=>{
    for(let i=0;i<11;i++){
      const y=.398-i*.079;
      for(let k=0;k<15;k++){
        let x=-.331+k*.046;
        rect(x,y,.039,.046,'#292d32','#545961');
        text(x,y-.029,items[(k*3+i*7)%items.length],.0058,'#e4e5d5');
        text(x,y+.029,String(i*15+k+1),.0049,'#c7c4b7');
      }
      line(-.344,y-.037,.348,y-.037,'#14161b',.002);
    }
    text(0,.439,'CIRCUIT BREAKERS    /    P6',.012);
  });
  for(const d of [-1,1]){
    panel(side,d*.827,-.025,.015,.722,.901,0xffffff,map);
    b.block('resin',0x232932,.795*d,-.652,-.019,.68,.284,.088,.07);
    b.block('rubber',0x101316,.795*d,-.649,.031,.574,.186,.012,.025);
    for(let k=0;k<15;k++)b.block('resin',gray,.795*d,-.73+.012*k,.04,.568,.005,.009,.055,.364);
    for(let k=0;k<7;k++){
      b.rivet(d*.439,.416-k*.144,.012,.006);
      b.rivet(d*1.204,.416-k*.144,.012,.006);
    }
  }
  // Retain the door hardware and gasket behind the control racks.
  for(const sign of [-1,1]){
    b.block('rubber',ink,.353*sign,-.294,-.158,.014,1.868,.017,.14);
    b.block('alloy',0x5e6265,.342*sign,-.294,-.155,.006,1.858,.012,.092);
    for(let j=0;j<3;j++)b.block('alloy',0x727477,.341*sign,.349-j*.625,-.137,.027,.103,.023,.098);
  }
  const sign=legends(.276,.086,735,'#171a20',({text,rect})=>{
    rect(0,0,.267,.078,'#21252a','#c5c5b9');text(0,.017,'FLIGHT DECK',.023);text(0,-.016,'KEEP DOOR CLOSED',.011);
  });
  panel(side,0,.32,-.175,.276,.086,0xffffff,sign);
  b.block('rubber',graphite,0,-.821,-.149,.52,.365,.077,.047);
  for(let i=0;i<14;i++)b.block('resin',0x525962,0,-.969+i*.022,-.103,.449,.012,.016,.06,.33);
  // Aviation headset on its rack with a coiled lead.
  b.block('resin',gray,-.416,.109,.022,.062,.033,.102,.12);
  for(const k of [-1,1]){
    b.pin('wrap',0x181a20,-.416+.066*k,-.033,.088,.059,.041,2,38);
    b.pin('resin',0x3d4348,-.416+.091*k,-.033,.088,.046,.018,2,34);
  }
  const cover=mat(0x14171d,.61,.14);
  cable(side,[[-.495,-.032,.088],[-.5,.063,.088],[-.472,.129,.088],[-.417,.143,.088],[-.365,.126,.088],[-.337,.074,.088],[-.337,-.033,.088]],cover,.011);
  cable(side,[[-.49,-.066,.102],[-.52,-.139,.168],[-.471,-.172,.202],[-.425,-.181,.221]],cover,.004);
  b.block('rubber',0x23242a,-.414,-.181,.222,.051,.022,.022,.24);
  const coil=Array.from({length:194},(_,i)=>new T.Vector3(-.47+.009*Math.sin(i*.746),-.08-i*.0027,.091+.009*Math.cos(i*.746)));
  mesh(side,new T.TubeGeometry(new T.CatmullRomCurve3(coil),274,.0021,6),cover);
  b.flush();
}

