import {TAU,clamp,mod,loop,smooth} from './math.js';
import {takes} from './direction.js';
import {flights} from './flight.js';

// Effective full-frame height for 16:9 composition, in metres. The depth
// pass measures axial distance, as does the optical model below.
export const gate=.02025;
export function lensSettings(camera,distance,stop){
 const scale=.5/Math.tan(camera.fov*Math.PI/360);
 const focalLength=gate*scale;
 const fStop=stop||1.64+.72*smooth(.83,12,distance)+.51*smooth(9,42,distance);
 const radius=focalLength/(2*fStop);
 return {radius,focalLength,fStop,coc:scale*radius};
}
// A 180 degree shutter exposes for half a frame. Ease it down while
// tracking fast action, before the crane rises behind a projectile.
// Cuts and the continuous end of the orbit keep their own exposure.
export function shutterAngle(seconds){
 const t=mod(seconds,loop);
 if(t>=20&&t<22.5)return 144;
 if(t>=26.25&&t<27.5)return 180-58*smooth(26.46,26.633,t)*(1.-smooth(26.997,27.187,t));
 if(t>=52.5&&t<54.375)return 154;
 if(t>=54.375&&t<57.5)return 132-19*smooth(55.875,57.5,t);
 if(t>=57.5&&t<60)return 180-72*smooth(58.884,59.149,t);
 if(t>=63.75&&t<65.3125)return 180-76*smooth(64.019,64.431,t);
 if(t>=67.5&&t<72.5)return 180-42*smooth(68.886,69.138,t)*(1-smooth(70.148,71.1,t));
 return 180;
}
function radical(n,b){
 let q=1/b,v=0;
 for(;n>0;n=Math.floor(n/b),q/=b)v+=(n%b)*q;
 return v;
}
// A rank permutation visits every stratum exactly once. Independent
// low-discrepancy coordinates decouple the pixel, shutter and pupil;
// this avoids a visible slant in highlights moving across the frame.
function strata(count,base){
 const order=Array.from({length:count},(_,i)=>i);
 const values=order.map(i=>radical(i+1,base));
 order.sort((a,b)=>values[a]-values[b]);
 const rank=new Uint16Array(count);
 order.forEach((i,j)=>rank[i]=j);
 return rank;
}
export function exposure(t,count,duration,director=true){
 if(!Number.isInteger(count)||count<1||count>256)throw Error('Exposure samples must be between 1 and 256');
 if(!Number.isFinite(duration)||duration<0||duration>1||!Number.isFinite(t))throw Error('Invalid exposure window');
 t=mod(t,loop);
 const sequence=director==='flight'?flights:takes;
 const i=sequence.findLastIndex(k=>k[0]<=t);
 const first=i<0||sequence[i][0]===0?-1:sequence[i][0],next=sequence[i+1]?.[0]??loop+1;
 const open=director?Math.max(first,t-.5*duration):t-.5*duration;
 const close=director?Math.max(t,Math.min(next-1.e-8,t+.5*duration)):t+.5*duration;
 const samples=[],U=strata(count,2),V=strata(count,3),time=strata(count,7);
 // Keep the nominal time for the final pass. Exchange its stratum and
 // distribute the small residual over the others so the shutter centre
 // stays unbiased with even sample counts and asymmetric cuts.
 const fraction=close>open?(t-open)/(close-open):.5;
 const nominal=clamp(Math.floor(count*fraction),0,count-1);
 const swap=time.indexOf(nominal);
 time[swap]=time[count-1];time[count-1]=nominal;
 const correction=((nominal+.5)/count-fraction)/Math.max(1,count-1);
 const pairs=Math.floor(count/2);
 for(let j=0;j<count;j++){
  const offset=(time[j]+.5)/count+correction;
  const when=j===count-1?t:mod(open+offset*(close-open),loop);
  // Opposite samples on a golden-angle spiral. The centre ray is
  // included when the number of exposures is odd.
  const k=j%Math.max(1,pairs);
  const theta=Math.PI*k*.618033988749895+.427+(j>=pairs?Math.PI:0);
  const radius=j>=2*pairs?0:Math.sqrt((2*k+1+count%2)/count);
  samples.push({time:when,u:(U[j]+.5)/count-.5,v:(V[j]+.5)/count-.5,
    x:Math.cos(theta)*radius,y:Math.sin(theta)*radius,
    count,index:j,final:j===count-1,centre:t,shutter:duration});
 }
 return samples;
}
export function focusLens(pipe,focus,sample){
 const {camera,frame,post}=pipe;
 const U=post.U;
 const {radius,coc}=lensSettings(camera,focus,camera.userData.fStop);
 U.focusD.value=focus;
 U.coc.value=coc;
 U.rayShift.value.set(0,0);
 U.noisePhase.value=0;
 if(!sample||sample.count===1)return;
 const accuracy=clamp(1.-1.88/Math.sqrt(sample.count+1.),0,.89);
 const amount=accuracy*radius;
 const dx=amount*sample.x,dy=amount*sample.y;
 // Move along the pupil and shear the frustum in the opposite direction.
 // All points at focus project onto the same film coordinates.
 const p=camera.position,e=camera.matrixWorld.elements;
 p.x+=dx*e[0]+dy*e[4];p.y+=dx*e[1]+dy*e[5];p.z+=dx*e[2]+dy*e[6];
 camera.updateMatrixWorld();
 const P=camera.projectionMatrix.elements;
 P[8]=2*sample.u/frame.width-P[0]*dx/focus;
 P[9]=2*sample.v/frame.height-P[5]*dy/focus;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 U.rayShift.value.set(P[8],P[9]);
 U.coc.value=coc*Math.sqrt(1-accuracy*accuracy);
 U.noisePhase.value=(sample.index*.61803398874989)%1;
}

