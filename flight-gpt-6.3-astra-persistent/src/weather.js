import {cloudHistory} from './render/cloudHistory.js';
import * as T from 'three';
import {sunDir,worldVertex,shaderEnd} from './util.js';
import {atmosphere,clouds} from './render/atmosphere.js';
import {bayWater} from './render/bayWater.js';

function volume(detail=false){
  return fetch(detail?'./sky/turbulent.bin.gz':'./sky/stratus.bin.gz').then(async r=>{
    const bytes=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const tex=new T.Data3DTexture(bytes,...(detail?[104,104,104]:[480,480,32]));
    if(detail)tex.wrapR=T.RepeatWrapping;
    tex.format=detail?T.RGFormat:T.RGBAFormat;tex.type=T.UnsignedByteType;
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.unpackAlignment=1;tex.needsUpdate=true;
    return tex;
  })
}
export function weather(scene,renderer){
  let shadowPixels,shadowWidth=0;
  function irradiance(s){
    if(!shadowPixels)return 1;
    const range=(1840-s.y)/sunDir.y;
    const x=(s.x+sunDir.x*range+.9*s.t)*shadowWidth/16400-.5;
    const z=(s.z+sunDir.z*range-5.7*s.t)*shadowWidth/16400-.5;
    const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
    const a=(i%shadowWidth+shadowWidth)%shadowWidth,b=(a+1)%shadowWidth;
    const c=(j%shadowWidth+shadowWidth)%shadowWidth,d=(c+1)%shadowWidth;
    const p=shadowPixels;
    return 1-.79/255*((p[4*(c*shadowWidth+a)]*(1-u)+p[4*(c*shadowWidth+b)]*u)*(1-v)
                    +(p[4*(d*shadowWidth+a)]*(1-u)+p[4*(d*shadowWidth+b)]*u)*v);
  }
  const loader=new T.TextureLoader(),u={phaseShift:{value:0},lightDir:{value:sunDir},time:{value:0},viewToWorld:{value:new T.Matrix4()},eye:{value:new T.Vector3()}};
  const ready=[volume().then(t=>{u.field={value:t}}),volume(true).then(t=>{u.furrows={value:t}})];
  for(const [name,path] of Object.entries({highCloud:'cirrus.jpg',wisps:'cells.jpg',waveTex:'waves.jpg',turbulence:'chop.jpg',shadowTex:'shadows.png'})){
    ready.push(loader.loadAsync('./sky/'+path).then(t=>{
      t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;
      if(name==='wisps')t.anisotropy=8;
      // At a shallow grazing angle a pixel spans many metres along the
      // water but only a fraction of a crest across it.
      if(name==='waveTex'||name==='turbulence')t.anisotropy=8;
      if(name==='shadowTex'){
        const surface=document.createElement('canvas');
        surface.width=surface.height=shadowWidth=t.image.width;
        const context=surface.getContext('2d');
        context.drawImage(t.image,0,0);
        shadowPixels=context.getImageData(0,0,shadowWidth,shadowWidth).data;
      }
      u[name]={value:t};
    }));
  }
  const cloudTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  u.cloudRadiance={value:cloudTarget.texture};
  // A screen-space low-rate lighting pass, traced in world space. Solar disc
  // and high cloud detail stay at full output resolution.
  u.cellOffset={value:new T.Vector2()};
  const cloudScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:u,defines:{SAMPLES:80,VARIABLE_STEPS:1},
    vertexShader:`uniform vec2 cellOffset; uniform mat4 viewToWorld;
      varying vec3 ray;
      void main(){
        vec4 v=viewToWorld*vec4(position.xy+cellOffset,1.,1.);
        ray=v.xyz;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
    varying vec3 ray;
    uniform vec3 eye;
    ${atmosphere}
    ${clouds}
    void main(){
      float jitter=fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      gl_FragColor=integrate(eye,normalize(ray),.104+.792*fract(jitter+phaseShift));
    }`
  }));
  quad.frustumCulled=false;
  cloudScene.add(quad);
  const trace=cloudHistory(renderer,cloudScene,u,cloudTarget,quadCam);
  const sky=new T.Mesh(new T.SphereGeometry(41500,40,25),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec4 clip;\n'+worldVertex.replace('#include <logdepthbuf_vertex>','clip=gl_Position;'),
    fragmentShader:`
      varying vec3 vWorld;
      varying vec4 clip;
      uniform sampler2D cloudRadiance;
      ${atmosphere}
      void main(){
        vec3 rd=normalize(vWorld-cameraPosition);
        vec4 volume=texture2D(cloudRadiance,clip.xy/clip.w*.5+.5);
        vec3 sky=(clearAtmosphere(rd,cameraPosition))*volume.a+volume.rgb;
        gl_FragColor=vec4(sky,1.);
        ${shaderEnd}
      }`
  }));
  // The most distant surveyed peaks are more than 70 km away. Only
  // enlarge the main sky, since the reflection probe has a 60 km far plane.
  sky.scale.setScalar(2.66);
  sky.renderOrder=999;sky.frustumCulled=false;sky.name='Sun and upper atmosphere';scene.add(sky);
  const water=bayWater(scene,u);
  ready.push(fetch('./bay/shelter.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(data=>{
    // The skyline, tide, sky visibility and height fields have very
    // different spatial frequencies. Planar storage compresses better.
    const n=2160*3584,bytes=new Uint8Array(data);
    const pixels=data.byteLength===4*n?bytes:new Uint8Array(n*4);
    if(pixels!==bytes){
      if(new DataView(data).getUint32(0,false)!==0x53484432||bytes.length!==n*4+4)throw new Error('Coastal lighting data');
      for(let c=0;c<4;c++)for(let i=0,j=c*n+4;i<n;i++)pixels[4*i+c]=bytes[j+i];
    }
    const tex=new T.DataTexture(pixels,2160,3584,T.RGBAFormat,T.UnsignedByteType);
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;
    tex.needsUpdate=true;u.shelter={value:tex};
  }));
  u.hullOrigin={value:new T.Vector4()};u.hullAxis={value:new T.Vector2(1,0)};
  ready.push(fetch('./bay/shoals.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(data=>{
    const tex=new T.DataTexture(new Uint8Array(data),3456,5120,T.RedFormat,T.UnsignedByteType);
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;
    tex.needsUpdate=true;u.shoals={value:tex};
  }));
  ready.push(fetch('./bay/fetch.bin.gz').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(data=>{
    // 16 m grid in tools/geo/wind.py. The red channel measures fetch,
    // green is the additional shelter of landlocked channels.
    const wind=new T.DataTexture(new Uint8Array(data),864,1280,T.RGFormat,T.UnsignedByteType);
    wind.minFilter=T.LinearMipmapLinearFilter;wind.magFilter=T.LinearFilter;wind.generateMipmaps=true;
    wind.needsUpdate=true;u.windMap={value:wind};
  }));
  water.renderOrder=990;
  const low=cloudTarget.clone(),full=cloudTarget.clone(),head=new T.Vector3(),inverse=new T.Quaternion();
  const env=new T.Scene();
  const probe=new T.Mesh(sky.geometry,new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,defines:{SAMPLES:24},vertexShader:worldVertex,
    fragmentShader:`
    varying vec3 vWorld;
    ${atmosphere}
    ${clouds}
    void main(){
      vec3 rd=normalize(vWorld-cameraPosition);
      vec3 ro=vec3(1760.,475.,9100.);
      vec4 v=integrate(ro,rd,.5);
      vec3 sky=(clearAtmosphere(rd,ro)) * v.a+v.rgb;
      vec3 land=mix(vec3(.071,.085,.084),vec3(.349,.265,.207),exp(rd.y*9.));
      gl_FragColor=vec4(mix(land,sky,smoothstep(-.018,.048,rd.y)),1.);
    }`
  }));
  env.add(probe);
  const all=Promise.all(ready).then(()=>{
    const pm=new T.PMREMGenerator(renderer);
    scene.environment=pm.fromScene(env,.005,1,60000).texture;
    u.horizon={value:scene.environment};
    const {width,height}=scene.environment.image;
    water.material.defines={ENVMAP_TYPE_CUBE_UV:1,CUBEUV_TEXEL_WIDTH:1/width,CUBEUV_TEXEL_HEIGHT:1/height,
      CUBEUV_MAX_MIP:(Math.log2(height)-2).toFixed(1)};
    scene.environmentIntensity=.85;pm.dispose();probe.material.dispose();
  });
  const size=new T.Vector2();
  return {ready:all,cloudTarget,u,sky,water,irradiance,update(s,camera,view,plane,sample=0){
    u.phaseShift.value=((sample||Math.round(s.t*60))*0.618033989)%1;
    sky.position.copy(camera.position);u.time.value=s.t;
    water.position.x=Math.round(camera.position.x/1.42)*1.42;
    water.position.z=Math.round(camera.position.z/1.42)*1.42;
    u.hullOrigin.value.set(s.x,s.z,s.y,s.pitch);
    u.hullAxis.value.set(Math.cos(s.heading),Math.sin(s.heading));
    u.eye.value.copy(camera.position);
    u.viewToWorld.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse);
    renderer.getDrawingBufferSize(size);
    camera.getWorldDirection(head);
    if(plane)head.applyQuaternion(inverse.copy(plane.quaternion).invert());
    const old=renderer.getRenderTarget();
    if(view==='passenger'&&head.x>.12){
      low.setSize(Math.ceil(size.x*.18),Math.ceil(size.y*.18));
      u.cellOffset.value.set(0,0);
      u.cloudRadiance.value=low.texture;
      renderer.setRenderTarget(low);renderer.render(cloudScene,quadCam);
    }else if(sample>0){
      // The shutter is held open and the camera is still. A paused view
      // can trace all pixels independently, without a motion history.
      full.setSize(Math.ceil(size.x*.962),Math.ceil(size.y*.962));
      u.cellOffset.value.set(0,0);
      u.cloudRadiance.value=full.texture;
      renderer.setRenderTarget(full);renderer.render(cloudScene,quadCam);
    }else trace(s,camera,view,size,sample);
    renderer.setRenderTarget(old);
  }}
}
