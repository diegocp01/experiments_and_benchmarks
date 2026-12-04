import * as THREE from 'three';
import {FOAM} from '../water-transport.js?v=r187-splash-6';
import {DISPLAY_HEIGHT,DISPLAY_NORMAL} from '../water-display.js?v=r187-splash-6';

const result=document.getElementById('result'),button=document.getElementById('run');
button.onclick=()=>{
 const renderer=new THREE.WebGLRenderer(),n=32,dt=1/60;
 document.body.append(renderer.domElement);renderer.setSize(n,n);
 const scene=new THREE.Scene(),camera=new THREE.Camera();
 const target=new THREE.WebGLRenderTarget(n,n,{type:THREE.FloatType,depthBuffer:false});
 const geometry=new THREE.PlaneGeometry(2,2);
 const material=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:FOAM,
  uniforms:{uImpact:{value:null},uState:{value:null},uBed:{value:null},uPrev:{value:null},uWorld:{value:new THREE.Vector2(24,12)},uTexel:{value:new THREE.Vector2(1/n,1/n)},uDt:{value:dt}},
 });
 scene.add(new THREE.Mesh(geometry,material));
 function evaluate(vx,vy,mode='slope'){
  const state=new Float32Array(n*n*4),bed=new Float32Array(state.length),prev=new Float32Array(state.length);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=(j*n+i)*4,b=mode==='slope'?1+2*((i+.5)/n*24-12):1;
   const h=mode==='dry'?0:mode==='wall'?(i<15?3:0):Math.max(5-b,0);
   bed[k]=b;state[k]=h;state[k+1]=h*vx;state[k+2]=h*vy;
   if(mode==='dry'){prev[k+1]=1;prev[k+3]=5;}
  }
  const textures=[state,bed,prev].map(a=>{const t=new THREE.DataTexture(a,n,n,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t;});
  [material.uniforms.uState.value,material.uniforms.uBed.value,material.uniforms.uPrev.value]=textures;
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  const pixel=new Float32Array(4);renderer.readRenderTargetPixels(target,15,16,1,1,pixel);
  textures.forEach(t=>t.dispose());return [...pixel];
 }
 function wallNormals(){
  const data=new Float32Array(n*n*4),bed=new Float32Array(data.length);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=4*(j*n+i);data[k]=i<16?2:0;bed[k]=i<16?0:4;}
  const texture=a=>{const t=new THREE.DataTexture(a,n,n,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t;};
  const stateTexture=texture(data),bedTexture=texture(bed),display=new THREE.WebGLRenderTarget(n,n,{type:THREE.FloatType,depthBuffer:false});
  const heightMat=new THREE.ShaderMaterial({vertexShader:material.vertexShader,fragmentShader:DISPLAY_HEIGHT,uniforms:{uRipple:{value:null},uState:{value:stateTexture},uBed:{value:bedTexture}}});
  const normalMat=new THREE.ShaderMaterial({vertexShader:material.vertexShader,fragmentShader:DISPLAY_NORMAL,uniforms:{uDisplay:{value:display.texture},uCell:{value:new THREE.Vector2(.1,.1)}}});
  scene.children[0].material=heightMat;renderer.setRenderTarget(display);renderer.render(scene,camera);
  scene.children[0].material=normalMat;renderer.setRenderTarget(target);renderer.render(scene,camera);
  const pixels=new Float32Array(n*n*4);renderer.readRenderTargetPixels(target,0,0,n,n,pixels);
  let maxTilt=0;for(let j=2;j<n-2;j++)for(let i=13;i<=17;i++){const k=4*(j*n+i);maxTilt=Math.max(maxTilt,Math.hypot(pixels[k],pixels[k+2]),Math.abs(pixels[k+1]-1));}
  for(const t of [stateTexture,bedTexture,display,heightMat,normalMat])t.dispose();
  scene.children[0].material=material;return maxTilt;
 }
 try{
  const incoming=evaluate(2,0),retreating=evaluate(-2,0),parallel=evaluate(0,2),stationary=evaluate(0,0);
  const dry=evaluate(0,0,'dry'),wall=evaluate(0,0,'wall');
  const wallNormalDeviation=wallNormals();
  const checks={
   highWallKeepsWaterNormalVertical:wallNormalDeviation<1e-6,
   incomingFoam:incoming[0]>0&&incoming[2]>0,
   noRetreatImpact:retreating[0]<1e-7&&retreating[2]<1e-7,
   noParallelImpact:parallel[0]<1e-7&&parallel[2]<1e-7,
   noStationaryFoam:stationary[0]===0&&stationary[2]===0,
   wetReachMatchesWater:Math.abs(incoming[3]-5)<1e-6,
   dryHistoryFades:Math.abs(dry[1]-Math.exp(-dt*.11))<1e-6&&Math.abs(dry[3]-(5-dt*.055))<1e-6,
   adjacentWallContact:wall[1]===1&&Math.abs(wall[3]-4)<1e-6,
  };
  result.textContent=JSON.stringify({pass:Object.values(checks).every(Boolean),checks,wallNormalDeviation,rgba:{incoming,retreating,parallel,stationary,dry,wall}},null,2);
 }catch(error){result.textContent=error.stack;}
 finally{geometry.dispose();material.dispose();target.dispose();renderer.dispose();renderer.domElement.remove();}
};
