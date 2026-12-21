import {birds} from './gulls.js';
import {shipping} from './marine.js';
import {city} from './city.js';
import {atmosphere} from './air.js';
import {terrain} from './shore.js';
import {strait} from './strait.js';
import {marineLayer} from './fog.js';
import {landmarks} from './landmarks.js';
import {emergency} from './emergency.js';
import {coastalRoads} from './roads.js';
import {rescue} from './rescue.js';
import {horizon} from './horizon.js';
import {waterfront} from './waterfront.js';

export function createWorld({scene}){
  const waiting=[];
  const shared=atmosphere(scene,waiting);
  horizon(scene,shared,waiting);
  const cover=terrain(scene,shared,waiting);
  const forts=landmarks(scene,shared,waiting);
  coastalRoads(scene,shared);
  const districts=city(scene,shared,waiting);
  const marina=waterfront(scene,shared);
  const gulls=birds(scene,shared);
  const ships=shipping(scene,shared);
  const tide=strait(scene,shared,waiting);
  const weather=marineLayer(scene,shared);
  const impact=emergency(scene,shared);
  const airborne=rescue(scene,shared);
  const update=state=>{
    shared.hour.value=state.time;
    cover(state);
    weather(state);
    forts(state);
    impact(state);
    airborne(state);
    districts(state.quality??2);
    marina(state.camera);
    tide(state,ships(state));
    gulls(state);
  };
  update({time:0,quality:2});
  return {ready:Promise.all(waiting),update};
}
