import * as THREE from 'three';
import {canvasTexture,clamp,smooth} from './kit.js';

// A high dynamic range environment is synthesized in linear light for polished metal and glazing.
function environment(renderer){
  const W=384,H=192,d=new Float32Array(W*H*4);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const lat=((j+.5)/H-.5)*Math.PI,lon=((i+.5)/W-.5)*Math.PI*2;
    const y=Math.sin(lat),z=Math.cos(lat)*Math.sin(lon),x=Math.cos(lat)*Math.cos(lon);
    const sky=smooth(-.18,.72,y),haze=Math.exp(-Math.abs(y-.04)*6.5);
    const west=Math.pow(Math.max(0,-x*.87+z*.45),3);
    const sunDistance=(x+.84)**2+(y-.36)**2+(z-.40)**2;
    const sun=18*Math.exp(-sunDistance*420)+4.6*Math.exp(-sunDistance*24);
    const streak=(.5+.5*Math.sin(lon*6+lat*21))*Math.exp(-(((y-.09)*9)**2))*west;
    const k=(j*W+i)*4;
    d[k]=.105+.42*sky+haze*(.63+west*1.5)+sun+streak*.5;
    d[k+1]=.122+.54*sky+haze*(.53+west*.57)+sun*.66+streak*.22;
    d[k+2]=.14+.83*sky+haze*(.47+west*.12)+sun*.31+streak*.1;d[k+3]=1;
  }
  const tex=new THREE.DataTexture(d,W,H,THREE.RGBAFormat,THREE.FloatType);tex.mapping=THREE.EquirectangularReflectionMapping;tex.needsUpdate=true;
  const gen=new THREE.PMREMGenerator(renderer),env=gen.fromEquirectangular(tex);tex.dispose();gen.dispose();return env.texture;
}
export function createLighting(scene,renderer){
  scene.environment=environment(renderer);
  const sun=new THREE.DirectionalLight('#ffca91',3),hem=new THREE.HemisphereLight('#bdcfe1','#7c7868',1.28),rim=new THREE.DirectionalLight('#bed5ee',1.15);
  sun.castShadow=true;sun.position.set(-220,150,155);rim.position.set(154,130,-192);
  const s=sun.shadow;s.mapSize.set(4096,4096);
  Object.assign(s.camera,{left:-273,right:273,bottom:-153,top:153,near:3,far:800});s.camera.updateProjectionMatrix();
  s.normalBias=.035;s.bias=-.00009;s.radius=2.6;
  scene.add(sun,hem,rim,sun.target);
  const shade=canvasTexture(512,256,(c,w,h)=>{
    const img=c.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=Math.abs((i+.5)/w*2-1),z=Math.abs((j+.5)/h*2-1);
      const dist=Math.sqrt(Math.max(0,x-.57)**2*33+Math.max(0,z-.38)**2*13);
      const a=(1-smooth(0,1.15,dist))*.60;const k=(j*w+i)*4;img.data[k+3]=255*a;
    }c.putImageData(img,0,0);
  });
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(664,375),new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
  shadow.position.set(7,-30,4);shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;scene.add(shadow);
  const warm=new THREE.Color('#ffab64'),day=new THREE.Color('#ffecd0'),moon=new THREE.Color('#a2b9eb');
  const skyDay=new THREE.Color('#c0d2e6'),skyNight=new THREE.Color('#91abcf');
  const aim=new THREE.Vector3(),sunDir=new THREE.Vector3();
  return (hour,camera,focus)=>{
    // Summer civil daylight: the opening clock is in the last hour of direct sun.
    const sunH=Math.sin((hour-7.22)*Math.PI/12);
    const night=1-smooth(-.42,.086,sunH);
    const gold=1-smooth(.11,.65,sunH);
    sun.color.copy(day).lerp(warm,gold).lerp(moon,smooth(.38,1,night));
    sun.intensity=(3.2+gold*1.35)*(1-night)+.32*night;
    sunDir.set(-236,67+Math.max(0,sunH)*142+night*64,63);
    if(camera&&focus){
      const distance=camera.position.distanceTo(focus);
      const span=THREE.MathUtils.clamp(distance*.74,48,288);
      aim.copy(focus);aim.y=THREE.MathUtils.clamp(aim.y,-8,14);
      if(span>200)aim.lerp(new THREE.Vector3(),smooth(200,280,span));
      sun.target.position.copy(aim);sun.position.copy(aim).add(sunDir);
      if(Math.abs(s.camera.right-span)>1){
        Object.assign(s.camera,{left:-span,right:span,top:span*.76,bottom:-span*.76});
        s.camera.updateProjectionMatrix();
      }
    }else{sun.position.copy(sunDir);sun.target.position.set(0,0,0);}
    hem.color.copy(skyDay).lerp(skyNight,night);hem.intensity=.69-night*.50;
    rim.intensity=.53-.29*night;scene.environmentIntensity=.62-.45*night;
    renderer.toneMappingExposure=1.12-.12*night;
    return night;
  };
}
