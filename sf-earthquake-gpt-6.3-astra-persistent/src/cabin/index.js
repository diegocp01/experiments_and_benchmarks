// Driver-space geometry, surfaces, instruments and reflected views.
import * as T from 'three';
import transfer from '../../public/cabin/bounce.bin';
import {gridSize} from './probe-grid.js';
import {cabinSun} from './sun.js';
import {windows} from './glass.js';
import {group} from './shapes.js';
import {EYE,buildShell,buildHood} from './shell.js';
import {leathers} from './finish.js';
import {instruments} from './cluster.js';
import {seating} from './seating.js';
import {consoleProps} from './console.js';
import {driver} from './driver.js';
import {makeMirrors} from './mirrors.js';
import {wingTexture} from './laminate.js';

function ambientField(){
  const raw=atob(transfer.slice(transfer.indexOf(',')+1));
  const bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  const field=new T.Data3DTexture(bytes,...gridSize);
  field.format=T.RGBAFormat;
  field.minFilter=field.magFilter=T.LinearFilter;
  field.needsUpdate=true;
  return field;
}

export function createCabin({scene,renderer,car}){
  const body=group(car);body.name='Cabin';
  const trim=leathers();
  trim.extra.cabinTransfer={value:ambientField()};
  const hood=buildHood(car,trim.material);
  buildShell(body,trim.material);
  const displays=instruments(body,trim);
  const belt=seating(body,trim.material);
  const props=consoleProps(body,trim);
  const arms=driver(body,trim.material);
  const splinter=wingTexture();
  const views=makeMirrors({scene,renderer,car,parent:body,material:trim.material,splinter,immersion:trim.immersion});
  const sunlight=cabinSun({scene,renderer,car,body,hood,material:trim.material});
  Object.assign(trim.extra,sunlight.uniforms);
  const panes=windows({scene,car,body,light:sunlight.uniforms,splinter,deposit:trim.deposit});
  function update(state){
    body.visible=state.view==='driver';
    hood.visible=body.visible||state.view==='hood';
    if(!hood.visible)return;
    car.updateWorldMatrix(true,false);trim.update(car,state.camera,state.time,state.player);
    hood.damage(state.player);
    if(body.visible){
      panes(state);displays(state);props(state);belt(state);arms(state);views.update(state);
    }
  }
  return {eye:EYE.clone(),update,mirrors(state){sunlight.draw(state);views.render(state);},invalidateMirrors:views.invalidate,body,hood,
    inspect(){return {...props.inspect(),mirrors:views.inspect(),windows:panes.inspect()};}};
}
