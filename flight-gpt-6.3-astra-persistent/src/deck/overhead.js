import {rack} from './hardware.js';
import {Bench,group,graphite,gray,bone,silver,ink} from './parts.js';

// Forward switches are nearest the windscreen (negative local Y). The aft
// service panel is inboard, behind the crew's shoulders.
export function overhead(root,mats){
  const mount=group(root,0,.437,-.048,Math.PI*.5+.048);
  const shell=new Bench(mount,mats);
  shell.block('rubber',0x16181b,0,0,-.053,.912,1.6,.127,.034);
  for(let d of [-1,1]){
    shell.block('resin',0x484f59,d*.517,-.161,-.023,.119,1.18,.098,.091);
    shell.strut('rubber',0x181b20,[d*.541,-.653,.061],[d*.541,-.236,.061],.02,.022);
    for(let t of [-.653,-.236])shell.pin('resin',gray,d*.541,t,.042,.013,.059);
    for(let j=0;j<10;j++)shell.rivet(d*.473,-.676+j*.102,.028,.004);
  }
  shell.flush();
  const A=-.352,B=-.176,C=0,D=.176,E=.352,W=.176;
  const failed=s=>s.failed;
  const rightOff=s=>!s.systems.right.online;
  return rack(mount,mats,.894,1.54,2192,({bay,toggle,guard,knob,lamp,digital,gauge,cap,screw,b,line,rect,text,recess,z})=>{
    // Ground service, inertial reference and crew oxygen.
    bay(-.088,.616,.545,.291,'INERTIAL REFERENCE SYSTEM');
    digital(-.183,.693,.196,.042,s=>'N37 '+(36.812017+(.8845*s.x-.4665*s.z)/1849.8).toFixed(1).padStart(4,'0'),'lcd',.018);
    digital(.018,.693,.177,.042,s=>'W122 '+(21.428467-(.4665*s.x+.8845*s.z)/1471.3).toFixed(1).padStart(4,'0'),'lcd',.018);
    for(let k=0;k<2;k++){
      const x=-.13+.175*k;
      cap(x-.028,.634,.048,.026,'SYS DSPL');
      cap(x+.03,.634,.048,.026,'CLR');
      text(x,.598,k?'RIGHT IRS':'LEFT IRS',.007);
      knob(x,.548,'',.72,.016,0xbbb5ab,['OFF','ALIGN','NAV','ATT']);
      for(let j=0;j<3;j++)lamp(x+(j-1)*.043,.495,['ALIGN','ON DC','FAULT'][j]);
    }
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)
      cap(-.32+j*.031,.622-i*.038,.025,.026,['1','2 / N','3','4 / W','5','6 / E','7','8 / S','9','CLR','0','ENT'][i*3+j],.006);
    knob(.14,.643,'DSPL SEL',.41,.0134,bone,['TEST','TK','PPOS','HDG']);
    toggle(.143,.525,'IRS',true);
    bay(.312,.621,.255,.281,'CREW OXYGEN');
    gauge(.268,.663,.055,'OXYGEN','PSI',2000,s=>1792-s.t*.033);
    guard(.389,.685,'PASS OXY',true);
    lamp(.39,.632,'PASS OXY|ON',false,.054,.021);
    for(let n=0;n<3;n++)toggle(.244+n*.07,.541,['SERVICE','ALT HORN','EXTERIOR'][n],n===0);
    bay(-.398,.614,.077,.288,'TEST',.005);
    for(let j=0;j<5;j++)cap(-.398,.708-j*.045,.044,.027,['BITE','STALL|WARN','OVHT','MACH','VOICE'][j]);
    // Left switch groups. A discontinuity in engine power shows up here
    // independently of the annunciators below the windshield.
    bay(A,.306,W,.313,'FLIGHT CONTROL');
    for(let d of [-1,1]){
      const x=A+d*.043;
      guard(x,.407,d<0?'FLT CONT A':'FLT CONT B');
      lamp(x,.369,'LOW|PRESSURE',d<0?failed:rightOff,.05,.02);
      guard(x,.315,d<0?'SPOILER A':'SPOILER B');
    }
    toggle(A-.039,.238,'YAW DAMPER');
    lamp(A+.039,.263,'FEEL DIFF|PRESS',false,.051);
    lamp(A+.039,.239,'SPEED TRIM|FAIL',false,.051);
    lamp(A+.039,.215,'MACH TRIM|FAIL',false,.051);
    lamp(A+.039,.191,'AUTO SLAT|FAIL',false,.051);
    bay(A,.045,W,.207,'NAVIGATION');
    for(let [i,title] of ['VHF NAV','IRS','FMC','DISPLAYS'].entries()){
      knob(A+(i%2-.5)*.078,.084-Math.floor(i/2)*.086,title,0,.0104,bone,['1','AUTO','2']);
    }
    bay(A,-.287,W,.455,'FUEL');
    for(let d of [-1,1]){
      const x=A+d*.041;
      lamp(x,-.103,'ENG VALVE|CLOSED',d<0?failed:false,.048,.022,'blue');
      lamp(x,-.132,'SPAR VALVE|CLOSED',d<0?failed:false,.048,.022,'blue');
      lamp(x,-.162,'FILTER|BYPASS',false,.048,.022);
      line(x,-.183,x,-.277);line(x,-.277,A,-.277);
      line(x,-.377,x,-.462);line(x,-.315,x,-.277);
    }
    lamp(A,-.207,'VALVE OPEN',false,.046,.017,'blue');
    knob(A,-.255,'',1.568,.015,graphite);
    text(A,-.295,'CROSSFEED',.006);
    for(let i=0;i<2;i++){
      const x=A+(i-.5)*.073;
      lamp(x,-.32,'LOW PRESS',false,.051,.015);toggle(x,-.359,i?'CTR R':'CTR L',false);
    }
    text(A,-.392,'MAIN PUMPS',.0062);
    for(let i=0;i<4;i++){
      const x=A+(i-1.5)*.038;
      lamp(x,-.418,'LOW|PRESS',false,.031,.017);
      toggle(x,-.469,i%2?'FWD':'AFT',true,bone,0);
    }
    // Electrical distribution and AC/DC metering.
    bay(B,.295,W,.335,'ELECTRICAL');
    digital(B,.414,.137,.038,s=>s.systems.dc+'   '+s.systems.ac,'lcd',.015);
    text(B-.044,.443,'DC VOLTS',.0049);text(B+.032,.443,'AC VOLTS',.0049);
    knob(B-.039,.347,'DC',-.69,.011,bone,['BAT','TR1','TR2','APU']);
    knob(B+.039,.347,'AC',.76,.011,bone,['STBY','GEN1','GEN2','APU']);
    guard(B-.042,.256,'BATTERY');
    toggle(B+.039,.256,'CAB UTIL');
    lamp(B,.205,'STANDBY PWR OFF',false,.082);
    guard(B,.158);
    bay(B,.022,W,.209,'BUS TRANSFER');
    for(let d of [-1,1]){
      const x=B+d*.039;
      lamp(x,.077,'DRIVE',false,.057);
      guard(x,.034);
      lamp(x,-.001,'TRANSFER BUS|OFF',false,.056,.021);
      lamp(x,-.027,'SOURCE OFF',d<0?failed:rightOff,.056);
      lamp(x,-.054,'GEN OFF BUS',d<0?failed:rightOff,.056,.017,'blue');
    }
    bay(B,-.161,W,.157,'GENERATORS');
    lamp(B,-.127,'APU GEN OFF BUS',false,.086);
    for(let i=0;i<4;i++)toggle(B+(i-1.5)*.038,-.193,['GEN 1','APU','APU','GEN 2'][i],i===3,bone,0);
    bay(B,-.299,W,.12,'WIPER');
    knob(B,-.308,'',-1.75,.017,0xaaa392,['PARK','INT','LOW','HIGH']);
    bay(B,-.437,W,.154,'GROUND POWER');
    toggle(B-.041,-.466,'GRD PWR',false);
    toggle(B+.038,-.466,'BUS TRANS');
    lamp(B-.04,-.406,'GRD PWR|AVAILABLE',false,.054,.025);
    // APU, signs and interior communications.
    bay(C,.328,W,.268,'AUXILIARY POWER');
    gauge(0,.373,.054,'EGT','°C x 100',10,s=>.25);
    ['MAINT','LOW OIL|PRESSURE','FAULT','OVERSPEED'].forEach((label,i)=>{
      lamp((i%2-.5)*.068,.28-Math.floor(i/2)*.037,label,false,.055,.026);
    });
    bay(C,.113,W,.16,'EMERGENCY LIGHTS');
    guard(0,.123,'ARMED');lamp(0,.071,'NOT ARMED',false,.054);
    bay(C,-.047,W,.16,'PASSENGER SIGNS');
    for(let d of [-1,1])toggle(.041*d,-.025,d<0?'NO SMOKING':'FASTEN BELTS');
    cap(-.038,-.087,.055,.028,'ATTEND'); cap(.038,-.087,.055,.028,'GROUND');
    bay(C,-.214,W,.17,'WINDOW HEAT');
    for(let n=0;n<4;n++){
      const x=(n-1.5)*.038;
      lamp(x,-.167,'OVHT',false,.028,.015);
      lamp(x,-.193,'ON',true,.028,.015,'green');
      toggle(x,-.245,n===0||n===3?'SIDE':'FWD',true,bone,0);
    }
    bay(C,-.407,W,.213,'PROBE HEAT');
    for(let j=0;j<4;j++)for(let d of [-1,1]){
      lamp(.038*d,-.345-.022*j,['PITOT','ELEV PITOT','ALPHA VANE','TEMP PROBE'][j],false,.061,.015);
    }
    toggle(-.039,-.464,'A');toggle(.039,-.464,'B');
    // Hydraulic pumps, anti-ice and cabin doors.
    bay(D,.332,W,.261,'ANTI-ICE');
    for(const d of [-1,1]){
      const x=D+d*.039;
      lamp(x,.419,'VALVE OPEN',false,.058,.018,'blue');
      lamp(x,.39,'COWL ANTI ICE',false,.058,.017);
      lamp(x,.361,'COWL VALVE|OPEN',false,.058,.021,'blue');
      toggle(x,.309,d<0?'ENGINE 1':'ENGINE 2',false);
    }
    toggle(D,.244,'WING',false);
    bay(D,.103,W,.195,'HYDRAULICS');
    for(let n=0;n<4;n++){
      const x=D+(n-1.5)*.038;
      if(n===1||n===2)lamp(x,.153,'OVERHEAT',false,.033,.016);
      lamp(x,.121,'LOW|PRESSURE',n===0?failed:n===3?rightOff:false,.032,.021);
      toggle(x,.065,['ENG 1','ELEC 2','ELEC 1','ENG 2'][n],n!==0,bone,0);
    }
    bay(D,-.145,W,.298,'DOORS');
    ['FWD ENTRY','FWD SERVICE','FWD CARGO','EQUIP','LEFT OVERWING','R OVERWING','AFT CARGO','AFT SERVICE','AFT ENTRY','AIRSTAIR'].forEach((v,k)=>{
      lamp(D+.074*(k%2-.5),-.046-Math.floor(k/2)*.046,v,false,.063,.027,'amber',.00465);
    });
    bay(D,-.404,W,.219,'CABIN PRESSURE');
    gauge(D,-.373,.044,'DIFF','PSI',10,s=>s.systems.pressure);
    lamp(D,-.446,'AUTO FAIL',false,.076);lamp(D,-.476,'ALTN',false,.076);
    // Temperature, bleed circuit and active pressurization set points.
    bay(E,.323,W,.278,'AIR TEMPERATURE');
    gauge(E,.374,.042,'DUCT','°C',60,s=>22+Math.min(5,s.systems.temperature*.125));
    knob(E,.279,'TEMP SOURCE',-.6,.011,0x403d39,['FLT','FWD','AFT']);
    for(let k=0;k<3;k++)knob(E+(k-1)*.05,.213,'',.041*(k-1),.009,gray);
    bay(E,.084,W,.196,'BLEED PRESSURE');
    gauge(E,.102,.048,'DUCT','PSI',80,s=>s.systems.right.online?27+s.n1R*18:0);
    toggle(E-.038,.024,'L RECIRC');toggle(E+.038,.024,'R RECIRC');
    bay(E,-.173,W,.315,'PNEUMATIC');
    for(let d of [-1,1]){
      const x=E+d*.052;
      lamp(x,-.055,'PACK TRIP|OFF',false,.046,.022);
      lamp(x,-.084,'WING BODY|OVERHEAT',false,.046,.022);
      lamp(x,-.112,'BLEED TRIP|OFF',d<0?failed:rightOff,.046,.022);
      toggle(x,-.177,d<0?'PACK L':'PACK R',d>0);
      line(x,-.198,x,-.258);line(x,-.222,E,-.222);
      toggle(x,-.28,d<0?'1':'2',d>0,bone,0);
    }
    toggle(E,-.177,'ISOL',true,bone,0);
    toggle(E,-.28,'APU',false,bone,0);
    text(E,-.31,'BLEED AIR',.006);
    bay(E,-.422,W,.184,'PRESSURIZATION');
    for(let d of [-1,1]){
      const x=E+d*.042;
      text(x,-.367,d<0?'FLT ALT':'LAND ALT',.006);
      digital(x,-.394,.065,.026,d<0?'35000':'   10','display',.013);
      knob(x,-.457,'',d*.973,.014);
    }
    // Front edge. Landing light paddles, ignition and exterior lighting.
    bay(-.284,-.629,.312,.226,'LANDING LIGHTS');
    for(let k=0;k<6;k++){
      const x=-.405+.047*k;
      toggle(x,-.602,['RETR L','RETR R','FIXED L','FIXED R','TURN L','TURN R'][k],k<4,k<4?bone:0x8b8886,0);
      if(k<4)b.block('resin',0xddd8c9,x,-.586,.044,.027,.014,.028,.065,-.34);
      text(x,-.642,k>3?'TURNOFF':'ON',.0052);
    }
    toggle(-.367,-.693,'TAXI',false);toggle(-.272,-.693,'DOME',false);
    toggle(-.181,-.693,'LOGO',true);
    bay(.019,-.629,.294,.226,'ENGINE START');
    for(const d of [-1,1]){
      knob(.019+.069*d,-.592,d<0?'1':'2',.739,.019,bone,['GRD','OFF','CONT','FLT']);
      toggle(.019+.074*d,-.689,d<0?'APU':'IGN',d>0);
    }
    guard(.019,-.668,'TEST',true);
    bay(.303,-.629,.273,.226,'EXTERIOR LIGHTS');
    for(let i=0;i<4;i++)toggle(.209+i*.06,-.607,['POSITION','BEACON','WING','WHEEL'][i],i!==3);
    knob(.22,-.692,'PANEL',.102,.012,graphite);
    toggle(.298,-.692,'STROBE');knob(.382,-.692,'WIPER',-1.736,.013,bone);
    // Divided brackets kept just proud of the paint.
    for(const x of [-.44,-.264,-.088,.088,.264,.44]){
      b.block('coat',0x272b31,x,-.02,.012,.003,.955,.005);
    }
  });
}
