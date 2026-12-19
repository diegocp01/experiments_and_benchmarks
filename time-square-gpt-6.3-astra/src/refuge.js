import * as T from 'three';
import {ruptureAt} from './lava.js';
import {STILL,REVEAL} from './game.js';

// The road is gone, but pockets of roadbed have jammed against the
// buried structure below the traffic queue. Build a different jagged
// footprint under each axle pair. Use the same surface height as the
// vehicle when the player starts the next stage of collapse.
export function roadbed(platforms,scene){
  const positions=[],tints=[],indices=[];
  const heights=new Float32Array(platforms.length);
  let seed=88990;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const heat={value:0},time={value:0};
  for(const p of platforms){
    if(!['cab','bus','van'].includes(p.kind))continue;
    const dz=p.kind==='cab'?-.55:0;
    const half=p.kind==='cab'?1.23:p.w*.53;
    const length=p.kind==='cab'?2.34:p.d*.48;
    function rock(x,y,z,w,h,d,scale) {
      const geo=new T.DodecahedronGeometry(1,0);
      const points=geo.attributes.position;
      const skew=random()-.5;
      for(let i=0;i<points.count;i++){
        const a=points.getX(i),b=points.getY(i),c=points.getZ(i);
        const rough=1+.16*Math.sin(12*a+26*b-32*c+skew*7);
        positions.push(p.x+x+w*(a+skew*b*.43)*rough,
          y+h*b*rough,p.z+dz+z+d*c*rough);
        const shade=.65+.32*b+.19*Math.cos(i*.473);
        tints.push(shade*scale,.32+random()*.68);
        indices.push(p.id);
      }
      geo.dispose();
    }
    for(let j=-1;j<=1;j++){
      const z=j*length*.67;
      rock(0,-.34,z,half*1.19,.4,length*.67,.71);
      for(let side of [-1,1]){
        rock(side*half*.73,-.265,z,half*.51,.341,length*.49,1);
        for(let i=0;i<3;i++){
          const dy=random()*.16;
          rock(side*half*(.91+.27*random()),-.116,z+(random()-.5)*length*.66,
            .18+random()*.28,.134+dy,.16+random()*.43,.86);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('shade',new T.Float32BufferAttribute(tints,2));
  geometry.setAttribute('slot',new T.Float32BufferAttribute(indices,1));
  const material=new T.ShaderMaterial({
    uniforms:{heights:{value:heights},heat,time},side:T.DoubleSide,
    vertexShader:`
      uniform float heights[${heights.length}];
      attribute vec2 shade;
      attribute float slot;
      varying vec3 point;
      varying vec2 tint;
      void main(){
        point=position;
        point.y+=heights[int(slot)];
        tint=shade;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      varying vec2 tint;
      uniform float time,heat;
      void main(){
        vec3 face=normalize(cross(dFdx(point),dFdy(point)));
        vec2 cell=floor(point.xz*86.);
        float grit=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
        float lit=max(0.,dot(face,vec3(.42,.7,.55)));
        float rim=(1.-smoothstep(-.14,.13,point.y+.044*sin(6.*point.z+time*1.7)));
        vec3 color=vec3(.057,.051,.068)*(.35+lit)*tint.x*(.58+.83*grit);
        color+=vec3(.76,.081,.009)*tint.y*heat*rim*(1.25-.9*face.y);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const rock=new T.Mesh(geometry,material);
  scene.add(rock);
  const onset=platforms.map(p=>STILL+ruptureAt(p.x,p.z)*REVEAL);
  return (t,g)=>{
    time.value=t;heat.value=g.heat;
    rock.visible=g.heat>0;
    for(const p of platforms){
      const lift=T.MathUtils.smoothstep(t-onset[p.id],-.055,.29);
      heights[p.id]=p.y-p.baseY-.38*(1-lift);
    }
  };
}
