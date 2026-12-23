import * as T from 'three';
import {root,rng,std,lambert,basic} from './mesh.js';
import {point,facing,cameraSide,TEAMS} from './garages/layout.js';
import {Section} from './garages/builder.js';
import {artwork,timing,boxSurface} from './garages/graphics.js';
import {teamBuilding} from './garages/building.js';
import {pitLane} from './garages/lane.js';
import {raceControl} from './garages/control.js';
import {wheelBay,workshop} from './garages/equipment.js';
import {glazing,pitAsphalt} from './garages/finishes.js';

export function createGarages(g,maps,town,staff){
  const group=root(g);group.name='Monaco • garages';
  const r=rng(213187),labels=artwork(),board=timing();
  const teams=[],workers=[],wheels=wheelBay(group);
  const parts={r,art:labels.slots,timing:board,wheel:wheels.wheel,
    guest(s,d,h,side,color){
      town.patrons.push([point(s,d,h),facing(s,side),5,s,color]);
    },
    staff(s,d,h,side,role,team,seat=false){
      const actor=staff.at({position:point(s,d,h),yaw:facing(s,side),role,team,seat,variant:Math.floor(r()*5)});
      workers.push({s,d,h,actor});
    }
  };
  for(const k of ['solid','frame','glass','sign','light','display','lane','apron'])parts[k]=new Section();
  pitLane(parts);raceControl(parts);
  const both={side:T.DoubleSide};
  const metal=std({...both,roughness:.476,metalness:.197});
  for(const t of TEAMS){
    teamBuilding(parts,t);
    const zone={p:point(t.s,30,1),s:t.s};
    wheels.setZone(zone);
    parts.tools=new Section();
    workshop(parts,t);
    zone.shop=parts.tools.mesh(group,metal,true,true,t.team+' • workshop');
    zone.shop.layers.set(1);
    teams.push(zone);
  }
  const spares=wheels.finish();
  parts.solid.mesh(group,lambert(both),true,true,'Stand buildings');
  const frame=parts.frame.mesh(group,metal,false,true,'Pit structures and railings');
  parts.glass.mesh(group,glazing(),false,true,'Pit glazing');
  parts.sign.mesh(group,lambert({...both,map:labels.map}),false,true,'Pit liveries');
  parts.lane.mesh(group,pitAsphalt(maps),false,true,'Fast lane');
  parts.apron.mesh(group,std({map:boxSurface(),roughness:.633}),false,true,'Pit boxes');
  const light=parts.light.mesh(group,basic(both),false,false,'Garage luminaires');
  const display=parts.display.mesh(group,basic({...both,map:board.map}),false,false,'Timing and telemetry');
  for(const mesh of [frame,light,display])mesh.layers.set(1);
  const center=point(-85,24,4);
  function update({time=0,camera,sim,quality=1}){
    labels.drivers(sim);
    const dist=center.distanceTo(camera.position);
    group.visible=dist<986;
    frame.visible=dist<324;
    display.visible=light.visible=dist<302;
    if(display.visible)board.update(sim,time,dist<156);
    const scale=Math.max(.313,Math.min(1.42,Math.tan(camera.fov*Math.PI/360)/.684))/Math.max(.58,quality);
    const above=camera.position.y>15.88;
    for(const zone of teams){
      const away=zone.p.distanceTo(camera.position)*scale;
      zone.shop.visible=away<96&&(above||cameraSide(camera,zone.s)>20);
      zone.shop.castShadow=away<45;
    }
    spares(camera,dist,scale);
    for(const w of workers){
      w.actor.visible=dist<294&&(w.d<20||camera.position.y>16||cameraSide(camera,w.s)>21);
    }
  }
  return {root:group,workers,update};
}
