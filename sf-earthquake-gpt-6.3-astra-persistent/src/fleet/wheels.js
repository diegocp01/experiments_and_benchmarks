import { PI,TAU,S,J,add,mul,mix,steel,alum,shadow,tire,graphite,black,rim,paint } from './form.js';
import {hubHardware} from './chassis.js';

export function wheels(g,spec,kind,style=0){
  const {track,base,r}=spec,bike=kind==='bike',heavy=kind==='bus'||kind==='truck';
  const width=bike?.155:heavy?.305:kind==='pickup'?.274:kind==='sedan'?.222:.253;
  const rimR=(bike?.716:heavy?.548:kind==='pickup'?.61:style===2?.62:.67)*r;
  const faces=g.hi?40:g.medium?12:7;
  const ring=[S.TIRE,0x242325];
  for(const [i,s,d] of (bike?[[0,0,-1],[2,0,1]]:[[0,-1,-1],[1,1,-1],[2,-1,1],[3,1,1]])){
    const o=[s*track/2,r,d*base/2],w=bike?(d>0?.091:.063):width/2;
    if(g.medium)g.rig(J.WHEEL+i,o);
    // Casing, tread, sidewalls and rolled outer lip. A separate brake disc
    // sits under the alloy rim; the tyre itself leaves room for jounce.
    const profile=bike&&g.medium?[
      [-w*.824,rimR],[-w,r*.78],[-w*.958,r*.863],[-w*.741,r*.931],[-w*.433,r*.982],
      [0,r],[w*.433,r*.982],[w*.741,r*.931],[w*.958,r*.863],[w,r*.78],[w*.824,rimR]
    ]:g.hi?[
      [-w*.89,rimR,0],[-w*.938,rimR*1.039,.024],[-w*.982,r*.77,.085],[-w,r*.847,.139],
      [-w*.987,r*.913,.182],[-w*.943,r*.951,.222],[-w*.866,r*.984,.265],[-w*.78,r*.996,.291],
      [-w*.658,r,.313],[w*.658,r,.687],[w*.78,r*.996,.709],[w*.866,r*.984,.735],
      [w*.943,r*.951,.778],[w*.987,r*.913,.818],[w,r*.847,.861],[w*.982,r*.77,.915],
      [w*.938,rimR*1.039,.976],[w*.89,rimR,1]
    ]:g.medium?[[-w*.94,rimR],[-w,r*.91],[-w*.78,r],[w*.78,r],[w,r*.91],[w*.94,rimR]]:
      [[-w,r],[w,r]];
    g.wheel(o,profile,ring,faces);
    for(const t of bike?[-1,1]:[s]){
      const key=(profile,m,n=faces)=>g.wheel(o,profile.map(([x,y])=>[x*t,y]),m,n,t<0);
      if(!g.medium){
        key([[w,r],[w,0]],tire);
        continue;
      }
      // Disc recess, outer glossy lip, beveled hub, concentric sidewall text bands.
      if(!bike)key([[w*.39,rimR],[w*.41,0]],shadow);
      if(g.hi&&!bike){
        key([[w*.477,rimR*.82],[w*.556,rimR*.817],[w*.562,rimR*.792],
          [w*.562,rimR*.341],[w*.536,rimR*.329]],[S.ROTOR,0x6d6d6e],28);
        key([[w*.61,rimR*.35],[w*.69,rimR*.30],[w*.69,0]],graphite,14);
      }
      if(bike){
        key([[0,rimR*.895],[w*.877,rimR*.912],[w*.93,rimR*.984]],graphite);
        key([[0,rimR*.162],[w*.844,rimR*.169],[w*.921,0]],black,12);
        if(g.hi&&(t>0||d<0)){
          const rad=d<0?.143:.112;
          key([[w*.924,rad],[w*.943,rad*.759]],alum,28);
          key([[w*.937,rad*.757],[w*.934,rad*.533]],graphite,18);
          for(let k=0;k<8;k++){
            const a=TAU*k/8;
            const p=(u,v)=>add(o,[t*w*.94,rad*Math.cos(a+.189*u+.041*v)*v,rad*Math.sin(a+.189*u+.041*v)*v]);
            g.quad(p(0,.165),p(1,.165),p(0,.578),p(1,.578),graphite,t>0);
            for(let j=0;j<3;j++){
              const b=a+.254*j;
              g.wheel(add(o,[w*.949*t,rad*.873*Math.cos(b),rad*.873*Math.sin(b)]),[[0,.004],[t*.001,0]],shadow,5);
            }
          }
        }
      }
      key([[w*.928,rimR*1.011],[w*.995,rimR*.986],[w*1.004,rimR*.94],[w*.925,rimR*.908],[w*.46,rimR*.907]],rim);
      const n=heavy?8:bike?5:style===1?6:5;
      const two=g.hi&&!heavy;
      for(let k=0;k<n;k++)for(let f=0;f<(two?2:1);f++){
        const angle=TAU*k/n+f*.157;
        const x0=bike?w*.31:w*.85,x1=bike?w*.497:w*.985;
        const step=two?(style===3?.127:style===2?.173:.116):heavy?.48:.24;
        const bend=(two?(f?.085:-.085):.079)+.07;
        const p=(u,v,back=0)=>{
          const crest=two&&!bike?Math.max(0,v-.763)*1.527:0;
          const a=angle+step*(u-.5)*(mix(1.97,1,v)+crest)+bend*v;
          const radius=rimR*mix(.188,.963,v);
          const edge=g.hi&&!bike?.0044*Math.pow(Math.abs(u*2-1),4):0;
          return add(o,[t*(mix(x0,x1,v)-back-edge),Math.cos(a)*radius,Math.sin(a)*radius]);
        };
        if(g.hi&&!bike)g.patch([0,.161,.827,1],[0,.211,.762,1],f?alum:rim,(u,v)=>p(u,v),t>0);
        else g.quad(p(0,0),p(1,0),p(0,1),p(1,1),f?alum:rim,t>0);
        if(g.hi){
          g.quad(p(0,0,.023),p(0,0),p(0,1,.023),p(0,1),graphite,t>0);
          g.quad(p(1,0),p(1,0,.023),p(1,1),p(1,1,.023),graphite,t>0);
        }
      }
      key([[w*.71,rimR*.266],[w*.88,rimR*.248],[w*.92,0]],kind==='bus'?[S.GLOSS,0xaa2421]:rim,g.hi?12:7);
      if(kind==='bus')key([[w*.77,rimR*.824],[w*.829,rimR*.411],[w*.844,rimR*.256]],[S.GLOSS,0xa51b17],15);
      if(g.hi){
        key([[w*.928,rimR*.145],[w*.955,rimR*.125],[w*.955,0]],black,12);
        for(let k=0;k<(heavy?8:5);k++){
          const a=k*TAU/(heavy?8:5);
          g.wheel(add(o,[w*.918*t,rimR*.192*Math.cos(a),rimR*.192*Math.sin(a)]),[[-.002,.007],[.002,.007],[.002,0]],steel,5);
        }
      }
    }
    if(g.hi&&!bike)g.wheel(o,[[s*w*.35,rimR],[-s*w*.965,rimR*.984],[-s*w*.965,0]],tire,14,s>0);
    g.rig();
    if(g.hi&&!bike)hubHardware(g,kind,i,o,w,rimR,style);
    else if(g.medium&&!bike){
      g.tube([[s*.03,r+.04,o[2]],[s*track*.47,r,o[2]]],heavy?.098:.052,shadow,6);
    }
    if(heavy&&g.medium&&d>0)g.wheel([o[0]-s*.321,r,o[2]],[[-w,r*.91],[-w*.92,r],[w*.92,r],[w,r*.91]],tire,12);
  }
}
