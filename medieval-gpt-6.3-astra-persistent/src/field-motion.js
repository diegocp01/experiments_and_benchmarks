// The camp props use hand-authored poses on the very same clock as their
// ribbons and sound cues. Seeking a shot never depends on an earlier frame.
import * as T from '../vendor/three.module.min.js';
import {shots,relative} from './score.js';
import {sin,smooth,mix} from './math.js';
export function gesture(age) {
 let arc=mix(-.363,.363,smooth(-.183,.183,age));
 if(age>.183){
  let d=age-.183;
  arc-=.124*sin(d*13.51)*Math.exp(-3.86*d)+.726*smooth(.237,2.763,d);
 }
 let hot=smooth(-1.618,-.165,age)*(1-smooth(-.025,.061,age));
 return [arc,.107+.912*hot];
}
export function fieldMotion(w,pipe){
 const local=new T.Vector3();
 const cast=w.carts.map((set,i)=>{
  const prop=pipe.addSolid(set.shape,{CAMP:1});
  prop.position.set(...set.origin);prop.scale.setScalar(set.scale);
  const {p,seed}=set.fire;
  return {...set,prop,cues:shots.filter(e=>e.from===i),light:{p,seed,power:1}};
 });
 return (t,lights)=>{
  for(const {angle,scale,prop,cues,fire,light} of cast){
   let age=-10;
   for(const cue of cues){
    const d=relative(t,cue.launch);
    if(d> -1.8&&d<3.116){age=d;break}
   }
   const [lean,fuel]=gesture(age);
   prop.rotation.set(lean,angle,0,'YXZ');prop.updateMatrix();
   local.set(0,1.586,-4.24).applyMatrix4(prop.matrix).toArray(fire.p);
   fire.size=.836*scale*fuel;
   light.power=2.1*fuel;lights.push(light);
  }
 };
}
