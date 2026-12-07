import * as T from './vendor/three.module.min.js';
import {createShip} from './ship.js';
import {createDesk} from './desk.js';
import {createStorm} from './storm.js';
import {innerRadius} from './bottle.js';
import {makeRoomLight,lightScene} from './scenery.js';
import {makeOptics} from './optics.js';
import {createOrbit} from './camera.js';
const canvas=document.getElementById('view'),status=document.getElementById('status');
function start(){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x111a22);
  scene.fog=new T.FogExp2(0x111922,.025);
  const camera=new T.PerspectiveCamera(32,1,.1,110);
  const room=makeRoomLight(T,renderer,scene);
  const light=lightScene(T,scene),desk=createDesk(T,scene);
  // Capture the actual cabin, chart, and candlestick before installing the miniature.
  const exterior=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe=new T.CubeCamera(.09,140,exterior);probe.position.set(0,2.67,0);probe.update(renderer,scene);
  const storm=createStorm(T,scene,innerRadius),ship=createShip(T,scene);
  const optics=makeOptics(T,renderer,scene,camera,room,exterior.texture),orbit=createOrbit(T,canvas,camera);
  function resize(){const w=innerWidth,h=innerHeight;
    const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2450000/(w*h)));
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);camera.aspect=w/h;
    // Keep the viewing position near the table on narrow screens; accommodate the bottle with the lens.
    camera.fov=Math.max(32,2*T.MathUtils.radToDeg(Math.atan(T.MathUtils.lerp(5.48,6.36,T.MathUtils.smoothstep(camera.aspect,.65,1.42))/(13.75*camera.aspect))));
    camera.updateProjectionMatrix();
    optics.resize(canvas.width,canvas.height);
  }
  resize();window.addEventListener('resize',resize);
  function lightning(t) {
    const pulse=(at,width,height)=>{const d=t-at;return d<0?0:height*(1-Math.exp(-d/.045))*Math.exp(-d/width);};
    return Math.min(1,pulse(3.10,.115,.67)+pulse(3.32,.26,1.19)+pulse(9.83,.205,.88)+pulse(10.13,.12,.44));
  }
  let elapsed=0,last=0;
  function draw(now){
    const dt=last?(now-last)/1000:0;last=now;elapsed=(elapsed+dt)%14;
    const phase=elapsed/14*2*Math.PI,flash=lightning(elapsed);
    ship(phase,flash);storm(phase,flash);desk(phase,flash);light(flash,phase);
    optics.draw(flash,orbit(dt),phase);
    if(!status.classList.contains('ready')){status.classList.add('ready');status.setAttribute('aria-hidden','true');}
    requestAnimationFrame(draw);
  }
  document.addEventListener('visibilitychange',()=>{last=0;});
  requestAnimationFrame(draw);
}
try{start();}catch(err){status.textContent='This scene requires a browser with WebGL 2 graphics enabled.';console.error(err);}
