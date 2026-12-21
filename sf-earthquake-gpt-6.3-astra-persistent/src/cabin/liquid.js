import * as T from 'three';
import {TAU,V,ease,clamp} from './shapes.js';

// Liquid stays joined to the lip as a thin, short-lived sheet before
// pinching off into the separate droplets drawn by the cup assembly.
export function pouring(body,cx,cy,cz,finish){
  const rows=15,cols=9,capacity=6,count=rows*cols*capacity;
  const geometry=new T.BufferGeometry(),indices=[];
  const position=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const normal=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);
  for(let k=0;k<capacity;k++)for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const u=i+cols*(j+rows*k);
    indices.push(u,u+cols,u+1,u+1,u+cols,u+cols+1);
  }
  geometry.setIndex(indices);
  const ribbon=new T.Mesh(geometry,finish);
  ribbon.name='Coffee trailing edge';
  ribbon.frustumCulled=false;ribbon.visible=false;body.add(ribbon);
  const lateral=V(),up=V(),center=V(),surface=V(),velocity=V();
  const perStream=6*(cols-1)*(rows-1);
  return function flow(state,time){
    let n=0;
    for(const burst of state.bursts){
      const age=time-burst.time;
      if(age<.002||age>.232)continue;
      const amount=Math.min(1,Math.sqrt(burst.volume*1e6/14));
      const strength=(.23+.77*amount)*(1.-ease(.127,.232,age));
      for(const arm of [0,-1,1]){
        if(n>=capacity||Math.abs(arm)>.5&&amount<.34)continue;
        const phase=burst.angle+arm*.26;
        const X=Math.cos(phase),Z=Math.sin(phase);
        const u=.13+.32*amount+.043*arm,v=.243+.51*amount-.123*Math.abs(arm);
        const floor=Math.max(0,age-.104),head=Math.min(.177,age);
        if(floor>head)continue;
        lateral.set(-Z,0,X);
        for(let j=0;j<rows;j++){
          const k=j/(rows-1),flight=floor+(head-floor)*k;
          const follow=1.-ease(.0,.063,flight);
          const x=burst.tx+(state.tiltX-burst.tx)*follow;
          const z=burst.tz+(state.tiltZ-burst.tz)*follow;
          const spread=.040+u*flight;
          center.set(cx+x*.155+spread*X,cy+.133+burst.y+v*flight-4.905*flight*flight,cz+z*.155+spread*Z);
          center.addScaledVector(lateral,.00091*Math.sin(k*12+phase*7));
          velocity.set(u*X,v-9.81*flight,u*Z).normalize();
          up.crossVectors(lateral,velocity).normalize();
          const pinch=1-.35*Math.sin(5*k+time*31+phase)*Math.sin(13*k+phase);
          const taper=Math.max(.025,1.-ease(.71,1,k))*(floor>0?.027+.97*ease(0,.24,k):1);
          const width=strength*taper*pinch*(arm===0?.009:.0036)*(1.-.73*k);
          const thick=.0017*strength*taper*pinch;
          for(let i=0;i<cols;i++){
            const a=i*TAU/(cols-1);
            const d=Math.cos(a),b=Math.sin(a),idx=i+cols*(j+rows*n);
            surface.copy(center).addScaledVector(lateral,width*d).addScaledVector(up,thick*b);
            position.setXYZ(idx,surface.x,surface.y,surface.z);
            surface.copy(lateral).multiplyScalar(thick*d).addScaledVector(up,b*width).normalize();
            normal.setXYZ(idx,surface.x,surface.y,surface.z);
          }
        }
        n++;
      }
    }
    geometry.setDrawRange(0,perStream*n);
    ribbon.visible=n>0;
    if(n){position.needsUpdate=true;normal.needsUpdate=true;}
  };
}
