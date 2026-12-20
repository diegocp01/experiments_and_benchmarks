import {rack} from './hardware.js';
import {Bench,group,bone,silver,gray,graphite,ink,panel} from './parts.js';
import {legends} from './glareshield.js';
import {canvasMap} from '../util.js';
import {thresholdRange} from '../flight/constants.js';

export function radios(mount,mats){
  const bed=group(mount,0,.107,.341,-Math.PI*.5);
  // Fire switch handles, guard rails, communications, a transponder and trim.
  let trim;
  const update=rack(bed,mats,.516,.943,1496,({bay,toggle,guard,knob,lamp,digital,gauge,cap,b,line,rect,text,recess,z})=>{
    bay(0,.392,.51,.147,'ENGINE AND APU FIRE PROTECTION');
    for(let i=0;i<3;i++){
      const x=(i-1)*.119;
      const data=['1','APU','2'][i];
      const col=i===1?0x632823:0x9c2721;
      b.block('rubber',0x10141b,x,.395,.016,.086,.069,.008,.086);
      b.block('alloy',0x82858a,x,.395,.024,.071,.056,.017,.106);
      b.block('resin',0x2d3036,x,.395,.038,.05,.043,.034,.123);
      b.block('coat',col,x,.395,.067,.089,.056,.047,.158);
      const label=legends(.06,.041,156,'#881a14',({text,rect})=>{
        rect(0,0,.055,.036,'#9c211b','#f49c7a');
        text(0,0,data,i===1?.018:.024,'#f4d6b9',600);
      });
      panel(bed,x,.395,.0907,.06,.041,0xffffff,label);
      if(i!==1)lamp(x,.343,'ENG '+data+' OVHT',s=>i===0&&s.failed&&s.systems.left.egt>640,.071,.018);
      else lamp(x,.343,'APU DET INOP',false,.073,.017);
    }
    for(const d of [-1,1]){
      toggle(.213*d,.369,d<0?'TEST':'EXT TEST',false);
      lamp(d*.21,.429,d<0?'FAULT':'DISCH',false,.042,.014);
    }
    for(const d of [-1,1]){
      const x=d*.173;
      for(let k=0;k<3;k++){
        const y=.248-k*.148;
        const label=['VHF','NAV','VHF'][k]+' '+(k===2?(d<0?'3':'DATA'):d<0?'1':'2');
        bay(x,y,.166,.147,label);
        const active=k===1?(d<0?s=>s.runway==='28R'?'111.70':'109.55':'115.80'):k===2?'121.500':d<0?'120.500':'121.800';
        const stby=k===1?'115.80':k===2?'131.550':d<0?'121.800':'120.500';
        text(x-.038,y+.045,'ACTIVE',.0046);text(x+.038,y+.045,'STANDBY',.0046);
        digital(x-.038,y+.027,.067,.026,active,'display',.0139);
        digital(x+.038,y+.027,.067,.026,stby,'display',.0139);
        cap(x,y-.011,.033,.017,'↔',.011);
        for(let u of [-1,1]){
          const a=x+.049*u;
          b.pin('rubber',ink,a,y-.029,.017,.022,.009,0,26);
          b.pin('alloy',silver,a,y-.029,.022,.019,.004,0,26,.972);
          b.knob(a,y-.029,.024,.016,graphite,.087-k*.682);
          b.pin('coat',0x85837f,a,y-.029,.052,.0095,.006,0,20);
        }
        cap(x,y-.047,.027,.018,'TEST',.005);
      }
      bay(x,-.235,.166,.221,'AUDIO SELECT');
      const audio=['VHF 1','VHF 2','VHF 3','CAB','FLT'];
      for(let i=0;i<5;i++){
        const a=x+(i-2)*.027;
        cap(a,-.167,.023,.022,audio[i],.0052,'#f2ede2');
        lamp(a,-.149,'',i===0,.016,.0035,'green');
        for(let j=0;j<3;j++){
          const v=-.211-j*.05;
          b.pin('rubber',ink,a,v,.014,.012,.007,0,16);
          b.pin('alloy',0x727474,a,v,.018,.0107,.0035,0,14);
          b.pin('resin',j!==0?bone:graphite,a,v,.029,.009,.022,0,18,.825);
          b.block('rubber',ink,a,v+.004,.0404,.001,.006,.001);
          text(a,v+.02,[audio,['NAV 1','NAV 2','ADF','MKRS','PA'],['SPKR','INT','RT','ALT','BOOM']][j][i],.0046);
        }
      }
      bay(x,-.401,.166,.111,d<0?'LIGHTING':'INTERPHONE');
      knob(x-.036,-.413,d<0?'FLOOD':'CALL',-1.02,.011);
      knob(x+.036,-.413,d<0?'PANEL':'VOL',.76,.011);
    }
    bay(0,.226,.176,.184,'WEATHER RADAR');
    for(let d of [-1,1])knob(.044*d,.244,d<0?'GAIN':'TILT',d*.62,.012,bone);
    for(let k=0;k<4;k++)cap(-.054+k*.036,.178,.029,.022,['WX','TURB','MAP','TEST'][k],.0052);
    bay(0,.042,.176,.182,'TRANSPONDER');
    digital(0,.081,.103,.035,s=>s.failed?'7700':'3525','display',.022);
    knob(-.039,.015,'1',.06,.012,gray);
    knob(.039,.015,'2',.21,.012,gray);
    text(0,-.025,'TA / RA',.0057);
    bay(0,-.127,.176,.15,'CARGO FIRE');
    guard(-.042,-.109,'FWD',true);guard(.042,-.109,'AFT',true);
    lamp(0,-.165,'DISCH',false,.051,.019);
    bay(0,-.274,.176,.144,'RUDDER TRIM');
    trim=group(bed,0,-.282,.028);
    const dial=new Bench(trim,mats);
    dial.pin('resin',ink,0,0,0,.035,.038,0,32);
    dial.block('resin',0x70727a,0,0,.023,.084,.027,.026,.143);
    dial.block('resin',bone,0,.008,.036,.002,.01,.001);
    dial.flush();
    for(let i=-5;i<=5;i++){
      const a=i*.22;
      line(.048*Math.sin(a),-.282+.048*Math.cos(a),.053*Math.sin(a),-.282+.053*Math.cos(a));
    }
    bay(0,-.402,.176,.111,'FLIGHT DECK ACCESS');
    lamp(.036,-.413,'AUTO UNLOCK',false,.068,.022);
    knob(-.04,-.41,'',0,.012,graphite,['UNLK','AUTO','DENY']);
  });
  return s=>{trim.rotation.z=s.rudder*.82;update(s)};
}

