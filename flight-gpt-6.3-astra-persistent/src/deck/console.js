import {antiGlare,frame,raisedKeys} from './instruments.js';
import {bezel} from './machining.js';
import {stamped,contact} from './patina.js';
import {radios,routeUnits} from './radios.js';
import {quadrant} from './quadrant.js';
import {clocks} from './chronometers.js';
import * as T from 'three';
import {Bench,graphite,ink,bone,gray,ash,rubber,silver,group,panel} from './parts.js';
import {canvasMap,mesh,mat,rad,rng} from '../util.js';
import {legends} from './glareshield.js';
import {screens} from './displays.js';

const displayCenters=[-.665,-.369,0,.369,.665];
export function consolePanel(root,mats){
  const face=group(root,0,-.551,-.967,-.172);
  const b=new Bench(face,mats);
  b.block('resin',0x303849,0,0,-.109,2.36,.517,.204,.019);
  b.block('resin',0x252a32,0,0,-.025,2.054,.426,.05,.018);
  const displays=screens(),chronos=clocks(face,b);
  for(const [k,x] of displayCenters.entries()){
    b.block('rubber',0x11141a,x,0,.005,.284,.284,.023,.04);
    b.block('coat',0x4e5361,x,0,.016,.271,.27,.012,.032);
    b.block('rubber',0x0c1017,x,0,.019,.254,.254,.012,.032);
    const screen=panel(face,x,0,.0256,.241,.241,0xffffff,[displays.P,displays.N,displays.E,displays.N,displays.P][k],true);
    screen.name=['Primary flight display','Navigation display','Engine instruments','Navigation display','Primary flight display'][k];
    screen.material.color.setScalar(1.035);
    antiGlare(screen,x);
    frame(b,x);
  }
  for(let d of [-1,1]){
    for(let x of [.287,.75,.949])for(let y of [-.172,.164])b.rivet(x*d,y,.001,.004);
    b.knob(.864*d,-.103,.003,.013,graphite,1.1);
    b.knob(.944*d,-.103,.003,.013,graphite,-1.3);
  }
  const buttons=[];
  const cp=legends(2.044,.418,4096,'#626b7b',api=>{
    const {text,rect,recess,line,dial}=api;
    stamped(api,-.183,0,.072,.303,258);
    stamped(api,.183,0,.072,.303,56);
    for(const x of displayCenters){
      rect(x,-.002,.291,.291,'#252833');
      for(const y of [-.147,.147])line(x-.144,y,x+.144,y,y<0?'#a5a59c':'#1c2027',.0011);
      for(const y of [-.147,.147])for(const t of [-1,1])contact(api,x+t*.136,y,.014,.009);
    }
    for(const x of [-.183,.183])for(const y of [-.141,.139]){
      line(x-.021,y,x+.021,y,'#343944',.00085);
      for(const t of [-1,1])contact(api,x+.027*t,y,.009,.009);
    }
    for(let d of [-1,1]){
      for(let x of [.833,.218,.814]){
        line(d*x,-.202,d*x,.204,'#22262c',.0022);
        line(d*x+.0021,-.202,d*x+.0021,.204,'#97918a',.00083);
      }
      for(const ax of [.29,.352,.693,.758]){
        contact(api,ax*d,.175,.032,.013);
      }
      for(let y of [-.153,.154])line(.212*d,y,.812*d,y,'#151b22',.0018);
      text(d*.525,.173,d===1?'FIRST OFFICER':'CAPTAIN',.0072);
      text(d*.909,-.158,'DISPLAY SOURCE',.006);
      text(d*.913,.173,'CLOCK',.007);
      text(d*.864,-.064,'PFD',.0065);dial(.864*d,-.103,.027);
      text(d*.944,-.064,'ND',.0065);dial(.944*d,-.103,.027);
      for(let i=0;i<6;i++){
        const x=(.29+i*.083)*d;
        recess(x,-.178,.069,.022);buttons.push([x,-.178,.065,.02,.0048]);text(x,-.178,['SYS','ENG','FUEL','ELEC','HYD','AIR'][i],.006,'#cdd1c8');
      }
      for(const x of [.29,.352,.693,.758])recess(x*d,.174,.043,.016);
    }
    text(0,.168,'ENGINE  •  SYSTEMS',.0062);
    text(-.184,.168,'STBY',.006);text(.184,.168,'GEAR',.006);
    text(.182,.044,'UP',.006);text(.182,-.12,'DOWN',.006);
    text(-.18,-.1,'FLAPS',.006);text(-.18,-.166,'BRK',.006);
    for(let i=0;i<3;i++)text(-.049+i*.049,-.177,['LEFT','NOSE','RIGHT'][i],.006);
    rect(0,-.153,.143,.001,'#151518');
  });
  const plate=panel(face,0,0,.0006,2.044,.418,0xffffff,cp);
  plate.material.roughness=.496;plate.material.metalness=.148;
  raisedKeys(face,b,cp,2.044,.418,.0006,buttons);
  for(const s of [-1,1]){
    const x=s*.183;
    bezel(b,'alloy',0x8c8d89,x,0,.0012,.073,.305,.006,
      [[0,0],[.0008,.00114],[.0024,.00136],[.0033,.00022]]);
    for(const d of [-1,1]){
      for(const y of [-.141,.139])b.rivet(x+.027*d,y,.0013,.00326);
      b.rivet(x+.027*d,s>0?.061:.001,.0012,.00288);
    }
    for(const y of [-.151,.152])for(const u of [.236,.46,.494,.788]){
      b.rivet(s*u,y,.001,.00382);
    }
    for(const u of [.237,.782])b.rivet(s*u,-.179,.0011,.0042);
    b.block('alloy',0x827e79,.516*s,-.203,.004,.59,.0042,.0076,.05);
    b.block('rubber',0x222833,.517*s,-.20,.003,.591,.002,.006);
    b.block('resin',0x535764,.517*s,-.196,.003,.59,.003,.004);
  }
  bezel(b,'coat',0x3c434d,-.184,.057,.019,.072,.079,.007,
    [[0,-.001],[.0017,.0026],[.0039,.0029],[.0058,.0004]]);
  bezel(b,'rubber',ink,.183,.102,.001,.066,.066,.004,
    [[0,0],[.001,.0026],[.0031,.003],[.004,.001]]);
  bezel(b,'coat',0x4e5155,.184,-.04,.001,.039,.145,.011,
    [[0,0],[.0018,.00175],[.0045,.0028],[.006,.0001]]);
  b.block('rubber',0x111419,-.184,.057,.009,.071,.079,.022,.057);
  antiGlare(panel(face,-.184,.057,.0204,.063,.065,0xffffff,displays.S,true),-.184,.63);
  b.knob(-.184,-.038,.001,.014,0x4b515e,2.3);
  b.block('rubber',ink,.184,-.04,.003,.025,.132,.008,.1);
  const gear=group(face,.184,.02,.008);
  gear.name='Landing gear selector';
  const lever=new Bench(gear,mats);
  lever.pin('alloy',silver,0,0,.029,.0052,.058);
  lever.pin('resin',bone,0,0,.059,.012,.035,2,28);
  lever.pin('resin',graphite,0,0,.059,.013,.021,2,28);
  lever.pin('alloy',silver,0,0,.013,.008,.012,0,18,.82);
  for(const d of [-1,1])lever.pin('coat',0x84837d,d*.018,0,.059,.006,.002,2,16);
  lever.flush();
  const gearInd=canvasMap(160,128,()=>{});
  panel(face,.183,.102,.002,.064,.065,0xffffff,gearInd,true);
  for(let i=0;i<3;i++)b.rivet(i*.163-.163,.194,.001,.0035);
  b.flush();
  let last=-1;
  return {displays,update(s){
    chronos(s);displays.paint(s);gear.position.y=.018-.113*s.gear;
    gear.rotation.x=-.24+s.gear*.47;
    if(Math.abs(s.t-last)<.084)return;
    last=s.t;
    const g=gearInd.image.getContext('2d');g.fillStyle='#0f1519';g.fillRect(0,0,160,128);
    for(let i=0;i<3;i++){
      const x=i===2?48:i===0?10:86,y=i===2?15:76;
      g.fillStyle=s.gear===1?'#6bee95':s.gear>0?'#ffbe4b':'#5e6367';g.fillRect(x,y,64,36);
      g.fillStyle='#172022';g.textAlign='center';g.font='bold 15px Arial';g.fillText(['LEFT','RIGHT','NOSE'][i],x+32,y+22);
    }
    gearInd.needsUpdate=true;
  }};
}
export function controlsPedestal(root,mats){
  const mount=group(root,0,-.906,-.054);
  const base=new Bench(mount,mats);
  base.block('resin',0x323741,0,-.142,.01,.543,.44,1.68,.05);
  base.block('rubber',graphite,0,.09,.01,.531,.034,1.63,.025);
  const updateQuadrant=quadrant(mount,mats);
  for(let d of [-1,1]){
    base.block('rubber',ink,d*.163,.145,-.277,.033,.066,.289,.085);
  }
  base.flush();
  const comm=radios(mount,mats),route=routeUnits(root,mats);
  return s=>{updateQuadrant(s);comm(s);route(s)};
}
