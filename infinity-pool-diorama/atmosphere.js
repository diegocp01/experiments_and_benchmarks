import * as THREE from 'three';

export const sunDirection = new THREE.Vector3(-.51,.19,-.84).normalize();

// An HDR environment painted numerically on the sphere supplies reflections
// beyond the finite model. Local reflections in the pool use the actual scene.
export function lightStage(renderer,scene) {
  const w=512,h=256, data=new Float32Array(w*h*4);
  const {sin,cos,pow,max,exp,abs,PI}=Math;
  for(let j=0;j<h;j++) {
    const elevation=((j+.5)/h-.5)*PI, y=sin(elevation), radius=cos(elevation);
    for(let i=0;i<w;i++) {
      const azimuth=((i+.5)/w-.5)*2*PI, x=radius*cos(azimuth), z=radius*sin(azimuth);
      const facing=max(0,x*sunDirection.x+y*sunDirection.y+z*sunDirection.z);
      const glow=pow(facing,4)*exp(-abs(y)*3.5);
      const horizon=exp(-abs(y)*3.6);
      const disc=pow(facing,2500)*17+pow(facing,64)*1.9;
      const low=y<0?.24+.45*exp(y*6):1.;
      const haze=.86+.14*sin(azimuth*11.+sin(elevation*44.)+sin(azimuth*21.)*.3);
      const pos=4*(i+j*w);
      data[pos]=low*(.087+.56*horizon+1.28*glow*haze+disc);
      data[pos+1]=low*(.155+.42*horizon+.40*glow*haze+disc*.52);
      data[pos+2]=low*(.34+.24*horizon+.08*glow+disc*.22);
      data[pos+3]=1;
    }
  }
  const env=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);
  env.mapping=THREE.EquirectangularReflectionMapping;env.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer), target=pmrem.fromEquirectangular(env);
  scene.environment=target.texture;scene.environmentIntensity=.65;
  pmrem.dispose();env.dispose();
  const hemi=new THREE.HemisphereLight(0xb7d6ff,0x9b7362,1.05);scene.add(hemi);
  const key=new THREE.DirectionalLight(0xffca98,2.45);
  key.position.set(-28,22,-38);
  key.target.position.set(0,4,0);scene.add(key,key.target);
  key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-29,right:29,top:19,bottom:-17,near:1,far:90});
  key.shadow.normalBias=.018;key.shadow.bias=-.00016;
  key.shadow.radius=4.1; key.shadow.blurSamples=9;key.shadow.intensity=.92;
  const fill=new THREE.DirectionalLight(0xb9d7f7,1.05);
  fill.position.set(12,24,31);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffbe8e,.52);
  rim.position.set(-24,6,15);scene.add(rim);
  return dusk=>{
    hemi.intensity=.72-.27*dusk;key.intensity=2.37-1.17*dusk;
    key.color.setRGB(1.,.58+.12*(1-dusk),.34+.10*(1-dusk));
    fill.intensity=.66-.23*dusk; scene.environmentIntensity=.55-.16*dusk;
  };
}

const passVertex='varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const tri=new THREE.BufferGeometry();
tri.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0,-1,3,0],3));
tri.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
function pass(shader, uniforms={}) {
  const material=new THREE.ShaderMaterial({vertexShader:passVertex,fragmentShader:shader,uniforms,depthTest:false,depthWrite:false});
  const scene=new THREE.Scene(), mesh=new THREE.Mesh(tri,material);mesh.frustumCulled=false;scene.add(mesh);
  return {scene,uniforms};
}

