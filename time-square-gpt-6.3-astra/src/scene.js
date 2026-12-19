import {shops} from './shops.js';
import {plazas} from './plazas.js';
import {streetscape} from './streetscape.js';
import {fleet} from './fleet.js';
import {kiosks} from './kiosk.js';
import {composite,weather} from './effects.js';
import * as T from 'three';
import {city} from './city.js';
import {walkers} from './walkers.js';
import {crowds,rain} from './crowds.js';
import {runner} from './runner.js';
import {vehicle as bus} from './vehicles.js';
import {lava} from './lava.js';
import {finale} from './finale.js';
import {platforms,streets} from './platforms.js';
import {clamp,mix} from './game.js';

// Reflect the eye about the asphalt plane. A projective lookup keeps puddles
// registered with the signs when panning, zooming and jumping.
function puddles(renderer,scene,cam,street){
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(2,2);
  const size=new T.Vector2();
  const data={map:target.texture,matrix:new T.Matrix4()};
  const bias=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
  return ()=>{
    renderer.getDrawingBufferSize(size);
    target.setSize(Math.ceil(size.x*.48), Math.ceil(size.y*.48));
    mirror.position.copy(cam.position);
    mirror.position.y*=-1;
    mirror.rotation.set(-cam.rotation.x,cam.rotation.y,-cam.rotation.z,'YXZ');
    mirror.projectionMatrix.copy(cam.projectionMatrix);
    mirror.updateMatrixWorld();
    data.matrix.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    const spray=street.spray.visible;
    street.surface.visible=street.spray.visible=false;
    renderer.setRenderTarget(target);renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    street.surface.visible=true;street.spray.visible=spray;
    return data;
  }
}

