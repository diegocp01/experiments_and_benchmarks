import {caution} from './signals.js';
import {sideCover,duct} from './coaming.js';
import {raisedKeys} from './instruments.js';
import {bezel,turned} from './machining.js';
import {wornPlate,contact} from './patina.js';
import {counters} from './numerals.js';
import {padCover} from './surfaces.js';
import * as T from 'three';
import {Bench,graphite,ink,bone,gray,ash,rubber,silver,group,panel} from './parts.js';
import {canvasMap,mesh,mat,rad,rng} from '../util.js';

// The engraving atlas is specified in metres so legends line up with the
// physical caps, detents, screw heads and captive fasteners in front of it.
export function legends(width,height,res,bg,draw){
  const scale=res/width,rand=rng(19238);
  return canvasMap(res,Math.ceil(scale*height),(c,img)=>{
    c.fillStyle=bg;c.fillRect(0,0,img.width,img.height);
    if(bg!=='transparent'){
      const data=c.getImageData(0,0,img.width,img.height);
      for(let i=0;i<data.data.length;i+=4){
        const g=(rand()+rand()-1)*11;
        data.data[i]+=g;data.data[i+1]+=g;data.data[i+2]+=g;
      }
      c.putImageData(data,0,0);
      const g=c.createLinearGradient(0,0,0,img.height);g.addColorStop(0,'#06081063');g.addColorStop(.3,'#04040806');g.addColorStop(.76,'#bab19a08');g.addColorStop(1,'#05081246');
      c.fillStyle=g;c.fillRect(0,0,img.width,img.height);
    }
    c.translate(img.width/2,img.height/2);c.scale(scale,scale);
    const rect=(x,y,w,h,col,stroke)=>{
      c.fillStyle=col;c.fillRect(x-w/2,-y-h/2,w,h);
      if(stroke){c.strokeStyle=stroke;c.lineWidth=.00074;c.strokeRect(x-w/2,-y-h/2,w,h)}
    };
    const text=(x,y,s,size=.005,col='#e9e5d9',weight=600)=>{
      c.save();c.translate(x,-y);c.scale(.0001,.0001);c.textAlign='center';c.textBaseline='middle';
      c.font=weight+' '+size*1e4+'px Arial';c.fillStyle=col;c.fillText(s,0,0);c.restore();
    };
    function line(x,y,x1,y1,col='#d7d8d7',w=.00048){
      c.beginPath();c.moveTo(x,-y);c.lineTo(x1,-y1);c.strokeStyle=col;c.lineWidth=w;c.stroke();
    }
    function recess(x,y,w,h){
      rect(x,y-.0005,w+.004,h+.005,'#24262c');rect(x,y,w+.002,h+.003,'#777d85');
      rect(x,y,w,h,'#0b0f16');rect(x,y+.001,w-.002,h-.002,'#161a20');
    }
    function dial(x,y,r,n=15){
      c.save();
      const g=c.createRadialGradient(x+.003,-y+.004,0,x+.003,-y+.004,r*1.23);
      g.addColorStop(0,'#0c0e13ff');g.addColorStop(.57,'#08091385');g.addColorStop(1,'#090b1000');
      rect(x+.002,y-.002,r*3,r*3,g);
      for(let i=0;i<n;i++){
        let a=(i/(n-1)-.5)*Math.PI*1.56,d=r*(i%3===0?1:.97);
        line(x+Math.sin(a)*r*.85,y+Math.cos(a)*r*.85,x+Math.sin(a)*d,y+Math.cos(a)*d,'#eeeadbd9',.00072);
      }
      c.restore();
    }
    draw({text,rect,line,dial,recess,c});
    if(bg!=='transparent'&&res>680){
      c.save();c.setTransform(1,0,0,1,0,0);wornPlate(c,img,scale);c.restore();
    }
  });
}
function mcp(root,mats){
  const mount=group(root,0,-.318,-.892,-.115);
  const b=new Bench(mount,mats);
  b.block('rubber',0x191b1f,0,0,-.045,1.59,.134,.095,.06);
  b.block('resin',0x414552,0,0,-.004,1.158,.12,.026,.032);
  const W=1.15,H=.113;
  const cols=[[-.31,'COURSE'],[-.176,'IAS / MACH'],[-.027,'HEADING'],[.119,'ALTITUDE'],[.233,'VERT SPEED'],[.321,'COURSE']];
  const capButtons=[[-.298,'VOR LOC'],[-.246,'APP'],[-.192,'N1'],[-.146,'SPEED'],[-.095,'LVL CHG'],[-.032,'HDG SEL'],[.037,'LNAV'],[.093,'VNAV'],[.154,'ALT HLD'],[.22,'V/S'],[.278,'CMD A'],[.331,'CMD B']];
  const caps=[];
  const engraving=legends(W,H,4096,'#67696b',api=>{
    const {text,rect,line,dial,recess}=api;
    for(const y of [-.054,.054])line(-.57,y,.57,y,y>0?'#0e121675':'#dbd0b857',.00088);
    for(const side of [-1,1]){
      for(const x of [.368,.564])for(const y of [-.048,.048])contact(api,side*x,y,.011,.01);
      for(const x of [.386,.558])line(x*side,-.05,x*side,.05,'#21201e66',.00043);
    }
    for(const x of [-.371,.374]){line(x,-H*.5,x,H*.5,'#17171a',.003);line(x+.002,-H*.5,x+.002,H*.5,'#79797a')}
    for(let side of [-1,1]){
      let x=side*.472;
      for(let j=0;j<3;j++){
        let a=x+(j-1)*.054;
        text(a,.044,['MINS','MODE','BARO'][j],.0061);
        contact(api,a+.003,.011,.026,.022);
        text(a-.019,.033,'−',.006);text(a+.019,.033,'+',.005);
        dial(a,.015,.023);
        text(a,-.011,['RADIO','MAP','STD'][j],.0045);
      }
      for(let j=0;j<6;j++){
        const a=x+(j-2.5)*.0275;
        recess(a,-.033,.024,.019);
        caps.push([a,-.033,.023,.018,.0053]);
        rect(a,-.033,.02,.015,'#272b2e');
        text(a,-.033,['WXR','STA','WPT','ARPT','DATA','POS'][j],.0047);
      }
    }
    for(const [i,[x,name]] of cols.entries()){
      text(x,.048,name,.00615);
      recess(x,.032,i===3||i===4?.078:.066,.021);
      contact(api,x+.003,-.006,.026,.022);
      dial(x,-.002,i===4?.017:.022);
      if(i!==4){
        text(x-.025,-.002,'−',.006);text(x+.025,-.002,'+',.0058);
      }
    }
    text(-.233,.038,'A/T ARM',.0057);text(-.233,.022,'OFF',.0045);
    text(-.357,.011,'F/D',.005);text(.363,.011,'F/D',.005);
    for(const [x,name] of capButtons){
      recess(x,-.036,.039,.023);rect(x,-.036,.035,.018,'#30353b');
      caps.push([x,-.036,.0375,.022,.0061]);
      rect(x,-.030,.018,.0022,'#101115');
      text(x,-.038,name,.00565);
    }
    line(-.119,.004,-.093,.004);line(-.093,.004,-.093,-.019);
    line(.041,.024,.041,-.02);
    text(.063,.012,'BANK',.0044);
    text(.066,.004,'LIMIT',.0044);
    text(.17,.018,'ALT',.0046);
    text(.172,.009,'INTV',.004);
  });
  const plate=panel(mount,0,0,.0097,W,H,0xffffff,engraving);
  plate.material.roughness=.488;plate.material.metalness=.21;
  raisedKeys(mount,b,engraving,W,H,.0097,caps);
  const digits=counters(mount,cols);
  for(const [i,[x]] of cols.entries()){
    const w=i===3||i===4?.081:.069;
    bezel(b,'coat',0x7e7e7c,x,.032,.00984,w,.0246,.0032,
      [[0,-.0006],[.00078,.0012],[.00143,.00135],[.00233,.00022]]);
  }
  for(const x of [-.347,-.122,.065,.195,.354]){
    b.rivet(x,-.049,.0098,.00328);
    if(x!==.195)b.rivet(x,.048,.0098,.00328);
  }
  for(const x of [-.372,.373]){
    b.block('rubber',0x171c21,x,0,.0104,.0024,.112,.002);
    b.block('alloy',0x978c7f,x+.0016,0,.0104,.00091,.112,.0023);
  }
  for(const [i,[x]] of cols.entries()){
    if(i===4){
      b.block('resin',ink,x,-.002,.012,.023,.038,.005,.1);
      b.pin('resin',0xbcb7ab,x,-.002,.019,.014,.016,2,24);
      for(let k=-4;k<=4;k++)b.pin('rubber',graphite,x,-.002+k*.0023,.032-Math.abs(k)*.00071,.0006,.016,2,8);
    }else b.knob(x,-.002,.01,i===5?.012:.014,i===2?0xb2a595:0xb4b2aa,i*.693);
  }
  for(const side of [-1,1]){
    for(let j=0;j<3;j++)b.knob(side*.472+(j-1)*.054,.015,.01,.013,0xb9b6b2,j*2.29);
    for(let x of [.368,.564])for(let y of [-.048,.048])b.rivet(x*side,y,.0109,.0037);
    for(let j=0;j<6;j++)b.block('rubber',0x1a2028,side*.472+(j-2.5)*.0275,-.044,.011,.022,.002,.003);
  }
  const modeBars=new Map();
  for(const [x,label] of capButtons){
    b.block('rubber',0x1c2023,x,-.047,.011,.038,.002,.003);
    if(['APP','SPEED','HDG SEL','V/S'].includes(label)){
      const lamp=mesh(mount,new T.BoxGeometry(.017,.00191,.00076),new T.MeshBasicMaterial({color:0x78f3a1}),x,-.0297,.01613,false);
      lamp.name=label+' mode';modeBars.set(label,lamp);
    }
  }
  for(const x of [-.357,.36,-.233]){
    b.pin('rubber',ink,x,-.002,.011,.0088,.0036,0,16);
    b.pin('alloy',0xbfbcb5,x,-.002,.014,.0078,.005,0,6,.88);
    b.pin('rubber',0x222329,x,-.002,.016,.0059,.002,0,16,.818);
    b.link('alloy',0xc3c0b7,[x,-.002,.015],[x,.006,.026],.0026,.0029);
    b.link('resin',bone,[x,.005,.025],[x,.011,.034],.0042,.0052);
    b.link('coat',0xe1d8cd,[x,.011,.034],[x,.0118,.0356],.0052,.0045);

  }
  for(const x of [-.632,.632]){
    b.block('resin',graphite,x,0,.002,.102,.081,.018,.1);
    for(const i of [-1,1]){
      b.block('rubber',ink,x+i*.021,0,.011,.04,.042,.006,.07);
      bezel(b,'coat',0x3c3b39,x+i*.021,0,.0143,.0415,.042,.0046,
        [[0,-.0018],[.001,.0011],[.0022,.002],[.00295,.00011]]);
    }
    for(const a of [-1,1])for(let y of [-.033,.033])b.rivet(x+a*.042,y,.011);
  }
  b.flush();
  const alert=canvasMap(512,224,(c)=>{
    for(let i=0;i<2;i++){
      c.save();c.translate(256*i,0);
      const glass=c.createRadialGradient(121,100,12,129,115,153);
      glass.addColorStop(0,i?'#ffbf49':'#fc6745');
      glass.addColorStop(.69,i?'#fba032':'#e7472f');
      glass.addColorStop(1,i?'#99420d':'#8e1d16');
      c.fillStyle='#251813';c.fillRect(0,0,256,224);
      c.fillStyle=glass;c.fillRect(9,10,238,201);
      c.fillStyle='#ffe2c05b';c.fillRect(12,11,231,5);
      c.fillStyle='#45100948';c.fillRect(13,201,231,8);c.restore();
      c.textAlign='center';c.font='bold 46px Arial';c.fillStyle='#26130c';
      c.fillText(i?'MASTER':'ENG',125+i*256,98);
      c.fillText(i?'CAUTION':'FAIL',125+i*256,157);
    }
  });
  const ann=panel(mount,-.632,0,.0146,.082,.037,0xffffff,alert,true);
  const ann2=panel(mount,.632,0,.0146,.082,.037,0xffffff,alert,true);ann2.material=ann.material;
  let last=-1;
  return s=>{
    ann.material.color.setScalar(.156+2.18*caution(s));
    for(const [name,bar] of modeBars){
      bar.visible=!s.failed&&s.touchTime===null&&(
        name==='APP'?s.localizer:name==='SPEED'?s.flare<.5:!s.localizer
      );
    }
    if(Math.abs(last-s.t)<.075)return;last=s.t;
    const course=(Math.round(284+(s.failed?s.heading:s.targetBank+s.heading)/rad)%360+360)%360;
    const numbers=['284',String(Math.round(1.944*s.targetSpeed)),String(course||360).padStart(3,'0'),'00000',s.failed||s.touchTime!==null?'':String(Math.round(s.targetVy*1.9685)*100),'284'];
    digits(numbers);
  };
}
export function glareshield(root,mats){
  const b=new Bench(root,mats);
  const recall=[];
  padCover(root,mats);
  b.block('rubber',0x12161c,0,-.369,-.936,1.58,.019,.089,.08);
  b.block('resin',0x302f32,0,-.265,-1.297,1.66,.151,.105,.057);
  for(let side of [-1,1]){
    recall.push(sideCover(root,b,mats,side));
    duct(b,side);
    b.block('resin',graphite,.958*side,-.326,-1.025,.38,.14,.39,.086,0,-.36*side,-.16*side);
    // Windshield defrost ducts recessed into the stitched pad.
    b.block('rubber',ink,side*.431,-.2218,-1.184,.504,.004,.042,.084);
    b.block('alloy',0x6a6865,side*.431,-.2198,-1.164,.503,.002,.0015);
    for(let k=0;k<42;k++)b.block('resin',0x41454c,side*(.185+k*.012),-.2184,-1.183,.005,.0045,.037,.069,0,0,.35*side);
    for(const x of [.148,.716]){
      b.pin('rubber',ink,side*x,-.222,-1.188,.0148,.003,1,24);
      b.pin('alloy',0x646568,side*x,-.22,-1.188,.0113,.004,1,24,.904);
      b.block('rubber',ink,side*x,-.2164,-1.188,.014,.001,.002,.02,0,.621*side);
    }
    b.block('rubber',0x11141a,side*.693,-.2211,-1.022,.071,.0033,.098,.035);
    for(let j=0;j<9;j++)b.block('resin',0x515256,side*.693,-.2178,-1.064+j*.0104,.064,.003,.004,.093,.45,0,0);
    b.pin('rubber',rubber,.902*side,-.24,-1.066,.036,.006,1,32);
    for(let j=-4;j<=4;j++)b.block('resin',ink,.902*side+j*.005,-.236,-1.067,.003,.002,.04);
  }
  b.flush();
  const update=mcp(root,mats);
  return s=>{update(s);for(const panel of recall)panel(s)};
}
