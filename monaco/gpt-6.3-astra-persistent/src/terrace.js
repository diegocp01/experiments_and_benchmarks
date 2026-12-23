import * as T from 'three';
import {furnishings} from './terrace/salon.js';
import {podiumFactory} from './terrace/podium.js';
import {neighbors,wings,audience} from './terrace/neighbors.js';
import {visibility} from './terrace/visible.js';
import {indirectLight} from './terrace/ambient.js';
import {closeLight} from './terrace/contacts.js';
import {guests} from './terrace/guests.js';
import {loadGuest} from './terrace/people.js';
import {batch,clearKit} from './terrace/kit.js';
import {buildArchitecture,railing,salon,tv,windowLinen} from './terrace/apartment.js';
import {makeSurfaces,crystalPair} from './terrace/surfaces.js';
import {marbleTop,pot} from './terrace/bistro.js';
import {bistro,fizz} from './terrace/champagne.js';
import {olive,palm,spray} from './terrace/botany.js';

export function reception(mats,salonRoot) {
  const guard=railing(mats,salonRoot);
  const decor=salon(mats,salonRoot);
  const bubbles=[];
  const near=batch('Window table · apéritif',mats);
  bistro(near,marbleTop.x,marbleTop.z,{hero:true,bubbles});
  olive(near,pot.x,marbleTop.h,pot.z,pot.scale,true);
  const windowTable=near.finish(salonRoot);
  const rear=batch('Drinks reception',mats);
  bistro(rear,-2.555,.814);bistro(rear,3.61,.682,{k:1});
  tv(rear,0,1.762,9.211,3.01);
  tv(rear,-8.29,1.911,3.677,2.46,-.36);
  palm(rear,-5.92,3.14,1.05);palm(rear,6.02,3.27,1.2);
  const buffet=rear.finish(salonRoot);
  const {furniture,room}=furnishings(mats,salonRoot);
  return {guard,decor,bubbles,windowTable,buffet,furniture,room};
}

/** All transforms are relative to the midpoint of the upper edge of the slab. */
export async function createTerrace({tvTexture,phoneTexture,quality=1}={}){
  const mats=await makeSurfaces(tvTexture,phoneTexture);
  const root=new T.Group(), salonRoot=new T.Group();
  root.name='Résidence du Port · fourth floor';salonRoot.name='Grand Prix reception';
  root.add(salonRoot);
  const block=buildArchitecture(mats,root);
  const {structure,balconies}=block;
  const {guard,decor,bubbles,windowTable,buffet,furniture,room}=reception(mats,salonRoot);
  const followFlutes=crystalPair(windowTable,mats.breeze);
  windowLinen(mats,salonRoot);
  const moveBubbles=fizz(bubbles,salonRoot);
  const [party,podium,workers]=await Promise.all([guests(mats,salonRoot),podiumFactory(mats),
    Promise.all(['track0','track1'].map(loadGuest)),indirectLight(mats,salonRoot)]);
  const staffCast=[...podium.roster,...workers];
  const adjoining=neighbors(mats,party.cast);
  const lounges=wings(mats,party.cast,salonRoot);
  const occupied=audience(mats,party.cast,root,block);
  clearKit();
  const select=visibility(root,[buffet,furniture,room,decor],windowTable);
  let detail;
  const inverse=new T.Matrix4();
  function update({time=0,distance=0,renderer,sunDir,camera,carX=1e6,carXs,celebrate=false}={}){
    adjoining.update(camera,time,carX,celebrate);
    followFlutes(camera,distance);
    balconies.visible=distance<396;
    salonRoot.visible=distance<92;
    if(!salonRoot.visible)occupied(distance);
    if(!salonRoot.visible){party.cast[0].phoneCamera.visible=false;return}
    room.visible=distance<38;furniture.visible=distance<45;
    const view=select(camera);
    mats.breeze.value=time;
    if(sunDir)mats.localSun.value.copy(sunDir).transformDirection(inverse.copy(root.matrixWorld).invert());
    occupied(distance,view);lounges(time,carX,celebrate,distance,view);
    moveBubbles(time);party.update(time,carX,celebrate,distance,carXs,view);
    if(renderer&&sunDir&&(party.cast[0].root.visible||windowTable.visible)){
      if(!detail&&distance<5.8&&sunDir.lengthSq()>.001)detail=closeLight(root,windowTable,party.cast.slice(0,1));
      detail?.(renderer,sunDir,distance);
    }
  }
  update({});
  return {root,update,party,podium,staffCast,neighbor:adjoining.neighbor,phoneCamera:party.cast[0].phoneCamera,structure,windowTable,guard,decor,buffet};
}