export function routeUnits(root,mats){
  const display=canvasMap(688,502,()=>{});
  for(const d of [-1,1]){
    const mount=group(root,.202*d,-.79,-.723,-.91);
    const b=new Bench(mount,mats);
    b.block('resin',graphite,0,0,-.031,.226,.309,.062,.035);
    b.block('rubber',ink,0,.068,.004,.165,.138,.01,.018);
    b.block('coat',0x393e43,0,.068,.007,.157,.129,.008,.019);
    const lcd=panel(mount,0,.068,.0113,.147,.115,0xffffff,display,true);
    lcd.name='Flight management display';lcd.material.color.setScalar(.88);
    for(let i=0;i<6;i++)for(let side of [-1,1]){
      const y=.112-i*.0176,x=.091*side;
      b.block('rubber',ink,x,y,.005,.016,.0104,.011,.132);
      b.block('coat',0x41464f,x,y,.010,.0125,.008,.003,.083);
      b.block('resin',0xefede8,x,y,.0116,.0067,.0009,.00054);
    }
    b.flush();
    const keyboard=group(mount,0,-.075,.0002);
    rack(keyboard,mats,.204,.143,870,({cap,b,rect,text,screw})=>{
      for(let x of [-.094,.094])screw(x,-.064,.0037);
      for(let j=0;j<2;j++)for(let i=0;i<6;i++){
        const label=[['INIT REF','RTE','CLB','CRZ','DES','MENU'],['LEGS','DEP ARR','HOLD','PROG','EXEC','FIX']][j][i];
        cap(-.08+i*.032,.056-j*.017,.0285,.0134,label,.0056);
      }
      for(let i=0;i<12;i++){
        const str='123456789.0±'[i],x=-.08+i%3*.022,y=.014-Math.floor(i/3)*.021;
        cap(x,y,.016,.016,str,.0084);
      }
      for(let k=0;k<30;k++){
        const label=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ','SP','DEL','/','CLR'][k];
        cap(-.005+(k%5)*.021,.015-Math.floor(k/5)*.014,.017,.012,label,.0066);
      }
    })({t:0});
  }
  const c=display.image.getContext('2d');
  let last=-1;
  return s=>{
    if(Math.abs(last-s.t)<.25)return;
    last=s.t;
    c.fillStyle='#070c0f';c.fillRect(0,0,688,502);
    const data=(x,y,str,sz=31,color='#f6f6e6',alignment='left')=>{
      c.font='500 '+sz+'px Menlo,monospace';c.textAlign=alignment;c.fillStyle=color;c.fillText(str,x,y);
    };
    data(72,37,'ACT    RTE    LEGS        1/1',31);
    const dist=(thresholdRange(s)/1852).toFixed(1)+' NM';
    const leg='RW'+s.runway;
    data(28,84,'284°',24);data(512,84,dist,26);
    data(24,120,leg,37,'#f696fc');data(667,120,'139 /  0010',33,'#f696fc','right');
    data(29,166,'APPROACH',24);
    data(24,201,'ILS '+s.runway);data(665,201,(s.runway==='28R'?'111.70':'109.55')+' / 284°',30,'#f0f1da','right');
    data(29,243,'GLIDE PATH',24);
    data(24,280,s.runway==='28R'?'3.00°':'2.85°');
    data(660,280,'FLAPS 30',31,'#f0f1da','right');
    data(28,329,'DESTINATION',24);
    data(26,366,'KSFO',34,'#f0f1da');data(658,366,Math.round(s.systems.fuel)+' KG',31,'#a1dff3','right');
    data(23,416,'------------------------------',34,'#c3c7cf');
    data(25,468,'<INDEX');data(659,468,'RTE DATA>',30,'#f6f6e6','right');
    display.needsUpdate=true;
  };
}
