import * as T from 'three';
import {Frame} from './airport/geometry.js';
import {paving} from './field/pavement.js';
import {fieldLights} from './field/lights.js';
import {fringe} from './field/fringe.js';
import {RUNWAY,ALTERNATE} from '../flight.js';

function routes(){
  const paths=[];
  function lane(w,...points){paths.push({w,points})}
  function taxi(w,p){
    const curve=new T.CatmullRomCurve3(p.map(([x,z])=>new T.Vector3(x,0,z)));
    const points=curve.getSpacedPoints(31).map(v=>[v.x,v.z]);lane(w,...points);
  }
  // NAIP centre lines in the local frame of the landing area.
  lane(22.4,[149,-148],[149,-3546]);
  lane(21.7,[-384,-164],[-384,-3061]);
  lane(21.5,[-430,-157],[-430,-2696]);
  lane(21.5,[-407,-1346],[657,-1346]);
  lane(21.5,[-1084,-1900],[753,-1900]);
  lane(19.9,[-440,-756],[136,-756]);
  lane(19.9,[-398,-996],[146,-996]);
  lane(21.8,[-430,-2484],[157,-2484]);
  lane(21.1,[-363,-2712],[122,-2712]);
  lane(19.8,[-407,-3200],[151,-3200]);
  lane(21.,[-430,-209],[152,-209]);
  lane(19.8,[-420,-3055],[-221,-3055]);
  taxi(24.1,[[-430,-319],[-430,-139],[-414,-66],[-369,-25],[-280,-23],[45,-23],[114,-49],[149,-109],[149,-249]]);
  taxi(25.7,[[0,-1857],[-13,-1925],[-71,-1975],[-197,-2010],[-324,-2054],[-393,-2071],[-430,-2070]]);
  taxi(21.,[[0,-2010],[-20,-2131],[-54,-2200],[-149,-2379],[-212,-2473]]);
  taxi(21.,[[0,-2697],[-18,-2789],[-52,-2865],[-142,-3029],[-192,-3053],[-214,-3055],[-239,-3055]]);
  taxi(21.,[[-228,-679],[-271,-757],[-345,-830],[-382,-937]]);
  taxi(19.9,[[0,-1119],[-39,-1053],[-90,-1004],[-125,-996],[-141,-996],[-157,-996]]);
  for(const [x,side] of [[0,1],[-228.6,-1]]){
    // Join the crossing centreline tangentially so the exit never crosses
    // its guide or runs a metre alongside it at the merge.
    taxi(17.4,[[x,-669],[x+side*37,-721],[x+side*71,-747],
      [x+side*94,-755],[x+side*104,-756],[x+side*119,-756]]);
    taxi(17.7,[[x,-326],[x+side*31,-251],[x+side*74,-220],
      [x+side*96,-211],[x+side*111,-209],[x+side*129,-209]]);
    taxi(20,[[x,-2304],[x+side*35,-2419],[x+side*73,-2468],
      [x+side*102,-2482],[x+side*119,-2484],[x+side*134,-2484]]);
  }
  // Curved end connections and the perimeter taxiway by the west hangars.
  // Keep the service tracks clear of the localizer arrays on the blast pads.
  taxi(19.8,[[149,-3546],[135,-3685],[93,-3753],[73,-3822],[33,-3899],
    [-4,-3919],[-75,-3904],[-113,-3858],[-119,-3767],[-119,-3515]]);
  taxi(19.8,[[-384,-3061],[-358,-3167],[-348,-3337],[-342,-3497],
    [-312,-3592],[-273,-3694],[-243,-3785],[-212,-3818],[-164,-3823],
    [-130,-3798],[-119,-3752]]);
  taxi(20.7,[[149,-3484],[143,-3539],[112,-3583],[60,-3596],[0,-3596],
    [-66,-3596],[-107,-3579],[-119,-3527],[-119,-3487],[-140,-3457],
    [-183,-3448],[-261,-3448],[-315,-3458],[-343,-3504]]);
  taxi(18.4,[[-120,-3732],[-127,-3801],[-151,-3835],[-197,-3842],[-243,-3816]]);
  taxi(18.9,[[148,-3642],[141,-3609],[120,-3596],[91,-3596]]);
  return paths;
}
export function airfield(scene,sky,surface){
  const root=new T.Group();root.name='SFO / Runway environment';scene.add(root);
  const runways=[
    {frame:new Frame(),id:0,len:RUNWAY.length,overrun:237},
    {frame:new Frame(ALTERNATE.x,0,0),id:1,len:ALTERNATE.length,overrun:237},
    {frame:new Frame(-1691.6,0,-1493.55,-Math.PI*.5),id:2,len:2636.6,overrun:78},
    {frame:new Frame(-1615.4,0,-1722.17,-Math.PI*.5),id:3,len:2331.4,overrun:78}
  ];
  const paths=routes(),edge=fringe(root,runways,paths);
  const ground=paving(root,sky,runways,paths,edge),lamps=fieldLights(root,runways,paths,edge.isIntersection);
  surface.u.coverT={value:edge.cover};
  const ready=ground.ready.then(()=>{
    surface.u.grassT=ground.u.grass;surface.u.coarseT=ground.u.coarse;
    edge.surface(ground.u);
  });
  return {ready,root,ground,lamps,fringe:edge,update(s,camera){
    ground.update(s);lamps.update(s,camera);edge.update(s,camera);
  }};
}
