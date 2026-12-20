// Compact instrument model for the fictional twinjet. Axes and N1 belong
// to the force solver. Heat, core speed, pressure and fuel are driven by it.
import {damp,unit,FAN_SPEED} from './constants.js';
export const blockFuel=5465;
export function instruments(){
  const engine=()=>({egt:468,n2:56.7,oil:46,shaft:0,speed:0,flow:0,burn:0,vibration:.12,isolated:false,online:true});
  return {left:engine(),right:engine(),fuel:blockFuel,temperature:15,pressure:0,ac:115,dc:28};
}
export function instrumentStep(s,dt){
  const a=s.systems;
  a.temperature=15.2-.0065*(s.y+3.5)+.95*s.speed*s.speed/2009;
  const crash=s.phase==='crash',impactAge=s.t-(s.endTime??s.t);
  for(let i=0;i<2;i++){
    const e=i?a.right:a.left,n=i?s.n1R:s.n1L;
    // Integrate the low-pressure shaft on the physics clock. Zoom, camera
    // changes, skipped frames and a replay now see the same blade position.
    const speed=n*FAN_SPEED;
    e.shaft=(e.shaft+.5*(speed+e.speed)*dt)%(2*Math.PI);
    e.speed=speed;
    const failed=!i&&s.failed;
    const burning=!failed&&!(crash&&impactAge>.2);
    const energy=unit((n-.135)/.865);
    const surge=failed?Math.exp(-(s.t-18)*2.51):0;
    // Flow is tonnes per hour. Integrate fuel in kilograms at the physics
    // frequency so the displayed sum remains independent of camera view.
    const flow=burning?.296+3.32*energy**1.93:0;
    e.burn+=(e.flow+flow)*.5*dt/3.6;
    e.flow=flow;e.isolated=!burning;
    e.n2=damp(e.n2,burning?46+54*energy**.68:n*81,burning?1.31:.926,dt);
    e.oil=damp(e.oil,burning?23+e.n2*.466:0,1.08,dt);
    e.egt=damp(e.egt,burning?336+518*energy**.808:a.temperature, burning?.78:.029,dt);
    if(failed)e.egt+=dt*409*surge;
    e.vibration=burning?.095+.141*energy+s.vibration*.234:.617*n+4.68*surge;
    e.online=burning&&e.n2>33;
  }
  a.fuel=Math.max(0,blockFuel-a.left.burn-a.right.burn);
  a.pressure=damp(a.pressure,Math.max(0,s.y-9)*.00143,.2,dt);
  const source=a.left.online||a.right.online;
  a.ac=source?115:0;a.dc=source?28:24;
}
