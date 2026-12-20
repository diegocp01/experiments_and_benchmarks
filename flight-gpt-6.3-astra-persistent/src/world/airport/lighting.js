import * as T from 'three'
import {sunDir,shaderEnd} from '../../util.js'
import {GROUND} from './geometry.js'

// Sunlight stays fixed over this short approach. Project the roofs, parked
// fleet and equipment onto the same ground plane once. Overlapping structures
// leave one shadow. The near-field aircraft shadow map remains free to travel.
export function apronShade(parent){
  if(typeof document==='undefined')return {rect(){},hull(){},poly(){},contact(){},finish(){}}
  const x0=-1920,z0=-4490,w=3328,h=2752,W=2048,H=1696
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const c=canvas.getContext('2d')
  c.scale(W/w,H/h);c.translate(-x0,-z0)
  const dx=-sunDir.x/sunDir.y,dz=-sunDir.z/sunDir.y
  function polygon(points){
    if(!points.length)return
    c.beginPath()
    for(const [x,z] of points)c.lineTo(x,z)
    c.closePath()
    c.fill()
  }
  function poly(f,points,y){
    polygon(points.map(([x,z])=>{
      const p=f.p(x,y,z)
      return [p[0]+p[1]*dx,p[2]+p[1]*dz]
    }))
  }
  function hull(f,points){
    const cloud=points.map(([x,y,z])=>{
      const p=f.p(x,y,z)
      return [p[0]+p[1]*dx,p[2]+p[1]*dz]
    }).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    const half=sorted=>{
      const edge=[]
      for(const p of sorted){
        while(edge.length>1){
          const b=edge[edge.length-1],a=edge[edge.length-2]
          if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
          edge.pop()
        }
        edge.push(p)
      }
      edge.pop()
      return edge
    }
    polygon([...half(cloud),...half(cloud.reverse())])
  }
  function rect(f,x,z,w,d,y,lower=0){
    const points=[]
    for(const yy of [lower,y])for(const xx of [x-w/2,x+w/2])for(const zz of [z-d/2,z+d/2])points.push([xx,yy,zz])
    hull(f,points)
  }
  const ambient=[]
  function contact(f,x,z,w,d,opacity){
    const at=f.p(x,0,z)
    ambient.push([at[0],at[2],f.yaw,w,d,opacity])
  }
  function occlusion(x,z,yaw,w,d,opacity){
    c.save()
    c.translate(x,z);c.rotate(-yaw);c.scale(w,d)
    const grad=c.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,'rgba(0,0,0,'+opacity+')')
    grad.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=grad
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  function finish(){
    // Leave headroom in the single-channel texture for contact occlusion.
    // This still darkens the tires when a terminal has shaded the ramp.
    c.save()
    c.globalCompositeOperation='destination-in'
    c.fillStyle='rgba(0,0,0,.634)'
    c.fillRect(x0-2,z0-2,w+4,h+4)
    c.restore()
    for(const cluster of ambient)occlusion(...cluster)
    const pixels=c.getImageData(0,0,W,H).data,alpha=new Uint8Array(W*H)
    for(let i=0;i<alpha.length;i++)alpha[i]=pixels[4*i+3]
    canvas.width=canvas.height=1
    const map=new T.DataTexture(alpha,W,H,T.RedFormat)
    map.flipY=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
    map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
      uniforms:{shadowMask:{value:map}},vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUV;
      varying vec3 vP;
      void main(){
        vUV=uv;
        vP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
        #include <logdepthbuf_vertex>
      }`,
      fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D shadowMask;
      varying vec2 vUV;
      varying vec3 vP;
      void main(){
        #include <logdepthbuf_fragment>
        float a=texture2D(shadowMask,vUV).r;
        if(a<.02)discard;
        float dist=distance(cameraPosition,vP);
        gl_FragColor=vec4(.017,.023,.034,.735*a*exp(-dist*.000362));
        ${shaderEnd}
      }`
    })
    const obj=new T.Mesh(new T.PlaneGeometry(w,h).rotateX(-Math.PI/2),mat)
    obj.name='Fixed-sun apron shadows'
    obj.position.set(x0+w*.5,GROUND+.014,z0+h*.5);obj.renderOrder=-4
    parent.add(obj)
    return obj
  }
  return {rect,hull,poly,contact,finish}
}

export function fieldLights(parent){
  const xyz=[],lamp=[]
  function light(f,x,y,z,size=1,hex=0xffdc9a,wink=0){
    xyz.push(...f.p(x,y,z))
    lamp.push(...new T.Color(hex).toArray(),size,wink)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    // Point attributes belong to each fixture and are never instanced.
    const interleave=new T.InterleavedBuffer(new Float32Array(lamp),5)
    g.setAttribute('lamp',new T.InterleavedBufferAttribute(interleave,4,0))
    g.setAttribute('blink',new T.InterleavedBufferAttribute(interleave,1,4))
    const time={value:0}
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{time},
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec4 lamp;
        attribute float blink;
        varying vec3 vColor;
        uniform float time;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          float d=max(2.,-p.z);
          gl_Position=projectionMatrix*p;
          float w=lamp.a*projectionMatrix[1][1]*891./d;
          gl_PointSize=clamp(1.51+w,1.55,18.);
          float b=blink==0.?1.:.08+.91*smoothstep(.64,.98,cos(blink+time*5.6));
          vColor=lamp.rgb*b*(.11+.64*min(1.,w))*exp(-d*.00026);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 vColor;
        void main(){
          #include <logdepthbuf_fragment>
          vec2 p=(gl_PointCoord-.5)*2.;
          float d=dot(p,p);
          gl_FragColor=vec4(vColor,exp(-d*12.)+.24*exp(-d*3.));
          ${shaderEnd}
        }`
    })
    const points=new T.Points(g,mat)
    points.name='Floodlights and obstruction beacons'
    parent.add(points)
    return t=>{time.value=t}
  }
  return {light,finish}
}
