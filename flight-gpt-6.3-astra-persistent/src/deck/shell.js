import {chairs,rearPlate} from './crew.js';
import {fittings} from './surround.js';
import * as T from 'three';
import {Bench,graphite,ink,bone,gray,ash,rubber,silver,winding} from './parts.js';
import {mat} from '../util.js';
import {overhead} from './overhead.js';

export function shell(root,mats){
  const b=new Bench(root,mats),fixture=mat(0x5d606a,.74,.035,{side:T.DoubleSide}),cowl=mat(0x1b1e25,.88,.063,{side:T.DoubleSide});
  b.block('wool',0x292b31,0,-1.32,.25,3.6,.102,4.4);
  b.block('resin',0x63656b,0,.692,.38,3.19,.16,3.12,.072);
  b.block('resin',0x696c70,0,.483,-.972,1.67,.233,.402,.09);
  b.block('soft',0x646367,0,.38,-1.052,1.73,.077,.137,.13);
  b.block('resin',0x2b3545,0,-.682,-1.35,2.2,.808,.29,.07);
  b.block('rubber',ink,0,-.223,-1.416,.435,.045,.139,.147);
  b.block('resin',gray,0,-.181,-1.4,.167,.053,.127,.159);
  b.block('rubber',0x171a20,0,-.201,-1.399,.189,.009,.148,.117);
  b.block('alloy',0x61605f,0,-.193,-1.399,.177,.003,.138,.084);
  b.block('rubber',0x1c2128,0,-.154,-1.411,.127,.009,.093,.145);
  for(const sign of [-1,1]){
    b.rivet(.062*sign,-.174,-1.336,.00355);
    b.rivet(.039*sign,-.181,-1.329,.00275);
    b.block('resin',0x343845,.039*sign,-.181,-1.334,.026,.018,.008,.082);
    b.link('alloy',0x797671,[.036*sign,-.154,-1.343],[.036*sign,.12,-1.163],.00146,.00146,8);
  }
  b.strut('resin',ash,[0,-.225,-1.487],[0,.384,-1.085],.073,.108);
  b.strut('coat',0x20232a,[0,-.22,-1.419],[0,.38,-1.013],.03,.045);
  for(let y=-.17;y<.34;y+=.117)b.rivet(0,y,-1.359+(y+.17)*.672,.004);
  for(const side of [-1,1]){
    const points=[
      [[.014*side,-.238,-1.495],[.014*side,.377,-1.085]],
      [[.945*side,-.292,-1.12],[.832*side,.398,-.808]],
      [[1.293*side,-.342,-.285],[1.194*side,.447,-.158]],
      [[1.422*side,-.368,.521],[1.316*side,.476,.516]],
      [[1.467*side,-.362,.824],[1.324*side,.506,.775]]];
    fittings(root,mats,points,side,b);
    for(let i=0;i<points.length-1;i++){
      let [bl,tl]=points[i],[br,tr]=points[i+1];
      if(i>0){
        b.strut('resin',0x575e6e,bl,tl,i===1?.101:.077,.113);
        const from=[bl[0]-side*.043,bl[1],bl[2]+.031],to=[tl[0]-side*.043,tl[1],tl[2]+.034];
        b.strut('soft',0x85878b,from,to,i===1?.054:.04,.08);
        b.strut('rubber',0x191b22,[bl[0]-side*.064,bl[1],bl[2]],[tl[0]-side*.064,tl[1],tl[2]],.014,.037);
        b.strut('rubber',0x22252b,[bl[0]+side*.06,bl[1],bl[2]],[tl[0]+side*.06,tl[1],tl[2]],.014,.037);
        for(let k=0;k<8;k++){
          let v=(k+.38)/8,a=from.map((x,j)=>x+(to[j]-x)*v);
          b.pin('alloy',silver,a[0]-side*.027,a[1],a[2]+.032,.005,.007,2,12);
        }
      }
      b.strut('rubber',0x15181d,bl,br,.045,.064);b.strut('resin',ash,tl,tr,.087,.096);
      b.strut('rubber',ink,[tl[0],tl[1]-.041,tl[2]],[tr[0],tr[1]-.041,tr[2]],.019,.052);
      winding(root,[bl,br,[br[0],-1.33,br[2]],[bl[0],-1.33,bl[2]]],i?fixture:cowl);
      winding(root,[tl,tr,[tr[0]*.85,.687,tr[2]],[tl[0]*.85,.687,tl[2]]],fixture);
      if(i===0)winding(root,[bl,br,[.993*side,-.276,-.911],[0,-.237,-.988]],cowl);
      if(i>=1){
        b.strut('resin',0x797573,[bl[0]-side*.052,bl[1]-.037,bl[2]],[br[0]-side*.052,br[1]-.037,br[2]],.076,.094);
        b.strut('alloy',0x9d9a92,[bl[0]-side*.046,bl[1]+.012,bl[2]],[br[0]-side*.046,br[1]+.012,br[2]],.029,.028);
      }
    }
    // Keep the outboard cabinet bodies below the raked window sill.
    // The trim strip and the sliding track form the top of the sidewall.
    b.block('resin',0x5a6070,side*1.396,-.947,.033,.245,.682,1.833,.08);
    b.block('resin',0x373d49,side*1.18,-.595,.024,.311,.338,1.04,.07);
    b.block('resin',0x20232d,side*1.165,-.423,-.03,.30,.019,.823,.038);
    for(let j=0;j<9;j++){
      b.pin('resin',j===4?bone:gray,side*1.11,-.399,-.282+j*.07,.017,.028,1);
      b.pin('alloy',silver,side*1.225,-.408,-.282+j*.07,.025,.011,1);
    }
    b.block('resin',gray,side*1.44,.016,1.44,.16,1.527,1.42,.048);

    // Seat backs, sheepskin cushions, arm rests and harness retainers.
    b.block('resin',graphite,side*.534,-1.044,.072,.486,.319,.445,.091);
    for(const p of [-1,1]){
      b.block('alloy',silver,side*.534+.214*p,-.954,.151,.034,.218,.042,.09);
      b.block('resin',gray,side*.534+p*.093,-1.052,-.876,.159,.097,.174,.05,.35);
      for(let j=0;j<7;j++)b.block('rubber',ink,side*.534+p*.093,-.993+j*.003,-.921+j*.018,.14,.008,.006,.06);
    }
    // Rear equipment racks.
    b.block('resin',0x555b61,.879*side,-.255,1.625,1.065,1.918,.344,.022);
    b.block('resin',0x242a34,.827*side,-.025,1.417,.722,.919,.056,.023);
    for(let j=0;j<11;j++)for(let k=0;k<15;k++){
      let x=(.496+k*.046)*side,y=.373-j*.079;
      b.pin('resin',k%6===0&&j===4?0x823d31:0x12191e,x,y,1.371,.013,.044,0,8);

    }
    b.block('resin',0x707371,1.15*side,.413,.002,.495,.168,1.913,.11,0,0,-.4*side);
  }
  b.block('resin',0x252933,0,-.313,1.704,.813,2.057,.121,.023);
  b.block('resin',0x515462,0,-.313,1.628,.758,2.024,.102,.023);
  b.block('resin',graphite,0,.116,1.572,.117,.119,.014,.14);
  b.pin('alloy',silver,0,.116,1.563,.035,.024);
  b.pin('rubber',ink,0,.116,1.551,.022,.01);
  b.block('alloy',silver,.231,-.229,1.552,.166,.032,.054,.157);
  b.block('resin',0x41495a,0,-.284,1.87,3.6,2.374,.237,.024);
  b.block('soft',0x646669,0,.721,.616,2.91,.165,2.76,.025);
  for(const side of [-1,1]){
    b.block('resin',0x595d68,side*1.506,-.329,1.159,.166,2.26,1.197,.046);
    b.block('rubber',graphite,side*1.319,.077,.594,.143,1.16,.12,.074);
    b.block('resin',gray,side*1.37,.219,.79,.17,.66,.444,.082);
    b.block('resin',gray,side*1.345,.514,.211,.258,.322,1.19,.072);
    b.block('resin',0x51555c,side*1.218,-.909,-.722,.359,.503,.77,.03);
    b.block('resin',0x32363b,side*1.087,-.421,-.527,.179,.03,.597,.127);
    b.block('alloy',0x9f9886,side*1.115,-.394,-.533,.029,.006,.559,.14);
    b.block('resin',ash,side*1.202,-.763,-.711,.197,.395,.624,.02);
  }
  b.flush();
  chairs(root,mats);rearPlate(root,mats);
  return overhead(root,mats);
}
