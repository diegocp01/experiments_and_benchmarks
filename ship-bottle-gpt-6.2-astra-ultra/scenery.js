// Linear radiance from a night cabin, used for diffuse fill and polished surfaces.
export function makeRoomLight(T,renderer,scene) {
  const W=512,H=256,data=new Uint16Array(W*H*4);
  const windows=[
    {n:[-.60,.40,.69],width:.36,height:.50,color:[1.05,1.5,2.15],sharp:17},
    {n:[-.10,.95,-.30],width:.73,height:.14,color:[1.6,2.25,2.55],sharp:24},
    {n:[.85,.19,-.49],width:.32,height:.37,color:[1.4,.56,.17],sharp:8},
    {n:[.37,.52,.77],width:.59,height:.25,color:[.45,.34,.24],sharp:7}
  ].map(w=>{
    const n=new T.Vector3(...w.n).normalize(),u=new T.Vector3().crossVectors(n,new T.Vector3(0,1,0)).normalize();
    return {...w,n,u,v:new T.Vector3().crossVectors(u,n)};
  });
  const ray=new T.Vector3();
  for(let j=0;j<H;j++)for(let i=0;i<W;i++) {
    const a=((i+.5)/W-.5)*Math.PI*2,b=((j+.5)/H-.5)*Math.PI;
    ray.set(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b));
    const sky=Math.max(0,ray.y);
    const col=[.037+.075*sky,.029+.090*sky,.026+.134*sky];
    for(const w of windows) {
      const f=ray.dot(w.n);if(f<.12)continue;
      const u=ray.dot(w.u)/f,v=ray.dot(w.v)/f;
      const e=Math.max(Math.abs(u)-w.width,Math.abs(v)-w.height);
      const l=1/(1+Math.exp(Math.min(35,e*w.sharp*4)));
      for(let k=0;k<3;k++)col[k]+=l*w.color[k];
    }
    const idx=4*(i+j*W);for(let k=0;k<3;k++)data[idx+k]=T.DataUtils.toHalfFloat(col[k]);data[idx+3]=T.DataUtils.toHalfFloat(1);
  }
  const env=new T.DataTexture(data,W,H,T.RGBAFormat,T.HalfFloatType);
  env.minFilter=T.LinearFilter;env.magFilter=T.LinearFilter;env.wrapS=T.RepeatWrapping;env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(env).texture;pmrem.dispose();scene.environmentIntensity=.47;
  return env;
}
export function lightScene(T,scene) {
  const hemi=new T.HemisphereLight(0xadbfd2,0x65503e,.27);scene.add(hemi);
  const key=new T.DirectionalLight(0xc0d5e2,1.21);key.position.set(-5.3,8.1,3.1);scene.add(key);
  key.target.position.set(-.4,1.9,0);scene.add(key.target);
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-6.3,right:6.3,top:5.7,bottom:-5.7,near:.5,far:23});key.shadow.normalBias=.014;key.shadow.bias=-.00014;key.shadow.radius=2.1;
  const rim=new T.DirectionalLight(0xc3dce8,1.37);rim.position.set(-3,5,-4);scene.add(rim);
  const candleBounce=new T.PointLight(0xffb278,4.8,12,2);candleBounce.position.set(4.7,3.85,.2);scene.add(candleBounce);
  const stormGlow=new T.PointLight(0xaecfff,0,15,1.7);stormGlow.position.set(-1.95,3.84,-.36);scene.add(stormGlow);
  // Narrow folds of transmitted light where the curved lower wall focuses it on the wood.
  const poolUniforms={phase:{value:0},flash:{value:0}};
  const pool=new T.Mesh(new T.PlaneGeometry(10.8,5.3),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:poolUniforms,
    vertexShader:`varying vec2 ground;void main(){vec4 p=modelMatrix*vec4(position,1.);ground=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec2 ground;uniform float phase,flash;void main(){
      vec2 p=ground;float env=exp(-pow((p.x+.68)/2.53,4.));
      float curve=1.4+.135*sin(p.x*1.13+.6)+.21*cos(p.x*1.83-.2*sin(phase*3.));
      float v=p.y-curve,s=sin(3.1*p.x+phase*3.+1.1*sin(p.x*2.7-phase));
      float focus=exp(-v*v*86.)*(.44+.31*s)+.22*exp(-pow((v-.16-.15*s)*8.,2.));
      float warm=exp(-pow((p.x-1.35)/1.6,2.));
      vec3 light=mix(vec3(.035,.091,.099),vec3(.115,.055,.021),warm);
      gl_FragColor=vec4(light,env*focus*(.42+flash*.95));
    }`
  }));
  pool.rotation.x=-Math.PI/2;pool.position.y=.012;pool.renderOrder=-5;scene.add(pool);
  return (flash,phase=0)=>{poolUniforms.phase.value=phase;poolUniforms.flash.value=flash;stormGlow.position.x=Math.sin(phase)>=0?-2.36:1.53;stormGlow.intensity=flash*22;candleBounce.intensity=4.8*(1-.21*flash);};
}