export function graphics(canvas,g,look,images){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.08,340);
  scene.background=new T.Color(0x141a26);
  scene.fog=new T.FogExp2(0x3e4862,.0043);
  const ambient=new T.HemisphereLight(0xdde6ff,0x857982,1.12);
  const sun=new T.DirectionalLight(0xffede0,1.48);sun.position.set(-10,22,3);
  const rim=new T.DirectionalLight(0x70ccff,1.85);rim.position.set(5,3,-8);
  const fire=new T.DirectionalLight(0xff4207,0);fire.position.set(1,-4,0);
  scene.add(ambient,sun,rim,fire);
  const architecture=city(scene,images),sky=weather(scene);
  const shopfronts=shops(scene,images);
  // Bake only the skyline and signage into the chrome, paint and glass.
  architecture(0,-1,0,0);sky(0,g);
  const environment=new T.WebGLCubeRenderTarget(512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe=new T.CubeCamera(.3,320,environment);
  probe.position.set(0,2.6,-8);
  probe.update(renderer,scene);
  scene.environment=environment.texture;
  const cars=fleet(environment.texture,bus),vehicle=cars.create;
  const molten=lava(scene),path=platforms(scene,g,vehicle);
  const details=streets(scene,vehicle,images,molten.pavement),vendors=kiosks(scene,images),curb=streetscape(scene);
  const people=crowds(scene,images),drizzle=rain(scene),walk=walkers(scene,images);
  const square=plazas(scene);
  const hero=runner(environment.texture);scene.add(hero.model);
  const rescue=finale(scene),compose=composite(renderer,scene,cam);
  const reflect=puddles(renderer,scene,cam,molten);
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    cam.aspect=w/h;cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(Math.max(1.35,devicePixelRatio),1.8,Math.sqrt(2500000/(w*h))));
    renderer.setSize(w,h,false);
  }
  addEventListener('resize',resize);resize();
  let yaw=0,base=g.y,lateral=g.x,steep=0,lens=0;
  const ground=new T.Color(0x746d83),incandescent=new T.Color(0xff6935);
  const cool=new T.Color(0x43546b),smoke=new T.Color(0x775371);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  return function frame(dt,t,clean=false){
    const speed=Math.hypot(g.vx,g.vz);
    const won=g.mode==='won';
    const smooth=rate=>1-Math.exp(-rate*dt);
    const jumping=g.standing==null;
    const h=g.heat;
    // The lens starts on the roof beside the runner. Lift clear of the
    // crouched figure before pulling back so the head enters from below.
    const ease=T.MathUtils.smootherstep;
    const pull=ease(h,.285,.97);
    const crane=ease(h,.095,.47)*(1-ease(h,.47,.91));
    const brace=ease(h,.26,.49)*(1-ease(h,.53,.92));
    if(!h){base=g.y;lateral=g.x;steep=0;if(g.intro<=dt+.001){yaw=0;lens=look.zoom}}
    if(speed>.08||won){
      const to=won?0:Math.atan2(-g.vx,-g.vz);
      yaw+=Math.atan2(Math.sin(to-yaw),Math.cos(to-yaw))*smooth(14)
    }
    hero.model.visible=h>=.39;
    hero.model.rotation.y=yaw;
    // The physical jump window is forgiving. Plant the boots on the real
    // roof and ease out that correction in the first part of the jump.
    const footing=g.platforms[g.standing??g.last];
    const place=footing?.kind==='cab'?1-T.MathUtils.smoothstep(g.air*(jumping?1:0),0,.18):0;
    const footX=place?mix(g.x,footing.x+clamp(g.x-footing.x,-.65,.65),place):g.x;
    const footZ=place?mix(g.z,footing.z+clamp(g.z-footing.z,-.64,1.17),place):g.z;
    const footY=place?g.y-place*(.022+.038*(footX-footing.x)**2):g.y;
    hero.model.position.set(footX,footY,footZ);
    hero.pose(t,dt,speed,g.vy,!jumping,Math.max(g.land,brace),g.winTime);
    const portrait=clamp((1.14-cam.aspect)*1.55,0,1);
    lens=mix(lens,look.zoom,smooth(14));
    steep=mix(steep,clamp((-g.z-98)/8,0,1),smooth(6));
    const last=g.platforms[g.last];
    const goalY=jumping?Math.max(g.y-1.23,Math.min(g.y,last.baseY)):g.y;
    base=mix(base,goalY,smooth(jumping?5:10));
    lateral=mix(lateral,mix(g.x,9.95,steep*.54),smooth(10));

    // The yaw returns along the shortest arc while the eye is still near the cab.
    const angle=look.yaw, s=Math.sin(angle), c=Math.cos(angle);
    const orbit=clamp(.485+.18*steep+.065*portrait+look.pitch,-.28,1.43);
    const radius=(6.08+steep*.83+portrait*1.08)*Math.exp(-.34*lens);
    const distance=radius*Math.cos(orbit);
    const offset=(1-steep)*(.53-.42*portrait);
    const px=lateral+offset*c-s*distance,pz=g.z+c*distance+offset*s;
    const limit=g.z< -86?13.48:12.35;
    const collision=px>limit&&px>lateral?clamp((limit-lateral)/(px-lateral),.13,1):1;
    // Three damped impulses: initial fracture, front wheels, then the
    // pressure release beside the cab. Each starts from zero displacement.
    const pulse=(start,frequency,damping)=>{
      const age=Math.max(0,2*h-start);
      return Math.sin(age*frequency)*Math.exp(-age*damping);
    };
    const shake=reduced?0:(pulse(0,46,8)+1.3*pulse(.63,34,7)+1.6*pulse(1.26,28,8))*(1-ease(h,.84,1));
    const sway=reduced?0:(pulse(.035,27,7)-pulse(.68,23,8)+pulse(1.31,25,8))*(1-ease(h,.84,1));
    const step=reduced||jumping?0:.04*clamp(speed/5.55,0,1)*Math.sin(t*18);
    // Keep low orbit angles above the cab behind the runner. The X
    // collision limit also keeps the camera clear of the theatre wall.
    let cy=Math.max(1.02,base+1.05+radius*Math.sin(orbit)*collision);
    if(pull>0&&orbit<.4){
      for(const p of g.platforms){
        if(p.y<=0||p.baseY>g.y+2||p.kind==='rail')continue;
        if(Math.abs(px-p.x)<p.w*.5+.42&&Math.abs(pz-p.z)<p.d*.5+1.46)
          cy=Math.max(cy,p.y+.72);
      }
    }
    const bounce=.085*Math.sin(g.land*Math.PI);
    const tilt=mix(clamp(look.pitch-.049,-1.46,1.46),orbit-.14+.05*steep+.042*lens,pull)+.325*crane;
    const headOffset=.84*(1-T.MathUtils.smoothstep(Math.hypot(g.x,g.z-.66),0,2.8))
      *T.MathUtils.smoothstep(g.y,.7,1.8);
    cam.position.set(mix(g.x+headOffset*(1-ease(h,.09,.46)),mix(lateral,px,collision),pull)+.043*sway,
      mix(g.y+1.62+step-.23*headOffset,cy,pull)-bounce+.071*shake+1.24*crane,
      mix(g.z,mix(g.z,pz,collision),pull));
    // When an obstacle lifts the eye, keep looking at the same target.
    const raised=cy-(base+1.05+radius*Math.sin(orbit)*collision);
    const lift=Math.atan2(raised,Math.max(1,distance*collision))*pull;
    cam.rotation.set(-tilt-lift+.008*shake,-angle+offset*.062*pull,.012*sway,'YXZ');
    cam.fov=clamp(mix(69+9*portrait-34*lens,66+6*portrait-10*lens,pull),29,92);
    if(won){
      const u=clamp(g.winTime/4,0,1),v=clamp(g.winTime/.84,0,1),ease=u*u*(3-2*u);
      const rot=cam.quaternion.clone();
      cam.position.lerp(new T.Vector3(1,26,-127),ease);
      cam.lookAt(11,23.4+ease*.6,-139);
      cam.quaternion.slerp(rot,1-v*v*(3-2*v));
      cam.fov=mix(cam.fov,70,ease);
    }
    cam.updateProjectionMatrix();
    // Incandescent bounce peaks as the fountains break the surface.
    const fill=ease(h,.095,.77);
    const flash=(start,spread)=>Math.exp(-(((h-start)/spread)**2));
    fire.intensity=fill*(2+.25*Math.sin(t*6.7))+1.15*flash(.43,.071)+1.4*flash(.686,.067);
    ambient.groundColor.copy(ground).lerp(incandescent,fill);
    ambient.intensity=1.04+.51*fill-.21*flash(.246,.12);
    rim.intensity=1.78+.69*h;
    scene.fog.color.copy(cool).lerp(smoke,h);
    architecture(t,g.winTime,g.z,h);path(t,cam,clean,hero.model.position);rescue(t,g.winTime);
    shopfronts(t,g,walk(t));square(t,g);details(t,g);cars.update(g);vendors(t,g);curb(t,g);sky(t,g);people(g);drizzle(t,g);
    molten(t,g.z,h,h<1?reflect():null,g.intro,g);
    compose(t,g);
  }
}
