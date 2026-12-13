import * as THREE from './vendor/three.module.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a,b,x) => {const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k);};

// Radiance panorama for the curtain wall. A distant city interrupts the bright horizon
// with blocks of different heights, rooftop profiles and intermittent bands of windows.
function cityRadiance(renderer) {
  const w=768, h=256, pixels=new Uint16Array(w*h*4);
  let seed=128417;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const skyLine=new Float32Array(w), block=new Float32Array(w);
  for(let x=0;x<w;) {
    const width=3+Math.floor(rand()*13), height=.013+rand()**2*.20, tone=.09+rand()*.10;
    for(let i=0;i<width&&x+i<w;i++){
      skyLine[x+i]=height+(i>2&&i<width-2?.009:0);
      block[x+i]=tone*(i<width*.3?.72:1);
    }
    x+=width;
  }
  const half=THREE.DataUtils.toHalfFloat;
  for(let y=0;y<h;y++) {
    const e=Math.sin((y/h-.5)*Math.PI);
    for(let x=0;x<w;x++){
      const a=x/w*Math.PI*2, warm=.5+.5*Math.cos(a-.3);
      const cloud=.5+.5*Math.sin(a*3+e*12+Math.sin(a*5-e*9)) * Math.cos(e*8-a*2);
      const horizon=Math.exp(-Math.abs(e)*3.5);
      let r=.28+.92*horizon+.42*warm*horizon, g=.49+.85*horizon, b=.74+.55*horizon;
      const clouds=smooth(.55,.96,cloud)*smooth(.03,.22,e);
      r+=clouds*.88;g+=clouds*.85;b+=clouds*.72;
      if(e<skyLine[x]) {
        const glint=e>0&&((x%4)===1)&&(Math.floor(e*260)%3===0);
        const v=e<-.01?.12:block[x]+(glint?.32:0);
        r=v*.84;g=v*1.04;b=v*1.24;
      }
      const sun=14*Math.exp(-((Math.sin((a-.75)/2)*2)**2+(e-.34)**2)*280);
      const idx=(y*w+x)*4;
      [r+sun,g+sun*.79,b+sun*.53,1].forEach((v,c)=>pixels[idx+c]=half(v));
    }
  }
  const tex=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  tex.mapping=THREE.EquirectangularReflectionMapping;tex.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer), env=pmrem.fromEquirectangular(tex);
  tex.dispose();pmrem.dispose();return env.texture;
}

export function createAtmosphere(scene,renderer) {
  scene.environment=cityRadiance(renderer);
  const hemi=new THREE.HemisphereLight(0xe3edff,0x998979,1.35);
  const sun=new THREE.DirectionalLight(0xffe1b2,3.4);
  const rim=new THREE.DirectionalLight(0xc7e2ff,.9);rim.position.set(-22,20,-18);
  scene.add(hemi,sun,sun.target,rim);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:28,bottom:-28,near:1,far:135});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;sun.shadow.radius=1.6;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(230,230),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{},vertexShader:`varying vec2 pos;
    void main(){vec4 p=modelMatrix*vec4(position,1.);pos=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec2 pos;void main(){
      vec2 uv=pos/3.;vec2 dist=abs(fract(uv-.5)-.5)/fwidth(uv);
      float grid=1.-min(min(dist.x,dist.y),1.);
      float fade=exp(-dot(pos,pos)/1250.);
      gl_FragColor=vec4(.27,.35,.37,grid*.039*fade);}`
  }));
  ground.rotation.x=-Math.PI/2;ground.position.y=-6.8;scene.add(ground);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(60,52),new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){vec2 p=v*vec2(1.05,1.15);float a=max(0.,1.-dot(p,p));gl_FragColor=vec4(.015,.019,.022,a*a*a*.68);}`
  }));
  shadow.position.y=-6.79;shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const noon=new THREE.Color(0xffdfae),dusk=new THREE.Color(0xff9954),moon=new THREE.Color(0xb3d3ff);
  const stage=document.querySelector('main');
  return function light(t){
    const angle=2*Math.PI*(t*10+.105);
    const altitude=Math.sin(angle);
    const night=1-smooth(-.42,.24,altitude);
    const sunset=1-smooth(.04,.74,Math.abs(altitude));
    const bearing=angle+.55, yTarget=2+14*smooth(.19,.78,t);
    sun.target.position.set(0,yTarget,0);
    sun.position.set(Math.cos(bearing)*44,yTarget+16+Math.abs(altitude)*48,Math.sin(bearing)*44);
    sun.color.copy(noon).lerp(dusk,sunset*.92).lerp(moon,night);
    sun.intensity=3.3+.75*Math.max(0,altitude)-2.53*night;
    hemi.intensity=.78-.48*night;rim.intensity=.66-.36*night;
    hemi.color.setRGB(.67-.44*night,.81-.45*night,1-.23*night);
    scene.environmentIntensity=.66-.40*night;
    scene.environmentRotation.y=.22*Math.sin(angle)+.2;
    stage.style.setProperty('--night',night.toFixed(3));
    stage.style.setProperty('--dusk',(sunset*(1-night)).toFixed(3));
    return {night,label:night>.64?'Night':sunset>.55?(Math.cos(angle)>0?'Dawn':'Dusk'):'Daylight'};
  };
}
