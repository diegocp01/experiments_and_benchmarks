import * as T from 'three';
import {rng,shaderEnd} from '../util.js';

// Below the pixel scale a small piece of glass or flashing can be several
// times brighter than an entire house. Keep its footprint in world space,
// and filter energy over the current pixel instead of letting it sparkle
// as triangles cross sample centres.
export function roofLight(){
  const centres=[],slopes=[],rand=rng(20833),size=new T.Vector2();
  return {
    ridge(points,e,f,top){
      if(rand()>.68)return;
      const t=.18+rand()*.64,a=4*e,b=4*f;
      const u=points[b]-points[a],v=points[b+2]-points[a+2];
      if(Math.abs(u)+Math.abs(v)<3)return;
      const x=.5*(points[a]+u*t),z=.5*(points[a+2]+v*t);
      if(z>13600||x<-10800)return;
      centres.push(x,top*.05+.31,z);
      const pitch=(rand()>.5?1:-1)*(.043+rand()*.437)/Math.hypot(u,v);
      slopes.push(v*pitch+(rand()-.5)*.093,-u*pitch+(rand()-.5)*.077,.12+.88*rand()**2);
    },
    finish(root,uniforms){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(centres,3));
      g.setAttribute('facet',new T.Float32BufferAttribute(slopes,3));
      const material=new T.ShaderMaterial({
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,
        uniforms:{...uniforms,film:{value:size}},
        vertexShader:`
          #include <common>
          #include <logdepthbuf_pars_vertex>
          attribute vec3 facet;
          uniform vec3 lightDir;
          uniform vec2 film;
          uniform sampler2D shadowTex,shelter;
          uniform float time;
          varying vec3 c;
          void main(){
            vec3 v=cameraPosition-position;
            float d=length(v);
            v/=max(.01,d);
            vec3 H=normalize(v+lightDir);
            vec3 N=normalize(vec3(facet.x,1.,facet.y));
            float q=dot(N,H);
            float ne=max(0.,dot(N,v));
            float nl=max(0.,dot(N,lightDir));
            // The constant term is a broad lobe from the metal housing.
            float power=exp2((q-1.)*119.)+.055*exp2((q-1.)*23.);
            float focus=projectionMatrix[1][1];
            float range=1.-smoothstep(4280.,6220.,d/max(1.,focus*.4));
            float strength=power*range*min(1.,nl*26.)*min(1.,ne*22.)*facet.z;
            gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
            gl_PointSize=1.;
            c=vec3(0.);
            if(strength>.012&&gl_Position.w>0.){
              vec2 uv=(position.xz+vec2(4080.,-4800.))/vec2(4320.,7168.);
              float height=textureLod(shelter,uv,0.).b;
              float shadow=1.-smoothstep(position.y+3.29,position.y+4.22,height*height*32.116);
              if(any(greaterThan(abs(uv-.5),vec2(.499))))shadow=1.;
              vec2 st=(position.xz+lightDir.xz*(1840.-position.y)/lightDir.y+time*vec2(.9,-5.7))/16400.;
              float cloud=textureLod(shadowTex,st,1.14).r;
              float density=film.y*focus*.5/d;
              gl_PointSize=clamp(2.97+density*.616,3.,9.);
              float energy=128.*strength*min(.73,density*density)*shadow*(1.-.94*cloud);
              c=vec3(1.,.626,.259)*energy*exp(-d*.000183);
            }else gl_Position.x=2.*abs(gl_Position.w)+1.;
            #include <logdepthbuf_vertex>
          }`,
        fragmentShader:`
          #include <common>
          #include <logdepthbuf_pars_fragment>
          varying vec3 c;
          void main(){
            #include <logdepthbuf_fragment>
            vec2 r=gl_PointCoord-.5;
            gl_FragColor=vec4(c,exp(-dot(r,r)*18.));
            ${shaderEnd}
          }`
      });
      const p=new T.Points(g,material);
      p.onBeforeRender=renderer=>renderer.getDrawingBufferSize(size);
      p.name='Glass and metal roof highlights';
      root.add(p);
    }
  };
}
