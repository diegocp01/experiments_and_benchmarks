import {ridges} from './world/ridges.js';
import {highways} from './world/highways.js';
import {rescue} from './world/rescue.js';
import {city} from './world/city.js';
import {vessels} from './world/boats.js';
import {createAirport} from './world/airport.js';
import {terrain} from './world/terrain.js';
import {airfield} from './world/airfield.js';

export function world(scene,sky){
  const surface=terrain(scene,sky),field=airfield(scene,sky,surface);
  const traffic=highways(scene,surface,sky),response=rescue(scene,field.fringe?.obstacles),airport=createAirport(scene),peninsula=city(scene,sky),boats=vessels(scene,(x,z)=>surface.heightAt?.(x,z));
  return {ready:Promise.all([surface.ready,ridges(scene),field.ready,airport.ready,peninsula.ready,response.ready,traffic.ready]),surface,field,traffic,rescue:response,airport,peninsula,boats,
    get heightAt(){return surface.heightAt},
    update(s,dt,view,camera){surface.update(s);field.update(s,camera);airport.update(s,dt,view,camera);peninsula.update(s,dt,view,camera);boats.update(s,dt,view,camera);response.update(s,dt,view,camera);traffic.update(s,dt,view,camera)}
  };
}
