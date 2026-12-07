import * as T from './vendor/three.module.js';
import {buildStructure} from './structure.js';
import {buildExterior} from './exterior.js';
import {addFinishes} from './finishes.js';
import {buildInteriors} from './interiors.js';
import {buildTransport} from './transport.js';
import {buildPeople} from './people.js';
import {batchStatic} from './batch.js';
import {lightScene,lightRooms,wetPavement,mirrorSystem} from './lighting.js';
import {createPost} from './post.js';
import {createCamera,presets} from './camera.js';

const $=s=>document.querySelector(s);
const canvas=$('#view'),status=$('#loading');
function start(){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  renderer.info.autoReset=false;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;renderer.setClearColor(0x111d28);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const scene=new T.Scene();scene.background=new T.Color(0x131f2a);
  const orbit=createCamera(canvas);const camera=orbit.camera;
  lightScene(scene,renderer);
  const wet=wetPavement(),shell=buildStructure(scene);
  const exterior=buildExterior(scene,shell.materials,wet.material);
  buildInteriors(scene);const finishes=addFinishes(scene,shell.materials);
  const vehicles=buildTransport(scene),people=buildPeople(scene);
  batchStatic(scene);lightRooms(scene);
  const post=createPost(renderer),mirror=mirrorSystem(exterior.roads,wet,renderer,scene);
  let drawCount=0,playing=true,time=5.6,last=performance.now(),lastShadow=-10;
  let still=false,dirty=true;
  const lastPosition=new T.Vector3(),lastRotation=new T.Quaternion();
  let accumulated=0,frameSamples=0;
  const initialDpr=Math.min(devicePixelRatio||1,1.65);
  let resolution=initialDpr;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(resolution);renderer.setSize(w,h,false);
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    post.size(size.x,size.y);mirror.size(size.x,size.y);
    camera.aspect=w/h;camera.updateProjectionMatrix();orbit.update(1,false);dirty=true;
  }
  function draw(){
    renderer.info.reset();
    finishes(time);exterior.update(time);vehicles(time);people(time);
    if(Math.abs(time-lastShadow)>.62||dirty){renderer.shadowMap.needsUpdate=true;lastShadow=time;}
    // Reflect after moving the vehicles, so the light bar and its image share a phase.
    mirror.draw(camera);post.draw(scene,camera);
    lastPosition.copy(camera.position);lastRotation.copy(camera.quaternion);
    drawCount++;dirty=false;status.hidden=true;document.documentElement.dataset.ready='true';
  }
  function frame(now){
    const dt=Math.max(0,Math.min((now-last)/1000,.15));last=now;
    if(!still&&!document.hidden){
      if(playing)time=(time+dt)%72;
      orbit.update(dt,playing);
      const moved=lastPosition.distanceToSquared(camera.position)>1e-9 || 1-Math.abs(lastRotation.dot(camera.quaternion))>1e-10;
      if(playing||dirty||moved)draw();
      if(playing&&dt>0){
        accumulated+=dt;frameSamples++;
        if(accumulated>=3.0){
          const interval=accumulated/frameSamples;
          if(interval>.040 && resolution>.82){resolution=Math.max(.82,resolution*.82);resize();}
          accumulated=0;frameSamples=0;
        }
      }
    }
    requestAnimationFrame(frame);
  }
  const levels=$('#levels'),level=$('#level');
  function openMenu(v){level.setAttribute('aria-expanded',String(v));levels.hidden=!v;}
  const buttons=[];
  function focus(i,immediate=false){
    orbit.jump(i,immediate);$('#selection').textContent=presets[i][1];
    buttons.forEach((b,j)=>b.setAttribute('aria-current',String(j===i)));openMenu(false);dirty=true;
  }
  presets.forEach(([code,name],i)=>{
    const b=document.createElement('button'),s=document.createElement('span');
    s.className='level-code';s.textContent=code;b.append(s,document.createTextNode(name));
    b.setAttribute('aria-current',String(i===0));b.onclick=()=>focus(i);levels.appendChild(b);buttons.push(b);
  });
  level.onclick=()=>openMenu(levels.hidden);
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.level-picker'))openMenu(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){openMenu(false);level.blur();}});
  $('#home').onclick=()=>focus(0);
  function pause(value){
    playing=!value;
    const b=$('#pause'),desc=playing?'Pause scene':'Play scene';
    b.title=desc;b.setAttribute('aria-label',desc);b.setAttribute('aria-pressed',String(!playing));
    b.querySelector('use').setAttribute('href',playing?'#i-pause':'#i-play');
  }
  $('#pause').onclick=()=>pause(playing);
  if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)$('#fullscreen').hidden=true;
  $('#fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen();}
  };
  if(matchMedia('(pointer:coarse)').matches)$('#zoom-copy').textContent='Pinch to zoom';
  document.addEventListener('visibilitychange',()=>{last=performance.now();});
  resize();window.addEventListener('resize',resize);
  // Deterministic frames for render inspection or high-resolution captures.
  window.nightShift={
    frame(seconds,view=0,pose=null){still=true;time=((seconds%72)+72)%72;focus(view,true);if(pose)orbit.pose(...pose);orbit.update(1,false);dirty=true;draw();},
    live(){still=false;last=performance.now();orbit.manual();},
    describe(){return{time,drawCount,playing,view:orbit.state,renderer:renderer.getContext().getParameter(renderer.getContext().RENDERER),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};},
  };
  draw();last=performance.now();requestAnimationFrame(frame);
}
try{start();}catch(error){
  status.textContent='The 3D scene requires WebGL 2. '+error.message;console.error(error);
}
