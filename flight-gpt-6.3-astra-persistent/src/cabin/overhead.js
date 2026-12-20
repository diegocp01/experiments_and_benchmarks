import * as T from 'three';
import { Parts } from './meshes.js';
import { printed } from './trim.js';
import { seatZ, pitch } from './seats.js';
import {firstRow,lastRow} from '../stations.js';

const TAU=Math.PI*2;
const grey=0xbab7b0,ivory=0xd4d2cd,frame=0x6f6b64;
function litLabel(w,h,paint) {
  const mat=printed(w,h,paint);
  const led=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:mat.map});
  led.userData.cast=false;
  return led;
}

function safetySigns(c,w,h) {
  c.fillStyle='#2a2929';c.fillRect(0,0,w,h);
  const warm='#ffca81',red='#fb7043';
  const glow=c.createRadialGradient(w*.43,h/2,8,w*.43,h/2,276);
  glow.addColorStop(0,'#6b4b37');glow.addColorStop(1,'#1e2023');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  c.lineCap='round';c.lineJoin='round';
  const line=(col,width,...xy)=>{
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();
    c.moveTo(xy[0],xy[1]);
    for(let j=2;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1]);
    c.stroke();
  };
  c.shadowColor='#fda54a';c.shadowBlur=12;
  line(warm,32,27,97,77,97);line(warm,32,172,97,219,97);
  line(warm,9,66,71,105,71,105,124,66,124,66,71);
  line(warm,7,169,81,131,81,131,113,169,113);
  c.fillStyle=warm;c.fillRect(140,90,32,13);
  c.strokeStyle=red;c.lineWidth=12;
  c.beginPath();c.arc(388,96,70,0,TAU);c.stroke();
  line('#ffe6be',14,348,111,414,111);
  line('#ffe6be',8,427,107,427,115);
  line('#ffe6be',6,428,89,414,78,417,61,406,54);
  line(red,13,338,46,438,146);
}
function speaker(c,w,h) {
  const shade=c.createRadialGradient(128,128,81,128,128,128);
  shade.addColorStop(0,'#c3c0b8');shade.addColorStop(.83,'#c3c0bc');
  shade.addColorStop(.89,'#a09d98');shade.addColorStop(.93,'#dedcd2');shade.addColorStop(1,'#bbb8b2');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  for(let i=-12;i<=12;i++)for(let j=-11;j<=11;j++) {
    const x=i*9.7+(j&1)*4.8,y=j*8.4;
    if(x*x+y*y>9600)continue;
    c.fillStyle='#dddcd7';c.beginPath();c.arc(128+x,129+y,2.9,0,TAU);c.fill();
    c.fillStyle='#38373a';c.beginPath();c.arc(128+x,128+y,2.7,0,TAU);c.fill();
  }
}

