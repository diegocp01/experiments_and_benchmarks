// Real-arithmetic algebra / CPU characteristic calculations, not WebGL.
import {writeFileSync} from 'node:fs';
const g=7.2,eps=.002;
function speeds(hl,ul,hr,ur) {
 const cl=Math.sqrt(g*hl),cr=Math.sqrt(g*hr),us=.5*(ul+ur)+cl-cr,cs=.5*(cl+cr)+.25*(ul-ur);
 return [hl<eps?ur-2*cr:Math.min(ul-cl,us-cs),hr<eps?ul+2*cl:Math.max(ur+cr,us+cs)];
}
function flux(hl,ul,vl,hr,ur,vr,hs,factored) {
 if(hl===hr&&ul===0&&ur===0)return [0,0,0];
 if(hl<eps&&hr<eps)return [0,-.5*g*hs*hs,0];
 const [sl,sr]=speeds(hl,ul,hr,ur),p=.5*g*hs*hs;
 const fl=[hl*ul,hl*ul*ul+(factored?.5*g*(hl-hs)*(hl+hs):.5*g*hl*hl)];
 const fr=[hr*ur,hr*ur*ur+(factored?.5*g*(hr-hs)*(hr+hs):.5*g*hr*hr)];
 const f=sl>=0?fl:sr<=0?fr:fl.map((v,k)=>(sr*v-sl*fr[k]+sl*sr*(k?hr*ur-hl*ul:hr-hl))/(sr-sl));
 return [f[0],f[1]-(factored?0:p),f[0]*(f[0]>0?vl:vr)];
}
let seed=713721;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
let maxAbsoluteError=0,maxScaledError=0,nonfinite=0,cases=0;
function check(hl,ul,vl,hr,ur,vr,hs){
 const a=flux(hl,ul,vl,hr,ur,vr,hs,false),b=flux(hl,ul,vl,hr,ur,vr,hs,true);
 for(let k=0;k<3;k++){
  if(!Number.isFinite(a[k])||!Number.isFinite(b[k]))nonfinite++;
  const e=Math.abs(a[k]-b[k]);maxAbsoluteError=Math.max(maxAbsoluteError,e);
  maxScaledError=Math.max(maxScaledError,e/Math.max(1,Math.abs(a[k]),Math.abs(b[k])));
 }cases++;
}
for(let i=0;i<100000;i++){
 const hl=i%13===0?0:20*random(),hr=i%17===0?0:20*random();
 check(hl,40*random()-20,20*random()-10,hr,40*random()-20,20*random()-10,i%2?hl:hr);
}
for(const hl of [0,.001,.002,2])for(const hr of [0,.001,.002,2])for(const u of [-2,0,2])for(const hs of [hl,hr])check(hl,u,0,hr,-u,0,hs);
const n=512,ny=256,dx=24/n,dy=12.13/ny,dt=1/720,h0=3.35,c0=Math.sqrt(g*h0),y=.5*dy,amp=.95+.24*Math.sin(1);
const boundary=[];
for(const scale of [0,1,3,5,6]) {
 const eta=h0+scale*(amp*(1+.3*Math.cos(.25)+.08*Math.cos(.5))/1.2+.05*Math.sin(y*.7)+.035*Math.sin(y*1.9));
 const ct=Math.sqrt(g*Math.max(eta,eps));
 const variance=scale*scale*(.5*(amp/1.2)**2*(1+.3*.3+.08*.08)+.5*(.05*.05+.035*.035));
 const ret=.75*c0*variance/(h0*h0),incoming=4*ct-2*c0-ret,outgoing=-2*c0;
 const u=.5*(incoming+outgoing),c=Math.max(.25*(incoming-outgoing),0),h=c*c/g;
 const [sl,sr]=speeds(h,u,h0,0),faceA=Math.max(Math.abs(sl),Math.abs(sr));
 boundary.push({waveScale:scale,ghostDepth:h,ghostVelocity:u,sl,sr,measuredCellCentreCfl:dt*(c0/dx+c0/dy),conservativeInterfaceSpeedBound:dt*(faceA/dx+c0/dy)});
}
const report={kind:'CPU JS double algebra and characteristic audit, not shader execution',algebra:{cases,maxAbsoluteError,maxScaledError,nonfinite,pass:nonfinite===0&&maxScaledError<1e-10},boundary,
 dryFront:{leftDepth:2,rightDepth:0,velocities:0,cellCharacteristicSpeed:Math.sqrt(g*2),hllSignalSpeeds:speeds(2,0,0,0)},
 note:'Conservative interface bound is dt*(aX/dx+aY/dy), where aX is max |sL|,|sR| including ghost states and aY=c0. It is a conservative proposed timestep diagnostic, not a claim that this initial state necessarily becomes negative.'};
console.log(JSON.stringify(report,null,2));writeFileSync(new URL('algebra-cfl-results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
