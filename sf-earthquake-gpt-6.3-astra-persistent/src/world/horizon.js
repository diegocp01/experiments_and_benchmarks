import * as T from 'three';
import profile from '../../public/world/horizon.bin';
import {air,binary,output} from './air.js';

// Profiles are distinct ranges in real scene coordinates. Draw farthest
// first at the same depth as the sky so the buffer retains its precision
// for the traffic, wires and little gaps between pieces of torn pavement.
export function horizon(scene,shared,waiting){
  waiting.push(binary(profile).then(data=>{
    const raw=new Uint16Array(data),n=raw.length/4-1;
    const position=[],side=[],triangles=[];
    for(let start=0;start<raw.length;start+=n+1){
      const radius=raw[start];
      for(let i=0;i<=n;i++){
        const h=raw[start+1+i%n]*.125;
        const angle=i*2*Math.PI/n;
        const x=radius*Math.sin(angle),z=radius*Math.cos(angle)-640;
        const j=position.length/3;
        position.push(x,h,z,x,-800,z);
        side.push(radius,h,radius,0);
        if(i&&(h>0||raw[start+i]))triangles.push(j-2,j-1,j,j-1,j,j+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    g.setAttribute('ridge',new T.Float32BufferAttribute(side,2));
    g.setIndex(triangles);
    const m=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:shared,side:T.DoubleSide,depthWrite:false,
      vertexShader:`
        attribute vec2 ridge;
        varying vec3 eye;
        varying vec2 profile;
        void main(){
          eye=position-cameraPosition;
          profile=ridge;
          vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*eye,1.);
          #ifdef USE_REVERSED_DEPTH_BUFFER
            gl_Position=vec4(p.xy,0.,p.w);
          #else
            gl_Position=p.xyww;
          #endif
        }`,
      fragmentShader:air+`
        varying vec3 eye;
        varying vec2 profile;
        void main(){
          vec3 ray=normalize(eye);
          float band=sat((profile.x-19600.)/38000.);
          float glaze=pow(sat(dot(ray,sunVector)),3.);
          vec3 base=mix(vec3(.179,.194,.248),vec3(.418,.351,.349),band);
          vec3 strata=mix(base,inscatter(ray)*.758,glaze);
          vec3 tint=texture2D(front,eye.xz*.000073).rgb;
          strata*=.999+.092*(tint.b-.5)-.073*sat(profile.y*.0021);
          gl_FragColor=vec4(strata,1.);
          ${output}
        }`
    }));
    m.renderOrder=1001;
    m.frustumCulled=false;
    m.name='East Bay hills • distant USGS ridge profiles';
    scene.add(m);
  }));
}
