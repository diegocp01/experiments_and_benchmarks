import * as T from 'three';
import {sunDir,worldVertex,mesh,shaderEnd} from '../util.js';
import {aerial} from './terrain.js';

// A single fixed triangulation of the distant 3DEP survey. Positions are
// decoded in the runway coordinate frame, never attached to the camera.
export async function ridges(scene){
  const r=await fetch('./bay/ridges.bin.gz');
  const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [w,h]=new Uint16Array(raw,0,2);
  const y=new Int16Array(raw,4);
  const material=new T.ShaderMaterial({
    uniforms:{lightDir:{value:sunDir}},
    vertexShader:'varying vec3 n;\n'+worldVertex.replace('vWorld =','n=normal;vWorld ='),
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 lightDir;
      varying vec3 vWorld,n;
      ${aerial}
      void main(){
        #include <logdepthbuf_fragment>
        float day=max(dot(normalize(n),lightDir),0.);
        vec3 shade=vec3(.041,.046,.066)+day*vec3(.132,.083,.041);
        gl_FragColor=vec4(aerial(shade,vWorld),1.);
        ${shaderEnd}
      }`
  });
  const block=116;
  const group=new T.Group();
  group.name='Coast Ranges · Earth-curved outer elevation survey';
  for(let z=0;z<h-1;z+=block)for(let x=0;x<w-1;x+=block){
    const width=Math.min(w-x,block+1),height=Math.min(h-z,block+1);
    const pos=new Float32Array(width*height*3),idx=[];
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const a=j*width+i,b=(j+z)*w+(x+i);
      const u=(i+x-(w-1)*.5)*195,v=(j+z-(h-1)*.5)*195;
      pos[a*3]=u;pos[a*3+1]=y[b]*.5;pos[a*3+2]=v;
      if(i+1>=width||j+1>=height)continue;
      let max=Math.max(y[b],y[b+1],y[b+w],y[b+w+1]);
      // Omit cells wholly under the sea or hidden by the inner grid.
      if(max<-2860||max<(-4.-(u*u+v*v)/6371000))continue;
      idx.push(a,a+width,a+1,a+1,a+width,a+width+1);
    }
    if(!idx.length)continue;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    g.computeBoundingSphere();
    mesh(group,g,material,0,0,0,false);
  }
  scene.add(group);
  return group;
}
