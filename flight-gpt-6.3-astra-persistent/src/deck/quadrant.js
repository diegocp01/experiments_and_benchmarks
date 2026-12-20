import {bezel} from './machining.js';
import {Bench,silver,panel} from './parts.js';
import {legends} from './glareshield.js';
import {gripEnamel,handles} from './quadrant-grips.js';
import {instrumentDrum} from './quadrant-drum.js';
import {trimWheels} from './quadrant-trim.js';

export function quadrant(mount,mats){
  const b=new Bench(mount,mats);
  b.block('resin',0x343537,0,.151,-.447,.292,.109,.353,.038);
  b.block('resin',0x303438,0,.134,-.229,.299,.057,.129,.06);
  const drum=instrumentDrum(mount,mats,b);
  const wheels=trimWheels(mount,mats);
  for(const d of [-1,1]){
    b.block('resin',0x686866,.044*d,.162,-.22,.044,.03,.018,.083);
    b.pin('alloy',silver,.044*d,.18,-.22,.007,.028,1);
    b.block('rubber',0x24272a,.044*d,.195,-.22,.062,.019,.03,.18);
    b.block('alloy',silver,.119*d,.168,-.199,.016,.014,.061,.08);
    for(let x of [.085,.125])b.rivet(x*d,.143,-.163,.0036);
  }
  const base=b.frame(0,.163,-.228,-Math.PI/2);
  bezel(base,'alloy',0x878580,0,0,0,.231,.101,.008,
    [[0,-.001],[.001,.002],[.003,.0025],[.005,.0009]]);
  for(const s of [-1,1])for(const r of [-1,1])base.rivet(s*.103,r*.04,0,.0038);
  const labels=legends(.218,.088,654,'#525354',({text,rect,line})=>{
    for(const s of [-1,1]){
      const x=s*.044
      rect(x,0,.054,.037,'#15191c','#87887f');
      text(x,.03,'ENGINE  '+(s<0?1:2),.006);
      text(x,-.03,'FUEL CONTROL',.0064);
      for(let i=0;i<6;i++)line(x-.017,.012-.004*i,x+.017,.012-.004*i,'#464950',.001);
    }
  })
  panel(mount,0,.1637,-.228,.218,.088,0xffffff,labels).rotation.x=-Math.PI/2;
  b.flush();
  const controls=handles(mount,{...mats,enamel:gripEnamel()});
  return s=>{
    controls(s);
    const turn=.31*s.flaps+1.19*s.elevator+.42*s.gear;
    wheels(turn);drum(s,turn);
  };
}
