import {runwayEffects} from './incident/runway.js';
import * as T from 'three';
import {burst} from './incident/burst.js';
import {combustion} from './incident/plume.js';
import {fragments} from './incident/fragments.js';

export function incident(plane,scene,sky,aircraft,bay){
  const engine=aircraft.engines[0].engine;
  const flare=new T.PointLight(0xff8729,0,16,2);
  const leak=new T.PointLight(0xff5b11,0,10,2);
  const pulse=new T.Vector4();
  plane.add(flare,leak);
  const debris=fragments(engine),fire=combustion(sky,pulse),ground=runwayEffects(scene,sky);
  const inverse=new T.Matrix4();
  return {debris,flare,leak,ground,
    volume(renderer,source,camera,s,view){return ground.aerosol.render(renderer,fire(renderer,source,camera,s,view,engine),source,camera,s,view)},
    update(s,dt,view,camera){
      const t=s.failed?Math.max(0,s.t-18):-1;
      const {x:flash,y:surge,z:sheet,w:drops}=burst(t,pulse);
      debris.update(t);ground.update(s);
      const beacon=bay.rescue?.beacon;
      if(beacon?.intensity>0){
        plane.updateWorldMatrix(true,false);
        flare.position.copy(beacon.position).applyMatrix4(inverse.copy(plane.matrixWorld).invert());
        flare.color.copy(beacon.color);
        flare.distance=41;flare.intensity=beacon.intensity;
      }else{
        // Follow the pressure front out of the intake. The moving
        // reflection on the cowl briefly precedes the side leak.
        flare.position.copy(engine.position);
        flare.position.x+=.092+.216*Math.sin(19.7*t);
        flare.position.y+=.114*Math.cos(23.4*t)-.113*surge;
        flare.position.z+=.238-.894*surge;
        flare.distance=14;
        flare.color.setRGB(1,.137+.166*flash+.105*surge,.006+.038*flash+.019*surge);
        flare.intensity=62*flash+77*surge;
      }
      leak.position.copy(engine.position);
      leak.position.x+=1.373+.261*sheet;
      leak.position.y+=.386+.133*Math.sin(29.13*t);
      leak.position.z+=1.25+.662*sheet+.118*Math.cos(37.26*t);
      leak.color.setRGB(1,.083+.084*sheet,.004+.005*sheet);
      leak.intensity=(9.78+10.83*flash)*sheet+1.22*drops;
    }
  };
}
