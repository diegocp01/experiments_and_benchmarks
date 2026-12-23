import * as T from 'three';
import {assetURL} from '../assets.js';
import {V,clamp} from './kit.js';
import {bank,marbleTop} from './bistro.js';

function mineral(m,plane,data,isFloor,localSun) {
  const [rect,w,h,offset]=plane;
  const map=new T.DataTexture(data.subarray(offset,offset+w*h),w,h,T.RedFormat,T.UnsignedByteType);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  m.customProgramCacheKey=()=>isFloor?'suite-marble-3':'suite-window-7';
  m.onBeforeCompile=shader=>{
    shader.uniforms.localSun=localSun;
    shader.uniforms.bakedVisibility={value:map};
    shader.uniforms.projectArea={value:new T.Vector4(...rect)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      varying vec3 vPietra;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vPietra=position;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec3 vPietra;
      uniform sampler2D bakedVisibility;
      uniform vec4 projectArea;
      uniform vec3 localSun;
      float pool(vec2 d,float r){return exp(-dot(d,d)*r);}
      vec3 refraction(vec2 p){
        // Elliptic footprint of the bowl on the horizontal marble.
        vec2 sun=localSun.xz/max(.17,localSun.y),a=normalize(sun);
        vec2 at=p+.19*sun;
        vec2 q=vec2(dot(at,a)/.057,dot(at,vec2(-a.y,a.x))/.0269);
        float d=length(q);
        float boundary=1.-smoothstep(.038,.25,abs(d-.87));
        float caustic=exp(-17.3*(q.x-.21)*(q.x-.21)-7.6*q.y*q.y);
        float shadow=.222*exp(-d*d)+.27*boundary;
        // Light bent by the cylindrical stem and the rim of the foot.
        // Both of these pools live on the stone below the transparent base.
        vec2 base=vec2(dot(p,a),dot(p,vec2(-a.y,a.x)));
        float dist=length(base);
        float edge=1.-smoothstep(.00021,.00181,abs(dist-.0321));
        float band=pow(max(0.,base.y/.032),2.)*edge;
        float footprint=pool((base+vec2(.002,0.))*vec2(27.,32.),1.);
        float shaft=pool((base+vec2(.051,0.))*vec2(19.,341.),1.);
        float sparkle=pool((base-vec2(.022,.012))*vec2(157.,83.),1.);
        vec3 glass=vec3(1.)-.131*footprint-.158*shaft-.22*edge;
        glass+=vec3(.767,.694,.56)*(.81*band+.159*sparkle+.16*edge);
        return glass*(1.-shadow*vec3(.583,.791,1.))+.78*caustic*vec3(1.,.771,.317);
      }
    `).replace('#include <opaque_fragment>',`
      vec2 local=vPietra.xz;
      vec2 coord=(local-projectArea.xy)/projectArea.zw;
      float visibility=texture2D(bakedVisibility,coord).r;
      ${isFloor?`
        float ambient=.147+.853*pow(visibility,1.82);
        float interior=smoothstep(3.1,5.3,local.y);
        vec2 s=vec2(mod(local.x+1.145,2.29)-1.145,local.y-3.27);
        float spots=pool(s,1.62)+pool(s-vec2(0.,2.88),1.08)+pool(s-vec2(0.,5.68),1.76);
        float wash=pool((local-vec2(4.34,6.3))*vec2(.44,1.),1.)+.71*pool(local-vec2(1.58,6.09),1.43);
        outgoingLight*=mix(vec3(1.015,.998,.964),vec3(.74,.662,.596),interior);
        outgoingLight+=diffuseColor.rgb*(spots*.138+wash*.36)*vec3(1.,.68,.36);
        outgoingLight*=ambient;
      `:`
        if(vPietra.y>${marbleTop.h-.005}){
          vec2 d=local-vec2(${bank[0].x},${bank[0].z}),e=local-vec2(${bank[1].x},${bank[1].z});
          float contact=pool(d,1700.)+pool(e,1700.);
          float gloss=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
          vec3 sky=mix(vec3(.079,.129,.189),vec3(.48,.594,.77),gloss);
          vec2 cut=mat2(1.88,-.53,.79,2.71)*vMapUv;
          vec3 secondary=texture2D(map,cut+.31).rgb;
          vec3 detail=texture2D(map,cut*3.791).rgb;
          float veins=clamp((.692-secondary.g)*1.91,0.,.67);
          float fleck=clamp((.59-detail.g)*3.32,0.,.73);
          float grain=fract(583.17*fract(dot(floor(local*1461.),vec2(.77134,.41989))));
          float polished=1.-smoothstep(.00066,.003,length(fwidth(vPietra)));
          outgoingLight*=1.-veins*vec3(.48,.566,.686)-fleck*vec3(.216,.267,.361);
          outgoingLight*=1.+.106*polished*(grain-.41);
          outgoingLight+=sky*(.037+gloss*.395)+vec3(.047,.032,.019);
          outgoingLight*=mix(vec3(1.096,1.052,1.013),vec3(.22,.168,.143),pow(1.-visibility,.83));
          outgoingLight*=(1.-.113*contact)*refraction(d)*refraction(e);
        }
      `}
      #include <opaque_fragment>
    `);
  };
}

/** The asset stores a scalar sky visibility per furniture vertex plus two
 * planar light maps. Render-time sun shadows remain independent of the bake. */
export async function indirectLight(mats,group) {
  const r=await fetch(assetURL('assets/terrace/visibility.bin'));
  if(!r.ok)throw new Error('Unable to load the apartment lighting');
  const bytes=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n=new DataView(bytes).getUint32(0,true);
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n)));
  const data=new Uint8Array(bytes,4+n);
  group.traverse(m=>{
    const span=header.spans[m.name];
    if(!span)return;
    const [offset,count]=span;
    const c=m.geometry.attributes.color,p=m.geometry.attributes.position;
    if(c.count!==count)return;
    for(let i=0;i<count;i++){
      const v=data[offset+i]/255,x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const s=.18+.87*v**1.234;
      // Low-level warm pools underneath the suspended lamps and display niches.
      let glow=0,base=1;
      if(z>4.3){
        base=.84;
        const lamp=((x-1.66)**2+(z-6.67)**2+(y-2.4)**2);
        const bar=((x-4.64)**2*.22+(z-7.2)**2+(y-2.2)**2);
        const niche=((Math.abs(x)-4.83)**2*.24+(z-9.22)**2);
        glow=.86/(1+lamp*1.51)+1.01/(1+bar*1.27)+.64/(1+niche*1.7);
      }
      c.setXYZ(i,c.getX(i)*s*(base+glow*.77),c.getY(i)*s*(base+glow*.47),c.getZ(i)*s*(base+glow*.23));
    }
    c.needsUpdate=true;
  });
  for(const [key,plane] of Object.entries(header.planes))mineral(mats[key],plane,data,key==='floor',mats.localSun);
}

// A tiny instanced footprint at each ankle moves with the evaluated skeleton.
// The toe and heel lobes fade independently as a foot lifts or pitches.
export function footprints(root,cast) {
  const count=cast.length*2;
  const plane=new T.PlaneGeometry(.55,.704).rotateX(-Math.PI/2);
  const weight=new T.InstancedBufferAttribute(new Float32Array(count*2),2);
  plane.setAttribute('weight',weight);
  const shadow=new T.ShaderMaterial({
    transparent:true,premultipliedAlpha:true,depthWrite:false,blending:T.MultiplyBlending,
    vertexShader:`
      attribute vec2 weight;
      varying vec2 vWeight;
      varying vec2 vPlane;
      void main(){
        vWeight=weight;vPlane=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vWeight;
      varying vec2 vPlane;
      float s(vec2 q){return exp(-dot(q,q));}
      void main(){
        vec2 p=vPlane;
        float heel=vWeight.x*s((p+vec2(0.,.078))*vec2(17.,12.1));
        float toe=vWeight.y*s((p-vec2(0.,.069))*vec2(15.7,11.3));
        float soft=s(p*vec2(7.1,5.6));
        float broad=s(p*vec2(9.1,7.6));
        float f=clamp((heel+toe)*.77+.284*soft+.25*broad*min(vWeight.x,vWeight.y),0.,.91);
        gl_FragColor=vec4(vec3(1.)-f*vec3(.939,.968,1.),1.);
      }`
  });
  const mesh=new T.InstancedMesh(plane,shadow,count);mesh.name='Shoe contact';mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.renderOrder=2;
  root.add(mesh);
  const fwd=V(),p=V(),unit=V(1,1,1),up=V(0,1,0),q=new T.Quaternion(),m=new T.Matrix4();
  return ()=>{
    let i=0;
    for(const g of cast){
      if(!g.root.visible)continue;
      for(const k of ['LeftFoot','RightFoot']){
        fwd.set(0,0,1).applyQuaternion(g.worldQ[k]).applyQuaternion(g.root.quaternion);
        p.copy(g.p[k]).applyQuaternion(g.root.quaternion).add(g.root.position);
        const rise=g.p[k].y-g.rest[k].y;
        const strength=h=>clamp(1-18*h);
        weight.setXY(i,strength(rise-.055*fwd.y),strength(rise+.14*fwd.y));
        p.addScaledVector(fwd,.066);p.y=.0032;
        q.setFromAxisAngle(up,Math.atan2(fwd.x,fwd.z));mesh.setMatrixAt(i++,m.compose(p,q,unit));
      }
    }
    mesh.count=i;mesh.instanceMatrix.needsUpdate=true;weight.needsUpdate=true;
  };
}