function fittings(c,w,h) {
  c.fillStyle='#c9c6bc';c.fillRect(0,0,w,h);
  c.strokeStyle='#393837';c.lineWidth=10;c.lineCap='round';c.lineJoin='round';
  const line=(...points)=>{
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.stroke();
  };
  // Reading lamp and cabin attendant pushbuttons.
  c.beginPath();c.arc(128,118,36,Math.PI*.29,Math.PI*.71,true);
  c.lineTo(112,168);c.lineTo(144,168);c.closePath();c.stroke();
  line(116,184,140,184);line(122,197,134,197);
  for(let i=-3;i<=3;i++) {
    const x=Math.sin(i*.599),y=-Math.cos(i*.599);
    line(128+x*55,117+y*55,128+x*72,117+y*72);
  }
  c.fillStyle='#444340';c.beginPath();c.arc(386,68,21,0,TAU);c.fill();
  line(348,157,348,123,361,100,406,100,426,128,446,112);
  line(369,105,369,170,359,207,408,207,398,170,398,105);
  line(431,88,459,88);line(450,75,463,63);line(456,102,469,116);
  // Three recessed LED wells behind a prismatic lens and its brass bezel.
  const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
  disc(640,128,128,'#4a4339');
  disc(640,128,123,'#eae1d0');
  disc(640,128,115,'#8f897d');
  for(let i=0;i<3;i++) {
    const a=i*TAU/3,x=640+55*Math.sin(a),y=128-55*Math.cos(a);
    const ring=c.createRadialGradient(x-8,y+5,6,x,y,47);
    ring.addColorStop(0,'#faf1c6');ring.addColorStop(.31,'#ddc9a6');
    ring.addColorStop(.46,'#857561');ring.addColorStop(.7,'#f1ebd5');ring.addColorStop(1,'#554d47');
    disc(x,y,46,ring);
    for(let k=0;k<12;k++) {
      c.strokeStyle=k%2?'#fffcf459':'#372e2839';c.lineWidth=2;
      c.beginPath();c.arc(x,y,19+k*2.2,0,TAU);c.stroke();
    }
    disc(x-5,y-8,5,'#fffeeb');
  }
  disc(896,128,128,'#241f1b');
  for(let j=-10;j<=10;j++)for(let i=-10;i<=10;i++) {
    const x=i*12+(j&1)*6,y=j*11;
    if(x*x+y*y>12300)continue;
    disc(896+x,128+y,4,'#535250');disc(896+x,126+y,4,'#09090a');
  }
}
function badge(g,id) {
  const attr=g.attributes.uv;
  for(let i=0;i<attr.count;i++)attr.setX(i,(id+.004+attr.getX(i)*.992)*.25);
  return g;
}

function unit(side,m,sign,grille,details,detailed) {
  const parts=new Parts(!detailed),cx=1.114*side;
  parts.box(m.mould,0x7d7c78,cx,1.055,0,.659,.026,.205,.013);
  parts.box(m.mould,0xc8c6c0,cx,1.049,0,.651,.028,.199,.013);
  const plaque=(mat,w,h,x,y,z,rot=0,k=1)=>parts.face(mat,new T.PlaneGeometry(w,h),0xffffff,x*side,y,z,Math.PI/2,0,rot,1,1,k);
  parts.box(m.mould,frame,1.331*side,1.033,-.041,.16,.009,.065,.004);
  plaque(sign,.151,.055,1.331,1.0279,-.041,0,1.85);
  if(detailed) {
    plaque(grille,.091,.091,1.366,1.0347,.043);
    for(const s of [-1,1]) {
      parts.box(m.mould,0x90908b,1.113*side,1.036,s*.095,.629,.006,.0014);
      parts.box(m.mould,frame,1.218*side,1.035,s*.05,.0016,.002,.093);
      for(const x of [.821,1.421]) {
        parts.face(m.mould,new T.CylinderGeometry(.0044,.0044,.002,12),0x85847f,x*side,1.034,s*.079);
        parts.box(m.mould,0x434447,x*side,1.0326,s*.079,.006,.00084,.0012,0,0,s*.7);
      }
    }
    parts.box(m.mould,0x68645e,1.273*side,1.032,.039,.055,.008,.045,.003);
    parts.box(m.mould,ivory,1.273*side,1.028,.039,.05,.007,.04,.003);
    parts.box(m.led,0xf0a34c,1.273*side,1.024,.055,.014,.002,.0028);
    parts.face(details,badge(new T.PlaneGeometry(.034,.032),1),0xffffff,1.273*side,1.0241,.036,Math.PI/2,0,-side*Math.PI/2);
  }
  for(let i=0;i<3;i++) {
    const x=(.876+.125*i)*side;
    if(detailed) {
      const rim=(z,points,flutes=0,tilt=0)=>{
        parts.grid(m.mould,0xffffff,points.map(([radius,y,ao])=>Array.from({length:25},(_,j)=>{
          const a=TAU*j/24,r=radius*(1+(j&1)*flutes);
          return [x+r*Math.cos(a)+tilt*(1.032-y),y,z+r*Math.sin(a),ao*(j&1?1-flutes*1.46:1)];
        })));
      };
      const tilt=side*(i-1)*.196;
      rim(-.038,[[.035,1.036,.105],[.034,1.032,.36],[.032,1.031,.7],[.03,1.029,.78],[.026,1.031,.17],[.026,1.034,.058],[0,1.034,.04]]);
      rim(-.038,[[.023,1.033,.14],[.022,1.029,.39],[.018,1.024,.58],[.017,1.023,.23],[.014,1.022,.29]],0,tilt);
      rim(-.038,[[.014,1.024,.22],[.015,1.021,.66],[.015,1.016,.58],[.014,1.015,.59],[.011,1.015,.65],[.0105,1.018,.05],[0,1.018,.04]],.049,tilt);
      parts.face(details,badge(new T.CircleGeometry(.0105,24),3),0xffffff,x+.016*tilt,1.0168,-.038,Math.PI/2);
      rim(.041,[[.031,1.036,.14],[.03,1.033,.39],[.029,1.031,.68],[.025,1.03,.8],[.023,1.033,.22],[.021,1.035,.09]]);
      parts.face(m.mould,new T.CylinderGeometry(.021,.021,.003,24),0x4a4238,x,1.0325,.041);
      parts.face(details,badge(new T.CircleGeometry(.021,24),2),0xffffff,x,1.0306,.041,Math.PI/2);
      parts.box(m.mould,0x797875,x+.049*side,1.034,.041,.034,.006,.036,.003);
      parts.box(m.mould,ivory,x+.049*side,1.032,.041,.03,.007,.032,.003);
      parts.face(details,badge(new T.PlaneGeometry(.027,.027),0),0xffffff,x+.049*side,1.0282,.041,Math.PI/2,0,-side*Math.PI/2);
    } else {
      for(const [r,y,z,c] of [[.03,1.034,-.038,frame],[.018,1.03,-.038,grey],[.028,1.034,.041,0x777470],[.021,1.032,.041,0xd9d4c9]]) {
        const disk=new T.CircleGeometry(r,10);
        parts.face(m.mould,disk,c,x,y,z,Math.PI/2);
      }
    }
  }
  return parts;
}

