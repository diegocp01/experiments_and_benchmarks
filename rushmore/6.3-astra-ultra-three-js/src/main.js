import {film} from './film.js';
import {envelope} from './envelope.js';
import {accessibility} from './occlusion.js';
import * as T from 'three';
import {addSky,haze} from './sky.js';
import {addForest} from './forest.js';
import * as hills from './highlands.js';
import {massif} from './geology.js';
import {granite} from './granite.js';
import {lights} from './light.js';
import {sculptures} from './sculpt.js';
import {navigate} from './navigation.js';

function start(){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  document.body.append(canvas);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.25,8000);
  const opt={...lights(renderer),haze};
  addSky(scene,opt);
  const stone=granite(opt);
  const rock=massif(stone);
  rock.add(sculptures(stone));
  scene.add(rock);
  const body=envelope(rock);
  const forest=addForest(scene,hills.ground,{...opt,
    saplings:body.saplings(),
    density:(x,z)=>Math.min(1,Math.max(0,(Math.hypot(x,(z+28)*.94)-66)/15)),
    heroes:[{x:-48,z:94,height:24.1},{x:-33,z:101,height:19.65}]
  });
  hills.addHighlands(scene,{...opt,crown:forest.crown});
  accessibility(renderer,rock);
  opt.bake(rock,forest.shadowGroup);
  const expose=film(scene,renderer);
  function draw(){
    expose();
    forest.update(camera);
    renderer.render(scene,camera);
  }
  const controls=navigate(camera,canvas,draw,hills.ground,body,forest);
  function resize(){
    camera.aspect=innerWidth/innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6, Math.sqrt(4250000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.updateProjectionMatrix();
    controls.update();
  }
  // The cloud and tree atlases and shadow map live only in GPU memory.
  // A restored context must recompute them before drawing again.
  canvas.addEventListener('webglcontextrestored',()=>location.reload(),{once:true});
  window.addEventListener('resize',resize);
  resize();
  if(location.search.includes('review'))window.review={renderer,camera,scene,controls,rock,draw,forest,body,ground:hills.ground};
}
try {start()} catch(error){
  console.error(error);
  const p=document.createElement('p');
  p.textContent='Unable to start Mount Rushmore. This scene needs WebGL 2. '+error.message;
  document.body.replaceChildren(p);
}