// A distant haze bank and a broad shadow ground the floating study in dark air.
export function makeFilm(renderer) {
  const cam=new THREE.Camera(), dim=new THREE.Vector2();
  const sky=pass(`
    varying vec2 v; uniform float dusk, azimuth, aspect;
    float hash(vec2 p){p=fract(p*vec2(143.1,317.7));p+=dot(p,p+17.17);return fract(p.x*p.y);}
    float noise2(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
    void main(){
      vec2 p=v;
      float west=smoothstep(-.10,.91,cos(azimuth-.50));
      float sunX=.164+.47*sin(azimuth-.46),sunY=.549-.033*dusk;
      vec2 solar=(p-vec2(sunX,sunY))*vec2(aspect,1.);
      float r=length(solar);
      float warm=exp(-dot(solar*vec2(.90,2.70),solar*vec2(.90,2.70))*4.6)*west;
      float belt=exp(-pow((p.y-sunY)*5.3,2.));
      vec3 c=mix(vec3(.007,.009,.015),vec3(.018,.031,.061),smoothstep(.04,.96,p.y));
      c+=belt*mix(vec3(.062,.045,.065),vec3(.027,.031,.053),dusk);
      c+=warm*mix(vec3(.42,.114,.026),vec3(.20,.056,.031),dusk);
      float cloudX=p.x*max(.9,aspect)+azimuth*.09;
      float distortion=noise2(vec2(cloudX*3.2,p.y*12.))*.10;
      float cloud=.47*noise2(vec2(cloudX*7.+distortion,p.y*48.+distortion))
        +.30*noise2(vec2(cloudX*17.,p.y*127.+distortion*9.))
        +.17*noise2(vec2(cloudX*41.,p.y*299.))+.06*noise2(vec2(cloudX*105.,p.y*644.));
      float haze=exp(-pow((p.y-sunY)*9.1,2.));
      float ribbons=smoothstep(.44,.71,cloud)*haze*west;
      c*=1.-.31*ribbons;
      c+=vec3(.18,.059,.013)*exp(-pow(solar.y*28.,2.)-pow(solar.x*3.9,2.))*west*(1.-dusk*.5);
      float sunVisibility=(1.-smoothstep(.25,.86,dusk))*(1.-smoothstep(.46,.70,cloud)*.92)*west;
      float core=1.-smoothstep(.0053,.0078,r);
      c+=vec3(1.8,.86,.32)*sunVisibility*(core+.14*exp(-r*64.)+.045*exp(-r*11.));
      vec2 shadow=(p-vec2(.51,.254))*vec2(3.22,16.);
      c*=1.-.51*exp(-dot(shadow,shadow));
      c*=.70+.30*max(0.,1.-dot(p-.5,p-.5)*1.4);
      gl_FragColor=vec4(c,1.);
    }`,{dusk:{value:0},azimuth:{value:.4},aspect:{value:1.6}});
  const makeTarget=(depth=false)=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:depth,stencilBuffer:false,generateMipmaps:false, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter});
  const frame=makeTarget(true);
  frame.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  frame.depthTexture.minFilter=THREE.NearestFilter;frame.depthTexture.magFilter=THREE.NearestFilter;
  frame.samples=renderer.capabilities.maxSamples>=4?4:0;
  const glow=makeTarget(),blur=makeTarget(),soft=makeTarget();
  const extract=pass(`uniform sampler2D tex;uniform vec2 pixel;varying vec2 v;
    void main(){ vec3 s=vec3(0.);for(int i=0;i<4;i++) {
      vec2 o=vec2(float(i/2)-.5,float(i-2*(i/2))-.5)*pixel*1.7;
      vec3 c=texture2D(tex,v+o).rgb;float k=max(c.r,max(c.g,c.b));s+=c*smoothstep(.73,1.95,k);
    } gl_FragColor=vec4(s*.25,1.);}`,{tex:{value:frame.texture},pixel:{value:new THREE.Vector2()}});
  const gauss=pass(`uniform sampler2D tex;uniform vec2 stepUV;varying vec2 v;
    void main(){vec3 c=texture2D(tex,v).rgb*.227027;
      c+=(texture2D(tex,v+stepUV*1.384615).rgb+texture2D(tex,v-stepUV*1.384615).rgb)*.316216;
      c+=(texture2D(tex,v+stepUV*3.230769).rgb+texture2D(tex,v-stepUV*3.230769).rgb)*.070270;
      gl_FragColor=vec4(c,1.);}`,{tex:{value:null},stepUV:{value:new THREE.Vector2()}});
  const aoTarget=makeTarget();
  // Horizon sampling in view space darkens recesses and contacts. Select the
  // smaller depth derivative at geometry edges to keep thin details clean.
  const ao=pass(`varying vec2 v; uniform sampler2D depthMap; uniform vec2 px; uniform vec2 invProjection;
    uniform float nearClip,farClip;
    vec3 positionAt(vec2 p){
      float d=texture2D(depthMap,p).r;
      float z=nearClip*farClip/(farClip-d*(farClip-nearClip));
      return vec3((2.*p-1.)*invProjection*z,-z);
    }
    void main(){
      vec3 P=positionAt(v);float z=-P.z;
      if(z>farClip*.97){gl_FragColor=vec4(1.);return;}
      vec3 a=positionAt(v+vec2(px.x,0.))-P, b=P-positionAt(v-vec2(px.x,0.));
      vec3 c=positionAt(v+vec2(0.,px.y))-P, d=P-positionAt(v-vec2(0.,px.y));
      vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float rotation=fract(dot(mod(floor(gl_FragCoord.xy),vec2(4.)),vec2(.5625,.3125)))*6.28318;
      float occ=0.;
      for(int i=0;i<18;i++){
        float t=(float(i)+.55)/18.;
        float angle=rotation+float(i)*2.399963;
        float r=.085+1.15*t*t;
        vec2 offset=vec2(cos(angle),sin(angle))*r/(2.*invProjection*z);
        vec3 D=positionAt(v+offset)-P;float distanceToSample=length(D);
        float h=max(0.,dot(N,D)/max(.0001,distanceToSample)-.062);
        occ+=h*(1.-smoothstep(r*.37,r*2.6,distanceToSample));
      }
      gl_FragColor=vec4(vec3(clamp(1.-2.32*occ/18.,.43,1.)),1.);
    }`,{depthMap:{value:frame.depthTexture},px:{value:new THREE.Vector2()},invProjection:{value:new THREE.Vector2()},nearClip:{value:.08},farClip:{value:410}});
  const mix=pass(`uniform sampler2D frame,bloom,depthMap,aoMap;
    uniform float nearClip,farClip,focus;uniform vec2 pixel;varying vec2 v;
    float zAt(vec2 p){return nearClip*farClip/(farClip-texture2D(depthMap,p).r*(farClip-nearClip));}
    void main(){
      float z=zAt(v);float coc=clamp(abs(1.-focus/z)*6.5,0.,3.8);
      vec3 c=texture2D(frame,v).rgb*.24;float total=.24;
      for(int i=0;i<9;i++){
        float a=float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/9.)*coc*pixel;
        float dz=zAt(v+o);float w=.0844*(1.-smoothstep(.02,.22,(z-dz)/max(z,1.)));
        c+=texture2D(frame,v+o).rgb*w;total+=w;
      }
      c/=total;
      float ambient=texture2D(aoMap,v).r;
      c*=mix(vec3(.82,.89,.96),vec3(1.),ambient)*ambient;
      c+=texture2D(bloom,v).rgb*.31;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
      gl_FragColor.rgb+=grain*.0045;
    }`,{frame:{value:frame.texture},bloom:{value:soft.texture},depthMap:{value:frame.depthTexture},
      aoMap:{value:aoTarget.texture},pixel:{value:new THREE.Vector2()},nearClip:{value:.08},farClip:{value:410},focus:{value:60}});
  function draw(p,target){renderer.setRenderTarget(target);renderer.render(p.scene,cam);}
  renderer.autoClear=false;
  return {
    resize(){
      renderer.getDrawingBufferSize(dim);frame.setSize(dim.x,dim.y);
      aoTarget.setSize(Math.max(1,Math.round(dim.x*.66)),Math.max(1,Math.round(dim.y*.66)));
      ao.uniforms.px.value.set(1/dim.x,1/dim.y);mix.uniforms.pixel.value.set(1/dim.x,1/dim.y);
      const w=Math.max(1,Math.round(dim.x/4)),h=Math.max(1,Math.round(dim.y/4));
      for(const tex of [glow,blur,soft])tex.setSize(w,h);
      extract.uniforms.pixel.value.set(1/dim.x,1/dim.y);
      sky.uniforms.aspect.value=dim.x/dim.y;
    },
    render(scene,camera,dusk,azimuth,focus){
      sky.uniforms.dusk.value=dusk;sky.uniforms.azimuth.value=azimuth;
      renderer.setRenderTarget(frame);renderer.clear();renderer.render(sky.scene,cam);renderer.render(scene,camera);
      ao.uniforms.invProjection.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
      draw(ao,aoTarget);mix.uniforms.focus.value=focus;
      draw(extract,glow);
      gauss.uniforms.tex.value=glow.texture;gauss.uniforms.stepUV.value.set(1.65/glow.width,0);draw(gauss,blur);
      gauss.uniforms.tex.value=blur.texture;gauss.uniforms.stepUV.value.set(0,1.65/glow.height);draw(gauss,soft);
      draw(mix,null);
    }
  };
}
