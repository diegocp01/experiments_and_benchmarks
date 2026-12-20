import * as T from 'three';
import {canvasMap,rad} from '../util.js';
import {group,panel,Bench,graphite,silver,ink,rubber} from './parts.js';
import {legends} from './glareshield.js';

// Both clock faces share a movement. The elapsed timer starts on the strike.
// Rotation is derived directly from simulation time, so pause and replay agree.
export function clocks(face,b){
  const tex=canvasMap(512,512,c=>{
    c.fillStyle='#151a1e';c.fillRect(0,0,512,512);
    const grad=c.createRadialGradient(236,385,73,256,256,260);
    grad.addColorStop(0,'#20242a');grad.addColorStop(.74,'#101317');grad.addColorStop(1,'#080a10');
    c.fillStyle=grad;c.fillRect(0,0,512,512);
    c.translate(256,256);c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle='#454854';c.lineWidth=5;c.beginPath();c.arc(0,0,246,0,Math.PI*2);c.stroke();
    for(let i=0;i<60;i++){
      c.save();c.rotate(i*Math.PI/30);
      c.fillStyle=i%5?'#aaa997':'#f7ead3';
      c.fillRect(i%5?-1.5:-3,-231,i%5?3:6,i%5?10:21);
      c.restore();
      if(i%5===0){
        c.font='500 34px Arial';c.fillStyle='#e7e5d3';
        c.fillText(String(i/5||12),Math.sin(i*Math.PI/30)*181,-Math.cos(i*Math.PI/30)*181);
      }
    }
    c.font='600 20px Arial';c.fillStyle='#9eada4';c.fillText('UTC',0,-107);
    c.fillText('CHRONO',0,135);
    c.strokeStyle='#93998b';c.strokeRect(-89,46,178,64);
    c.fillStyle='#080c0b';c.fillRect(-88,47,176,62);
  });
  const elapsed=canvasMap(256,84,()=>{});
  const hands=[];
  for(const side of [-1,1]){
    const cx=.909*side;
    b.block('resin',0x242b32,cx,.035,.006,.145,.194,.02,.034);
    b.pin('alloy',0x474a4d,cx,.045,.018,.061,.014,0,56);
    b.pin('rubber',0x101319,cx,.045,.024,.058,.006,0,56);
    const faceplate=panel(face,cx,.045,.0272,.108,.108,0xffffff,tex,true);
    faceplate.material.color.setScalar(.752);
    panel(face,cx,.0286,.02753,.036,.012,0xffffff,elapsed,true);
    for(const a of [-1,1])for(const r of [-1,1])b.rivet(cx+a*.06,.045+r*.062,.017);
    for(const side2 of [-1,1]){
      const x=cx+side2*.046;
      b.pin('resin',graphite,x,-.027,.023,.01,.019,0,18);
      b.pin('alloy',0x85878b,x,-.027,.034,.006,.002,0,18);
    }
    const labels=legends(.072,.021,256,'#222830',({text})=>text(0,0,'SET      ET     RST',.0057));
    panel(face,cx,-.027,.0167,.066,.018,0xffffff,labels);
    for(let i=0;i<3;i++){
      const axis=group(face,cx,.045,.028+i*.00062);
      const h=new Bench(axis,b.mats);
      const len=[.027,.04,.045][i],w=[.0038,.00243,.00121][i];
      h.block('flat',i===2?0xff9345:0xe4dccc,0,len*.41,0,w,len,.0005);
      h.flush(false);hands.push(axis);
    }
    b.pin('alloy',silver,cx,.045,.031,.0034,.0015,0,16);
    b.pin('resin',0x1a1f25,cx,.045,.03185,.0023,.0007,0,16);
  }
  let last=-1;
  return s=>{
    const seconds=s.t+23*3600+53*60+42;
    hands.forEach((g,i)=>g.rotation.z=-Math.PI*2*seconds/[43200,3600,60][i%3]);
    const now=Math.floor(Math.max(0,s.t-18));
    if(now===last)return;last=now;
    const c=elapsed.image.getContext('2d');
    c.fillStyle='#060a0b';c.fillRect(0,0,256,84);
    c.font='600 67px Menlo, monospace';c.fillStyle='#b4e0aa';c.textAlign='center';c.textBaseline='middle';
    c.fillText(String(Math.floor(now/60)).padStart(2,'0')+':'+String(now%60).padStart(2,'0'),128,42);
    elapsed.needsUpdate=true;
  };
}
export function compass(root,mats){
  const base=group(root,0,.211,-1.103,-.088);
  const b=new Bench(base,mats);
  b.strut('resin',0x47474a,[0,-.039,-.015],[0,.169,.04],.059,.036);
  b.block('rubber',0x121316,0,0,0,.133,.094,.092,.094);
  b.block('resin',0x25262b,0,0,.045,.13,.086,.013,.039);
  b.block('rubber',0x0b0d10,0,.002,.052,.096,.053,.009,.076);
  for(const sign of [-1,1]){
    b.block('alloy',0x313339,sign*.074,0,-.011,.031,.045,.059,.05);
    for(const t of [-1,1])b.rivet(sign*.056,t*.033,.051,.0037);
  }
  const tape=canvasMap(484,225,c=>{});
  panel(base,0,.002,.057,.09,.042,0xffffff,tape,true);
  b.block('lit',0xff9e4d,0,.002,.0575,.0008,.038,.00043);
  b.block('rubber',0x16181c,0,-.056,.018,.111,.028,.033,.09);
  const plate=legends(.099,.019,365,'#b9a586',({text})=>{
    text(0,.004,'FOR    N     30    60     E    120',.005,'#211d18');
    text(0,-.004,'STEER  002   29    59    91    119',.0043,'#211d18');
  });
  panel(base,0,-.056,.035,.098,.019,0xffffff,plate);b.flush();
  let last=-1;
  return s=>{
    const hdg=284+s.heading/rad;
    if(Math.abs(hdg-last)<.071)return;last=hdg;
    const c=tape.image.getContext('2d');
    c.fillStyle='#101319';c.fillRect(0,0,484,225);
    c.textAlign='center';c.font='600 71px Menlo, monospace';c.fillStyle='#ece4ca';
    for(let q=Math.floor(hdg/5)-5;q<=Math.floor(hdg/5)+5;q++){
      const x=242-(q*5-hdg)*12,f=((q*5)%360+360)%360;
      c.fillRect(x-3,53,6,q%2===0?40:23);
      if(q%2===0)c.fillText(f%90===0?['N','E','S','W'][f/90]:String(f/10),x,166);
    }
    const g=c.createLinearGradient(0,0,484,0);
    g.addColorStop(0,'#08090aea');g.addColorStop(.22,'#08090a17');g.addColorStop(.74,'#08090a17');g.addColorStop(1,'#08090aea');
    c.fillStyle=g;c.fillRect(0,0,484,225);tape.needsUpdate=true;
  };
}
