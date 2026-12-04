import * as THREE from 'three';
import {buildWater} from '../water.js?storage=reference-v2&review=2-gradient';
import {provenance} from './review-metrics.js?v=pro2-serial';
const output=document.getElementById('result'),button=document.getElementById('run');
button.onclick=async()=>{
 button.disabled=true;output.textContent='Preparing checkerboard tank';
 const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(400,300);renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;document.body.append(renderer.domElement);
 try{
  const capture=await provenance(renderer,THREE.REVISION);capture.scope='Paused optical fixture at 400 x 300 pixels; no simulation or performance benchmark';capture.particleTextureSize=8;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#7c858b');
  const pixels=new Uint8Array(16*16*4);for(let j=0;j<16;j++)for(let i=0;i<16;i++){const k=4*(j*16+i),v=(i+j)%2?210:50;pixels.set([v,v,v,255],k);}
  const checker=new THREE.DataTexture(pixels,16,16,THREE.RGBAFormat);checker.colorSpace=THREE.SRGBColorSpace;checker.needsUpdate=true;
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,12.13),new THREE.MeshBasicMaterial({map:checker}));floor.rotation.x=-Math.PI/2;scene.add(floor);
  const rod=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,6,20),new THREE.MeshBasicMaterial({color:'#d69252'}));rod.position.set(-2,3,1);rod.castShadow=true;scene.add(rod);
  const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(5,12,5);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16});scene.add(sun);
  const shared={uFoamTex:{value:null}},bed=new Float32Array(64*32*4);
  const water=buildWater(renderer,scene,bed,shared,{Ns:64,Nw:32,particles:8});
  water.reset({forcing:false});
  const camera=new THREE.PerspectiveCamera(44,4/3,.2,150);camera.position.set(-14,14,25);camera.lookAt(0,1.5,0);water.render(camera);
  camera.position.set(-7,11,27);camera.lookAt(0,1.5,0);
  const read=()=>{const a=new Uint8Array(400*300*4),gl=renderer.getContext();gl.readPixels(0,0,400,300,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
  water.render(camera);const moved=read();let matrixError=0;
  shared.uCameraWorld.value.elements.forEach((v,i)=>matrixError=Math.max(matrixError,Math.abs(v-camera.matrixWorld.elements[i])));
  water.render(camera);const settled=read();let different=0,maxDifference=0,min=255,max=0;
  for(let i=0;i<moved.length;i++){const d=Math.abs(moved[i]-settled[i]);if(d)different++;maxDifference=Math.max(maxDifference,d);if(i%4!==3){min=Math.min(min,moved[i]);max=Math.max(max,moved[i]);}}
  output.textContent=JSON.stringify({pass:matrixError<1e-10&&different===0&&max-min>32,matrixError,differentChannels:different,maxChannelDifference:maxDifference,imageRange:[min,max],capture},null,2);
 }catch(error){output.textContent=error.stack;}
 finally{button.disabled=false;}
};