export function overhead(root,m) {
  const sign=litLabel(512,192,safetySigns);
  const grille=printed(256,256,speaker);
  const details=printed(1024,256,fittings,{roughness:.4,metalness:.08});
  const lens=new T.MeshBasicMaterial({map:details.map,vertexColors:true,side:T.DoubleSide});
  const tags=printed(512,2048,(c,w,h)=>{
    c.fillStyle='#494c53';c.fillRect(0,0,w,h);
    for(let row=1;row<=lastRow-firstRow+1;row++) {
      const y=64*(row-1);
      c.fillStyle='#f2f1ed';c.fillRect(0,y,106,64);
      c.fillStyle='#252c33';c.font='bold 50px Arial';c.textAlign='center';c.fillText(row,53,y+51);
      c.fillStyle='#f0e7d4';c.font='bold 35px Arial';c.fillText('A    B    C',307,y+46);
    }
  });
  for(const side of [-1,1]) {
    const near=[],far=[],labels=new Parts();
    for(let row=firstRow;row<=lastRow;row++) {
      const z=seatZ+row*pitch-.246;
      (Math.abs(row)<=1?near:far).push([0,0,z]);
      if(side===-1) {
        const g=new T.PlaneGeometry(.156,.023),u=g.attributes.uv;
        for(let i=0;i<u.count;i++)u.setY(i,1-((row-firstRow)+1-u.getY(i))/32);
        labels.face(tags,g,0xffffff,side*.625,1.027,z,Math.PI/2,0,side*Math.PI/2);
      }
      if((row===1&&side<0)||(row===0&&side>0)||row%6===2) {
        const x=side*(.876+.125*(row===1?2:row%2?1:0));
        labels.face(lens,badge(new T.CircleGeometry(.0198,24),2),0xffecd4,x,1.0294,z+.041,Math.PI/2,0,0,1,1,5.3);
      }
    }
    unit(side,m,sign,grille,details,true).add(root,near,false,'Passenger service units');
    unit(side,m,sign,grille,details,false).add(root,far,false,'Distant service units');
    labels.add(root,null,false,'Seat numbers and reading lights');
  }
}
