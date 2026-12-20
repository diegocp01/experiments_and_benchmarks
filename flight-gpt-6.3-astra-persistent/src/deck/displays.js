import * as T from 'three';
import {rad,sat,canvasMap} from '../util.js';
import {RUNWAY,ALTERNATE,toThreshold,thresholdRange} from '../flight/constants.js';
const white='#f4f6f3',cyan='#52d9f5',green='#49f19b',yellow='#ffd13a',alert='#ff9736',magenta='#fc60ee',dark='#050a10',tape='#293649';
const nm=1/1852,kt=1.943844,ft=3.28084;
const three=v=>String((Math.round(v)%360+360)%360).padStart(3,'0');
function txt(c,string,x,y,size=16,color=white,align='center',weight=500){
  c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px Menlo,monospace';c.fillStyle=color;c.fillText(string,x,y);
}
function line(c,color,width,...p){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.stroke();
}
function rect(c,x,y,w,h,color,stroke){
  c.fillStyle=color;c.fillRect(x,y,w,h);if(stroke){c.lineWidth=1.5;c.strokeStyle=stroke;c.strokeRect(x,y,w,h)}
}
function arc(c,x,y,r,col,w=2,a=0,b=Math.PI*2){
  c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=w;c.strokeStyle=col;c.stroke();
}
function mask(c,x,y,w,h,r=0){
  c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();
}
function center(c,x,y,rot=0){c.save();c.translate(x,y);c.rotate(rot)}
function base(c){
  rect(c,0,0,512,512,dark);
  c.shadowBlur=0;c.lineJoin='round';
}
function horizon(c,s,standby=false){
  mask(c,104,72,288,300,76);
  center(c,248,222,-s.bank);
  c.translate(0,s.pitch/rad*5.4);
  const g=c.createLinearGradient(0,-175,0,0);
  g.addColorStop(0,'#083989');g.addColorStop(1,'#478bd2');
  rect(c,-500,-600,1000,600,g);
  rect(c,-500,0,1000,600,'#8c583a');
  line(c,white,2,-400,0,400,0);
  for(let q=-12;q<=12;q++){
    if(q===0)continue;
    let a=13.5*q,w=q%4===0?54:q%2===0?29:13;
    line(c,white,1.85,-w,a,w,a);
    if(!(q%4)) {
      txt(c,Math.abs(q*2.5),-72,a,15);
      txt(c,Math.abs(q*2.5),72,a,15);
    }
  }
  c.restore();c.restore();
  center(c,248,222);
  for(let a of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){
    center(c,0,0,a*rad);line(c,white,2,0,-127,0,-(a%30===0?143:134));c.restore();
  }
  center(c,0,0,-s.bank);line(c,white,2,0,-126,-7,-114,7,-114,0,-126);
  line(c,white,3,-9+s.beta*235,-109,9+s.beta*235,-109);
  c.restore();
  if(!standby&&s.touchTime===null){
    const fdX=Math.max(-75,Math.min(75,(s.targetBank-s.bank)*255)),fdY=Math.max(-72,Math.min(72,(s.pitch-s.targetPitch)*399));
    line(c,magenta,3,fdX,-78,fdX,78);
    line(c,magenta,3,-100,fdY,100,fdY);
  }
  for(let d of [-1,1]){
    line(c,dark,10,d*109,0,d*52,0,d*52,16);
    line(c,yellow,4,d*109,0,d*52,0,d*52,16);
  }
  rect(c,-4,-4,8,8,dark,yellow);c.restore();
}
function pfd(c,s,standby=false){
  base(c);
  const speed=kt*s.ias,alt=Math.round((s.y+3.5)*ft/10)*10,heading=284+s.heading/rad;
  rect(c,100,7,299,37,'#111d24');
  line(c,'#666e79',1,196,9,196,41);line(c,'#666e79',1,291,9,291,41);
  txt(c,s.failed?'MAN':'SPD',148,25,20,green);
  txt(c,s.touchTime!==null?'ROLLOUT':s.failed?'':'HDG',246,25,20,green);
  txt(c,s.failed?'':'G/S',344,25,20,green);
  txt(c,standby?'STBY':s.failed?'':'FD',248,55,16,green);
  horizon(c,s,standby);
  for(const side of [0,1]){
    let x=side?410:15,y=223,w=68;
    mask(c,x,67,w,313);
    rect(c,x,66,w,317,tape);
    const curr=side?alt:speed,inc=side?100:10,spacing=side?44:40;
    for(let n=Math.floor(curr/inc)-6;n<=Math.ceil(curr/inc)+6;n++){
      if(n<0)continue;
      const v=n*inc,yy=y+(curr-v)*spacing/inc;
      if(side===0){
        line(c,white,1.5,x+56,yy,x+68,yy);
        line(c,white,1,x+63,yy-20,x+68,yy-20);
        if(n%2===0)txt(c,v,x+51,yy,18,white,'right');
        if(v<126&&s.y>18)rect(c,x+63,yy,5,40,v<102?'#fc4633':alert);
      }else{
        line(c,white,1.5,x,yy,x+12,yy);
        if(n%2===0)txt(c,v,x+66,yy,19,white,'right');
      }
    }
    if(!side){
      const goal=y+(speed-s.targetSpeed*kt)*4;
      line(c,magenta,3,83,goal,68,goal-7,68,goal+7,83,goal);
      const accel=(s.ax*s.vx+s.ay*s.vy+s.az*s.vz)/Math.max(10,s.groundSpeed);
      const trend=Math.min(112,Math.max(-112,-accel*kt*40));
      if(Math.abs(trend)>21&&s.touchTime===null){
        const d=Math.sign(trend),tip=y+trend;
        line(c,green,2.5,79,y,79,tip,74,tip-8*d,79,tip,83,tip-8*d);
      }
    }
    c.restore();
    rect(c,x-4,y-18,w+8,36,'#071015',white);
    txt(c,Math.round(curr),x+34,y,side?25:29,green,'center',600);
  }
  txt(c,Math.round(s.targetSpeed*kt),53,48,23,magenta);
  txt(c,'  0',447,48,22,magenta);
  txt(c,'29.92',444,404,19,cyan);
  txt(c,'IN',486,406,13,cyan);
  txt(c,'VREF',35,398,16,green);txt(c,'139',72,398,17,green);
  const radio=Math.max(0,s.radioHeight*ft);
  if(radio<2500){
    rect(c,205,323,86,31,dark);
    txt(c,Math.round(radio/(radio>100?5:1))*(radio>100?5:1),248,340,24,radio<100?yellow:green);
  }
  for(let a=-2;a<=2;a++){
    arc(c,248+a*40,389,3.3,white,1.2);
    arc(c,398,222+a*44,3,white,1.25);
  }
  const glide=222+Math.max(-90,Math.min(90,s.glideError*5));
  const loc=248-Math.max(-84,Math.min(84,s.crossTrack/Math.max(8,Math.abs(toThreshold(s))*.012)*44));
  line(c,magenta,2.5,loc,381,loc+6,389,loc,397,loc-6,389,loc,381);
  line(c,magenta,2,398,glide-7,403,glide,398,glide+7,393,glide,398,glide-7);
  rect(c,482,90,22,266,tape);
  for(let q of [-2,-1,0,1,2])line(c,white,1.4,482,223-q*50,490,223-q*50);
  const vs=s.vy*196.85,dy=Math.min(116,Math.max(-116,vs*.051));
  line(c,green,3,482,223-dy,506,223);
  txt(c,Math.round(Math.abs(vs)/50)*50,506,vs<0?370:74,13,green,'right');
  mask(c,83,411,319,99);
  center(c,248,624);
  arc(c,0,0,181,white,1.5);
  for(let q=Math.floor(heading/5)-7;q<=Math.floor(heading/5)+7;q++){
    center(c,0,0,(q*5-heading)*rad*1.86);
    line(c,white,2,0,-181,0,q%2===0?-166:-173);
    if(q%2===0)txt(c,three(q*5).slice(0,2),0,-151,21);
    c.restore();
  }
  c.restore();c.restore();
  rect(c,213,413,70,34,dark,white);txt(c,three(heading),248,430,25,green);
  txt(c,'MAG',312,431,15,green);txt(c,'SFO',18,454,17,cyan,'left');txt(c,s.runway,18,480,22,white,'left');
  if(s.stall>.25)txt(c,'STALL',248,154,25,'#ff4334');
}
function navigation(c,s){
  base(c);
  const track=s.groundSpeed>6?s.track:s.heading;
  const heading=284+track/rad;
  const range=s.z>4600?6:s.z>1300?3:2;
  const sc=335/(range*1852);
  const fldX=-s.x*sc,fldZ=-s.z*sc,angle=-track;
  mask(c,0,65,512,447);center(c,256,444);
  for(const q of [1,2,3,4]){
    const r=q*84;
    arc(c,0,0,r,q===4?white:'#858d99',q===4?2:1.1,3.1416,6.2832);
    if(q<4)txt(c,(range*q/4).toFixed(1),-r*.58,-r*.8,14,'#c2c4c6');
  }
  for(let q=Math.floor(heading/5)-9;q<=Math.floor(heading/5)+9;q++){
    center(c,0,0,(q*5-heading)*rad);
    line(c,white,2,0,-336,0,q%2===0?-353:-344);
    if(q%2===0)txt(c,three(q*5).slice(0,2),0,-369,19);
    c.restore();
  }
  const bug=s.heading-track;
  center(c,0,0,bug);
  line(c,white,2,0,-338,-8,-353,8,-353,0,-338);c.restore();
  center(c,0,0,angle);
  // Two real pavement centerlines in the same frame as the localizer.
  for(const {x,z,id,length:len,width,displacement} of [RUNWAY,ALTERNATE]){
    const u=fldX+x*sc,v=fldZ+z*sc,w=Math.max(3,width*sc);
    let active=s.runway===id;
    c.setLineDash([10,8]);line(c,active?green:'#657ea2',active?2:1,u,v,u,v+17000*sc);c.setLineDash([]);
    rect(c,u-w/2,v-len*sc,w,len*sc,'#3c4654',active?white:'#8393a9');
    txt(c,id,u+(x?-24:24),v+9,16,active?green:'#a0a1b1');
    if(active&&toThreshold(s)>0){
      const intercept=Math.min(toThreshold(s)*.51,1650),target=v-displacement*sc;
      line(c,magenta,2.3,0,0,u,target+intercept*sc,u,target);
    }
  }
  if(s.z<5000)for(let z of [-1494,-1722])line(c,'#7b8a9a',3,fldX-1720*sc,fldZ+z*sc,fldX+952*sc,fldZ+z*sc);
  c.restore();
  line(c,white,1.5,0,-334,0,-35);
  center(c,0,0,bug);
  line(c,white,3,0,-25,-11,9,0,5,11,9,0,-25);c.restore();
  c.restore();c.restore();
  rect(c,217,11,78,34,dark,white);txt(c,three(heading),256,28,25,green);
  txt(c,'TRK',187,29,16,green);txt(c,'MAG',325,29,16,green);
  txt(c,'GS '+Math.round(s.groundSpeed*kt),12,23,19,white,'left');
  txt(c,'TAS '+Math.round(s.speed*kt),12,46,17,cyan,'left');
  const windFrom=Math.atan2(-s.wind.x,s.wind.z);
  txt(c,three(284+windFrom/rad)+'°/'+Math.round(kt*Math.hypot(s.wind.x,s.wind.z)),12,76,17,white,'left');
  center(c,40,112,windFrom-track);
  line(c,white,2,0,-19,0,19,-7,9,0,19,7,9);c.restore();
  txt(c,'RANGE',499,98,14,cyan,'right');txt(c,range+' NM',499,120,18,white,'right');
  txt(c,'SFO '+s.runway,501,23,20,magenta,'right');
  txt(c,(thresholdRange(s)*nm).toFixed(2)+' NM',500,47,18,white,'right');
  txt(c,'WPT',12,453,15,cyan,'left');txt(c,'SFO',12,476,19,green,'left');
  txt(c,'VOR  1',498,453,15,cyan,'right');txt(c,'115.80',498,478,18,green,'right');
}
function gauge(c,x,y,value,lo,hi,r,col){
  const a=-Math.PI,b=.38,p=a+(b-a)*sat((value-lo)/(hi-lo));
  c.beginPath();c.moveTo(x,y);c.arc(x,y,r,a,p);c.closePath();c.fillStyle='#303c49';c.fill();
  arc(c,x,y,r,white,2,a,b);arc(c,x,y,r,'#ff6843',4,b-.18,b);
  for(let i=0;i<9;i++){
    const t=a+(b-a)*i/8,cs=Math.cos(t),sn=Math.sin(t);
    line(c,white,1.3,x+cs*r,y+sn*r,x+cs*(r-6),y+sn*(r-6));
  }
  line(c,col,3,x,y,x+Math.cos(p)*(r+2),y+Math.sin(p)*(r+2));
  rect(c,x-12,y-12,66,31,dark,'#a9bdce');
  txt(c,hi>500?Math.round(value):value.toFixed(1),x+48,y+4,22,col,'right');
}
function engines(c,s){
  base(c);
  const systems=s.systems;
  txt(c,'TAT   +'+Math.round(systems.temperature)+'°C',16,24,17,white,'left');txt(c,'CONT',299,22,18,green,'right');
  for(let i=0;i<2;i++){
    const e=i?systems.right:systems.left;
    const n=i?s.n1R:s.n1L,off=e.isolated,x=77+i*159,t=e.egt;
    gauge(c,x,121,n*100,0,110,52,off?alert:green);
    gauge(c,x,230,t,0,950,52,off?alert:green);
    for(const [j,v] of [e.n2.toFixed(1),e.flow.toFixed(2),Math.round(e.oil),e.vibration.toFixed(1)].entries())
      txt(c,v,x,291+j*40,23,off?alert:green);
  }
  for(const [i,label] of ['N1','EGT','N2','FF','OIL','VIB'].entries())txt(c,label,153,[102,209,292,332,372,412][i],16,cyan);
  line(c,'#39434b',1,310,6,310,506);
  txt(c,'GEAR',407,28,17,cyan);
  for(let i=0;i<3;i++){
    const w=s.wheels[i],x=402+(i===2?0:i?40:-40),y=i===2?57:86;
    const color=s.gear===1?green:s.gear>0?alert:'#5c606a';
    line(c,color,2,x-10,y-6,x+10,y-6,x,y+10,x-10,y-6);
    if(w.contact)rect(c,x-9,y+14,18,4,green);
  }
  txt(c,'FLAPS',403,132,16,cyan);
  txt(c,Math.round(s.flaps*30)+'°',402,164,25,green);
  rect(c,343,187,123,4,'#586170');rect(c,343,187,123*s.flaps,4,green);
  txt(c,'SPEED BRAKE',406,230,15,cyan);
  txt(c,s.spoilers>.3?'UP':'ARMED',407,255,20,green);
  if(s.failed){
    rect(c,329,305,162,31,alert);
    txt(c,'ENG 1 FAIL',410,321,20,dark,'center',650);
    txt(c,'L   THRUST',336,367,18,alert,'left');
    txt(c,'L   BLEED',336,397,18,alert,'left');
  }
  txt(c,'FUEL   KG',16,472,17,cyan,'left');txt(c,Math.round(systems.fuel),249,472,22,green);
  if(s.brakes>.2)txt(c,'BRAKE',408,472,19,green);
}
export function screens(){
  const P=canvasMap(512,512,()=>{}),N=canvasMap(512,512,()=>{}),E=canvasMap(512,512,()=>{});
  const S=canvasMap(384,384,()=>{});
  const displays=[[P,pfd],[N,navigation],[E,engines],[S,(c,s)=>{
    c.save();c.scale(.75,.75);pfd(c,s,true);c.restore();
  }]];
  let time=-1;
  return {P,N,E,S,paint(s){
    if(Math.abs(s.t-time)<1/28)return;
    time=s.t;
    for(const [tex,fn] of displays){fn(tex.image.getContext('2d'),s);tex.needsUpdate=true}
  }};
}
