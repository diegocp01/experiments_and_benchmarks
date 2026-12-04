import * as THREE from 'three';
import {FOAM} from '../water-transport.js';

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
  uniforms:{uState:{value:null},uBed:{value:null},uPrev:{value:null},uWorld:{value:new THREE.Vector2(24,12)},uTexel:{value:new THREE.Vector2(1/n,1/n)},uDt:{value:dt}},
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
 try{
  const incoming=evaluate(2,0),retreating=evaluate(-2,0),parallel=evaluate(0,2),stationary=evaluate(0,0);
  const dry=evaluate(0,0,'dry'),wall=evaluate(0,0,'wall');
  const checks={
   incomingFoam:incoming[0]>0&&incoming[2]>0,
   noRetreatImpact:retreating[0]<1e-7&&retreating[2]<1e-7,
   noParallelImpact:parallel[0]<1e-7&&parallel[2]<1e-7,
   noStationaryFoam:stationary[0]===0&&stationary[2]===0,
   wetReachMatchesWater:Math.abs(incoming[3]-5)<1e-6,
   dryHistoryFades:Math.abs(dry[1]-Math.exp(-dt*.11))<1e-6&&Math.abs(dry[3]-(5-dt*.055))<1e-6,
   adjacentWallContact:wall[1]===1&&Math.abs(wall[3]-4)<1e-6,
  };
  result.textContent=JSON.stringify({pass:Object.values(checks).every(Boolean),checks,rgba:{incoming,retreating,parallel,stationary,dry,wall}},null,2);
 }catch(error){result.textContent=error.stack;}
 finally{geometry.dispose();material.dispose();target.dispose();renderer.dispose();renderer.domElement.remove();}
};
